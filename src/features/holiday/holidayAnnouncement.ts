import { cookieCatalog } from '@/endpoints/seed/cookie-catalog'

import { formatHolidayPickup, holidaySpecial } from './holidaySpecial'

/**
 * The holiday note for the Announcements inbox ("From the baker"), built from
 * the same dates, flavors and prices the rest of the site shows.
 *
 * `scripts/sync-holiday-announcement.ts` finds the note by this title, so keep
 * the title as it is once the note has been posted.
 */
export const HOLIDAY_ANNOUNCEMENT_TITLE = 'Holiday specials, until December 20'

/** The day the note was written. It sorts the note to the top of Updates. */
const HOLIDAY_ANNOUNCEMENT_POSTED_ON = '2026-12-09T12:00:00.000Z'

const formatDollars = (cents: number) =>
  cents % 100 === 0 ? `$${cents / 100}` : `$${(cents / 100).toFixed(2)}`

const lowercaseFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)

const describeFlavor = (flavor: { slug: string; title: string }) => {
  const summary = cookieCatalog.find((cookie) => cookie.slug === flavor.slug)?.summary

  return summary
    ? `• ${flavor.title}: ${lowercaseFirst(summary.replace(/\.$/, ''))}`
    : `• ${flavor.title}`
}

export const buildHolidayAnnouncement = () => {
  const flavorLines = holidaySpecial.flavors.map(describeFlavor)
  const boxLines = holidaySpecial.boxes.map(
    (box) =>
      `• ${box.title}${box.detail ? ` (${box.detail})` : ''}: ${formatDollars(box.priceInUSD)}`,
  )
  const pickupLines = holidaySpecial.pickups.map(
    (pickup) =>
      `• ${formatHolidayPickup(pickup)}. Order by ${pickup.orderBy}.${
        pickup.note ? ` This is the ${pickup.note}!` : ''
      }`,
  )

  // The inbox shows the first 72 characters as a preview, so the first
  // sentence carries the whole point.
  const message = [
    'Four holiday flavors are on the menu until Sunday, December 20.',
    '',
    ...flavorLines,
    '',
    'A box has one of each flavor:',
    ...boxLines,
    holidaySpecial.oneFlavorNote,
    '',
    'Pickup dates:',
    ...pickupLines,
    '',
    'Order on the menu at bakedwithblessings.com/menu. After you order, we’ll reach out to confirm your pickup.',
  ].join('\n')

  return {
    archived: false,
    message,
    pinned: false,
    postedOn: HOLIDAY_ANNOUNCEMENT_POSTED_ON,
    title: HOLIDAY_ANNOUNCEMENT_TITLE,
  }
}
