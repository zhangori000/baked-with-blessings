import { getReviewsPageData } from '@/features/reviews/services/reviewData'
import { getReviewWriteContext } from '@/features/reviews/services/reviewOrders'
import { getMenuSceneToneFromCookies } from '@/components/scenery/getMenuSceneToneFromCookies'
import { getSitePages } from '@/utilities/getSitePages'
import config from '@/payload.config'
import { cateringSerif } from '@/fonts/cateringSerif'
import { headers as getHeaders } from 'next/headers'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import { Suspense } from 'react'

import { ReviewsClient } from './ReviewsClient'
import Loading from './loading'
import '../menu/_components/catering-menu-hero.css'
import './reviews.css'

type ReviewsSearchParams = {
  orderId?: string | string[]
  orderToken?: string | string[]
  scene?: string | string[]
  write?: string | string[]
}

type PageProps = {
  searchParams: Promise<ReviewsSearchParams>
}

export const metadata = {
  description: 'Reviews from Baked with Blessings customers, with our replies.',
  title: 'Reviews',
}

async function ReviewsPageContent({ searchParams }: PageProps) {
  const sitePages = await getSitePages()
  if (!sitePages.reviewsEnabled) {
    notFound()
  }

  const initialSceneryTone = await getMenuSceneToneFromCookies()
  const payload = await getPayload({ config })
  const headers = await getHeaders()
  const { orderId, orderToken, write } = await searchParams
  const [data, writeContext] = await Promise.all([
    getReviewsPageData(payload),
    getReviewWriteContext({ headers, params: { orderId, orderToken, write }, payload }),
  ])

  return (
    <div className={cateringSerif.variable}>
      <ReviewsClient
        initialData={data}
        initialSceneryTone={initialSceneryTone}
        writeContext={writeContext}
      />
    </div>
  )
}

export default function ReviewsPage({ searchParams }: PageProps) {
  return (
    <Suspense fallback={<Loading />}>
      <ReviewsPageContent searchParams={searchParams} />
    </Suspense>
  )
}
