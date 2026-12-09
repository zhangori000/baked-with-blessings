/**
 * Holiday specials, December 2026. Everything about the run is set in this
 * one file: the nav label, the four flavors, the two boxes, the order-by dates
 * and the pickup dates. The storefront, the announcement script and the
 * content scripts all read it, so they never disagree.
 *
 * TO TAKE IT DOWN
 * 1. Wording and the holiday mark: nothing to do. Every holiday label turns
 *    itself off after `endsAt`, and the nav goes back to "Specials of the
 *    Week". To turn it off sooner, set `enabled` to false and deploy.
 * 2. What is for sale (database content): after the run, either pick the next
 *    flavors in the admin panel (Flavor Rotations, Products), or run
 *    `pnpm update:flavor-lineup`, `pnpm seed:mix-boxes` and
 *    `pnpm sync:holiday-announcement`. Run after the end date (or with
 *    `enabled` false) they put the regular lineup and boxes back and archive
 *    the holiday note.
 * 3. To delete the code for good: remove `src/features/holiday`,
 *    `src/components/holiday`, and each place that imports them (search for
 *    "features/holiday" and "components/holiday").
 */

/**
 * FILL IN: the market name or address for the Wed, Dec 16 pickup, written the
 * way it should read after "at", for example 'the Example Farmers Market'.
 * While this is empty the site says "market pickup" and names no place.
 * After filling it in, run `pnpm sync:holiday-announcement` so the inbox note
 * names the place too.
 */
export const HOLIDAY_MARKET_PICKUP_PLACE = ''

export type HolidayPickup = {
  /** Customer-facing pickup day, for example "Wed, Dec 16". */
  day: string
  /** Pickup hours, when the owner has given them. */
  hours?: string
  key: string
  /** Extra words after the pickup, for example "last pickup before Christmas". */
  note?: string
  /** Customer-facing order deadline, for example "Sun, Dec 13". */
  orderBy: string
  /** The moment ordering for this pickup closes (end of the order-by day, Central time). */
  orderByEndsAt: string
  /** Where the pickup happens. Empty means the place is not confirmed yet. */
  place: string
  /** What to say while `place` is empty. */
  placeFallback: string
}

export const holidaySpecial = {
  /** The one switch. Set to false to remove every holiday label from the site. */
  enabled: true,

  /** End of Sun, Dec 20, 2026 in Central time. After this the labels remove themselves. */
  endsAt: '2026-12-21T06:00:00.000Z',

  /**
   * The two holiday boxes. Prices are in CENTS (1800 = $18.00). They reuse the
   * two existing mix-and-match box products, matched by `slug`.
   */
  boxes: [
    {
      detail: '~140g each',
      portionLabel: '4 large cookies, ~140g each',
      priceInUSD: 1800,
      slug: 'build-your-own-cookie-box',
      title: 'Large Box of 4',
    },
    {
      detail: '',
      portionLabel: '4 mini cookies',
      priceInUSD: 800,
      slug: 'build-your-own-mini-box',
      title: 'Mini Box of 4',
    },
  ],

  /** How many cookies a holiday box holds: one of each flavor. */
  boxSize: 4,

  /** The baker's own line, shown wherever a customer picks a box. */
  oneFlavorNote: 'Want all one flavor instead? Just ask!',

  /** The four holiday flavors, in the order the baker listed them. */
  flavors: [
    { slug: 'hot-chocolate', title: 'Hot Chocolate' },
    { slug: 'christmas-crack', title: 'Christmas Crack' },
    { slug: 'cranberry-tart', title: 'Cranberry Tart' },
    { slug: 'matcha-mochi', title: 'Matcha Mochi' },
  ],

  /** Short date used in small notes, for example "till Dec 20". */
  lastOrderDayShort: 'Dec 20',

  /** Heading over the four flavors on the menu and on the home page line. */
  menuHeading: 'Holiday specials',

  /** Replaces "Specials of the Week" in the header while the run is on. */
  navLabel: 'Holiday Specials',

  pickups: [
    {
      day: 'Wed, Dec 16',
      hours: '3 to 7 pm',
      key: 'dec-16',
      orderBy: 'Sun, Dec 13',
      orderByEndsAt: '2026-12-14T06:00:00.000Z',
      place: HOLIDAY_MARKET_PICKUP_PLACE,
      placeFallback: 'market pickup',
    },
    {
      day: 'Wed, Dec 23',
      key: 'dec-23',
      note: 'last pickup before Christmas',
      orderBy: 'Sun, Dec 20',
      orderByEndsAt: '2026-12-21T06:00:00.000Z',
      place: 'Plymouth area',
      placeFallback: 'Plymouth area',
    },
  ] satisfies HolidayPickup[],
} as const

