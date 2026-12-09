import config from '@payload-config'
import { createLocalReq, getPayload } from 'payload'

import { resolveOrderOnlinePayment } from '@/plugins/ecommerce/orderOnlinePayment'
import { getAuthenticatedCustomer } from '@/utilities/getAuthenticatedCustomer'
import { getStripeServerClient } from '@/utilities/stripeServer'
import { isPayNowAllowed } from '@/utilities/storeSettings'

const jsonError = (message: string, status = 400) => Response.json({ error: message }, { status })

const relationshipID = (value: unknown): number | string | undefined => {
  if (value && typeof value === 'object' && 'id' in value) {
    return (value as { id?: number | string }).id
  }
  return typeof value === 'number' || typeof value === 'string' ? value : undefined
}

/**
 * Phase 3 — let a customer pay online (card / Apple Pay) for a pay-at-pickup
 * order they already placed. Hands back a Stripe PaymentIntent for the order
 * amount, carrying `orderID` metadata, with a pending Transaction linked to the
 * order.
 *
 * One order gets one live PaymentIntent. Before starting a charge this asks
 * Stripe about the attempts already made: a successful one settles the order
 * instead of charging again, and an unfinished one is handed back to be
 * resumed. The order is marked paid by finalizeExistingOrderPayment.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const payload = await getPayload({ config })

  if (!(await isPayNowAllowed(payload))) {
    return jsonError('Online payment is turned off right now.', 409)
  }

  const user = await getAuthenticatedCustomer(payload, request.headers)
  if (!user) {
    return jsonError('Log in to pay for your order.', 401)
  }
  const customerID = typeof user.id === 'number' ? user.id : Number.parseInt(String(user.id), 10)
  if (!Number.isFinite(customerID)) {
    return jsonError('Your account could not be resolved.', 401)
  }

  const { id } = await params
  const orderID = Number.parseInt(id, 10)
  if (!Number.isFinite(orderID)) {
    return jsonError('That order could not be found.', 404)
  }

  const order = await payload
    .findByID({ collection: 'orders', depth: 0, id: orderID, overrideAccess: true })
    .catch(() => null)

  if (!order) {
    return jsonError('That order could not be found.', 404)
  }
  if (relationshipID(order.customer) !== customerID) {
    return jsonError('This is not your order.', 403)
  }
  if (order.manualPaymentMethod !== 'in_person') {
    return jsonError('This order cannot be paid online.', 409)
  }
  if (order.stripePaymentIntentID) {
    return jsonError('This order has already been paid online.', 409)
  }
  if (order.status === 'completed' || order.status === 'cancelled' || order.status === 'refunded') {
    return jsonError('This order is already closed.', 409)
  }

  const amount = typeof order.amount === 'number' ? order.amount : 0
  if (amount <= 0) {
    return jsonError('This order has no amount to charge.', 409)
  }

  const stripe = getStripeServerClient()
  if (!stripe) {
    return jsonError('Online payment is unavailable right now.', 503)
  }

  const currency = (order.currency ?? 'USD').toLowerCase()
  let earlierAttempts = 0

  try {
    const req = await createLocalReq({}, payload)
    const state = await resolveOrderOnlinePayment({ currency, order, req, stripe })

    if (state.kind === 'none') {
      earlierAttempts = state.attempts
    }

    if (state.kind === 'unknown') {
      return jsonError(
        'We could not check whether this order has already been paid. Please try again in a moment.',
        503,
      )
    }

    if (state.kind === 'paid') {
      return Response.json(
        { error: 'This order has already been paid online.', paid: true },
        { status: 409 },
      )
    }

    if (state.kind === 'processing') {
      return jsonError(
        'Your earlier payment for this order is still processing. Give it a minute, then refresh this page.',
        409,
      )
    }

    if (state.kind === 'resumable') {
      const paymentIntent =
        state.paymentIntent.amount === amount
          ? state.paymentIntent
          : await stripe.paymentIntents.update(state.paymentIntent.id, { amount })

      if (paymentIntent.amount !== state.paymentIntent.amount) {
        await payload.update({
          collection: 'transactions',
          data: { amount: paymentIntent.amount },
          id: state.transactionID,
          overrideAccess: true,
        })
      }

      return Response.json({
        clientSecret: paymentIntent.client_secret ?? '',
        paymentIntentID: paymentIntent.id,
      })
    }
  } catch (error) {
    payload.logger.error({ err: error, msg: 'order-pay.resolve.error', orderID: order.id })
    return jsonError('Could not start payment. Please try again in a moment.', 502)
  }

  try {
    // Two requests that arrive together (two tabs, a double tap that got through) both see
    // "no attempt yet". The key makes Stripe hand both the same PaymentIntent, so there is
    // still only one thing to pay. It changes once an attempt is on record, so a customer
    // whose first attempt was abandoned or expired can still start a fresh one.
    const paymentIntent = await stripe.paymentIntents.create(
      {
        amount,
        automatic_payment_methods: { enabled: true },
        currency,
        metadata: { orderID: String(order.id) },
      },
      { idempotencyKey: `order-pay-${order.id}-${amount}-${currency}-${earlierAttempts}` },
    )

    const recorded = await payload.find({
      collection: 'transactions',
      depth: 0,
      limit: 1,
      overrideAccess: true,
      pagination: false,
      where: { 'stripe.paymentIntentID': { equals: paymentIntent.id } },
    })

    // Linked to the order from the start, so a later request can find this
    // attempt and ask Stripe how it ended.
    if (!recorded.docs.length) {
      await payload.create({
        collection: 'transactions',
        data: {
          amount,
          currency: (order.currency ?? 'USD') as 'USD',
          customer: customerID,
          items: (Array.isArray(order.items) ? order.items : []) as never,
          order: order.id,
          paymentMethod: 'stripe',
          status: 'pending',
          stripe: { paymentIntentID: paymentIntent.id },
        },
        overrideAccess: true,
      })
    }

    return Response.json({
      clientSecret: paymentIntent.client_secret ?? '',
      paymentIntentID: paymentIntent.id,
    })
  } catch (error) {
    // Nothing has been entered yet, so this is never a declined card: it is a
    // Stripe or configuration problem, and its wording is for the logs.
    payload.logger.error({ err: error, msg: 'order-pay.initiate.error', orderID: order.id })
    return jsonError('Could not start payment. Please try again in a moment.', 502)
  }
}
