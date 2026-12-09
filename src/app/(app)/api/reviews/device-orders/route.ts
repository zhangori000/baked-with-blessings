import { isDeviceOrderToken } from '@/features/reviews/deviceOrders'
import {
  PICKER_MAX_CHOICES,
  PRESELECT_WINDOW_DAYS,
  resolveReviewOrder,
} from '@/features/reviews/services/reviewOrders'
import type { DeviceOrdersResponse, ReviewOrderChoice } from '@/features/reviews/types'
import config from '@/payload.config'
import { getPayload } from 'payload'

/**
 * POST { tokens: string[] } -> the guest orders placed on this device that can still be reviewed.
 *
 * Each token is an order's private link code, kept in this browser by the order page. A token
 * proves the order the same way the review form's `orderToken` does, so this only answers about
 * orders the caller could already open. Codes that no longer work come back in `forget`.
 * `suggestedKey` follows the signed-in rule: the newest order, if it is recent.
 */

const MAX_TOKENS = 10

const EMPTY: DeviceOrdersResponse = { choices: [], forget: [], suggestedKey: null }
const DAY_MS = 24 * 60 * 60 * 1000

const isCrossSite = (request: Request) => {
  const origin = request.headers.get('origin')
  if (!origin) return false

  try {
    return new URL(origin).host !== request.headers.get('host')
  } catch {
    return true
  }
}

const reply = (body: DeviceOrdersResponse, status = 200) =>
  Response.json(body, { headers: { 'Cache-Control': 'no-store' }, status })

export const POST = async (request: Request) => {
  if (isCrossSite(request)) return reply(EMPTY, 403)

  const body: unknown = await request.json().catch(() => null)
  const raw = body && typeof body === 'object' ? (body as { tokens?: unknown }).tokens : null
  const tokens = Array.isArray(raw)
    ? [...new Set(raw.filter(isDeviceOrderToken))].slice(0, MAX_TOKENS)
    : []

  if (!tokens.length) return reply(EMPTY)

  const payload = await getPayload({ config })
  const choices: ReviewOrderChoice[] = []
  const forget: string[] = []

  try {
    const results = await Promise.all(
      tokens.map((orderToken) => resolveReviewOrder({ orderToken, payload, user: null })),
    )

    results.forEach((result, index) => {
      const orderToken = tokens[index] as string
      if (result.kind !== 'ok') {
        forget.push(orderToken)
        return
      }
      choices.push({
        items: result.order.items,
        key: `device-${result.order.id}`,
        orderedOn: result.order.createdAt,
        proof: { kind: 'token', orderToken },
      })
    })
  } catch (error) {
    payload.logger.error({ err: error }, 'Device order lookup failed')
    return reply(EMPTY, 500)
  }

  choices.sort((a, b) => new Date(b.orderedOn).getTime() - new Date(a.orderedOn).getTime())
  const newest = choices[0]
  const suggestedKey =
    newest && Date.now() - new Date(newest.orderedOn).getTime() <= PRESELECT_WINDOW_DAYS * DAY_MS
      ? newest.key
      : null

  return reply({ choices: choices.slice(0, PICKER_MAX_CHOICES), forget, suggestedKey })
}
