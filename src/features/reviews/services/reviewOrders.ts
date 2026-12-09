import type { Payload } from 'payload'

import { isCustomerUser, type CollectionAuthUser } from '@/access/utilities'
import type {
  OrderReviewState,
  ReviewLinkNotice,
  ReviewOrderChoice,
  ReviewWriteContext,
} from '@/features/reviews/types'
import { getAuthenticatedCustomer } from '@/utilities/getAuthenticatedCustomer'
import { buildCustomerLoginHref } from '@/utilities/routes'

// Everything in this file runs on the server with access overridden, and every id or token it
// is handed comes from the browser. An order is only ever returned after the query itself has
// proved it belongs to the writer: the signed-in customer owns it, or the request carries that
// order's access token. A wrong, foreign, malformed or nonexistent id or token all give the same
// `not_found`, after the same single query (or none), so guessing reveals nothing.

export type ResolvedReviewOrder = { id: number; createdAt: string; items: string[] }
export type ReviewOrderResolution =
  | { kind: 'ok'; order: ResolvedReviewOrder }
  | { kind: 'not_found' }
  | { kind: 'cancelled' }
  | { kind: 'already_reviewed'; reviewId: string; isPublished: boolean }

type Doc = Record<string, unknown>
type FindArgs = {
  collection: 'orders' | 'reviews'
  depth: number
  limit: number
  overrideAccess: true
  pagination?: boolean
  populate?: Record<string, Record<string, true>>
  select: Record<string, true>
  sort?: string
  where: Record<string, unknown>
}
type FindOnly = { find: (args: FindArgs) => Promise<{ docs: Doc[] }> }

const ORDER_TOKEN_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const ORDER_ID_PATTERN = /^\d{1,10}$/
const PICKER_WINDOW_DAYS = 180
export const PRESELECT_WINDOW_DAYS = 60
const PICKER_FETCH_LIMIT = 10
export const PICKER_MAX_CHOICES = 5
const DAY_MS = 24 * 60 * 60 * 1000

const orderSelect = { createdAt: true, items: true, status: true } as const
const orderPopulate = { products: { title: true } } as const

const finder = (payload: Payload) => payload as unknown as FindOnly

const toText = (value: unknown) => (typeof value === 'string' ? value.trim() : '')

/** Product titles of an order's top-level items: trimmed, de-duplicated, in order. */
export const getOrderItemTitles = (items: unknown): string[] => {
  if (!Array.isArray(items)) return []

  const titles: string[] = []

  for (const item of items) {
    if (!item || typeof item !== 'object') continue
    const product = (item as Doc).product
    if (!product || typeof product !== 'object') continue
    const title = toText((product as Doc).title)
    if (title && !titles.includes(title)) titles.push(title)
  }

  return titles
}

const toResolvedOrder = (doc: Doc): ResolvedReviewOrder | null => {
  const id = typeof doc.id === 'number' ? doc.id : Number(doc.id)
  if (!Number.isSafeInteger(id)) return null

  return {
    createdAt: typeof doc.createdAt === 'string' ? doc.createdAt : '',
    id,
    items: getOrderItemTitles(doc.items),
  }
}

