import type { PayloadRequest } from 'payload'
import type Stripe from 'stripe'

import { finalizeStripePaymentIntent } from './idempotentStripeAdapter'

export type StripeReturnOutcome =
  /**
   * `customerID` is set when the order belongs to an account. Only that account, logged
   * in, can open the order page; a guest order is opened by the link itself.
   */
  | { customerID?: number | string; href: string; kind: 'order'; orderID: string }
  | { kind: 'failed'; orderID?: string }
  | { kind: 'processing'; orderID?: string }
  | { kind: 'unknown' }

/**
 * Works out what to show a customer who was sent back to the site after paying
 * on a bank's or wallet's own page. Stripe puts the PaymentIntent ID and its
 * client secret on the return URL, and that is everything needed: nothing here
 * reads the browser's cart, which is not loaded yet when this page opens.
 *
 * A successful payment is recorded on the spot (creating the order, or settling
 * the existing order it paid for), so the customer lands on a real order page
 * whether or not the webhook has arrived.
 */
export const resolveStripeReturn = async ({
  clientSecret,
  paymentIntentID,
  req,
  stripe,
}: {
  clientSecret: string
  paymentIntentID: string
  req: PayloadRequest
  stripe: Stripe
}): Promise<StripeReturnOutcome> => {
  try {
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentID)

    // Stripe gives the client secret only to the browser making this payment,
    // so a match is the proof that this visitor is that customer. Without it,
    // anyone holding a PaymentIntent ID could be shown the order behind it.
    if (!clientSecret || paymentIntent.client_secret !== clientSecret) {
      return { kind: 'unknown' }
    }

    const orderID = paymentIntent.metadata?.orderID || undefined

    if (paymentIntent.status === 'succeeded') {
      const { order } = await finalizeStripePaymentIntent({
        paymentIntent,
        paymentIntentID,
        req,
        stripe,
      })
      const saved = order as typeof order & {
        customer?: { id?: number | string } | null | number | string
        customerEmail?: null | string
      }
      const customerID =
        saved.customer && typeof saved.customer === 'object' ? saved.customer.id : saved.customer
      const query = new URLSearchParams()

      // A guest's order page asks for the email on the order as well as its token.
      if (!customerID && saved.customerEmail) {
        query.set('email', saved.customerEmail)
      }

      if (order.accessToken) {
        query.set('accessToken', order.accessToken)
      }

      // A brand-new order gets the "just ordered" welcome; paying for an order
      // placed earlier does not.
      if (!orderID) {
        query.set('justOrdered', '1')
      }

      const queryString = query.toString()

      return {
        ...(customerID ? { customerID } : {}),
        href: `/orders/${String(order.id)}${queryString ? `?${queryString}` : ''}`,
        kind: 'order',
        orderID: String(order.id),
      }
    }

    return paymentIntent.status === 'processing'
      ? { kind: 'processing', orderID }
      : { kind: 'failed', orderID }
  } catch (error) {
    req.payload.logger.error({ err: error, msg: 'stripe.return.error', paymentIntentID })

    return { kind: 'unknown' }
  }
}
