import type { File, Payload } from 'payload'

import type { CollectionAuthUser } from '@/access/utilities'
import { REVIEW_PHOTOS_SLUG } from '@/features/reviews/collections/ReviewPhotos'
import {
  MAX_REVIEW_PHOTO_BYTES,
  MAX_REVIEW_PHOTOS,
  cleanReviewPhoto,
} from '@/features/reviews/services/reviewPhotoFiles'
import {
  resolveReviewOrder,
  type ResolvedReviewOrder,
} from '@/features/reviews/services/reviewOrders'
import { parseReviewRating } from '@/features/reviews/ratings'
import { REVIEW_TENANT_ID, type ReviewSubmitErrorCode } from '@/features/reviews/types'
import { businessTimeZone } from '@/utilities/businessInfo'
import { getOwnerReviewNotificationRecipients } from '@/utilities/email/contactChannels'
import { decorateEmailEnvelope } from '@/utilities/email/decorateEmailEnvelope'
import { getServerSideURL } from '@/utilities/getURL'

type LoosePayload = Payload & {
  create: (args: unknown) => Promise<Record<string, unknown>>
}

export class ReviewSubmissionError extends Error {
  status: number
  code: ReviewSubmitErrorCode

  constructor(message: string, status: number, code: ReviewSubmitErrorCode) {
    super(message)
    this.name = 'ReviewSubmissionError'
    this.status = status
    this.code = code
  }
}

const invalid = (message: string) => new ReviewSubmissionError(message, 400, 'invalid')

// The same message for every way an order can fail to prove itself (spec 4.3).
const ORDER_NOT_FOUND_MESSAGE = 'We couldn’t link that order.'
const ORDER_CANCELLED_MESSAGE = 'That order was cancelled, so it can’t be linked.'
const ORDER_ALREADY_REVIEWED_MESSAGE = 'You already reviewed this order.'
const MAX_ORDERED_ITEMS_LENGTH = 1000

const orderAlreadyReviewed = () =>
  new ReviewSubmissionError(ORDER_ALREADY_REVIEWED_MESSAGE, 409, 'order_already_reviewed')

/** A second review for the same order hit the unique index on `reviews.order_id`. */
const isOrderUniqueViolation = (error: unknown): boolean => {
  if (!error || typeof error !== 'object') return false

  const candidate = error as {
    cause?: unknown
    code?: unknown
    constraint?: unknown
    data?: { errors?: Array<{ path?: unknown }> }
    name?: unknown
  }

  if (
    candidate.name === 'ValidationError' &&
    Array.isArray(candidate.data?.errors) &&
    candidate.data.errors.some((entry) => entry?.path === 'order')
  ) {
    return true
  }

  if (candidate.code === '23505') return true

  return candidate.cause !== undefined && candidate.cause !== error
    ? isOrderUniqueViolation(candidate.cause)
    : false
}

const formatOwnerOrderDate = (iso: string) => {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'short',
    timeZone: businessTimeZone,
    year: 'numeric',
  }).format(date)
}

const MAX_OTHER_CONTACT_LENGTH = 800

const cleanText = (value: FormDataEntryValue | null, fallback = '', maxLength = 240) => {
  const text = typeof value === 'string' ? value : fallback
  return text.replace(/\s+/g, ' ').trim().slice(0, maxLength)
}

const cleanLongText = (value: FormDataEntryValue | null) => {
  return typeof value === 'string' ? value.trim() : ''
}

const cleanOptionalUrl = (value: FormDataEntryValue | null) => {
  const text = cleanText(value, '', 500)
  if (!text) return ''
  return /^https?:\/\//i.test(text) ? text : `https://${text}`
}

const cleanInstagramHandle = (value: FormDataEntryValue | null) => {
  const text = cleanText(value, '', 80)
  if (!text) return ''
  return text.startsWith('@') ? text : `@${text.replace(/^@+/, '')}`
}

const cleanOptionalSocialID = (value: FormDataEntryValue | null) => cleanText(value, '', 120)

const cleanCheckbox = (value: FormDataEntryValue | null) => value === 'on' || value === 'true'

const escapeHTML = (value: unknown) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

// The customer's own file name never goes along: it can carry their name or a date.
const toPhotoFile = (data: Buffer, index: number): File => ({
  data,
  mimetype: 'image/jpeg',
  name: `review-photo-${index + 1}.jpg`,
  size: data.byteLength,
})

const deletePhotos = async (payload: Payload, ids: Array<number | string>) => {
  if (!ids.length) return
  try {
    await payload.delete({
      collection: REVIEW_PHOTOS_SLUG,
      overrideAccess: true,
      where: { id: { in: ids } },
    })
  } catch (error) {
    payload.logger.error(
      { err: error, photoIDs: ids },
      'Could not remove photos of a failed review',
    )
  }
}

