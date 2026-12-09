import type { Payload } from 'payload'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { EmailNotConfiguredError, sendBakeryEmail } from '@/utilities/email/sendBakeryEmail'
import { sendOwnerOrderNotificationAfterChange } from '@/utilities/email/sendOwnerOrderNotification'

const providerError = (status: number, name: string) =>
  Object.assign(new Error(`Error sending email: ${status} ${name} - provider said no`), { status })

const makePayload = (sendEmail: ReturnType<typeof vi.fn>, adapterName = 'resend-rest') => {
  const logger = { error: vi.fn(), info: vi.fn(), warn: vi.fn() }

  return {
    logger,
    payload: { email: { name: adapterName }, logger, sendEmail } as unknown as Payload,
  }
}

const envelope = { subject: 'Baked with Blessings order #7', text: 'hi', to: ['a@example.com'] }

/** Runs a send to its end, letting the pause before a retry and the hang limit elapse. */
const settle = async (send: Promise<unknown>) => {
  const outcome = send.then(
    (value) => ({ value }),
    (error: unknown) => ({ error }),
  )
  await vi.runAllTimersAsync()

  return outcome
}

describe('sending the bakery its own emails', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
  })

  it('tries once more when the provider was busy, so one bad second does not lose an order alert', async () => {
    const sendEmail = vi
      .fn()
      .mockRejectedValueOnce(providerError(429, 'rate_limit_exceeded'))
      .mockResolvedValueOnce({ id: 'email_1' })
    const { payload } = makePayload(sendEmail)

    await expect(settle(sendBakeryEmail(payload, envelope))).resolves.toEqual({
      value: { id: 'email_1' },
    })
    expect(sendEmail).toHaveBeenCalledTimes(2)
  })

  it.each([
    ['a request the provider refused', providerError(422, 'validation_error')],
    ['a used-up daily quota', providerError(429, 'daily_quota_exceeded')],
  ])('reports %s as not sent, without sending it again', async (_case, error) => {
    const sendEmail = vi.fn().mockRejectedValue(error)
    const { payload } = makePayload(sendEmail)

    await expect(settle(sendBakeryEmail(payload, envelope))).resolves.toEqual({ error })
    expect(sendEmail).toHaveBeenCalledTimes(1)
  })

  it('gives up on a send that never answers instead of waiting on it forever', async () => {
    const sendEmail = vi.fn(() => new Promise(() => {}))
    const { payload } = makePayload(sendEmail)

    const outcome = await settle(sendBakeryEmail(payload, envelope))

    expect(outcome).toMatchObject({ error: { message: expect.stringMatching(/not accepted/) } })
    // It may still arrive, so it is not sent a second time.
    expect(sendEmail).toHaveBeenCalledTimes(1)
  })

  it('refuses to count an email as sent in production when no mail provider is set up', async () => {
    // Payload's fallback writes the email to the log and reports success.
    const sendEmail = vi.fn().mockResolvedValue(undefined)
    const { payload } = makePayload(sendEmail, 'console')

    vi.stubEnv('VERCEL_ENV', 'production')
    const inProduction = await settle(sendBakeryEmail(payload, envelope))
    expect(inProduction).toMatchObject({ error: expect.any(EmailNotConfiguredError) })
    expect(sendEmail).not.toHaveBeenCalled()

    vi.stubEnv('VERCEL_ENV', '')
    await settle(sendBakeryEmail(payload, envelope))
    expect(sendEmail).toHaveBeenCalledTimes(1)
  })
})

describe('the new-order alert to the owners', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubEnv('ORDER_NOTIFICATION_TO', 'owner@example.test')
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
  })

  const createOrder = async (sendEmail: ReturnType<typeof vi.fn>) => {
    const order = { amount: 1400, id: 7, manualPaymentMethod: 'in_person', status: 'processing' }
    const update = vi.fn(async () => order)
    const { logger, payload } = makePayload(sendEmail)
    Object.assign(payload, { findByID: vi.fn(async () => order), update })

    await settle(
      sendOwnerOrderNotificationAfterChange({
        context: {},
        doc: order,
        operation: 'create',
        req: { payload },
      } as never) as Promise<unknown>,
    )

    return { logger, update }
  }

  it('is recorded as sent only when the provider accepted it', async () => {
    const sent = await createOrder(vi.fn().mockResolvedValue({ id: 'email_1' }))
    expect(sent.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { ownerNotificationSentAt: expect.any(String) }, id: 7 }),
    )

    const refused = await createOrder(
      vi.fn().mockRejectedValue(providerError(422, 'validation_error')),
    )
    // Left empty, which is what the admin reads to say the alert did not go out.
    expect(refused.update).not.toHaveBeenCalled()
    expect(refused.logger.error).toHaveBeenCalled()
  })
})
