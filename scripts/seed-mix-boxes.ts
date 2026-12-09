import { loadScriptEnv } from './lib/load-script-env'

loadScriptEnv()

import { holidaySpecial, isHolidaySpecialActive } from '../src/features/holiday/holidaySpecial'
import { MIX_BOX_SPECS, type MixBoxSpec } from './lib/mix-box-specs'

/**
 * Provisions the "Build-Your-Own" mix-and-match boxes listed in
 * `scripts/lib/mix-box-specs.ts` (sizes and prices live there).
 *
 * Holiday run (December 2026): while the holiday switch in
 * `src/features/holiday/holidaySpecial.ts` is on and its end date has not
 * passed, the same two products (same slugs, so the storefront and any links
 * keep working) are sold as the holiday boxes instead:
 *   - Mini Box of 4   (4 mini cookies,  $8)
 *   - Large Box of 4  (4 large cookies, $18)
 * Run this again after the end date and it puts the regular boxes back.
 *
 * It also moves the retired one-flavor 10-packs (Cookie Tray, Mini Cookie
 * Tray) back to draft. Any-flavor orders now go through Catering.
 *
 *   pnpm seed:mix-boxes            (local Docker database)
 *
 * A box missing from the database is created and published, with no gallery
 * image or summary (add those in the admin panel).
 *
 * All of them are batch-builder products with flavorSelection 'mixAndMatch'. Their
 * selectableProducts is the FULL cookie catalog; the storefront restricts the
 * pickable flavors to the currently-available ones (always + active rotation)
 * at render/validation time, so the box auto-includes new in-rotation flavors
 * and excludes legacy ones with no manual list to maintain. (Legacy flavors
 * are only orderable in the one-flavor "binge" trays.)
 *
 * Idempotent: re-running updates the core fields and leaves owner edits to
 * other fields alone. Hosted databases are owner-managed; only run this
 * against preview/prod when explicitly asked.
 */

// The regular boxes (sizes, prices, pitch) live in scripts/lib/mix-box-specs.ts.
type BoxSpec = Omit<MixBoxSpec, 'unit'> & {
  /** One line under the box name on the menu. Only the holiday boxes have one. */
  summary?: string
}

const holidayFlavorList = (() => {
  const titles = holidaySpecial.flavors.map((flavor) => flavor.title)
  return `${titles.slice(0, -1).join(', ')}, and ${titles[titles.length - 1]}`
})()

// Sits under the box name on the menu, where a customer picks a box. It ends
// with the baker's own line.
const HOLIDAY_BOX_SUMMARY = `One of each holiday flavor: ${holidayFlavorList}. ${holidaySpecial.oneFlavorNote}`

const HOLIDAY_BOX_PITCH = [
  'One of each holiday flavor is already picked for you below. To change the mix, use the minus and plus buttons.',
]

// Names, sizes and prices come from src/features/holiday/holidaySpecial.ts so
// the menu, the announcement and these products always say the same thing.
const HOLIDAY_BOX_SPECS: BoxSpec[] = holidaySpecial.boxes.map((box) => ({
  capacity: holidaySpecial.boxSize,
  pitchParagraphs: HOLIDAY_BOX_PITCH,
  portionLabel: box.portionLabel,
  priceCents: box.priceInUSD,
  slug: box.slug,
  summary: HOLIDAY_BOX_SUMMARY,
  title: box.title,
}))

const isHolidayRun = isHolidaySpecialActive()
const holidayBoxSlugs = new Set(HOLIDAY_BOX_SPECS.map((spec) => spec.slug))

// During the holiday run the two holiday boxes stand in for the regular boxes
// with the same slugs. Every other regular box is written exactly as usual.
const BOX_SPECS: BoxSpec[] = isHolidayRun
  ? [...HOLIDAY_BOX_SPECS, ...MIX_BOX_SPECS.filter((spec) => !holidayBoxSlugs.has(spec.slug))]
  : MIX_BOX_SPECS

const RETIRED_TRAY_SLUGS = ['cookie-tray', 'mini-cookie-tray']

const text = (value: string) => ({
  detail: 0,
  format: 0,
  mode: 'normal' as const,
  style: '',
  text: value,
  type: 'text' as const,
  version: 1,
})

const paragraph = (value: string) => ({
  children: [text(value)],
  direction: 'ltr' as const,
  format: '' as const,
  indent: 0,
  textFormat: 0,
  type: 'paragraph' as const,
  version: 1,
})

const buildPitch = (paragraphs: string[]) => ({
  root: {
    children: paragraphs.map(paragraph),
    direction: 'ltr' as const,
    format: '' as const,
    indent: 0,
    type: 'root' as const,
    version: 1,
  },
})

const destroyWithTimeout = async (destroy: () => Promise<void>) => {
  await Promise.race([
    destroy(),
    new Promise<void>((resolve) => {
      setTimeout(() => {
        console.warn('Payload shutdown timed out after 2s. Forcing process exit.')
        resolve()
      }, 2000)
    }),
  ])
}

