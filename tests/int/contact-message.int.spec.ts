import { afterEach, describe, expect, it, vi } from 'vitest'

const site = vi.hoisted(() => ({
  logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn() },
  sendEmail: vi.fn(),
}))

vi.mock('@/payload.config', () => ({ default: {} }))
vi.mock('payload', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getPayload: async () => ({ logger: site.logger, sendEmail: site.sendEmail }),
}))

import { POST } from '@/app/(app)/api/contact/route'
import { BAKERY_INBOX } from '@/utilities/email/contactChannels'

const submit = () =>
  POST(
    new Request('https://example.test/api/contact', {
      body: JSON.stringify({ email: 'guest@example.com', message: 'Do you cater?', name: 'Guest' }),
      method: 'POST',
    }),
  )

describe('a message sent through the contact form', () => {
  afterEach(() => {
    site.logger.error.mockReset()
    site.sendEmail.mockReset()
  })

  it('reaches every owner inbox', async () => {
    site.sendEmail.mockResolvedValue({ id: 'email_1' })

    const response = await submit()

    expect(response.status).toBe(200)
    expect(site.sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        replyTo: 'guest@example.com',
        to: expect.arrayContaining([BAKERY_INBOX]),
      }),
    )
  })

  it('tells the visitor how to reach the bakery when the email cannot be sent, and leaves a trace', async () => {
    // The message is stored nowhere else, so a silent failure loses it.
    site.sendEmail.mockRejectedValue(
      Object.assign(new Error('Error sending email: 429 daily_quota_exceeded - quota reached'), {
        status: 429,
      }),
    )

    const response = await submit()
    const body = (await response.json()) as { error: string; success: boolean }

    expect(response.status).toBe(502)
    expect(body.error).toContain(BAKERY_INBOX)
    expect(body.error).not.toMatch(/quota|429/)
    expect(site.logger.error).toHaveBeenCalledWith(
      expect.objectContaining({ msg: 'contact.message_not_sent' }),
    )
  })
})
