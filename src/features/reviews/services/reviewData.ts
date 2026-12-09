import type { Payload } from 'payload'

import { createCookieMatcher } from '@/features/reviews/cookieMentions'
import { parseReviewRating } from '@/features/reviews/ratings'
import {
  REVIEW_TENANT_ID,
  type PublicReview,
  type PublicReviewOrder,
  type PublicReviewPhoto,
  type PublicReviewSocial,
  type ReviewResponseStatus,
  type ReviewTone,
  type ReviewsPageData,
} from '@/features/reviews/types'

type LoosePayload = Payload & {
  create: (args: unknown) => Promise<Record<string, unknown>>
  find: (args: unknown) => Promise<{ docs: Array<Record<string, unknown>> }>
  update: (args: unknown) => Promise<Record<string, unknown>>
}

type StarterReview = {
  body: string
  businessResponse: string
  createdAtOffsetDays: number
  customerName: string
  publicStatus: 'published'
  reviewTone: ReviewTone
  responseStatus: ReviewResponseStatus
  title: string
  visitContext?: string
}

const toStringId = (value: unknown): string => {
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  if (value && typeof value === 'object' && 'id' in value) return String(value.id)
  return ''
}

const getPhoto = (value: unknown): PublicReviewPhoto | null => {
  if (!value || typeof value !== 'object') return null

  const media =
    'value' in value && value.value && typeof value.value === 'object'
      ? (value.value as Record<string, unknown>)
      : (value as Record<string, unknown>)

  const url = typeof media.url === 'string' ? media.url : ''
  if (!url) return null

  const alt = typeof media.alt === 'string' && media.alt.trim() ? media.alt.trim() : 'Review photo'

  return {
    alt,
    height: typeof media.height === 'number' ? media.height : null,
    id: toStringId(media.id),
    url,
    width: typeof media.width === 'number' ? media.width : null,
  }
}

const getActionLog = (value: unknown) => {
  if (!Array.isArray(value)) return []

  return value
    .map((entry) => {
      if (!entry || typeof entry !== 'object') return null
      const action = entry as Record<string, unknown>
      const title = typeof action.title === 'string' ? action.title.trim() : ''
      const detail = typeof action.detail === 'string' ? action.detail.trim() : ''
      const date = typeof action.date === 'string' ? action.date : ''
      if (!title || !detail || !date) return null
      return { date, detail, title }
    })
    .filter(Boolean) as PublicReview['actionLog']
}

const isPublicReviewPhoto = (value: PublicReviewPhoto | null): value is PublicReviewPhoto =>
  Boolean(value)

// A customer's photos show only once the owner has ticked the review's box, and each photo's own
// flag agrees (that flag is what lets the file load at all).
const getApprovedCustomerPhotos = (review: Record<string, unknown>): PublicReviewPhoto[] => {
  if (review.customerPhotosApproved !== true || !Array.isArray(review.customerPhotos)) return []

  return review.customerPhotos
    .filter(
      (photo) =>
        photo && typeof photo === 'object' && (photo as Record<string, unknown>).approved === true,
    )
    .map(getPhoto)
    .filter(isPublicReviewPhoto)
}

const toReviewRecord = (doc: unknown): Record<string, unknown> =>
  doc && typeof doc === 'object' ? (doc as Record<string, unknown>) : {}