/**
 * The title of the holiday note in the Announcements inbox. The inbox shows the
 * note larger while the run is on, and `scripts/sync-holiday-announcement.ts`
 * finds the note by this title, so keep it as it is once the note is posted.
 */
export const HOLIDAY_ANNOUNCEMENT_TITLE = 'Holiday specials, until December 20'

export const isHolidaySpecialActive = (now: Date = new Date()) =>
  holidaySpecial.enabled && now.getTime() < Date.parse(holidaySpecial.endsAt)

/** "Wed, Dec 16, 3 to 7 pm, market pickup" or "Wed, Dec 16, 3 to 7 pm at <place>". */
export const formatHolidayPickup = (pickup: HolidayPickup) => {
  const when = pickup.hours ? `${pickup.day}, ${pickup.hours}` : pickup.day
  const place = pickup.place.trim()

  if (!place) {
    return `${when}, ${pickup.placeFallback}`
  }

  return pickup.hours ? `${when} at ${place}` : `${when}, ${place}`
}

/** Pickups a customer can still order for at `now`. */
export const getOpenHolidayPickups = (now: Date = new Date()): HolidayPickup[] =>
  isHolidaySpecialActive(now)
    ? holidaySpecial.pickups.filter((pickup) => now.getTime() < Date.parse(pickup.orderByEndsAt))
    : []

/** True when every holiday flavor is in the given list of flavor slugs. */
export const isHolidayLineup = (slugs: Array<null | string | undefined>) => {
  const present = new Set(slugs)

  return holidaySpecial.flavors.every((flavor) => present.has(flavor.slug))
}

export type HolidayNotice = {
  /** "Order by Sun, Dec 13 for pickup Wed, Dec 16" for the next open pickup. */
  deadline: string
  /** "Order by Sun, Dec 13" */
  deadlineShort: string
  /** "till Dec 20" */
  navNote: string
  navLabel: string
  /** "Wed, Dec 16": the pickup day the next deadline is for. */
  pickupDay: string
  /** Every pickup still open, written out in full for checkout. */
  pickupLines: string[]
}

/**
 * Everything a holiday label needs, or null when the run is off or over.
 * Callers render nothing on null, which is how the treatment removes itself.
 */
export const getHolidayNotice = (now: Date = new Date()): HolidayNotice | null => {
  const [nextPickup, ...laterPickups] = getOpenHolidayPickups(now)

  if (!nextPickup) {
    return null
  }

  return {
    deadline: `Order by ${nextPickup.orderBy} for pickup ${nextPickup.day}`,
    deadlineShort: `Order by ${nextPickup.orderBy}`,
    navLabel: holidaySpecial.navLabel,
    navNote: `till ${holidaySpecial.lastOrderDayShort}`,
    pickupDay: nextPickup.day,
    pickupLines: [nextPickup, ...laterPickups].map(
      (pickup) =>
        `${formatHolidayPickup(pickup)}. Order by ${pickup.orderBy}${
          pickup.note ? ` (${pickup.note})` : ''
        }.`,
    ),
  }
}

/**
 * The notice for a page that lists flavors. Null unless the flavors on that
 * page are the holiday four, so the label never sits over a different lineup.
 */
export const getHolidayNoticeForLineup = (
  slugs: Array<null | string | undefined>,
  now: Date = new Date(),
): HolidayNotice | null => (isHolidayLineup(slugs) ? getHolidayNotice(now) : null)
