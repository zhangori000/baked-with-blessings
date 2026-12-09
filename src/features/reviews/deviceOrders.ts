/**
 * Guest orders placed on this device, so the review sheet can offer them as one-tap choices.
 *
 * What is kept is each order's private link code (its `accessToken`), the same value already in
 * the guest's own order URL and browser history. Nothing else about the order is stored; the
 * server looks the orders up again from the codes each time. Browser only.
 */

const STORAGE_KEY = 'baked-with-blessings-device-orders'
const MAX_ORDERS = 10
const TOKEN_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const isDeviceOrderToken = (value: unknown): value is string =>
  typeof value === 'string' && TOKEN_PATTERN.test(value)

export function readDeviceOrderTokens(): string[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter(isDeviceOrderToken).slice(0, MAX_ORDERS) : []
  } catch {
    return []
  }
}

const write = (tokens: string[]) => {
  try {
    if (tokens.length) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tokens.slice(0, MAX_ORDERS)))
    } else {
      window.localStorage.removeItem(STORAGE_KEY)
    }
  } catch {
    // Private mode or storage full: the sheet simply offers no device orders.
  }
}

/** Newest first. */
export function rememberDeviceOrder(token: string) {
  if (!isDeviceOrderToken(token)) return
  write([token, ...readDeviceOrderTokens().filter((saved) => saved !== token)])
}

/** Drops codes the server no longer accepts (cancelled, already reviewed, or unknown). */
export function forgetDeviceOrders(tokens: string[]) {
  if (!tokens.length) return
  const drop = new Set(tokens)
  write(readDeviceOrderTokens().filter((saved) => !drop.has(saved)))
}
