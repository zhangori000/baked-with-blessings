import type { PayloadRequest } from 'payload'
import { ValidationError } from 'payload'
import type StripeType from 'stripe'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const stripeCalls = vi.hoisted(() => ({
  createPaymentIntent: vi.fn(),
  retrievePaymentIntent: vi.fn(),
}))

// The adapter builds its own Stripe client, so the client is replaced here.
// The plugin's webhook endpoint is not affected and still verifies signatures
// with the real library.
vi.mock('stripe', () => ({
  default: class FakeStripe {
    customers = {
      retrieve: vi.fn(async (id: string) => ({ id, metadata: {} })),
      update: vi.fn(async () => ({})),
    }
    paymentIntents = {
      create: stripeCalls.createPaymentIntent,
      retrieve: stripeCalls.retrievePaymentIntent,
    }
  },
}))

import {
  finalizeOrderFromPaymentIntent,
  idempotentStripeAdapter,
} from '@/plugins/ecommerce/idempotentStripeAdapter'

const WEBHOOK_SECRET = 'whsec_test_secret'

type Docs = Record<string, Record<string, unknown>[]>

/** Payload with a few rows in it. Writes change the rows the test holds. */
const makePayload = (
  docs: Docs,
  { failCartUpdate = false, failOrderCreate = false, loseOrderRace = false } = {},
) => {
  const create = vi.fn(async ({ collection }: { collection: string }) => {
    if (collection === 'orders' && failOrderCreate) {
      throw new Error('database unavailable')
    }

    // Another request saved the order for this payment a moment earlier. This is the error
    // Payload raises for the unique payment ID: a ValidationError, not the database's code.
    if (collection === 'orders' && loseOrderRace) {
      docs.orders = [{ accessToken: 'order-token', id: 31 }]

      throw new ValidationError({
        collection: 'orders',
        errors: [{ message: 'Value must be unique', path: 'stripePaymentIntentID' }],
      })
    }

    return { accessToken: 'order-token', id: 31 }
  })
  const find = vi.fn(async ({ collection }: { collection: string }) => ({
    docs: docs[collection] ?? [],
  }))
  const findByID = vi.fn(
    async ({ collection, id }: { collection: string; id: number }) =>
      (docs[collection] ?? []).find((doc) => doc.id === id) ?? null,
  )
  const update = vi.fn(
    async ({
      collection,
      data,
      id,
    }: {
      collection: string
      data: Record<string, unknown>
      id?: number
    }) => {
      if (collection === 'carts' && failCartUpdate) {
        throw new Error('Biscoff is catering-only during the current cookie rotation.')
      }

      return Object.assign((docs[collection] ?? []).find((doc) => doc.id === id) ?? {}, data)
    },
  )

  return {
    create,
    payload: {
      create,
      find,
      findByID,
      findGlobal: vi.fn(async () => ({ paymentCollectionMode: 'payNow' })),
      logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn() },
      sendEmail: vi.fn(async () => ({})),
      update,
    },
  }
}

const succeededIntent = (id: string) => ({
  amount: 1400,
  client_secret: `${id}_secret`,
  currency: 'usd',
  customer: 'cus_1',
  id,
  metadata: { cartID: '8' },
  object: 'payment_intent',
  status: 'succeeded',
})

const pendingCheckout = (): Docs => ({
  carts: [{ id: 8, purchasedAt: null }],
  customers: [{ email: 'jo@example.com', id: 12, stripeCustomerID: 'cus_1' }],
  transactions: [
    {
      cart: 8,
      customer: 12,
      id: 15,
      items: [{ product: 5, quantity: 2 }],
      status: 'pending',
      stripe: { paymentIntentID: 'pi_paid' },
    },
  ],
})

const checkoutData = {
  cart: { id: 8, items: [{ product: 5, quantity: 2 }], subtotal: 1400 },
  currency: 'USD',
  customerEmail: 'jo@example.com',
} as never

const adapter = idempotentStripeAdapter({
  publishableKey: 'pk_test_x',
  secretKey: 'sk_test_x',
  webhookSecret: WEBHOOK_SECRET,
})

const deliverWebhook = async (payload: unknown, paymentIntent: Record<string, unknown>) => {
  const { default: RealStripe } = await vi.importActual<{ default: typeof StripeType }>('stripe')
  const body = JSON.stringify({
    data: { object: paymentIntent },
    id: 'evt_1',
    object: 'event',
    type: 'payment_intent.succeeded',
  })
  const signature = new RealStripe('sk_test_x').webhooks.generateTestHeaderString({
    payload: body,
    secret: WEBHOOK_SECRET,
  })
  const webhook = adapter.endpoints?.find((endpoint) => endpoint.path === '/webhooks')

  return webhook!.handler({
    headers: new Headers({ 'stripe-signature': signature }),
    payload,
    text: async () => body,
  } as unknown as PayloadRequest)
}