const getPublicSocials = (review: Record<string, unknown>): PublicReviewSocial[] => {
  const instagramHandle =
    typeof review.instagramHandle === 'string' ? review.instagramHandle.trim() : ''
  const linkedinUrl = typeof review.linkedinUrl === 'string' ? review.linkedinUrl.trim() : ''
  const discordUsername =
    typeof review.discordUsername === 'string' ? review.discordUsername.trim() : ''
  const leagueUsername =
    typeof review.leagueUsername === 'string' ? review.leagueUsername.trim() : ''
  const nintendoId = typeof review.nintendoId === 'string' ? review.nintendoId.trim() : ''
  const ptcgId = typeof review.ptcgId === 'string' ? review.ptcgId.trim() : ''
  const otherContact = typeof review.otherContact === 'string' ? review.otherContact.trim() : ''

  return [
    instagramHandle && review.instagramHandlePublic
      ? {
          href: `https://www.instagram.com/${instagramHandle.replace(/^@+/, '')}`,
          label: 'Instagram',
          value: instagramHandle,
        }
      : null,
    linkedinUrl && review.linkedinUrlPublic
      ? {
          href: linkedinUrl,
          label: 'LinkedIn',
          value: linkedinUrl.replace(/^https?:\/\//i, ''),
        }
      : null,
    discordUsername && review.discordUsernamePublic
      ? {
          label: 'Discord',
          value: discordUsername,
        }
      : null,
    leagueUsername && review.leagueUsernamePublic
      ? {
          label: 'League',
          value: leagueUsername,
        }
      : null,
    nintendoId && review.nintendoIdPublic
      ? {
          label: 'Nintendo ID',
          value: nintendoId,
        }
      : null,
    ptcgId && review.ptcgIdPublic
      ? {
          label: 'PTCG ID',
          value: ptcgId,
        }
      : null,
    otherContact && review.otherContactPublic
      ? {
          label: 'Other',
          value: otherContact,
        }
      : null,
  ].filter((social): social is PublicReviewSocial => Boolean(social))
}

/**
 * What the public sees about a linked order, built only from the copies stored on the review
 * (`orderedOn`, `orderedItems`). Never reads `review.order`, so no order id can leak.
 */
const getPublicOrder = (review: Record<string, unknown>): PublicReviewOrder | null => {
  const orderedOn = typeof review.orderedOn === 'string' ? review.orderedOn : ''
  const date = orderedOn ? new Date(orderedOn) : null
  if (!date || Number.isNaN(date.getTime())) return null

  const items =
    typeof review.orderedItems === 'string'
      ? review.orderedItems
          .split('\n')
          .map((item) => item.trim())
          .filter(Boolean)
      : []

  return { items, orderedOn: date.toISOString() }
}

const collectRichText = (node: unknown, blocks: string[], current: string[]) => {
  if (!node || typeof node !== 'object') return
  const record = node as Record<string, unknown>

  if (record.type === 'text' && typeof record.text === 'string') {
    current.push(record.text)
  } else if (record.type === 'linebreak') {
    current.push(' ')
  }

  if (Array.isArray(record.children)) {
    const isBlock = record.type !== 'root' && record.type !== 'text' && !('text' in record)
    const own: string[] = isBlock ? [] : current
    for (const child of record.children) collectRichText(child, blocks, own)
    if (isBlock && own.length > 0) blocks.push(own.join(''))
  }
}

/** Plain text of the bakery reply, whitespace collapsed; null when there is no reply. */
const getReplyPreview = (review: Record<string, unknown>): string | null => {
  const rich = review.businessResponseRichText
  let text = ''

  if (rich && typeof rich === 'object' && 'root' in rich) {
    const blocks: string[] = []
    const loose: string[] = []
    collectRichText((rich as Record<string, unknown>).root, blocks, loose)
    if (loose.length > 0) blocks.push(loose.join(''))
    text = blocks.join(' ')
  }

  if (!text.trim() && typeof review.businessResponse === 'string') {
    text = review.businessResponse
  }

  const collapsed = text.replace(/\s+/g, ' ').trim()
  return collapsed || null
}

export const serializeReview = (doc: unknown): PublicReview => {
  const review = toReviewRecord(doc)

  return {
    actionLog: getActionLog(review.actionLog),
    body: typeof review.body === 'string' ? review.body : '',
    businessResponse:
      typeof review.businessResponse === 'string' && review.businessResponse.trim()
        ? review.businessResponse.trim()
        : undefined,
    businessResponseRichText:
      review.businessResponseRichText &&
      typeof review.businessResponseRichText === 'object' &&
      'root' in review.businessResponseRichText
        ? (review.businessResponseRichText as PublicReview['businessResponseRichText'])
        : undefined,
    createdAt: typeof review.createdAt === 'string' ? review.createdAt : new Date().toISOString(),
    customerName:
      typeof review.customerName === 'string' && review.customerName.trim()
        ? review.customerName.trim()
        : 'Bakery guest',
    fairnessNote:
      typeof review.fairnessNote === 'string' && review.fairnessNote.trim()
        ? review.fairnessNote.trim()
        : undefined,
    id: toStringId(review.id),
    photos: [
      ...(Array.isArray(review.photos)
        ? review.photos.map(getPhoto).filter(isPublicReviewPhoto)
        : []),
      ...getApprovedCustomerPhotos(review),
    ],
    publicSocials: getPublicSocials(review),
    rating: parseReviewRating(review.rating),
    reviewTone: review.reviewTone === 'suggestion' ? 'suggestion' : ('loved_it' as ReviewTone),
    responseStatus:
      typeof review.responseStatus === 'string'
        ? (review.responseStatus as ReviewResponseStatus)
        : 'listening',
    title: typeof review.title === 'string' ? review.title : 'Review',
    visitContext: undefined,
    order: getPublicOrder(review),
    replyPreview: getReplyPreview(review),
    cookies: [],
  }
}

const starterReviews: StarterReview[] = [
  {
    body: 'The cookie tray looked beautiful, tasted fresh, and made the birthday table feel finished without me needing to decorate much.',
    businessResponse: 'Thank you. That is exactly what we want the trays to do.',
    createdAtOffsetDays: 1,
    customerName: 'Marisol P.',
    publicStatus: 'published',
    reviewTone: 'loved_it',
    responseStatus: 'closed',
    title: 'The tray made the table feel special',
    visitContext: 'Catering pickup',
  },
  {
    body: 'The lemon cookies were bright without being too sweet. Everyone asked where they came from.',
    businessResponse: 'Thank you for sharing that. We will pass it to the baking team.',
    createdAtOffsetDays: 2,
    customerName: 'Anonymous guest',
    publicStatus: 'published',
    reviewTone: 'loved_it',
    responseStatus: 'closed',
    title: 'Everyone asked about the lemon cookies',
  },
  {
    body: 'Pickup was quick and the boxes were easy to carry. The labels made it simple to set everything out at the office.',
    businessResponse: 'We appreciate this. Clear labels matter, especially for group orders.',
    createdAtOffsetDays: 3,
    customerName: 'Jordan K.',
    publicStatus: 'published',
    reviewTone: 'loved_it',
    responseStatus: 'closed',
    title: 'Office order was organized and easy',
  },
  {
    body: 'The rotating cookie box was a fun surprise. The soft banana cookie was my favorite one in the set.',
    businessResponse:
      'Thank you. The banana cookie is meant to be soft-baked, so this is great to hear.',
    createdAtOffsetDays: 4,
    customerName: 'Nadia R.',
    publicStatus: 'published',
    reviewTone: 'loved_it',
    responseStatus: 'closed',
    title: 'Loved the rotating cookie box',
  },
  {
    body: 'The cookies arrived neatly packed, none were cracked, and the colors matched the event better than I expected.',
    businessResponse: 'Thank you. Careful packing is part of the order, not an extra.',
    createdAtOffsetDays: 5,
    customerName: 'Priya S.',
    publicStatus: 'published',
    reviewTone: 'loved_it',
    responseStatus: 'closed',
    title: 'Packed perfectly for our event',
  },
  {
    body: 'I ordered late and still got a clear answer about what could be done. The final tray was honest, pretty, and delicious.',
    businessResponse: 'Thank you. We would rather be clear than overpromise.',
    createdAtOffsetDays: 6,
    customerName: 'Eli M.',
    publicStatus: 'published',
    reviewTone: 'loved_it',
    responseStatus: 'closed',
    title: 'Clear communication and a beautiful tray',
  },
  {
    body: 'The chocolate chip cookies tasted like they were baked that morning. They disappeared before the meeting started.',
    businessResponse: 'That is a good problem. Thank you for ordering with us.',
    createdAtOffsetDays: 7,
    customerName: 'Anonymous guest',
    publicStatus: 'published',
    reviewTone: 'loved_it',
    responseStatus: 'closed',
    title: 'Fresh cookies that disappeared fast',
  },
  {
    body: 'The mini cookies were the right size for kids. They could try a few flavors without wasting anything.',
    businessResponse: 'Thank you. Minis should feel generous without being overwhelming.',
    createdAtOffsetDays: 8,
    customerName: 'Camila T.',
    publicStatus: 'published',
    reviewTone: 'loved_it',
    responseStatus: 'closed',
    title: 'Mini cookies were perfect for kids',
  },
  {
    body: 'The menu descriptions helped me pick without guessing. The almond notes were clear and the nut-free items were separated.',
    businessResponse: 'Thank you. Clear descriptions and separation are things we take seriously.',
    createdAtOffsetDays: 9,
    customerName: 'Samira A.',
    publicStatus: 'published',
    reviewTone: 'loved_it',
    responseStatus: 'closed',
    title: 'Helpful descriptions and careful labels',
  },
  {
    body: 'The cookies looked handmade in the best way. They were polished but still felt warm and personal.',
    businessResponse: 'Thank you. That balance is important to us.',
    createdAtOffsetDays: 10,
    customerName: 'Victor L.',
    publicStatus: 'published',
    reviewTone: 'loved_it',
    responseStatus: 'closed',
    title: 'Polished but still personal',
  },
  {
    body: 'I appreciated that the sweetness was balanced. The cookies tasted rich without being heavy.',
    businessResponse: 'Thank you. Balanced sweetness is one of our goals.',
    createdAtOffsetDays: 11,
    customerName: 'Rachel B.',
    publicStatus: 'published',
    reviewTone: 'loved_it',
    responseStatus: 'closed',
    title: 'Sweet without being too much',
  },
  {
    body: 'The cafe pickup was friendly and fast. I was in and out in under two minutes.',
    businessResponse: 'Thank you. Pickup should be simple once the order is ready.',
    createdAtOffsetDays: 12,
    customerName: 'Anonymous guest',
    publicStatus: 'published',
    reviewTone: 'loved_it',
    responseStatus: 'closed',
    title: 'Fast and friendly pickup',
  },
  {
    body: 'The oatmeal cookie had great texture. Chewy center, crisp edge, and not too much spice.',
    businessResponse: 'Thank you. We are glad the texture landed well.',
    createdAtOffsetDays: 13,
    customerName: 'Danielle C.',
    publicStatus: 'published',
    reviewTone: 'loved_it',
    responseStatus: 'closed',
    title: 'Best oatmeal cookie texture',
  },
  {
    body: 'The thank-you note in the box was a small detail, but it made the order feel cared for.',
    businessResponse: 'Thank you for noticing. Small details are part of hospitality.',
    createdAtOffsetDays: 14,
    customerName: 'Jonah W.',
    publicStatus: 'published',
    reviewTone: 'loved_it',
    responseStatus: 'closed',
    title: 'The box felt thoughtful',
  },
  {
    body: 'The cookies were a hit after dinner. We had just enough variety for everyone to find something they liked.',
    businessResponse: 'Thank you. Variety should make the tray easier to share.',
    createdAtOffsetDays: 15,
    customerName: 'Mei H.',
    publicStatus: 'published',
    reviewTone: 'loved_it',
    responseStatus: 'closed',
    title: 'Great variety for sharing',
  },
]

const legacyStarterTitles = [
  'Beautiful cookies, pickup labels needed work',
  'Soft texture was not what I expected',
]

export const ensureStarterReviews = async (payload: Payload) => {
  const now = new Date()
  const loosePayload = payload as LoosePayload

  for (const title of legacyStarterTitles) {
    const legacy = await loosePayload.find({
      collection: 'reviews',
      depth: 0,
      limit: 10,
      overrideAccess: true,
      pagination: false,
      where: {
        and: [{ tenantId: { equals: REVIEW_TENANT_ID } }, { title: { equals: title } }],
      },
    })

    for (const doc of legacy.docs) {
      if (!doc.id) continue

      await loosePayload.update({
        id: doc.id,
        collection: 'reviews',
        data: {
          publicStatus: 'declined',
        },
        overrideAccess: true,
      })
    }
  }

  for (const starterReview of starterReviews) {
    const createdAt = new Date(
      now.getTime() - 1000 * 60 * 60 * 24 * starterReview.createdAtOffsetDays,
    ).toISOString()
    const data = {
      actionLog: [],
      body: starterReview.body,
      businessResponse: starterReview.businessResponse,
      customerName: starterReview.customerName,
      fairnessNote: null,
      publicStatus: starterReview.publicStatus,
      reviewTone: starterReview.reviewTone,
      responseStatus: starterReview.responseStatus,
      tenantId: REVIEW_TENANT_ID,
      title: starterReview.title,
      visitContext: starterReview.visitContext,
    }

    const existing = await loosePayload.find({
      collection: 'reviews',
      depth: 0,
      limit: 1,
      overrideAccess: true,
      pagination: false,
      where: {
        and: [
          { tenantId: { equals: REVIEW_TENANT_ID } },
          { title: { equals: starterReview.title } },
        ],
      },
    })

    if (existing.docs[0]?.id) {
      await loosePayload.update({
        id: existing.docs[0].id,
        collection: 'reviews',
        data,
        overrideAccess: true,
      })
    } else {
      await loosePayload.create({
        collection: 'reviews',
        data: {
          ...data,
          createdAt,
        },
        overrideAccess: true,
      })
    }
  }
}

const shouldAutoSeedDemoReviews = () =>
  process.env.BWB_AUTO_SEED_DEMO_CONTENT === 'true' || process.env.VERCEL_ENV !== 'production'

/** Titles of the published cookies on the menu, for the reviews page's cookie filter. */
const getMenuCookieNames = async (payload: Payload): Promise<string[]> => {
  try {
    const categories = await (payload as LoosePayload).find({
      collection: 'categories',
      depth: 0,
      limit: 1,
      pagination: false,
      select: { slug: true },
      where: { slug: { equals: 'cookies' } },
    })
    const categoryId = categories.docs[0]?.id
    if (categoryId === undefined) return []

    const products = await (payload as LoosePayload).find({
      collection: 'products',
      depth: 0,
      draft: false,
      limit: 200,
      pagination: false,
      select: { title: true },
      sort: 'title',
      where: {
        and: [{ _status: { equals: 'published' } }, { categories: { contains: categoryId } }],
      },
    })
    return products.docs
      .map((product) => (typeof product.title === 'string' ? product.title : ''))
      .filter(Boolean)
  } catch (error) {
    // The filter is a nicety: without the menu, the page still lists every review.
    payload.logger.error({ err: error, msg: 'Could not load menu cookies for the review filter' })
    return []
  }
}

export const getReviewsPageData = async (payload: Payload): Promise<ReviewsPageData> => {
  if (shouldAutoSeedDemoReviews()) {
    await ensureStarterReviews(payload)
  }

  const [result, cookieNames] = await Promise.all([
    (payload as LoosePayload).find({
      collection: 'reviews',
      depth: 1,
      limit: 100,
      pagination: false,
      // The order document is never loaded for the public page; the review keeps its own copy
      // of the order date and items.
      select: { customerEmail: false, moderationNote: false, order: false },
      sort: '-createdAt',
      where: {
        and: [
          { tenantId: { equals: REVIEW_TENANT_ID } },
          { publicStatus: { equals: 'published' } },
        ],
      },
    }),
    getMenuCookieNames(payload),
  ])

  const cookiesIn = createCookieMatcher(cookieNames)
  const reviews = result.docs.map((doc) => {
    const review = serializeReview(doc)
    return { ...review, cookies: cookiesIn(review) }
  })

  return {
    reviews,
    stats: {
      changedCount: reviews.filter((review) => review.responseStatus === 'changed').length,
      publishedCount: reviews.length,
      stoodFirmCount: reviews.filter((review) => review.responseStatus === 'stood_firm').length,
    },
  }
}
