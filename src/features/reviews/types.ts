import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'

export const REVIEW_TENANT_ID = 'baked-with-blessings'

/** How many photos a customer can attach to one review. */
export const MAX_REVIEW_PHOTOS = 4

export const reviewStatuses = ['under_review', 'published', 'declined'] as const
export const reviewResponseStatuses = [
  'listening',
  'investigating',
  'changed',
  'stood_firm',
  'closed',
] as const
export const reviewTones = ['loved_it', 'suggestion'] as const

export type ReviewStatus = (typeof reviewStatuses)[number]
export type ReviewResponseStatus = (typeof reviewResponseStatuses)[number]
export type ReviewTone = (typeof reviewTones)[number]

export type PublicReviewPhoto = {
  alt: string
  height?: number | null
  id: string
  url: string
  width?: number | null
}

export type PublicReviewAction = {
  date: string
  title: string
  detail: string
}

export type PublicReviewSocial = {
  href?: string
  label: string
  value: string
}

export type PublicReview = {
  actionLog: PublicReviewAction[]
  businessResponse?: string
  businessResponseRichText?: SerializedEditorState
  createdAt: string
  customerName: string
  fairnessNote?: string
  id: string
  photos: PublicReviewPhoto[]
  publicSocials: PublicReviewSocial[]
  /** The customer's own 1 to 5 stars; null when they did not pick any. */
  rating: number | null
  reviewTone: ReviewTone
  responseStatus: ReviewResponseStatus
  title: string
  visitContext?: string
  body: string
  /** What the public may see about the linked order. Never an order id. */
  order: PublicReviewOrder | null
  /** Plain text of the bakery reply, whitespace collapsed; null when there is no reply. */
  replyPreview: string | null
  /** Menu cookies this review ordered or names, A to Z. Filled by getReviewsPageData. */
  cookies: string[]
}

export type ReviewsPageData = {
  reviews: PublicReview[]
  stats: {
    changedCount: number
    publishedCount: number
    stoodFirmCount: number
  }
}

export type PublicReviewOrder = {
  /** ISO timestamp of the order (orders.createdAt). */
  orderedOn: string
  /** Product titles at the time of linking, de-duplicated, in order. */
  items: string[]
}

export type ReviewOrderProof =
  | { kind: 'id'; orderId: string }
  | { kind: 'token'; orderToken: string }

export type ReviewOrderChoice = {
  /** React key and radio value: `id-${orderId}` or 'token'. Never shown as text. */
  key: string
  proof: ReviewOrderProof
  orderedOn: string
  items: string[]
}

/** POST /api/reviews/device-orders: guest orders remembered on this device that can be reviewed. */
export type DeviceOrdersResponse = {
  choices: ReviewOrderChoice[]
  /** Codes the server no longer accepts; the browser drops them. */
  forget: string[]
  /** The newest order, if recent; picked for the guest the way signed-in customers get theirs. */
  suggestedKey: string | null
}

export type ReviewLinkNotice = 'not_found' | 'already_reviewed' | 'cancelled' | 'sign_in'

export type ReviewWriteContext = {
  isSignedIn: boolean
  /** "Victor L." for signed-in customers with a name; '' otherwise. */
  suggestedName: string
  /** Up to 5 (6 with a token pick) eligible orders, newest first, preselected one included. */
  choices: ReviewOrderChoice[]
  /** Key of the choice selected when the sheet opens; null = none. */
  selectedKey: string | null
  notice: ReviewLinkNotice | null
  /** Set only with notice 'already_reviewed' when that review is published. */
  existingReviewId: string | null
  /** True when the URL had write=1. */
  openOnLoad: boolean
  signInHref: string
}

export type ReviewSubmitErrorCode =
  | 'invalid'
  | 'order_not_found'
  | 'order_cancelled'
  | 'order_already_reviewed'
  | 'server'

export type ReviewSubmitResponse =
  | { success: true; review: { id: string } }
  | { success: false; error: string; code: ReviewSubmitErrorCode }

export type OrderReviewState = { reviewId: string; isPublished: boolean }
