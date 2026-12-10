import { beforeEach, describe, expect, it } from 'vitest'

import { clientAddressOf, resetRateLimitsForTests, takeRateLimit } from '@/utilities/rateLimit'

describe('the in-memory rate limit', () => {
  beforeEach(() => resetRateLimitsForTests())

  it('lets calls through again once the window has passed', () => {
    const call = (now: number) => takeRateLimit({ key: 'k', limit: 2, now, windowMs: 1000 })

    expect(call(0).ok).toBe(true)
    expect(call(100).ok).toBe(true)
    expect(call(200)).toEqual({ ok: false, retryAfterSeconds: 1 })
    // A refused call is not counted, so the first call ageing out frees a place.
    expect(call(1001).ok).toBe(true)
    expect(call(1002).ok).toBe(false)
  })

  it('reads the address Vercel reports, not one a caller can append', () => {
    const request = new Request('https://example.test', {
      headers: { 'x-forwarded-for': '203.0.113.7, 10.0.0.1', 'x-real-ip': '203.0.113.7' },
    })

    expect(clientAddressOf(request)).toBe('203.0.113.7')
    expect(clientAddressOf(new Request('https://example.test'))).toBe('unknown')
  })
})
