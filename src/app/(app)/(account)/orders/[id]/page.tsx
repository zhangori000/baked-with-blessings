import type { Order } from '@/payload-types'
import type { Metadata } from 'next'

import { BakeryPageSurface } from '@/design-system/bakery'
import { Price } from '@/components/Price'
import { Button } from '@/components/ui/button'
import { formatDateTime } from '@/utilities/formatDateTime'
import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ChevronLeftIcon } from 'lucide-react'
import { ProductItem } from '@/components/ProductItem'
import { settleOrderIfPaidOnline } from '@/plugins/ecommerce/orderOnlinePayment'
import { headers as getHeaders } from 'next/headers.js'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { OrderStatus } from '@/components/OrderStatus'
import { AddressItem } from '@/components/addresses/AddressItem'
import { NewOrderNotePrompt } from '@/components/community/NewOrderNotePrompt'
import { FulfillmentNote } from '@/components/checkout/FulfillmentNote'
import { findExistingNoteForOrder } from '@/features/community/services'
import { communityHref } from '@/utilities/routes'
import { getAuthenticatedCustomer } from '@/utilities/getAuthenticatedCustomer'
import { isPayNowAllowed } from '@/utilities/storeSettings'
import { OrderPayPanel } from './OrderPayPanel.client'
import { RememberDeviceOrder } from './RememberDeviceOrder.client'
import { buildReviewAnchorHref, buildReviewWriteHref } from '@/features/reviews/links'
import { getOrderReviewStates } from '@/features/reviews/services/reviewOrders'

export const dynamic = 'force-dynamic'

type PageProps = {
  params: Promise<{ id: string }>
  searchParams: Promise<{ email?: string; accessToken?: string }>
}

const hasAddressContent = (address: Order['shippingAddress']) => {
  if (!address || typeof address !== 'object') return false

  const addressRecord = address as Record<string, unknown>
  const relevantFields = [
    'name',
    'addressLine1',
    'addressLine2',
    'city',
    'state',
    'postalCode',
    'country',
    'phone',
  ]

  return relevantFields.some((field) => {
    const value = addressRecord[field]
    return typeof value === 'string' && value.trim().length > 0
  })
}

