import type { Order } from '@/payload-types'
import type { Metadata } from 'next'

import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'
import { BakeryPageSurface } from '@/design-system/bakery'

import { OrderItem } from '@/components/OrderItem'
import { headers as getHeaders } from 'next/headers'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { redirect } from 'next/navigation'
import { getAuthenticatedCustomer } from '@/utilities/getAuthenticatedCustomer'
import { buildCustomerLoginHref } from '@/utilities/routes'
import { formatDateTime } from '@/utilities/formatDateTime'
import { buildReviewAnchorHref, buildReviewWriteHref } from '@/features/reviews/links'
import { getOrderReviewStates } from '@/features/reviews/services/reviewOrders'
import type { OrderReviewState } from '@/features/reviews/types'

type OrderReviewLink = {
  href: string
  text: 'Write a review' | 'Your review' | 'Reviewed'
  ariaLabel: string
}

// "Review" alone read as "look over this order" on a page whose subtitle is "Review your
// orders…", so the buttons say what they do.
const getOrderReviewLink = (
  order: Order,
  state: OrderReviewState | undefined,
): OrderReviewLink | null => {
  const orderDate = formatDateTime({ date: order.createdAt, format: 'MMMM d, yyyy' })

  if (state) {
    return state.isPublished
      ? {
          ariaLabel: `See your review of your order from ${orderDate}`,
          href: buildReviewAnchorHref(state.reviewId),
          text: 'Your review',
        }
      : { ariaLabel: 'Reviewed', href: '', text: 'Reviewed' }
  }

  if (order.status === 'cancelled') return null

  return {
    ariaLabel: `Write a review of your order from ${orderDate}`,
    href: buildReviewWriteHref({ orderId: order.id }),
    text: 'Write a review',
  }
}

export default async function Orders() {
  const headers = await getHeaders()
  const payload = await getPayload({ config: configPromise })
  const user = await getAuthenticatedCustomer(payload, headers)

  let orders: Order[] | null = null

  if (!user) {
    redirect(
      buildCustomerLoginHref({
        redirect: '/orders',
        warning: 'Please login to access your orders.',
      }),
    )
  }

  try {
    const ordersResult = await payload.find({
      collection: 'orders',
      limit: 0,
      pagination: false,
      user,
      overrideAccess: false,
      where: {
        customer: {
          equals: user?.id,
        },
      },
    })

    orders = ordersResult?.docs || []
  } catch (_error) {}

  const reviewStates =
    orders && orders.length > 0
      ? await getOrderReviewStates({ payload, orderIds: orders.map((order) => order.id) }).catch(
          () => new Map<string, OrderReviewState>(),
        )
      : new Map<string, OrderReviewState>()

  return (
    <>
      <BakeryPageSurface spacing="lg" width="full">
        {(!orders || !Array.isArray(orders) || orders?.length === 0) && (
          <p className="">You have no orders.</p>
        )}

        {orders && orders.length > 0 && (
          <ul className="flex flex-col gap-6">
            {orders?.map((order) => (
              <li key={order.id}>
                <OrderItem
                  order={order}
                  review={getOrderReviewLink(order, reviewStates.get(String(order.id)))}
                />
              </li>
            ))}
          </ul>
        )}
      </BakeryPageSurface>
    </>
  )
}

export const metadata: Metadata = {
  description: 'Your orders.',
  openGraph: mergeOpenGraph({
    title: 'Orders',
    url: '/orders',
  }),
  title: 'Orders',
}
