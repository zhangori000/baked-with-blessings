// A small in-memory limiter for public endpoints that cost something each time they are
// called (an email, a text message).
//
// It lives in the memory of one running copy of the server. On Vercel a quiet site is
// usually served by one warm copy, so this stops a burst from one visitor or one script. It
// is not a guarantee: a new copy starts with empty counts, and several copies do not share
// them. A firewall rule in the Vercel dashboard is the real limit; this is the backstop.

const hits = new Map<string, number[]>()
const MAX_KEYS = 5000

/**
 * Counts one call for `key` and says whether it is within `limit` calls per `windowMs`.
 * A call that is turned away is not counted, so waiting always works.
 */
export const takeRateLimit = ({
  key,
  limit,
  now = Date.now(),
  windowMs,
}: {
  key: string
  limit: number
  now?: number
  windowMs: number
}): { ok: boolean; retryAfterSeconds: number } => {
  const recent = (hits.get(key) ?? []).filter((time) => now - time < windowMs)

  if (recent.length >= limit) {
    hits.set(key, recent)

    return { ok: false, retryAfterSeconds: Math.ceil((recent[0]! + windowMs - now) / 1000) }
  }

  // Oldest keys go first if a flood of different visitors fills the map.
  if (!hits.has(key) && hits.size >= MAX_KEYS) {
    hits.delete(hits.keys().next().value as string)
  }

  hits.set(key, [...recent, now])

  return { ok: true, retryAfterSeconds: 0 }
}

/** The address a request came from, as Vercel reports it. */
export const clientAddressOf = (request: Request) =>
  request.headers.get('x-real-ip')?.trim() ||
  request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
  'unknown'

export const resetRateLimitsForTests = () => hits.clear()
