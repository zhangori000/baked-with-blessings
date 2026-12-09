import { isCustomerUser, type CollectionAuthUser } from '@/access/utilities'
import {
  ReviewSubmissionError,
  createReviewSubmission,
} from '@/features/reviews/services/reviewMutations'
import type { ReviewSubmitResponse } from '@/features/reviews/types'
import config from '@/payload.config'
import { getPayload } from 'payload'

const SERVER_ERROR_MESSAGE = 'Something went wrong. Please try again.'

const reply = (body: ReviewSubmitResponse, status = 200) => Response.json(body, { status })

/** A request sent from another site never gets to act as the signed-in customer. */
const isCrossSite = (request: Request) => {
  const origin = request.headers.get('origin')
  if (!origin) return false

  try {
    return new URL(origin).host !== request.headers.get('host')
  } catch {
    return true
  }
}

export const POST = async (request: Request) => {
  const payload = await getPayload({ config })

  try {
    const { user: authUser } = await payload.auth({ headers: request.headers })
    // Cross-site requests are treated as signed out, so an orderId from them fails as not found.
    const user: CollectionAuthUser | null =
      !isCrossSite(request) && isCustomerUser(authUser) ? authUser : null

    const formData = await request.formData()
    const review = await createReviewSubmission({ formData, payload, user })

    // Only the review id goes back; never an order id or token.
    return reply({ review: { id: String(review.id) }, success: true })
  } catch (error) {
    if (error instanceof ReviewSubmissionError) {
      return reply({ code: error.code, error: error.message, success: false }, error.status)
    }

    payload.logger.error({ err: error }, 'Review submission failed')

    return reply({ code: 'server', error: SERVER_ERROR_MESSAGE, success: false }, 500)
  }
}