export default async function Order({ params, searchParams }: PageProps) {
  const headers = await getHeaders()
  const payload = await getPayload({ config: configPromise })
  const user = await getAuthenticatedCustomer(payload, headers)

  const { id } = await params
  const { email = '', accessToken = '' } = await searchParams

  let order: Order | null = null

  try {
    const {
      docs: [orderResult],
    } = await payload.find({
      collection: 'orders',
      user,
      overrideAccess: !Boolean(user),
      depth: 2,
      where: {
        and: [
          {
            id: {
              equals: id,
            },
          },
          ...(user
            ? [
                {
                  customer: {
                    equals: user.id,
                  },
                },
              ]
            : [
                {
                  accessToken: {
                    equals: accessToken,
                  },
                },
                ...(email
                  ? [
                      {
                        customerEmail: {
                          equals: email,
                        },
                      },
                    ]
                  : []),
              ]),
        ],
      },
      select: {
        amount: true,
        currency: true,
        items: true,
        customerEmail: true,
        customer: true,
        status: true,
        manualPaymentHandle: true,
        manualPaymentMethod: true,
        manualPaymentReportedAt: true,
        manualPaymentStatus: true,
        stripePaymentIntentID: true,
        createdAt: true,
        updatedAt: true,
        shippingAddress: true,
        accessToken: true,
      },
    })

    const canAccessAsGuest =
      !user &&
      email &&
      accessToken &&
      orderResult &&
      orderResult.customerEmail &&
      orderResult.customerEmail === email
    const canAccessAsUser =
      user &&
      orderResult &&
      orderResult.customer &&
      (typeof orderResult.customer === 'object'
        ? orderResult.customer.id
        : orderResult.customer) === user.id

    if (orderResult && (canAccessAsGuest || canAccessAsUser)) {
      order = orderResult
    }
  } catch (error) {
    console.error(error)
  }

  if (!order) {
    notFound()
  }

  const hasShippingAddress = hasAddressContent(order.shippingAddress)
  const isVenmoOrder = order.manualPaymentMethod === 'venmo'
  const isPickupOrder = order.manualPaymentMethod === 'in_person'

  const orderIsClosed =
    order.status === 'completed' || order.status === 'cancelled' || order.status === 'refunded'
  // Ask Stripe before showing "Pay now": the customer may have just paid, and
  // the webhook that records it can arrive after this page loads.
  const paidOnline = Boolean(
    isPickupOrder && !orderIsClosed
      ? await settleOrderIfPaidOnline({ order, payload })
      : order.stripePaymentIntentID,
  )
  // Only the logged-in owner of an unsettled pickup order can pay it online.
  const canPayOnline =
    Boolean(user) &&
    isPickupOrder &&
    !paidOnline &&
    !orderIsClosed &&
    (await isPayNowAllowed(payload))
  const amountLabel = `$${((order.amount ?? 0) / 100).toFixed(2)}`

  const canPostNote = Boolean(user)
  const existingCommunityNote = canPostNote
    ? await findExistingNoteForOrder({ orderId: order.id, payload }).catch(() => null)
    : null

  const reviewState = (
    await getOrderReviewStates({ payload, orderIds: [order.id] }).catch(() => null)
  )?.get(String(order.id))
  // Signed in: the owner's own id. Guest: the token already in this page's own URL.
  const reviewWriteHref = user
    ? buildReviewWriteHref({ orderId: order.id })
    : order.accessToken
      ? buildReviewWriteHref({ orderToken: order.accessToken })
      : null
  const showReviewRow =
    order.status !== 'cancelled' && (Boolean(reviewState) || Boolean(reviewWriteHref))

  const itemCount =
    order.items?.reduce(
      (total, item) => total + (typeof item.quantity === 'number' ? item.quantity : 0),
      0,
    ) ?? 0

  return (
    <div className="space-y-6">
      {!user && order.accessToken ? <RememberDeviceOrder token={order.accessToken} /> : null}
      {canPostNote ? (
        <NewOrderNotePrompt alreadyPosted={Boolean(existingCommunityNote)} orderId={order.id} />
      ) : null}
      <div className="flex items-center justify-between gap-4">
        {user ? (
          <div className="flex gap-4">
            <Button
              asChild
              className="rounded-full border border-[#d8c9a5] bg-[#fff8e8] px-4 text-[#4a421d] shadow-sm hover:bg-[#f7edcf]"
              variant="ghost"
            >
              <Link href="/orders">
                <ChevronLeftIcon className="h-4 w-4" />
                All orders
              </Link>
            </Button>
          </div>
        ) : (
          <div></div>
        )}

        <h1 className="rounded-full bg-[#edf2d5] px-3 py-1.5 font-mono text-sm tracking-[0.12em] text-[#45481d] uppercase">
          <span className="">{`Order #${order.id}`}</span>
        </h1>
      </div>

      <section className="relative mx-auto h-[clamp(18rem,35vh,24rem)] max-w-[1180px] overflow-hidden rounded-[2rem] border border-[#d6c99f] bg-[#b7ddf3] shadow-[0_22px_70px_rgba(63,53,31,0.14)]">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(180deg,#8cc8e8_0%,#b9ddf2_62%,#e9d05e_63%,#f0d764_100%)]"
        />
        <div
          aria-hidden="true"
          className="absolute left-[8%] top-[68%] h-10 w-10 rounded-full bg-white/90 shadow-[1.6rem_-0.45rem_0_0.15rem_rgba(255,255,255,0.82),3rem_0_0_-0.15rem_rgba(255,255,255,0.78)]"
        />
        <div
          aria-hidden="true"
          className="absolute right-[12%] top-[24%] h-8 w-16 rounded-full bg-white/90 shadow-[1.7rem_0.15rem_0_-0.1rem_rgba(255,255,255,0.84),0.55rem_0.55rem_0_-0.18rem_rgba(232,200,213,0.8)]"
        />
        <div className="relative z-[1] flex h-full items-center p-5 sm:p-6 lg:p-8">
          <div className="relative max-w-3xl rounded-[1.8rem] border border-white/60 bg-[#fff8e8]/95 p-5 shadow-[0_18px_50px_rgba(62,54,24,0.16)] backdrop-blur-md sm:p-6">
            <span
              aria-hidden="true"
              className="absolute -left-4 -top-4 h-10 w-10 rounded-full bg-[#ffde3f] shadow-[0_-1rem_0_-0.35rem_#ffde3f,1rem_0_0_-0.35rem_#ffde3f,0_1rem_0_-0.35rem_#ffde3f,-1rem_0_0_-0.35rem_#ffde3f]"
            />
            <span
              aria-hidden="true"
              className="absolute -right-3 bottom-5 h-8 w-8 rounded-full bg-[#f05d91] shadow-[0_-0.7rem_0_-0.28rem_#f05d91,0.7rem_0_0_-0.28rem_#f05d91,0_0.7rem_0_-0.28rem_#f05d91,-0.7rem_0_0_-0.28rem_#f05d91]"
            />
            <p className="font-mono text-xs font-bold tracking-[0.24em] text-[#7c8232] uppercase">
              Baked with Blessings
            </p>
            <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="font-serif text-4xl leading-none tracking-[-0.04em] text-[#4a421d] sm:text-5xl">
                  {isVenmoOrder ? 'Venmo order recorded.' : 'Order received.'}
                </h2>
                <p className="mt-3 max-w-2xl text-sm leading-6 text-[#5f5632] sm:text-base">
                  {isPickupOrder && paidOnline
                    ? 'Payment went through online, so there is nothing to pay at pickup. The baker will personally message you through the contact info on your account to arrange the handoff.'
                    : isPickupOrder
                      ? 'Nothing has been charged. You pay when you pick up your order — the baker will personally message you through the contact info on your account to arrange the handoff.'
                      : isVenmoOrder
                        ? `We saved this order after you reported a Venmo payment to ${
                            order.manualPaymentHandle || '@bakedwithblessings'
                          }. The bakery will verify the payment and contact you through your account contact method.`
                        : 'Payment went through. We saved this order and marked it as processing so the bakery can prepare it.'}
                </p>
              </div>
              <span className="w-fit rounded-full bg-[#f7e7b6] px-3 py-1.5 font-mono text-xs font-bold tracking-[0.16em] text-[#4a421d] uppercase">
                {itemCount} {itemCount === 1 ? 'item' : 'items'}
              </span>
            </div>
          </div>
        </div>
      </section>

      <BakeryPageSurface
        className="flex flex-col gap-6 rounded-[2rem] border border-[#e3d4b4] bg-[#fff9ed] shadow-[0_18px_55px_rgba(63,53,31,0.1)]"
        spacing="lg"
        width="full"
      >
        {showReviewRow ? (
          // A plain row above the order facts, not a dashed box (that read as an empty slot).
          <section className="border-b border-[#eadfc8] pb-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              {reviewState ? (
                <>
                  <p className="text-base font-semibold leading-6 text-[#4a421d]">
                    {reviewState.isPublished
                      ? 'You reviewed this order.'
                      : 'You reviewed this order. Thank you!'}
                  </p>
                  {reviewState.isPublished ? (
                    <Button
                      asChild
                      className="rounded-full bg-[#c14d2a] px-4 text-[#fff8e8] shadow-sm hover:bg-[#a93b1d]"
                    >
                      <Link href={buildReviewAnchorHref(reviewState.reviewId)}>
                        See your review
                      </Link>
                    </Button>
                  ) : null}
                </>
              ) : reviewWriteHref ? (
                <>
                  <p className="text-base font-semibold leading-6 text-[#4a421d]">How were they?</p>
                  <Button
                    asChild
                    className="rounded-full bg-[#c14d2a] px-4 text-[#fff8e8] shadow-sm hover:bg-[#a93b1d]"
                  >
                    <Link href={reviewWriteHref}>Review this order</Link>
                  </Button>
                </>
              ) : null}
            </div>
          </section>
        ) : null}

        <div className="grid gap-3 md:grid-cols-3">
          <section className="rounded-xl border border-[#eadfc8] bg-white/70 p-4">
            <p className="mb-2 font-mono text-xs font-bold tracking-[0.18em] text-[#9bad6a] uppercase">
              Order date
            </p>
            <p className="text-lg font-semibold text-[#43451e]">
              <time dateTime={order.createdAt}>
                {formatDateTime({ date: order.createdAt, format: 'MMMM dd, yyyy' })}
              </time>
            </p>
          </section>

          <section className="rounded-xl border border-[#eadfc8] bg-white/70 p-4">
            <p className="mb-2 font-mono text-xs font-bold tracking-[0.18em] text-[#9bad6a] uppercase">
              Total
            </p>
            {order.amount && (
              <Price className="text-lg font-semibold text-[#43451e]" amount={order.amount} />
            )}
          </section>

          {order.status && (
            <section className="rounded-xl border border-[#eadfc8] bg-white/70 p-4">
              <p className="mb-2 font-mono text-xs font-bold tracking-[0.18em] text-[#9bad6a] uppercase">
                Status
              </p>
              <OrderStatus className="text-sm" status={order.status} />
            </section>
          )}

          {isVenmoOrder ? (
            <section className="rounded-xl border border-[#eadfc8] bg-white/70 p-4 md:col-span-3">
              <p className="mb-2 font-mono text-xs font-bold tracking-[0.18em] text-[#75853d] uppercase">
                Payment
              </p>
              <p className="text-sm leading-6 text-[#4b421d]">
                Venmo reported to {order.manualPaymentHandle || '@bakedwithblessings'}.
                {order.manualPaymentStatus === 'verified'
                  ? ' The bakery has marked this payment as verified.'
                  : ' This still needs manual verification by the bakery before it is treated as paid.'}
              </p>
            </section>
          ) : null}

          {isPickupOrder ? (
            <section className="rounded-xl border border-[#eadfc8] bg-white/70 p-4 md:col-span-3">
              <p className="mb-2 font-mono text-xs font-bold tracking-[0.18em] text-[#75853d] uppercase">
                Payment
              </p>
              {paidOnline ? (
                <p className="text-sm font-semibold leading-6 text-[#1f3d24]">
                  Paid online — thank you!
                </p>
              ) : (
                <>
                  <p className="text-sm leading-6 text-[#4b421d]">
                    Pay at pickup.
                    {order.status === 'completed'
                      ? ' This order has been handed over and settled.'
                      : ' Nothing has been charged yet — settle by card, Venmo, or cash when you collect, or pay online now.'}
                  </p>
                  {canPayOnline ? (
                    <OrderPayPanel amountLabel={amountLabel} orderId={Number(order.id)} />
                  ) : null}
                </>
              )}
            </section>
          ) : null}
        </div>

        {order.items && (
          <section className="rounded-xl border border-[#eadfc8] bg-[#fffdf6] p-4 sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-4">
              <h2 className="font-mono text-sm font-bold tracking-[0.18em] text-[#9bad6a] uppercase">
                What you ordered
              </h2>
              <span className="rounded-full bg-[#f2e8c9] px-3 py-1 text-xs font-bold text-[#51471f]">
                {itemCount} total
              </span>
            </div>
            <ul className="flex flex-col gap-3">
              {order.items?.map((item, index) => {
                if (typeof item.product === 'string') {
                  return null
                }

                if (!item.product || typeof item.product !== 'object') {
                  return (
                    <li
                      className="rounded-2xl border border-[#eadfc8] bg-white/75 p-4 text-[#5f5632]"
                      key={index}
                    >
                      This item is no longer available.
                    </li>
                  )
                }

                const variant =
                  item.variant && typeof item.variant === 'object' ? item.variant : undefined

                return (
                  <li
                    className="border-b border-[#eadfc8]/70 pb-3 last:border-b-0 last:pb-0"
                    key={item.id}
                  >
                    <ProductItem
                      product={item.product}
                      quantity={item.quantity}
                      variant={variant}
                    />
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        {canPostNote ? (
          <section className="rounded-xl border border-dashed border-[#d8c9a5] bg-[#fffaeb] p-4 sm:p-5">
            <h2 className="mb-2 font-mono text-sm font-bold tracking-[0.18em] text-[#9bad6a] uppercase">
              Community Post-it Wall
            </h2>
            {existingCommunityNote ? (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm leading-6 text-[#5f5632]">
                  You posted a note on the wall for this order. Thanks for sharing.
                </p>
                <Button
                  asChild
                  className="rounded-full border border-[#d8c9a5] bg-[#fff8e8] px-4 text-[#4a421d] shadow-sm hover:bg-[#f7edcf]"
                  variant="ghost"
                >
                  <Link href={communityHref}>See it on the wall</Link>
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm leading-6 text-[#5f5632]">
                  Want to leave a tiny letter for everyone who passes through? Post a note that says
                  what you got and what you were thinking. You can do it now or come back later — it
                  is one note per order, and you can stay anonymous.
                </p>
                <Button
                  asChild
                  className="rounded-full bg-[#c14d2a] px-4 text-[#fff8e8] shadow-sm hover:bg-[#a93b1d]"
                >
                  <Link href={`${communityHref}?fromOrder=${order.id}`}>Post a note</Link>
                </Button>
              </div>
            )}
          </section>
        ) : null}

        <section>
          <h2 className="mb-3 font-mono text-sm font-bold tracking-[0.18em] text-[#9bad6a] uppercase">
            Pickup &amp; hand-off
          </h2>

          <FulfillmentNote variant="confirmed" />

          {hasShippingAddress ? (
            <div className="mt-4">
              {/* @ts-expect-error - some kind of type hell */}
              <AddressItem address={order.shippingAddress} hideActions />
            </div>
          ) : null}
        </section>
      </BakeryPageSurface>
    </div>
  )
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params

  return {
    description: `Order details for order ${id}.`,
    openGraph: mergeOpenGraph({
      title: `Order ${id}`,
      url: `/orders/${id}`,
    }),
    title: `Order ${id}`,
  }
}