const sendOwnerReviewNotification = async ({
  order,
  payload,
  review,
}: {
  order?: ResolvedReviewOrder | null
  payload: Payload
  review: Record<string, unknown>
}) => {
  const to = getOwnerReviewNotificationRecipients()

  const companyName =
    process.env.COMPANY_NAME?.trim() || process.env.SITE_NAME?.trim() || 'Baked with Blessings'
  const serverURL = getServerSideURL()
  const reviewID = review.id
  const adminURL = `${serverURL}/admin/collections/reviews/${reviewID}`
  const submittedAt =
    typeof review.createdAt === 'string'
      ? new Date(review.createdAt).toLocaleString('en-US')
      : new Date().toLocaleString('en-US')
  const customerName =
    typeof review.customerName === 'string' ? review.customerName : 'Bakery guest'
  const customerEmail = typeof review.customerEmail === 'string' ? review.customerEmail : ''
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
  const instagramVisibility = review.instagramHandlePublic ? 'public' : 'private'
  const linkedinVisibility = review.linkedinUrlPublic ? 'public' : 'private'
  const discordVisibility = review.discordUsernamePublic ? 'public' : 'private'
  const leagueVisibility = review.leagueUsernamePublic ? 'public' : 'private'
  const nintendoVisibility = review.nintendoIdPublic ? 'public' : 'private'
  const ptcgVisibility = review.ptcgIdPublic ? 'public' : 'private'
  const otherContactVisibility = review.otherContactPublic ? 'public' : 'private'
  const title = typeof review.title === 'string' ? review.title : 'Untitled review'
  const body = typeof review.body === 'string' ? review.body : ''
  const visitContext = typeof review.visitContext === 'string' ? review.visitContext : ''
  const reviewTone = review.reviewTone === 'suggestion' ? 'Suggestion' : 'Loved it'
  const stars = parseReviewRating(review.rating)
  const starsLine = stars ? `${stars} of 5` : 'none picked'
  const photoCount = Array.isArray(review.customerPhotos) ? review.customerPhotos.length : 0
  const photosLine = photoCount
    ? `${photoCount} waiting for you. They stay off the site until you open the review, look at them, and tick "Show customer photos on the site".`
    : null
  const subject = `New published ${companyName} review - ${title}`
  // Private email to the owner: the order number is fine here, never on the public page.
  const orderDate = order ? formatOwnerOrderDate(order.createdAt) : ''
  const orderItems = order ? order.items.join(', ') : ''
  const orderLine = order
    ? `Order: #${order.id}${orderDate ? ` from ${orderDate}` : ''}${orderItems ? ` (${orderItems})` : ''}`
    : null
  const orderAdminURL = order ? `${serverURL}/admin/collections/orders/${order.id}` : ''
  const orderAdminLine = order ? `Order in Payload admin: ${orderAdminURL}` : null

  const contactLines = [
    customerEmail ? `Customer email: ${customerEmail}` : null,
    instagramHandle ? `Instagram (${instagramVisibility}): ${instagramHandle}` : null,
    linkedinUrl ? `LinkedIn (${linkedinVisibility}): ${linkedinUrl}` : null,
    discordUsername ? `Discord (${discordVisibility}): ${discordUsername}` : null,
    leagueUsername ? `League (${leagueVisibility}): ${leagueUsername}` : null,
    nintendoId ? `Nintendo ID (${nintendoVisibility}): ${nintendoId}` : null,
    ptcgId ? `PTCG ID (${ptcgVisibility}): ${ptcgId}` : null,
    otherContact ? `Other contact (${otherContactVisibility}): ${otherContact}` : null,
  ].filter((line): line is string => typeof line === 'string')

  const text = [
    `New published review for ${companyName}`,
    '',
    `Title: ${title}`,
    `Tone: ${reviewTone}`,
    `Stars: ${starsLine}`,
    photosLine ? `Photos: ${photosLine}` : null,
    `Customer: ${customerName}`,
    orderLine,
    orderAdminLine,
    ...contactLines,
    visitContext ? `Visit context: ${visitContext}` : null,
    `Submitted: ${submittedAt}`,
    '',
    'Review',
    body,
    '',
    `Review in Payload admin: ${adminURL}`,
  ]
    .filter((line): line is string => typeof line === 'string')
    .join('\n')

  const html = `
    <h1>New published review</h1>
    <p><strong>Title:</strong> ${escapeHTML(title)}</p>
    <p><strong>Tone:</strong> ${escapeHTML(reviewTone)}</p>
    <p><strong>Stars:</strong> ${escapeHTML(starsLine)}</p>
    ${photosLine ? `<p><strong>Photos:</strong> ${escapeHTML(photosLine)} <a href="${escapeHTML(adminURL)}">Open the review</a></p>` : ''}
    <p><strong>Customer:</strong> ${escapeHTML(customerName)}</p>
    ${orderLine ? `<p>${escapeHTML(orderLine)}</p>` : ''}
    ${orderAdminLine ? `<p>Order in Payload admin: <a href="${escapeHTML(orderAdminURL)}">${escapeHTML(orderAdminURL)}</a></p>` : ''}
    ${customerEmail ? `<p><strong>Customer email:</strong> ${escapeHTML(customerEmail)}</p>` : ''}
    ${instagramHandle ? `<p><strong>Instagram (${escapeHTML(instagramVisibility)}):</strong> ${escapeHTML(instagramHandle)}</p>` : ''}
    ${linkedinUrl ? `<p><strong>LinkedIn (${escapeHTML(linkedinVisibility)}):</strong> ${escapeHTML(linkedinUrl)}</p>` : ''}
    ${discordUsername ? `<p><strong>Discord (${escapeHTML(discordVisibility)}):</strong> ${escapeHTML(discordUsername)}</p>` : ''}
    ${leagueUsername ? `<p><strong>League (${escapeHTML(leagueVisibility)}):</strong> ${escapeHTML(leagueUsername)}</p>` : ''}
    ${nintendoId ? `<p><strong>Nintendo ID (${escapeHTML(nintendoVisibility)}):</strong> ${escapeHTML(nintendoId)}</p>` : ''}
    ${ptcgId ? `<p><strong>PTCG ID (${escapeHTML(ptcgVisibility)}):</strong> ${escapeHTML(ptcgId)}</p>` : ''}
    ${otherContact ? `<p><strong>Other contact (${escapeHTML(otherContactVisibility)}):</strong> ${escapeHTML(otherContact).replace(/\n/g, '<br />')}</p>` : ''}
    ${visitContext ? `<p><strong>Visit context:</strong> ${escapeHTML(visitContext)}</p>` : ''}
    <p><strong>Submitted:</strong> ${escapeHTML(submittedAt)}</p>
    <h2>Review</h2>
    <p>${escapeHTML(body).replace(/\n/g, '<br />')}</p>
    <p><a href="${escapeHTML(adminURL)}">Open this review in Payload admin</a></p>
  `

  await payload.sendEmail(
    decorateEmailEnvelope({
      html,
      replyTo: customerEmail || undefined,
      subject,
      text,
      to,
    }),
  )
}

