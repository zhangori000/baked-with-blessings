import { describe, expect, it } from 'vitest'

import { buildHeaderNavigation } from '@/components/Header/constants'
import { cookieCatalog } from '@/endpoints/seed/cookie-catalog'
import { buildPosterData } from '@/endpoints/seed/cookie-products'
import { buildHolidayAnnouncement } from '@/features/holiday/holidayAnnouncement'
import {
  formatHolidayPickup,
  getHolidayNotice,
  getHolidayNoticeForLineup,
  holidaySpecial,
} from '@/features/holiday/holidaySpecial'

// Noon Central on each day, so the checks do not sit on a midnight edge.
const beforeFirstDeadline = new Date('2026-12-09T18:00:00.000Z')
const lastHourOfFirstDeadline = new Date('2026-12-14T05:30:00.000Z') // Sun Dec 13, 11:30 pm Central
const betweenDeadlines = new Date('2026-12-15T18:00:00.000Z')
const lastHourOfTheRun = new Date('2026-12-21T05:30:00.000Z') // Sun Dec 20, 11:30 pm Central
const afterTheRun = new Date('2026-12-21T06:30:00.000Z') // Mon Dec 21, 12:30 am Central

const holidaySlugs = holidaySpecial.flavors.map((flavor) => flavor.slug)

describe('holiday specials: dates', () => {
  it('points at the Dec 13 deadline until the end of Sunday, Dec 13 (Central)', () => {
    expect(getHolidayNotice(beforeFirstDeadline)?.deadline).toBe(
      'Order by Sun, Dec 13 for pickup Wed, Dec 16',
    )
    expect(getHolidayNotice(lastHourOfFirstDeadline)?.deadlineShort).toBe('Order by Sun, Dec 13')
  })

  it('moves on to the Dec 20 deadline once Dec 13 has passed', () => {
    const notice = getHolidayNotice(betweenDeadlines)

    expect(notice?.deadline).toBe('Order by Sun, Dec 20 for pickup Wed, Dec 23')
    expect(notice?.pickupLines).toEqual([
      'Wed, Dec 23, Plymouth area. Order by Sun, Dec 20 (last pickup before Christmas).',
    ])
    expect(getHolidayNotice(lastHourOfTheRun)).not.toBeNull()
  })

  it('removes itself after Sunday, Dec 20', () => {
    expect(getHolidayNotice(afterTheRun)).toBeNull()
    expect(getHolidayNoticeForLineup(holidaySlugs, afterTheRun)).toBeNull()
  })

  it('only labels a page whose flavors are the holiday four', () => {
    expect(getHolidayNoticeForLineup(holidaySlugs, beforeFirstDeadline)).not.toBeNull()
    expect(
      getHolidayNoticeForLineup(['biscoff', 'smores', 'hot-chocolate'], beforeFirstDeadline),
    ).toBeNull()
  })
})

describe('holiday specials: the market pickup place', () => {
  const [marketPickup] = holidaySpecial.pickups

  it('reads correctly while the market has no name yet', () => {
    expect(formatHolidayPickup({ ...marketPickup, place: '' })).toBe(
      'Wed, Dec 16, 3 to 7 pm, market pickup',
    )
  })

  it('names the market once the owner fills it in', () => {
    expect(formatHolidayPickup({ ...marketPickup, place: 'the Example Market' })).toBe(
      'Wed, Dec 16, 3 to 7 pm at the Example Market',
    )
  })

  it('never shows a bracketed placeholder to customers', () => {
    const everything = [
      buildHolidayAnnouncement().message,
      ...(getHolidayNotice(beforeFirstDeadline)?.pickupLines ?? []),
    ].join('\n')

    expect(everything).not.toMatch(/[[\]]/)
  })
})

describe('holiday specials: header navigation', () => {
  const specialsItem = (now: Date) =>
    buildHeaderNavigation([], undefined, now).find((item) => item.id === 'cookies-of-the-month')

  it('renames Specials of the Week and adds the last order day as a small note', () => {
    const item = specialsItem(beforeFirstDeadline)

    expect(item?.label).toBe('Holiday Specials')
    expect(item?.note).toBe('till Dec 20')
    expect(item?.panel.eyebrow).toBe('Available till Dec 20')
    expect(item?.href).toBe('/rotations')
  })

  it('goes back to Specials of the Week after the run', () => {
    const item = specialsItem(afterTheRun)

    expect(item?.label).toBe('Specials of the Week')
    expect(item?.note).toBeUndefined()
  })
})

describe('holiday specials: catalog and announcement', () => {
  it('adds the four flavors with the baker’s ingredient lists', () => {
    for (const slug of holidaySlugs) {
      const spec = cookieCatalog.find((cookie) => cookie.slug === slug)

      expect(spec, slug).toBeDefined()
      expect(spec?.sourceFilename).toBe(`cookie-singular-${slug}.png`)
      expect(spec?.ingredients?.length, slug).toBeGreaterThan(0)
    }
  })

  it('prints the ingredient list on the info card, between the summary and the allergens', () => {
    const hotChocolate = cookieCatalog.find((cookie) => cookie.slug === 'hot-chocolate')!
    const paragraphs = buildPosterData(hotChocolate).receiptBody.root.children.map((paragraph) =>
      paragraph.children.map((node) => node.text).join(''),
    )

    expect(paragraphs).toEqual([
      'Chocolate cookie, melted chocolate, toasted marshmallow.',
      'Ingredients: flour, sugar, butter, eggs, hot cocoa mix, cocoa powder, marshmallows, milk chocolate.',
      'Marshmallow may contain gelatin. Contains wheat, eggs, milk, and soy. Baked in a shared kitchen with peanuts and tree nuts.',
    ])
  })

  it('leaves the older S’mores cookie as it was', () => {
    const smores = cookieCatalog.find((cookie) => cookie.slug === 'smores')

    expect(smores?.title).toBe("S'mores")
    expect(smores?.ingredients).toBeUndefined()
    expect(buildPosterData(smores!).receiptBody.root.children).toHaveLength(2)
  })

  it('writes the announcement from the same flavors, prices and dates', () => {
    const note = buildHolidayAnnouncement()

    expect(note.title).toBe('Holiday specials, until December 20')
    expect(note.message.slice(0, 72)).toContain('until Sunday, December 20')
    for (const flavor of holidaySpecial.flavors) {
      expect(note.message).toContain(flavor.title)
    }
    expect(note.message).toContain('Large Box of 4 (~140g each): $18')
    expect(note.message).toContain('Mini Box of 4: $8')
    expect(note.message).toContain('Want all one flavor instead? Just ask!')
    // Built from the config, so filling in the market's name does not break this.
    expect(note.message).toContain(
      `${formatHolidayPickup(holidaySpecial.pickups[0])}. Order by Sun, Dec 13.`,
    )
    expect(note.message).toContain(
      'Wed, Dec 23, Plymouth area. Order by Sun, Dec 20. This is the last pickup before Christmas!',
    )
  })
})
