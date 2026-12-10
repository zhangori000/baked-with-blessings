import type { Metadata } from 'next'

import { GuestOrderLookup } from '@/components/orders/GuestOrderLookup'
import {
  BakeryPageLead,
  BakeryPageShell,
  BakeryPageSurface,
  BakeryPageTitle,
} from '@/design-system/bakery'
import { getAuthenticatedCustomer } from '@/utilities/getAuthenticatedCustomer'
import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'
import configPromise from '@payload-config'
import { headers as getHeaders } from 'next/headers.js'
import Link from 'next/link'
import { getPayload } from 'payload'
import { privatePageRobots } from '@/utilities/buildStaticMetadata'

export default async function FindOrderPage() {
  const headers = await getHeaders()
  const payload = await getPayload({ config: configPromise })
  const user = await getAuthenticatedCustomer(payload, headers)

  return (
    <BakeryPageShell as="main" spacing="lg" width="narrow">
      <BakeryPageSurface spacing="lg">
        <BakeryPageTitle>Find your order</BakeryPageTitle>
        <BakeryPageLead>
          {user ? (
            <>
              Orders from your account are on <Link href="/orders">your orders page</Link>. For one
              you placed as a guest, enter its email and order number and we&rsquo;ll email you a
              link.
            </>
          ) : (
            'Enter the email you checked out with and the order number from your receipt. We’ll email you a link.'
          )}
        </BakeryPageLead>
        <GuestOrderLookup initialEmail={user?.email || undefined} />
      </BakeryPageSurface>
    </BakeryPageShell>
  )
}

export const metadata: Metadata = {
  description: 'Get a link to your order by email.',
  openGraph: mergeOpenGraph({
    title: 'Find order',
    url: '/find-order',
  }),
  robots: privatePageRobots,
  title: 'Find order',
}
