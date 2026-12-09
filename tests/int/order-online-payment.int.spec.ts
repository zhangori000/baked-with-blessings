import type { PayloadRequest } from 'payload'
import type Stripe from 'stripe'
import { describe, expect, it, vi } from 'vitest'

import { finalizeExistingOrderPayment } from '@/plugins/ecommerce/idempotentStripeAdapter'
import { resolveOrderOnlinePayment } from '@/plugins/ecommerce/orderOnlinePayment'

type StoredOrder = {
  amount: number
  id: number
  stripePaymentIntentID?: null | string
  transactions?: number[]
}

type StoredTransaction = {
  id: number
  order?: number
  status: string
  stripe: { paymentIntentID: string }
}

type FakeIntent = { amount?: number; orderID?: string; status: string }

/** What Stripe throws for a PaymentIntent it has no record of. */
const missingAtStripe = (paymentIntentID: string) =>
  Object.assign(new Error(`No such payment_intent: ${paymentIntentID}`), {
    code: 'resource_missing',
  })

/**
 * A pay-at-pickup order, the online-payment attempts started for it, and what
 * Stripe would say about each attempt. Writes land on the same objects the test
 * holds, so a test reads the outcome off `order` and `transactions`.
 */
const makeScenario = ({
  intents,
  order,
  transactions,
}: {
  intents: Record<string, FakeIntent>
  order: StoredOrder
  transactions: StoredTransaction[]
}) => {
  const find = vi.fn(async ({ where }: { where: Record<string, { equals?: string }> }) => {
    const paymentIntentID = where['stripe.paymentIntentID']?.equals

    return {
      docs: paymentIntentID
        ? transactions.filter((entry) => entry.stripe.paymentIntentID === paymentIntentID)
        : transactions,
    }
  })
  const findByID = vi.fn(async () => order)
  const update = vi.fn(
    async ({
      collection,
      data,
      id,
    }: {
      collection: string
      data: Record<string, unknown>
      id: number
    }) => {
      const target = collection === 'orders' ? order : transactions.find((entry) => entry.id === id)

      return Object.assign(target ?? {}, data)
    },
  )
  const logger = { error: vi.fn(), info: vi.fn(), warn: vi.fn() }
  const retrieve = vi.fn(async (paymentIntentID: string) => {
    const intent = intents[paymentIntentID]

    if (!intent) {
      throw missingAtStripe(paymentIntentID)
    }

    if (intent.status === 'stripe is down') {
      throw new Error('An error occurred with our connection to Stripe.')
    }

    return {
      amount: intent.amount ?? order.amount,
      client_secret: `${paymentIntentID}_secret`,
      currency: 'usd',
      id: paymentIntentID,
      metadata: { orderID: intent.orderID ?? String(order.id) },
      status: intent.status,
    }
  })

  return {
    logger,
    req: { payload: { find, findByID, logger, update } } as unknown as PayloadRequest,
    stripe: { paymentIntents: { retrieve } } as unknown as Stripe,
    update,
  }
}

const pendingAttempt = (id: number, paymentIntentID: string, order = 7): StoredTransaction => ({
  id,
  order,
  status: 'pending',
  stripe: { paymentIntentID },
})