const run = async () => {
  const { getPayload } = await import('payload')
  const { default: config } = await import('../src/payload.config')
  const payload = await getPayload({ config })

  try {
    const cateringCategory = await payload.find({
      collection: 'categories',
      depth: 0,
      limit: 1,
      overrideAccess: true,
      pagination: false,
      where: { slug: { equals: 'catering' } },
    })
    const cateringCategoryID = cateringCategory.docs[0]?.id

    if (!cateringCategoryID) {
      console.error('No catering category found — seed the catalog first.')
      return
    }

    const cookieCategory = await payload.find({
      collection: 'categories',
      depth: 0,
      limit: 1,
      overrideAccess: true,
      pagination: false,
      where: { slug: { equals: 'cookies' } },
    })
    const cookieCategoryID = cookieCategory.docs[0]?.id

    if (!cookieCategoryID) {
      console.error('No cookies category found — seed the cookie catalog first.')
      return
    }

    // Every cookie flavor is a candidate; the storefront narrows mix boxes to
    // the currently-available ones at render/validation time. (Non-cookie bakery
    // items live in their own category, so they never show up here.)
    const flavorResult = await payload.find({
      collection: 'products',
      depth: 0,
      limit: 0,
      overrideAccess: true,
      pagination: false,
      select: { slug: true },
      where: { categories: { contains: cookieCategoryID } },
    })
    const flavorIDs = flavorResult.docs.map((flavor) => flavor.id)

    if (flavorIDs.length === 0) {
      console.error('No cookie flavors resolved — seed the cookie catalog first.')
      return
    }

    console.log(
      isHolidayRun
        ? `- Applying the HOLIDAY boxes (switch on, ends ${holidaySpecial.endsAt})`
        : '- Applying the REGULAR boxes (holiday switch off or past its end date)',
    )

    // A holiday box holds one of each holiday flavor, so it only makes sense
    // once all four cookies exist here. Until then, change nothing.
    if (isHolidayRun) {
      const existingSlugs = new Set(flavorResult.docs.map((flavor) => flavor.slug))
      const missing = holidaySpecial.flavors
        .map((flavor) => flavor.slug)
        .filter((slug) => !existingSlugs.has(slug))

      if (missing.length > 0) {
        console.warn(
          `- Holiday flavors missing here: ${missing.join(', ')}. Boxes left as they are. Run \`pnpm sync:cookie-catalog\` first (it needs the four cookie images in public/).`,
        )
        return
      }
    }

    for (const spec of BOX_SPECS) {
      const coreData = {
        _status: 'published' as const,
        categories: [cateringCategoryID],
        flavorSelection: 'mixAndMatch' as const,
        menuBehavior: 'batchBuilder' as const,
        menuExpandedPitch: buildPitch(spec.pitchParagraphs),
        menuPortionLabel: spec.portionLabel,
        priceInUSD: spec.priceCents,
        priceInUSDEnabled: true,
        requiredSelectionCount: spec.capacity,
        selectableProducts: flavorIDs,
        title: spec.title,
      }

      const existing = await payload.find({
        collection: 'products',
        depth: 0,
        limit: 1,
        overrideAccess: true,
        pagination: false,
        where: { slug: { equals: spec.slug } },
      })

      // The one-line summary is the product's "meta description". A holiday box
      // gets the holiday line. A regular box has none, so the holiday line is
      // cleared when it is still there; any other text the owner wrote stays.
      const currentSummary = existing.docs[0]?.meta?.description?.trim() ?? ''
      const summaryData =
        spec.summary != null
          ? { meta: { description: spec.summary } }
          : currentSummary === HOLIDAY_BOX_SUMMARY
            ? { meta: { description: '' } }
            : {}

      if (existing.docs[0]) {
        await payload.update({
          id: existing.docs[0].id,
          collection: 'products',
          data: { ...coreData, ...summaryData },
          depth: 0,
          overrideAccess: true,
        })
        console.log(
          `- Updated ${spec.slug} (#${existing.docs[0].id}): ${flavorIDs.length} flavors, ${spec.capacity} for ${spec.priceCents} cents`,
        )
      } else {
        const created = await payload.create({
          collection: 'products',
          data: { ...coreData, ...summaryData, slug: spec.slug },
          overrideAccess: true,
        })
        console.log(
          `- Created ${spec.slug} (#${created.id}): ${flavorIDs.length} flavors, ${spec.capacity} for ${spec.priceCents} cents`,
        )
      }
    }

    for (const slug of RETIRED_TRAY_SLUGS) {
      const tray = await payload.find({
        collection: 'products',
        depth: 0,
        limit: 1,
        overrideAccess: true,
        pagination: false,
        where: { slug: { equals: slug } },
      })
      const doc = tray.docs[0]

      if (!doc) {
        continue
      }

      if (doc._status === 'draft') {
        console.log(`- ${slug} (#${doc.id}) already draft`)
        continue
      }

      await payload.update({
        id: doc.id,
        collection: 'products',
        data: { _status: 'draft' },
        depth: 0,
        overrideAccess: true,
      })
      console.log(`- Moved ${slug} (#${doc.id}) to draft`)
    }
  } finally {
    await destroyWithTimeout(() => payload.destroy())
  }
}

void run()
  .then(() => {
    console.log('Mix boxes seeded.')
    process.exit(0)
  })
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