/** Decides whether the writer may attach this order. See the comment at the top of the file. */
export async function resolveReviewOrder({
  orderId,
  orderToken,
  payload,
  user,
}: {
  payload: Payload
  user: CollectionAuthUser | null
  orderId?: string | null
  orderToken?: string | null
}): Promise<ReviewOrderResolution> {
  const id = typeof orderId === 'string' ? orderId.trim() : ''
  const token = typeof orderToken === 'string' ? orderToken.trim() : ''

  if (id && token) return { kind: 'not_found' }
  if (!id && !token) return { kind: 'not_found' }

  let where: Record<string, unknown>

  if (token) {
    if (!ORDER_TOKEN_PATTERN.test(token)) return { kind: 'not_found' }
    // The token proves ownership; the session is not consulted.
    where = { accessToken: { equals: token } }
  } else {
    if (!ORDER_ID_PATTERN.test(id)) return { kind: 'not_found' }
    // Admin sessions and signed-out visitors count as "not signed in" here.
    if (!user || !isCustomerUser(user) || user.id == null) return { kind: 'not_found' }
    // "Does not exist" and "belongs to someone else" are the same query and the same answer.
    where = { and: [{ id: { equals: Number(id) } }, { customer: { equals: user.id } }] }
  }

  const found = await finder(payload).find({
    collection: 'orders',
    depth: 1,
    limit: 1,
    overrideAccess: true,
    populate: orderPopulate,
    select: orderSelect,
    where,
  })

  const doc = found.docs[0]
  const order = doc ? toResolvedOrder(doc) : null
  if (!doc || !order) return { kind: 'not_found' }

  // Ownership is proved from here on, so these answers reveal nothing to a guesser.
  if (doc.status === 'cancelled') return { kind: 'cancelled' }

  const existing = await finder(payload).find({
    collection: 'reviews',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    select: { publicStatus: true },
    where: { order: { equals: order.id } },
  })

  const review = existing.docs[0]
  if (review) {
    return {
      isPublished: review.publicStatus === 'published',
      kind: 'already_reviewed',
      reviewId: String(review.id),
    }
  }

  return { kind: 'ok', order }
}

/** Keyed by String(orderId). Orders without a review are absent. One query. */
export async function getOrderReviewStates({
  orderIds,
  payload,
}: {
  payload: Payload
  orderIds: Array<number | string>
}): Promise<Map<string, OrderReviewState>> {
  const states = new Map<string, OrderReviewState>()
  const ids = [
    ...new Set(
      orderIds
        .map((value) => (typeof value === 'number' ? value : Number(String(value).trim())))
        .filter((value) => Number.isSafeInteger(value) && value > 0),
    ),
  ]

  if (ids.length === 0) return states

  const result = await finder(payload).find({
    collection: 'reviews',
    depth: 0,
    limit: ids.length,
    overrideAccess: true,
    pagination: false,
    select: { order: true, publicStatus: true },
    where: { order: { in: ids } },
  })

  for (const review of result.docs) {
    const order = review.order
    const orderKey =
      order && typeof order === 'object' ? String((order as Doc).id) : String(order ?? '')
    if (!orderKey) continue
    states.set(orderKey, {
      isPublished: review.publicStatus === 'published',
      reviewId: String(review.id),
    })
  }

  return states
}

const firstParam = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value)?.trim() ?? ''

/** "Victor Liang" -> "Victor L."; one word -> that word; nothing else about the account. */
export const getSuggestedReviewName = (name: unknown): string => {
  const words = toText(name).split(/\s+/).filter(Boolean)
  if (words.length === 0) return ''
  if (words.length === 1) return words[0]
  const last = words[words.length - 1]
  return `${words[0]} ${Array.from(last)[0]?.toUpperCase() ?? ''}.`
}

const daysSince = (iso: string, now: number) => {
  const time = new Date(iso).getTime()
  return Number.isNaN(time) ? Number.POSITIVE_INFINITY : (now - time) / DAY_MS
}

const getEligibleOrderChoices = async ({
  now,
  payload,
  user,
}: {
  now: number
  payload: Payload
  user: CollectionAuthUser
}): Promise<Array<ReviewOrderChoice & { orderId: number }>> => {
  const orders = await finder(payload).find({
    collection: 'orders',
    depth: 1,
    limit: PICKER_FETCH_LIMIT,
    overrideAccess: true,
    pagination: false,
    populate: orderPopulate,
    select: orderSelect,
    sort: '-createdAt',
    where: {
      and: [
        { customer: { equals: user.id } },
        { status: { not_equals: 'cancelled' } },
        {
          createdAt: {
            greater_than_equal: new Date(now - PICKER_WINDOW_DAYS * DAY_MS).toISOString(),
          },
        },
      ],
    },
  })

  const resolved = orders.docs
    .map(toResolvedOrder)
    .filter((order): order is ResolvedReviewOrder => Boolean(order))

  if (resolved.length === 0) return []

  const reviewed = await getOrderReviewStates({
    orderIds: resolved.map((order) => order.id),
    payload,
  })

  return resolved
    .filter((order) => !reviewed.has(String(order.id)))
    .map((order) => ({
      items: order.items,
      key: `id-${order.id}`,
      orderId: order.id,
      orderedOn: order.createdAt,
      proof: { kind: 'id' as const, orderId: String(order.id) },
    }))
}

