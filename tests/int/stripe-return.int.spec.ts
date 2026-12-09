import type { PayloadRequest } from 'payload'
import type Stripe from 'stripe'
import { describe, expect, it, vi } from 'vitest'

import { resolveStripeReturn } from '@/plugins/ecommerce/stripeReturn'

/**
 * A customer who paid on their bank's or wallet's own page and was sent back.
 * The cart checkout left a pending transaction behind; no order exists yet and
 * the page has nothing from the browser except Stripe's two return parameters.
 */
const makeReturnVisit = (intent: {
  guestEmail?: string
  metadata?: Record<string, string>
  status: string
}) => {
  // Payload hands back the order it wrote, including who it belongs to.
  const create = vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
    ...data,
    accessToken: 'order-token',
    id: 31,
  }))
  const find = vi.fn(async ({ collection }: { collection: string }) => ({
    docs:
      collection === 'transactions'
        ? [
            {
              cart: 8,
              ...(intent.guestEmail ? { customerEmail: intent.guestEmail } : { customer: 12 }),
              id: 15,
              items: [{ product: 5, quantity: 2 }],
              status: 'pending',
            },
          ]
        : [],
  }))
  const update = vi.fn(async () => ({}))
  const logger = { error: vi.fn(), info: vi.fn(), warn: vi.fn() }
  const retrieve = vi.fn(async (id: string) => ({
    amount: 1400,
    client_secret: 'pi_return_secret_abc',
    currency: 'usd',
    id,
    metadata: intent.metadata ?? { cartID: '8' },
    status: intent.status,
  }))

  return {
    create,
    req: { payload: { create, find, logger, update } } as unknown as PayloadRequest,
    stripe: { paymentIntents: { retrieve } } as unknown as Stripe,
  }
}

describe('coming back to the site after paying on a bank or wallet page', () => {
  it('creates the order from the payment itself and sends the customer to it', async () => {
    const { create, req, stripe } = makeReturnVisit({ status: 'succeeded' })

    const outcome = await resolveStripeReturn({
      clientSecret: 'pi_return_secret_abc',
      paymentIntentID: 'pi_return',
      req,
      stripe,
    })

    // The order belongs to account 12, so the page only sends that account to it.
    expect(outcome).toEqual({
      customerID: 12,
      href: '/orders/31?accessToken=order-token&justOrdered=1',
      kind: 'order',
      orderID: '31',
    })
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'orders',
        data: expect.objectContaining({
          amount: 1400,
          customer: 12,
          items: [{ product: 5, quantity: 2 }],
          stripePaymentIntentID: 'pi_return',
        }),
      }),
    )
  })

  it("gives a guest a link their order page will open: the order's email and its token", async () => {
    const { req, stripe } = makeReturnVisit({ guestEmail: 'jo@example.com', status: 'succeeded' })

    const outcome = await resolveStripeReturn({
      clientSecret: 'pi_return_secret_abc',
      paymentIntentID: 'pi_return',
      req,
      stripe,
    })

    expect(outcome).toEqual({
      href: '/orders/31?email=jo%40example.com&accessToken=order-token&justOrdered=1',
      kind: 'order',
      orderID: '31',
    })
  })

  it('shows nothing about a payment to a visitor who does not hold its client secret', async () => {
    const { create, req, stripe } = makeReturnVisit({ status: 'succeeded' })

    await expect(
      resolveStripeReturn({
        clientSecret: 'guessed',
        paymentIntentID: 'pi_return',
        req,
        stripe,
      }),
    ).resolves.toEqual({ kind: 'unknown' })
    expect(create).not.toHaveBeenCalled()
  })

  it('tells a failed payment apart from one the bank is still confirming', async () => {
    const declined = makeReturnVisit({ status: 'requires_payment_method' })
    const pending = makeReturnVisit({ metadata: { orderID: '7' }, status: 'processing' })
    const visit = { clientSecret: 'pi_return_secret_abc', paymentIntentID: 'pi_return' }

    await expect(
      resolveStripeReturn({ ...visit, req: declined.req, stripe: declined.stripe }),
    ).resolves.toEqual({ kind: 'failed', orderID: undefined })
    await expect(
      resolveStripeReturn({ ...visit, req: pending.req, stripe: pending.stripe }),
    ).resolves.toEqual({ kind: 'processing', orderID: '7' })
    expect(declined.create).not.toHaveBeenCalled()
  })
})
