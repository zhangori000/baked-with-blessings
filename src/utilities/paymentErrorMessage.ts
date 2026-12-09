const GENERIC_SERVER_MESSAGES = new Set(['Error confirming order.', 'Error initiating payment.'])

const readString = (value: unknown) => (typeof value === 'string' ? value.trim() : '')

/**
 * Turns an error from the ecommerce payment hooks into a sentence a customer
 * can read. Those hooks throw the raw response body when a request fails, so
 * the message is often JSON like `{"message":"Error initiating payment."}`, or
 * an HTML error page. Anything that says nothing useful becomes `fallback`.
 */
export const readPaymentErrorMessage = (error: unknown, fallback: string): string => {
  const raw = readString(error instanceof Error ? error.message : error)

  if (!raw || raw.startsWith('<')) {
    return fallback
  }

  let message = raw

  if (raw.startsWith('{')) {
    try {
      const body = JSON.parse(raw) as {
        error?: unknown
        errors?: { message?: unknown }[]
        message?: unknown
      }

      message =
        readString(body.message) || readString(body.error) || readString(body.errors?.[0]?.message)
    } catch {
      message = ''
    }
  }

  return !message || GENERIC_SERVER_MESSAGES.has(message) ? fallback : message
}
