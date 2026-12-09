import { beforeEach, describe, expect, it, vi } from 'vitest'

type Row = Record<string, unknown> & { stripe?: { paymentIntentID?: string } }

const world = vi.hoisted(() => ({
  createPaymentIntent: vi.fn(),
  retrievePaymentIntent: vi.fn(),
  transactions: [] as Row[],
}))

const payload = {
  create: vi.fn(async ({ data }: { data: Row }) => {
    world.transactions.push(data)

    return data
  }),
  find: vi.fn(async ({ where }: { where: Record<string, { equals?: string }> }) => {
    const paymentIntentID = where['stripe.paymentIntentID']?.equals

    return {
      docs: paymentIntentID
        ? world.transactions.filter((row) => row.stripe?.paymentIntentID === paymentIntentID)
        : [...world.transactions],
    }
  }),
  findByID: vi.fn(async () => ({
    amount: 2800,
    currency: 'USD',
    customer: 3,
    id: 7,
    items: [],
    manualPaymentMethod: 'in_person',
    status: 'processing',
  })),
  logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn() },
  update: vi.fn(),
}

vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('payload', async (importOriginal) => ({
  ...(await importOriginal<typeof import('payload')>()),
  createLocalReq: async () => ({ payload }),
  getPayload: async () => payload,
}))
vi.mock('@/utilities/getAuthenticatedCustomer', () => ({
  getAuthenticatedCustomer: async () => ({ id: 3 }),
}))
vi.mock('@/utilities/storeSettings', () => ({ isPayNowAllowed: async () => true }))
vi.mock('@/utilities/stripeServer', () => ({
  getStripeServerClient: () => ({
    paymentIntents: {
      create: world.createPaymentIntent,
      retrieve: world.retrievePaymentIntent,
    },
  }),
}))

import { POST } from '@/app/(app)/api/payments/order/[id]/pay/route'

const payNow = () =>
  POST(new Request('http://localhost/api/payments/order/7/pay', { method: 'POST' }), {
    params: Promise.resolve({ id: '7' }),
  })

describe('pressing "Pay now" on a pay-at-pickup order', () => {
  beforeEach(() => {
    world.transactions.length = 0
    world.createPaymentIntent.mockReset()
    world.retrievePaymentIntent.mockReset()
    payload.create.mockClear()
  })

  it('gives two requests that land together one payment, not two', async () => {
    // Stripe returns the same PaymentIntent for the same idempotency key.
    world.createPaymentIntent.mockImplementation(
      async (_params: unknown, options: { idempotencyKey: string }) => ({
        client_secret: `${options.idempotencyKey}_secret`,
        id: `pi_for_${options.idempotencyKey}`,
      }),
    )
    const first = await payNow()

    // The second request had already read "no attempt yet" when the first wrote its row.
    payload.find.mockResolvedValueOnce({ docs: [] })

    const second = await payNow()
    const [firstBody, secondBody] = await Promise.all([first.json(), second.json()])

    expect(first.status).toBe(200)
    expect(second.status).toBe(200)
    expect(secondBody.paymentIntentID).toBe(firstBody.paymentIntentID)
    expect(world.transactions).toHaveLength(1)
  })

  it('does not start a charge while an earlier attempt cannot be checked with Stripe', async () => {
    world.transactions.push({ id: 4, order: 7, stripe: { paymentIntentID: 'pi_maybe_paid' } })
    world.retrievePaymentIntent.mockRejectedValue(new Error('connection to Stripe failed'))

    const response = await payNow()

    expect(response.status).toBe(503)
    expect(world.createPaymentIntent).not.toHaveBeenCalled()
  })
})