const stripOrderId = ({ orderId: _orderId, ...choice }: ReviewOrderChoice & { orderId: number }) =>
  choice

/** Everything the write sheet needs, worked out on the server for this request. */
export async function getReviewWriteContext({
  headers,
  params,
  payload,
}: {
  payload: Payload
  headers: Headers
  params: {
    write?: string | string[]
    orderId?: string | string[]
    orderToken?: string | string[]
  }
}): Promise<ReviewWriteContext> {
  const user = await getAuthenticatedCustomer(payload, headers)
  const now = Date.now()
  const write = firstParam(params.write)
  const orderId = firstParam(params.orderId)
  const orderToken = firstParam(params.orderToken)

  let notice: ReviewLinkNotice | null = null
  let existingReviewId: string | null = null
  let preselected: { choice: ReviewOrderChoice; orderId: number } | null = null

  if (orderToken || orderId) {
    let resolution: ReviewOrderResolution

    if (orderToken) {
      resolution = await resolveReviewOrder({ orderToken, payload, user: null })
    } else if (!user) {
      resolution = { kind: 'not_found' }
      notice = 'sign_in'
    } else {
      resolution = await resolveReviewOrder({ orderId, payload, user })
    }

    if (!notice) {
      switch (resolution.kind) {
        case 'ok': {
          const { order } = resolution
          preselected = {
            choice: {
              items: order.items,
              key: orderToken ? 'token' : `id-${order.id}`,
              orderedOn: order.createdAt,
              proof: orderToken
                ? { kind: 'token', orderToken }
                : { kind: 'id', orderId: String(order.id) },
            },
            orderId: order.id,
          }
          break
        }
        case 'already_reviewed':
          notice = 'already_reviewed'
          existingReviewId = resolution.isPublished ? resolution.reviewId : null
          break
        case 'cancelled':
          notice = 'cancelled'
          break
        default:
          notice = 'not_found'
      }
    }
  }

  let choices: ReviewOrderChoice[] = []

  if (user) {
    const eligible = await getEligibleOrderChoices({ now, payload, user })
    // The preselected order replaces its twin (an id pick) or goes first (a token pick).
    const others = preselected
      ? eligible.filter((choice) => choice.orderId !== preselected?.orderId)
      : eligible

    if (preselected?.choice.proof.kind === 'token') {
      choices = [preselected.choice, ...others.slice(0, PICKER_MAX_CHOICES).map(stripOrderId)]
    } else if (preselected) {
      const merged = [
        { ...preselected.choice, orderId: preselected.orderId },
        ...others.slice(0, PICKER_MAX_CHOICES - 1),
      ].sort((a, b) => new Date(b.orderedOn).getTime() - new Date(a.orderedOn).getTime())
      choices = merged.map(stripOrderId)
    } else {
      choices = eligible.slice(0, PICKER_MAX_CHOICES).map(stripOrderId)
    }
  } else if (preselected) {
    choices = [preselected.choice]
  }

  // With a notice the link the customer followed could not be used; do not quietly pick a
  // different order for them.
  const selectedKey = preselected
    ? preselected.choice.key
    : !notice && choices[0] && daysSince(choices[0].orderedOn, now) <= PRESELECT_WINDOW_DAYS
      ? choices[0].key
      : null

  return {
    choices,
    existingReviewId,
    isSignedIn: Boolean(user),
    notice,
    openOnLoad: write === '1',
    selectedKey,
    signInHref: buildCustomerLoginHref({
      redirect:
        '/reviews?write=1' +
        (notice === 'sign_in' && ORDER_ID_PATTERN.test(orderId) ? `&orderId=${orderId}` : ''),
    }),
    suggestedName: user ? getSuggestedReviewName(user.name) : '',
  }
}
