import type { Payload } from 'payload'

import { decorateEmailEnvelope } from '@/utilities/email/decorateEmailEnvelope'

type Envelope = Parameters<Payload['sendEmail']>[0] & { subject: string }

/** How long one send may take before it is given up on. The provider's client sets no limit of its own. */
const SEND_TIMEOUT_MS = 8000
const RETRY_DELAY_MS = 800

/** The mailer is not set up, so "sending" would only write a line to the server log. */
export class EmailNotConfiguredError extends Error {}

/** The provider did not answer in time. The email may or may not have gone out. */
export class EmailTimeoutError extends Error {}

const isProductionDeployment = () => process.env.VERCEL_ENV?.trim().toLowerCase() === 'production'

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Worth one more try: the provider was busy or could not be reached. A request
 * it refused (a bad address, an unverified domain) and a used-up daily or
 * monthly quota fail the same way the second time, and a timed-out send may
 * already be on its way, so none of those are sent again.
 */
const isWorthRetrying = (error: unknown) => {
  if (error instanceof EmailNotConfiguredError || error instanceof EmailTimeoutError) {
    return false
  }

  const status = (error as { status?: unknown } | null)?.status

  if (typeof status !== 'number') {
    return true
  }

  if (status === 429) {
    return /rate_limit/i.test(error instanceof Error ? error.message : '')
  }

  return status >= 500
}

const sendOnce = async (payload: Payload, envelope: Envelope) => {
  let timer: ReturnType<typeof setTimeout> | undefined

  try {
    return await Promise.race([
      payload.sendEmail(envelope),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () =>
            reject(new EmailTimeoutError(`Email was not accepted within ${SEND_TIMEOUT_MS}ms.`)),
          SEND_TIMEOUT_MS,
        )
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Sends one of the bakery's own emails (order alerts, receipts, contact
 * messages) and throws unless the provider accepted it, so a caller can tell
 * "sent" from "not sent" and record or log it.
 *
 * - Tags mail from local and preview builds, as decorateEmailEnvelope does.
 * - Tries once more after a short pause when the provider was busy or
 *   unreachable. An order alert is too important to lose to one bad second.
 * - Gives up on a send that hangs, so email can never hold an order open.
 * - In production, refuses to pretend when no mail provider is configured.
 *   Payload's fallback logs the message and reports success, which would mark
 *   an alert as sent that nobody received.
 */
export const sendBakeryEmail = async (payload: Payload, envelope: Envelope) => {
  if (isProductionDeployment() && payload.email?.name === 'console') {
    throw new EmailNotConfiguredError(
      'No mail provider is configured (RESEND_API_KEY and RESEND_FROM_EMAIL), so this email was not sent.',
    )
  }

  const decorated = decorateEmailEnvelope(envelope)

  try {
    return await sendOnce(payload, decorated)
  } catch (error) {
    if (!isWorthRetrying(error)) {
      throw error
    }

    payload.logger.warn({ err: error, msg: 'email.send.retrying', subject: decorated.subject })
    await wait(RETRY_DELAY_MS)

    return sendOnce(payload, decorated)
  }
}
