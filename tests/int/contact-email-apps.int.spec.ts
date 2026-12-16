import { describe, expect, it } from 'vitest'

import { emailLinksFor } from '@/app/(app)/contact/emailApps'

const iPhone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15'
const android = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Chrome/143.0.0.0 Mobile'
const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'
const address = 'bakedwithblessings@gmail.com'

describe('contact email apps', () => {
  it('opens the mail websites on a computer', () => {
    const links = emailLinksFor({ maxTouchPoints: 0, userAgent: mac })

    expect(links.opensWebsite).toBe(true)
    expect(new URL(links.gmail).searchParams.get('to')).toBe(address)
    expect(new URL(links.outlook).searchParams.get('to')).toBe(address)
  })

  it('opens the apps on phones and iPads, already addressed to the bakery', () => {
    const iosLinks = emailLinksFor({ maxTouchPoints: 5, userAgent: iPhone })
    const androidLinks = emailLinksFor({ maxTouchPoints: 5, userAgent: android })

    expect(emailLinksFor({ maxTouchPoints: 5, userAgent: mac })).toEqual(iosLinks)
    expect(iosLinks.gmail).toMatch(/^googlegmail:/)
    expect(androidLinks.gmail).toMatch(/^intent:.*package=com\.google\.android\.gm;end$/)
    for (const { gmail, opensWebsite, outlook } of [iosLinks, androidLinks]) {
      expect(opensWebsite).toBe(false)
      expect(gmail).toContain(address)
      expect(outlook).toContain(address)
    }
  })
})
