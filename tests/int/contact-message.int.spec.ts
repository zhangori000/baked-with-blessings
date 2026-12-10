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
import { resetRateLimitsForTests } from '@/utilities/rateLimit'

const submit = (address = '203.0.113.7') =>
  POST(
    new Request('https://example.test/api/contact', {
      body: JSON.stringify({ email: 'guest@example.com', message: 'Do you cater?', name: 'Guest' }),
      headers: { 'x-real-ip': address },
      method: 'POST',
    }),
  )

describe('a message sent through the contact form', () => {
  afterEach(() => {
    site.logger.error.mockReset()
    site.sendEmail.mockReset()
    resetRateLimitsForTests()
  })

  it('turns away a fifth message in ten minutes from one address, and sends nothing for it', async () => {
    site.sendEmail.mockResolvedValue({ id: 'email_1' })

    for (let sent = 0; sent < 4; sent += 1) {
      expect((await submit()).status).toBe(200)
    }

    const fifth = await submit()

    expect(fifth.status).toBe(429)
    expect(Number(fifth.headers.get('Retry-After'))).toBeGreaterThan(0)
    expect(site.sendEmail).toHaveBeenCalledTimes(4)
    // Someone else can still write in.
    expect((await submit('198.51.100.9')).status).toBe(200)
  })

  it('stops at twenty messages an hour however many addresses they come from', async () => {
    site.sendEmail.mockResolvedValue({ id: 'email_1' })

    for (let sender = 0; sender < 20; sender += 1) {
      expect((await submit(`198.51.100.${sender}`)).status).toBe(200)
    }

    expect((await submit('198.51.100.200')).status).toBe(429)
    expect(site.sendEmail).toHaveBeenCalledTimes(20)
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