describe('paying online for an order that already exists (pay-at-pickup, then "Pay now")', () => {
  it('settles the order instead of offering another charge when Stripe already took the money', async () => {
    // The customer paid, then reloaded before the webhook arrived: our rows
    // still say "pending", only Stripe knows the charge went through.
    const order: StoredOrder = { amount: 2800, id: 7 }
    const transactions = [pendingAttempt(2, 'pi_abandoned'), pendingAttempt(1, 'pi_paid')]
    const { req, stripe } = makeScenario({
      intents: {
        pi_abandoned: { status: 'requires_payment_method' },
        pi_paid: { status: 'succeeded' },
      },
      order,
      transactions,
    })

    const state = await resolveOrderOnlinePayment({ currency: 'usd', order, req, stripe })

    expect(state).toEqual({ kind: 'paid', paymentIntentID: 'pi_paid' })
    expect(order.stripePaymentIntentID).toBe('pi_paid')
    expect(order.transactions).toEqual([1])
    expect(transactions[1]).toMatchObject({ order: 7, status: 'succeeded' })
  })

  it('hands back the unfinished attempt so a second tap resumes it rather than starting a new charge', async () => {
    const order: StoredOrder = { amount: 2800, id: 7 }
    const { req, stripe, update } = makeScenario({
      intents: { pi_open: { status: 'requires_payment_method' } },
      order,
      transactions: [pendingAttempt(4, 'pi_open')],
    })

    const state = await resolveOrderOnlinePayment({ currency: 'usd', order, req, stripe })

    expect(state).toMatchObject({
      kind: 'resumable',
      paymentIntent: { id: 'pi_open' },
      transactionID: 4,
    })
    expect(update).not.toHaveBeenCalled()
  })

  it('holds off while an earlier payment is still processing', async () => {
    const order: StoredOrder = { amount: 2800, id: 7 }
    const { req, stripe } = makeScenario({
      intents: {
        pi_bank: { status: 'processing' },
        pi_open: { status: 'requires_payment_method' },
      },
      order,
      transactions: [pendingAttempt(6, 'pi_open'), pendingAttempt(5, 'pi_bank')],
    })

    await expect(
      resolveOrderOnlinePayment({ currency: 'usd', order, req, stripe }),
    ).resolves.toEqual({ kind: 'processing' })
    expect(order.stripePaymentIntentID).toBeUndefined()
  })

  it('does not offer a new charge while Stripe cannot say how an earlier attempt ended', async () => {
    const order: StoredOrder = { amount: 2800, id: 7 }
    const { req, stripe } = makeScenario({
      intents: { pi_maybe_paid: { status: 'stripe is down' } },
      order,
      transactions: [pendingAttempt(4, 'pi_maybe_paid')],
    })

    await expect(
      resolveOrderOnlinePayment({ currency: 'usd', order, req, stripe }),
    ).resolves.toEqual({ kind: 'unknown' })
  })

  it('lets the customer start again when Stripe has no record of the earlier attempt', async () => {
    const order: StoredOrder = { amount: 2800, id: 7 }
    const { req, stripe } = makeScenario({
      intents: {},
      order,
      transactions: [pendingAttempt(4, 'pi_gone')],
    })

    await expect(
      resolveOrderOnlinePayment({ currency: 'usd', order, req, stripe }),
    ).resolves.toEqual({ attempts: 1, kind: 'none' })
  })

  it("never settles an order with another order's payment", async () => {
    const order: StoredOrder = { amount: 2800, id: 7 }
    const { req, stripe } = makeScenario({
      intents: { pi_other_order: { orderID: '8', status: 'succeeded' } },
      order,
      transactions: [pendingAttempt(9, 'pi_other_order')],
    })

    await expect(
      resolveOrderOnlinePayment({ currency: 'usd', order, req, stripe }),
    ).resolves.toEqual({ attempts: 1, kind: 'none' })
    expect(order.stripePaymentIntentID).toBeUndefined()

    await expect(
      finalizeExistingOrderPayment({
        orderID: '7',
        ordersSlug: 'orders',
        paymentIntentID: 'pi_other_order',
        req,
        stripe,
        transactionsSlug: 'transactions',
      }),
    ).rejects.toThrow(/not created for order 7/)
  })

  it('refuses to mark an order paid from a payment that has not gone through', async () => {
    const order: StoredOrder = { amount: 2800, id: 7 }
    const { req, stripe } = makeScenario({
      intents: { pi_open: { status: 'requires_payment_method' } },
      order,
      transactions: [pendingAttempt(4, 'pi_open')],
    })

    await expect(
      finalizeExistingOrderPayment({
        orderID: '7',
        ordersSlug: 'orders',
        paymentIntentID: 'pi_open',
        req,
        stripe,
        transactionsSlug: 'transactions',
      }),
    ).rejects.toThrow('Payment not completed.')
    expect(order.stripePaymentIntentID).toBeUndefined()
  })

  it('keeps the first payment on the order and flags a second charge for a refund', async () => {
    const order: StoredOrder = {
      amount: 2800,
      id: 7,
      stripePaymentIntentID: 'pi_first',
      transactions: [1],
    }
    const transactions = [pendingAttempt(2, 'pi_second')]
    const { logger, req, stripe } = makeScenario({
      intents: { pi_second: { status: 'succeeded' } },
      order,
      transactions,
    })

    const result = await finalizeExistingOrderPayment({
      orderID: '7',
      ordersSlug: 'orders',
      paymentIntentID: 'pi_second',
      req,
      stripe,
      transactionsSlug: 'transactions',
    })

    expect(result.created).toBe(false)
    expect(order).toMatchObject({ stripePaymentIntentID: 'pi_first', transactions: [1] })
    // The extra charge stays traceable to the order it was made for.
    expect(transactions[0]).toMatchObject({ order: 7, status: 'succeeded' })
    expect(logger.error).toHaveBeenCalledWith(
      expect.objectContaining({
        msg: 'stripe.finalize.duplicate_order_payment',
        paymentIntentID: 'pi_second',
        settledByPaymentIntentID: 'pi_first',
      }),
    )
  })
})