export const createReviewSubmission = async ({
  formData,
  payload,
  user = null,
}: {
  formData: FormData
  payload: Payload
  user?: CollectionAuthUser | null
}): Promise<{ id: string }> => {
  const customerName = cleanText(formData.get('customerName')) || 'Bakery guest'
  const customerEmail = cleanText(formData.get('customerEmail'))
  const instagramHandle = cleanInstagramHandle(formData.get('instagramHandle'))
  const instagramHandlePublic = Boolean(
    instagramHandle && cleanCheckbox(formData.get('instagramHandlePublic')),
  )
  const linkedinUrl = cleanOptionalUrl(formData.get('linkedinUrl'))
  const linkedinUrlPublic = Boolean(linkedinUrl && cleanCheckbox(formData.get('linkedinUrlPublic')))
  const discordUsername = cleanOptionalSocialID(formData.get('discordUsername'))
  const discordUsernamePublic = Boolean(
    discordUsername && cleanCheckbox(formData.get('discordUsernamePublic')),
  )
  const leagueUsername = cleanOptionalSocialID(formData.get('leagueUsername'))
  const leagueUsernamePublic = Boolean(
    leagueUsername && cleanCheckbox(formData.get('leagueUsernamePublic')),
  )
  const nintendoId = cleanOptionalSocialID(formData.get('nintendoId'))
  const nintendoIdPublic = Boolean(nintendoId && cleanCheckbox(formData.get('nintendoIdPublic')))
  const ptcgId = cleanOptionalSocialID(formData.get('ptcgId'))
  const ptcgIdPublic = Boolean(ptcgId && cleanCheckbox(formData.get('ptcgIdPublic')))
  const otherContact = cleanLongText(formData.get('otherContact')).slice(
    0,
    MAX_OTHER_CONTACT_LENGTH,
  )
  const otherContactPublic = Boolean(
    otherContact && cleanCheckbox(formData.get('otherContactPublic')),
  )
  const title = cleanText(formData.get('title'))
  const body = cleanLongText(formData.get('body'))
  const visitContext = cleanText(formData.get('visitContext'))
  const reviewTone =
    cleanText(formData.get('reviewTone')) === 'suggestion' ? 'suggestion' : 'loved_it'
  // Optional. Anything sent that is not a whole number from 1 to 5 is refused, not guessed at.
  const ratingInput = cleanText(formData.get('rating'), '', 4)
  const rating = ratingInput ? parseReviewRating(ratingInput) : null
  if (ratingInput && rating === null) {
    throw invalid('Stars must be a whole number from 1 to 5.')
  }

  if (!title) {
    throw invalid('Please add a review title.')
  }

  if (!body) {
    throw invalid('Please write your review.')
  }

  const photoFiles = formData
    .getAll('photos')
    .filter((value): value is globalThis.File => value instanceof File && value.size > 0)

  if (photoFiles.length > MAX_REVIEW_PHOTOS) {
    throw invalid(`Add up to ${MAX_REVIEW_PHOTOS} photos.`)
  }

  if (photoFiles.some((photo) => photo.size > MAX_REVIEW_PHOTO_BYTES)) {
    throw invalid('Each photo must be 4MB or smaller.')
  }

  // Order link: only after the server has proved the order belongs to the writer. Any failure
  // refuses the whole post; the review is never saved without the order behind their back.
  const orderId = cleanText(formData.get('orderId'), '', 20)
  const orderToken = cleanText(formData.get('orderToken'), '', 64)
  let order: ResolvedReviewOrder | null = null

  if (orderId || orderToken) {
    const resolution = await resolveReviewOrder({ orderId, orderToken, payload, user })

    switch (resolution.kind) {
      case 'ok':
        order = resolution.order
        break
      case 'cancelled':
        throw new ReviewSubmissionError(ORDER_CANCELLED_MESSAGE, 400, 'order_cancelled')
      case 'already_reviewed':
        throw orderAlreadyReviewed()
      default:
        throw new ReviewSubmissionError(ORDER_NOT_FOUND_MESSAGE, 400, 'order_not_found')
    }
  }

  // Photos only come with a review of a real order: one review per order keeps uploads to the
  // people who bought something, and the owner approves every photo before it shows.
  if (photoFiles.length > 0 && !order) {
    throw invalid('Photos can be added when you review one of your orders.')
  }

  // Clean every photo before saving any, so one bad file leaves nothing behind.
  const cleanedPhotos: Buffer[] = []
  for (const photo of photoFiles) {
    try {
      cleanedPhotos.push((await cleanReviewPhoto(Buffer.from(await photo.arrayBuffer()))).data)
    } catch {
      throw invalid("One of the photos couldn't be opened. Try a JPG or PNG.")
    }
  }

  const photoIds: Array<number | string> = []
  try {
    for (const [index, data] of cleanedPhotos.entries()) {
      const photo = await (payload as LoosePayload).create({
        collection: REVIEW_PHOTOS_SLUG,
        data: { alt: `Photo from ${customerName}`, approved: false },
        file: toPhotoFile(data, index),
        overrideAccess: true,
      })
      photoIds.push(photo.id as number | string)
    }
  } catch (error) {
    await deletePhotos(payload, photoIds)
    throw error
  }

  const orderData = order
    ? {
        order: order.id,
        orderedItems: order.items.join('\n').slice(0, MAX_ORDERED_ITEMS_LENGTH),
        orderedOn: order.createdAt,
      }
    : {}

  let review: Record<string, unknown>

  try {
    review = await (payload as LoosePayload).create({
      collection: 'reviews',
      data: {
        ...orderData,
        body,
        customerEmail: customerEmail || undefined,
        customerName,
        instagramHandle: instagramHandle || undefined,
        instagramHandlePublic,
        linkedinUrl: linkedinUrl || undefined,
        linkedinUrlPublic,
        discordUsername: discordUsername || undefined,
        discordUsernamePublic,
        leagueUsername: leagueUsername || undefined,
        leagueUsernamePublic,
        nintendoId: nintendoId || undefined,
        nintendoIdPublic,
        ptcgId: ptcgId || undefined,
        ptcgIdPublic,
        otherContact: otherContact || undefined,
        otherContactPublic,
        customerPhotos: photoIds,
        customerPhotosApproved: false,
        publicStatus: 'published',
        rating,
        reviewTone,
        responseStatus: 'listening',
        tenantId: REVIEW_TENANT_ID,
        title,
        visitContext: visitContext || undefined,
      },
      overrideAccess: true,
    })
  } catch (error) {
    await deletePhotos(payload, photoIds)
    // Two tabs, one order: the unique index wins the race.
    if (order && isOrderUniqueViolation(error)) throw orderAlreadyReviewed()
    throw error
  }

  try {
    await sendOwnerReviewNotification({
      order,
      payload,
      review,
    })
  } catch (error) {
    payload.logger.error({ err: error, reviewID: review.id }, 'Owner review notification failed')
  }

  return {
    id: String(review.id),
  }
}