describe('recording a card payment as an order', () => {
  beforeEach(() => {
    stripeCalls.createPaymentIntent.mockReset()
    stripeCalls.retrievePaymentIntent.mockReset()
  })

  it('accepts a webhook for a payment that never went through this site', async () => {
    // A card taken at the market stand lands on the same Stripe account.
    const { create, payload } = makePayload({})

    const response = await deliverWebhook(payload, succeededIntent('pi_market_stand'))

    expect(response.status).toBe(200)
    expect(create).not.toHaveBeenCalled()
  })

  it('tells the owner once a pay-at-pickup order has been paid online', async () => {
    vi.stubEnv('ORDER_NOTIFICATION_TO', 'owner@example.test')
    const docs: Docs = {
      orders: [{ amount: 1400, customerName: 'Jordan Rivera', id: 7 }],
      transactions: [{ id: 15, status: 'pending', stripe: { paymentIntentID: 'pi_later' } }],
    }
    const { payload } = makePayload(docs)

    const response = await deliverWebhook(payload, {
      ...succeededIntent('pi_later'),
      metadata: { orderID: '7' },
    })

    expect(response.status).toBe(200)
    expect(docs.orders[0]).toMatchObject({ stripePaymentIntentID: 'pi_later' })
    expect(payload.sendEmail).toHaveBeenCalledTimes(1)
    expect(payload.sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: expect.stringContaining('order #7 · $14.00 · now paid online'),
        to: expect.arrayContaining(['owner@example.test']),
      }),
    )
    vi.unstubAllEnvs()
  })

  it('still fails the webhook when a site payment could not be saved, so Stripe retries', async () => {
    const { payload } = makePayload(pendingCheckout(), { failOrderCreate: true })

    await expect(deliverWebhook(payload, succeededIntent('pi_paid'))).rejects.toThrow(
      'database unavailable',
    )
  })

  it('accepts the webhook when the browser saved the same order a moment earlier', async () => {
    const { payload } = makePayload(pendingCheckout(), { loseOrderRace: true })

    const response = await deliverWebhook(payload, succeededIntent('pi_paid'))

    expect(response.status).toBe(200)
  })

  it('closes the cart and the transaction when an earlier run stopped after writing the order', async () => {
    const docs: Docs = { ...pendingCheckout(), orders: [{ accessToken: 'order-token', id: 31 }] }
    const { create, payload } = makePayload(docs)

    const result = await finalizeOrderFromPaymentIntent({
      cartsSlug: 'carts',
      ordersSlug: 'orders',
      paymentIntentID: 'pi_paid',
      req: { payload } as unknown as PayloadRequest,
      stripe: {} as StripeType,
      transactionsSlug: 'transactions',
    })

    expect(result).toMatchObject({ created: false, order: { id: 31 } })
    expect(create).not.toHaveBeenCalled()
    expect(docs.carts[0]).toMatchObject({ purchasedAt: expect.any(String) })
    expect(docs.transactions[0]).toMatchObject({ order: 31, status: 'succeeded' })
  })

  it('reports the saved order even when its cart can no longer be closed', async () => {
    const docs: Docs = { ...pendingCheckout(), orders: [{ accessToken: 'order-token', id: 31 }] }
    const { payload } = makePayload(docs, { failCartUpdate: true })

    const result = await finalizeOrderFromPaymentIntent({
      cartsSlug: 'carts',
      ordersSlug: 'orders',
      paymentIntentID: 'pi_paid',
      req: { payload } as unknown as PayloadRequest,
      stripe: {} as StripeType,
      transactionsSlug: 'transactions',
    })

    expect(result).toMatchObject({ created: false, order: { id: 31 } })
  })

  it('saves the order instead of starting a second charge when the cart was already paid', async () => {
    // The charge went through but the browser never got to confirm the order.
    const docs = pendingCheckout()
    const { create, payload } = makePayload(docs)
    stripeCalls.retrievePaymentIntent.mockResolvedValue(succeededIntent('pi_paid'))

    const response = await adapter.initiatePayment({
      customersSlug: 'customers',
      data: checkoutData,
      req: { payload, user: { collection: 'customers', id: 12 } } as unknown as PayloadRequest,
      transactionsSlug: 'transactions',
    })

    expect(response).toMatchObject({ accessToken: 'order-token', alreadyPaid: true, orderID: 31 })
    expect(stripeCalls.createPaymentIntent).not.toHaveBeenCalled()
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'orders',
        data: expect.objectContaining({ amount: 1400, stripePaymentIntentID: 'pi_paid' }),
      }),
    )
    expect(docs.transactions[0]).toMatchObject({ order: 31, status: 'succeeded' })
  })

  it('tells the customer why when online payment is switched off', async () => {
    const { payload } = makePayload(pendingCheckout())
    payload.findGlobal.mockResolvedValue({ paymentCollectionMode: 'payAtPickup' })

    const response = await adapter.initiatePayment({
      customersSlug: 'customers',
      data: checkoutData,
      req: { payload, user: { collection: 'customers', id: 12 } } as unknown as PayloadRequest,
      transactionsSlug: 'transactions',
    })

    expect(response.error).toMatch(/Online payment is turned off right now/)
    expect(stripeCalls.createPaymentIntent).not.toHaveBeenCalled()
  })
})
