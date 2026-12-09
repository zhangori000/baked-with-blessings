export type CookieSeedSpec = {
  /**
   * The baker's own ingredient list, in her order. Printed on the cookie's
   * info card under the description. Omit when she has not given one.
   */
  ingredients?: string[]
  mediaAlt: string
  metaDescription: string
  /** Cents. Omit to use the flat mini default. */
  miniPriceInUSD?: number
  priceInUSD: number
  slug: string
  sourceFilename: string
  summary: string
  title: string
}

/**
 * Flat single-cookie pricing the owner set: every large is $5.00, every mini is
 * $3.00 except Dirty Chai's $2.50. Mini is its own stored value (NOT "half of
 * large") so $3 is the source of truth — the 50% rule in sizeVariants is only a
 * fallback for empty fields.
 * Keep this matching the live admin prices: `pnpm update:cookie-prices` writes
 * these values over whatever the database holds.
 */
export const defaultCookiePriceInUSD = 500
export const defaultCookieMiniPriceInUSD = 300

export const cookieCategory = {
  menuOrder: 0,
  slug: 'cookies',
  title: 'Cookies',
} as const

export const cookieCatalog: CookieSeedSpec[] = [
  {
    mediaAlt: 'Apple Snickerdoodle cookie',
    metaDescription: 'Warm cinnamon sugar with apple pie filling and caramel glaze.',
    priceInUSD: defaultCookiePriceInUSD,
    slug: 'apple-snickerdoodle',
    sourceFilename: 'cookie-singular-apple-snickerdoodle.png',
    summary: 'Warm cinnamon sugar with apple pie filling and caramel glaze.',
    title: 'Apple Snickerdoodle',
  },
  {
    mediaAlt: 'Banana Choc-Chip Walnut cookie',
    metaDescription: 'Toasted walnut crunch and melty chocolate tucked into banana dough.',
    priceInUSD: defaultCookiePriceInUSD,
    slug: 'banana-choc-chip-walnut',
    sourceFilename: 'cookie-singular-banana-chocolate-chip-walnut.png',
    summary: 'Toasted walnut crunch and melty chocolate tucked into banana dough.',
    title: 'Banana Choc-Chip Walnut',
  },
  {
    mediaAlt: 'Banana Crumble cookie',
    metaDescription: 'Banana-forward dough topped with crumble texture and brown sugar warmth.',
    priceInUSD: defaultCookiePriceInUSD,
    slug: 'banana-crumble',
    sourceFilename: 'cookie-singular-banana-crumble.png',
    summary: 'Banana-forward dough topped with crumble texture and brown sugar warmth.',
    title: 'Banana Crumble',
  },
  {
    mediaAlt: 'Biscoff cookie',
    metaDescription: 'Warm spiced dough stacked with Biscoff flavor and cookie butter richness.',
    priceInUSD: defaultCookiePriceInUSD,
    slug: 'biscoff',
    sourceFilename: 'cookie-singular-biscoff.png',
    summary: 'Warm spiced dough stacked with Biscoff flavor and cookie butter richness.',
    title: 'Biscoff',
  },
  {
    mediaAlt: 'Brookie cookie',
    metaDescription: 'Brownie depth and chocolate chip chew packed into one oversized cookie.',
    priceInUSD: defaultCookiePriceInUSD,
    slug: 'brookie',
    sourceFilename: 'cookie-singular-brookie.png',
    summary: 'Brownie depth and chocolate chip chew packed into one oversized cookie.',
    title: 'Brookie',
  },
  {
    mediaAlt: 'Cinnamon Roll cookie',
    metaDescription: 'Swirled brown sugar cinnamon cookie finished with brown butter icing.',
    priceInUSD: defaultCookiePriceInUSD,
    slug: 'cinnamon-roll',
    sourceFilename: 'cookie-singular-cinnamon-roll.png',
    summary: 'Swirled brown sugar cinnamon cookie finished with brown butter icing.',
    title: 'Cinnamon Roll',
  },
  {
    mediaAlt: 'Dubai Chocolate cookie',
    metaDescription: 'A rich chocolate cookie layered with pistachio notes and crunchy texture.',
    priceInUSD: defaultCookiePriceInUSD,
    slug: 'dubai-chocolate',
    sourceFilename: 'cookie-singular-dubai-chocolate.png',
    summary: 'A rich chocolate cookie layered with pistachio notes and crunchy texture.',
    title: 'Dubai Chocolate',
  },
  {
    mediaAlt: 'Oreo Cheesecake cookie',
    metaDescription: 'Cheesecake filling layered into a brown butter Oreo cookie.',
    priceInUSD: defaultCookiePriceInUSD,
    slug: 'oreo-cheesecake',
    sourceFilename: 'cookie-singular-oreo-cheesecake.png',
    summary: 'Cheesecake filling layered into a brown butter Oreo cookie.',
    title: 'Oreo Cheesecake',
  },
  {
    mediaAlt: 'Peanut Butter Cup cookie',
    metaDescription:
      'Chocolate dough loaded with peanut butter cup pieces and brown butter richness.',
    priceInUSD: defaultCookiePriceInUSD,
    slug: 'peanut-butter-cup',
    sourceFilename: 'cookie-singular-chocolate-peanut-butter.png',
    summary: 'Chocolate dough loaded with peanut butter cup pieces and brown butter richness.',
    title: 'Peanut Butter Cup',
  },
  {
    mediaAlt: 'Salted Caramel Nest cookie',
    metaDescription: 'Sticky caramel depth with a salted edge and crunchy topping throughout.',
    priceInUSD: defaultCookiePriceInUSD,
    slug: 'salted-caramel-nest',
    sourceFilename: 'cookie-singular-salted-caramel-nest.png',
    summary: 'Sticky caramel depth with a salted edge and crunchy topping throughout.',
    title: 'Salted Caramel Nest',
  },
  {
    mediaAlt: "S'mores cookie",
    metaDescription: 'Brown butter dough packed with graham, marshmallow, and chocolate.',
    priceInUSD: defaultCookiePriceInUSD,
    slug: 'smores',
    sourceFilename: 'cookie-singular-smores.png',
    summary: 'Brown butter dough packed with graham, marshmallow, and chocolate.',
    title: "S'mores",
  },
  {
    mediaAlt: 'Strawberry Cheesecake cookie',
    metaDescription: 'Strawberry sweetness and cheesecake richness with a graham-style finish.',
    priceInUSD: defaultCookiePriceInUSD,
    slug: 'strawberry-cheesecake',
    sourceFilename: 'cookie-singular-strawberry-cheesecake.png',
    summary: 'Strawberry sweetness and cheesecake richness with a graham-style finish.',
    title: 'Strawberry Cheesecake',
  },
  {
    mediaAlt: 'Strawberry Matcha cookie',
    metaDescription:
      'Fresh strawberry notes layered with matcha flavor in a bright soft cookie.',
    priceInUSD: defaultCookiePriceInUSD,
    slug: 'strawberry-matcha',
    sourceFilename: 'cookie-singular-strawberry-matcha.png',
    summary: 'Fresh strawberry notes layered with matcha flavor in a bright soft cookie.',
    title: 'Strawberry Matcha',
  },
  {
    mediaAlt: 'Strawberry Matcha Marble cookie',
    metaDescription:
      'A marbled cookie with strawberry brightness and matcha depth baked together.',
    priceInUSD: defaultCookiePriceInUSD,
    slug: 'strawberry-matcha-marble',
    sourceFilename: 'cookie-singular-strawberry-matcha-marble.png',
    summary: 'A marbled cookie with strawberry brightness and matcha depth baked together.',
    title: 'Strawberry Matcha Marble',
  },
  // Signature flavors the owner created in the admin panel (captured here so
  // every environment can reproduce them). sourceFilename matches the live media
  // filename so the importer is a no-op on environments that already have them.
  {
    mediaAlt: 'Red Velvet Cheesecake cookie',
    metaDescription:
      'Red velvet cookie with a cheesecake-rich center — soft, a little tangy, and not too sweet.',
    priceInUSD: defaultCookiePriceInUSD,
    slug: 'red-velvet-cheesecake',
    sourceFilename: 'red-velvet-cheesecake.png',
    summary:
      'Red velvet cookie with a cheesecake-rich center — soft, a little tangy, and not too sweet.',
    title: 'Red Velvet Cheesecake',
  },
  {
    mediaAlt: 'Toasted and Tasseled graduation cookie',
    metaDescription:
      'A cookie with a graduation hat created out of chocolate. Grad Hat: chocolate covered graham cracker and marshmallow and fruit roll up.',
    priceInUSD: defaultCookiePriceInUSD,
    slug: 'toasted-and-tasseled',
    sourceFilename: 'toasted-and-tasseled.png',
    summary:
      'A cookie with a graduation hat created out of chocolate. Grad Hat: chocolate covered graham cracker and marshmallow and fruit roll up.',
    title: 'Toasted and Tasseled',
  },
  {
    mediaAlt: 'Sticky Mango Rice Krispy Treats cookie',
    metaDescription:
      'Sticky Mango Rice Krispy Treats with homemade mochi pieces, dried mango, rice krispy treats, marshmallow.',
    priceInUSD: defaultCookiePriceInUSD,
    slug: 'sticky-mango-rice-krispy-treats',
    sourceFilename: 'sticky-mango-rice-krispy-treats.png',
    summary:
      'Sticky Mango Rice Krispy Treats with homemade mochi pieces, dried mango, rice krispy treats, marshmallow.',
    title: 'Sticky Mango Rice Krispy Treats',
  },
  {
    mediaAlt: 'Dirty Chai cookie',
    metaDescription:
      'Freshly baked Dirty Chai with a brown butter chai-infused base, espresso white chocolate, caramelized white chocolate, and flaky sea salt. The sophisticated way to handle your morning caffeine fix.',
    miniPriceInUSD: 250,
    priceInUSD: defaultCookiePriceInUSD,
    slug: 'dirty-chai',
    sourceFilename: 'dirty-chai.png',
    summary:
      'Freshly baked Dirty Chai with a brown butter chai-infused base, espresso white chocolate, caramelized white chocolate, and flaky sea salt. The sophisticated way to handle your morning caffeine fix.',
    title: 'Dirty Chai',
  },
  // Holiday specials, December 2026 (see src/features/holiday/holidaySpecial.ts).
  // Descriptions and ingredient lists are the baker's own words. Hot Chocolate
  // is a new flavor: it is not the older S'mores cookie (slug `smores`), which
  // stays as it is.
  {
    ingredients: [
      'flour',
      'sugar',
      'butter',
      'eggs',
      'hot cocoa mix',
      'cocoa powder',
      'marshmallows',
      'milk chocolate',
    ],
    mediaAlt: 'Hot Chocolate cookie',
    metaDescription: 'Chocolate cookie, melted chocolate, toasted marshmallow.',
    priceInUSD: defaultCookiePriceInUSD,
    slug: 'hot-chocolate',
    sourceFilename: 'cookie-singular-hot-chocolate.png',
    summary: 'Chocolate cookie, melted chocolate, toasted marshmallow.',
    title: 'Hot Chocolate',
  },
  {
    ingredients: ['flour', 'sugar', 'butter', 'eggs', 'chocolate', 'saltines'],
    mediaAlt: 'Christmas Crack cookie',
    metaDescription: 'Loaded with saltine toffee, chocolate & holiday sprinkles.',
    priceInUSD: defaultCookiePriceInUSD,
    slug: 'christmas-crack',
    sourceFilename: 'cookie-singular-christmas-crack.png',
    summary: 'Loaded with saltine toffee, chocolate & holiday sprinkles.',
    title: 'Christmas Crack',
  },
  {
    ingredients: [
      'flour',
      'sugar',
      'butter',
      'graham crackers',
      'eggs',
      'cranberry',
      'orange',
      'cinnamon',
      'lemon',
    ],
    mediaAlt: 'Cranberry Tart cookie cup',
    metaDescription: 'Buttery cookie cup filled with cranberry.',
    priceInUSD: defaultCookiePriceInUSD,
    slug: 'cranberry-tart',
    sourceFilename: 'cookie-singular-cranberry-tart.png',
    summary: 'Buttery cookie cup filled with cranberry.',
    title: 'Cranberry Tart',
  },
  {
    ingredients: [
      'flour',
      'sugar',
      'butter',
      'eggs',
      'matcha',
      'glutinous rice flour',
      'white chocolate',
    ],
    mediaAlt: 'Matcha Mochi cookie',
    metaDescription: 'Matcha cookie with white chocolate & mochi.',
    priceInUSD: defaultCookiePriceInUSD,
    slug: 'matcha-mochi',
    sourceFilename: 'cookie-singular-matcha-mochi.png',
    summary: 'Matcha cookie with white chocolate & mochi.',
    title: 'Matcha Mochi',
  },
]
