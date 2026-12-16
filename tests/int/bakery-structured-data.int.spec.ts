import { existsSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

import { buildBakeryStructuredData } from '@/utilities/bakeryStructuredData'

describe("the bakery's details for search engines", () => {
  const site = 'https://bakedwithblessings.com'
  const bakery = buildBakeryStructuredData(site)

  it('describes one business at the front page, whichever page prints it', () => {
    expect(bakery).toMatchObject({
      '@id': `${site}/#bakery`,
      '@type': 'Bakery',
      menu: `${site}/menu`,
      url: `${site}/`,
    })
  })

  // A home kitchen: the town is public, the street is not. And nothing the bakery does not
  // publish, or that a search engine would treat as the business rating itself.
  it('gives the town but no street address, phone, hours, prices or star rating', () => {
    expect(Object.keys(bakery.address).sort()).toEqual([
      '@type',
      'addressCountry',
      'addressLocality',
      'addressRegion',
    ])

    for (const key of [
      'aggregateRating',
      'geo',
      'openingHours',
      'openingHoursSpecification',
      'priceRange',
      'review',
      'telephone',
    ]) {
      expect(bakery).not.toHaveProperty(key)
    }
  })

  it('points its logo and pictures at files that exist', () => {
    for (const url of [bakery.logo, ...bakery.image]) {
      expect(url.startsWith(`${site}/`)).toBe(true)
      expect(existsSync(path.resolve(process.cwd(), `public${new URL(url).pathname}`))).toBe(true)
    }
  })
})
