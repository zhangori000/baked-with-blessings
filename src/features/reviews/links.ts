// Links into the reviews page. No server imports: safe in client components.
import { reviewsHref } from '@/utilities/routes'

export const reviewAnchorId = (reviewId: string): string => `review-${reviewId}`

export const buildReviewAnchorHref = (reviewId: string): string =>
  `${reviewsHref}#${reviewAnchorId(reviewId)}`

export const buildReviewWriteHref = (
  proof: { orderId: number | string } | { orderToken: string },
): string => {
  const params = new URLSearchParams({ write: '1' })

  if ('orderToken' in proof) {
    params.set('orderToken', proof.orderToken)
  } else {
    params.set('orderId', String(proof.orderId))
  }

  return `${reviewsHref}?${params.toString()}`
}
