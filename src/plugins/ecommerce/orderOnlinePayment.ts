import type { CollectionSlug, Payload, PayloadRequest } from 'payload'
import { createLocalReq } from 'payload'
import type Stripe from 'stripe'

import { getStripeServerClient } from '@/utilities/stripeServer'

import { finalizeExistingOrderPayment } from './idempotentStripeAdapter'

type OrderForOnlinePayment = {
  id: number | string
  stripePaymentIntentID?: null | string
}

export type OrderOnlinePaymentState =
  /** Nothing is in the way of a new charge. `attempts` counts the ones already made. */
  | { attempts: number; kind: 'none' }
  | { kind: 'paid'; paymentIntentID: string }
  | { kind: 'processing' }
  | { kind: 'resumable'; paymentIntent: Stripe.PaymentIntent; transactionID: number | string }
  /** Stripe could not say how an earlier attempt ended, so it may have been paid. */
  | { kind: 'unknown' }

// Stripe's answer for a PaymentIntent it has no record of. That attempt took no money.
const isMissingAtStripe = (error: unknown) =>
  Boolean(error) &&
  typeof error === 'object' &&
  (error as { code?: unknown }).code === 'resource_missing'

const isResumableStatus = (status: Stripe.PaymentIntent.Status) =>
  status === 'requires_payment_method' ||
  status === 'requires_confirmation' ||
  status === 'requires_action'

/**
 * Reads the online-payment attempts already started for an existing order (a
 * pay-at-pickup order the customer chose to pay online) and reports where the
 * money stands, asking Stripe rather than trusting our own rows.
 *
 * If Stripe says an attempt succeeded, the order is settled here and now. That
 * is what makes it safe to answer "may I start another charge?": the webhook
 * can be seconds late or not configured at all, and without this check every
 * extra tap on "Pay now" started a fresh charge for an order already paid.
 */
export const resolveOrderOnlinePayment = async ({
  currency,
  order,
  req,
  stripe,
}: {
  currency?: string
  order: OrderForOnlinePayment
  req: PayloadRequest
  stripe: Stripe
}): Promise<OrderOnlinePaymentState> => {
  if (order.stripePaymentIntentID) {
    return { kind: 'paid', paymentIntentID: order.stripePaymentIntentID }
  }

  const attempts = await req.payload.find({
    collection: 'transactions',
    depth: 0,
    limit: 10,
    overrideAccess: true,
    pagination: false,
    req,
    sort: '-createdAt',
    where: {
      and: [{ order: { equals: order.id } }, { paymentMethod: { equals: 'stripe' } }],
    },
  })

  let isProcessing = false
  let isUnknown = false
  let resumable: undefined | { paymentIntent: Stripe.PaymentIntent; transactionID: number | string }

  for (const attempt of attempts.docs) {
    const paymentIntentID = attempt.stripe?.paymentIntentID

    if (!paymentIntentID) {
      continue
    }

    let paymentIntent: Stripe.PaymentIntent

    try {
      paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentID)
    } catch (error) {
      req.payload.logger.warn({
        err: error,
        msg: 'order-pay.resolve.payment_intent_unavailable',
        orderID: order.id,
        paymentIntentID,
      })

      // An attempt whose outcome cannot be read may be a paid one. Starting another charge
      // on a guess is how a customer pays twice, so the caller is told to wait instead.
      if (!isMissingAtStripe(error)) {
        isUnknown = true
      }

      continue
    }

    if (paymentIntent.metadata?.orderID !== String(order.id)) {
      continue
    }

    if (paymentIntent.status === 'succeeded') {
      await finalizeExistingOrderPayment({
        orderID: String(order.id),
        ordersSlug: 'orders' as CollectionSlug,
        paymentIntent,
        paymentIntentID,
        req,
        stripe,
        transactionsSlug: 'transactions' as CollectionSlug,
      })

      return { kind: 'paid', paymentIntentID }
    }

    if (paymentIntent.status === 'processing') {
      isProcessing = true
      continue
    }

    if (
      !resumable &&
      isResumableStatus(paymentIntent.status) &&
      (!currency || paymentIntent.currency === currency)
    ) {
      resumable = { paymentIntent, transactionID: attempt.id }
    }
  }

  if (isProcessing) {
    return { kind: 'processing' }
  }

  if (isUnknown) {
    return { kind: 'unknown' }
  }

  return resumable
    ? { kind: 'resumable', ...resumable }
    : { attempts: attempts.docs.length, kind: 'none' }
}

/**
 * Settles an unpaid order when Stripe already holds a successful payment for
 * it, and returns that PaymentIntent's ID (or null when nothing was paid).
 *
 * The order page calls this while rendering, so the page a customer lands on
 * right after paying is already correct. Never throws: a Stripe hiccup must not
 * take the order page down, and the webhook settles the order regardless.
 */
export const settleOrderIfPaidOnline = async ({
  order,
  payload,
}: {
  order: OrderForOnlinePayment
  payload: Payload
}): Promise<null | string> => {
  if (order.stripePaymentIntentID) {
    return order.stripePaymentIntentID
  }

  try {
    const stripe = getStripeServerClient()

    if (!stripe) {
      return null
    }

    const req = await createLocalReq({}, payload)
    const state = await resolveOrderOnlinePayment({ order, req, stripe })

    return state.kind === 'paid' ? state.paymentIntentID : null
  } catch (error) {
    payload.logger.error({ err: error, msg: 'order-pay.settle.error', orderID: order.id })

    return null
  }
}
