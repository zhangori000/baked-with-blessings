import type { Metadata } from 'next'

import { defaultSocialImage, siteName } from './siteMetadata'

// For pages that belong to one visitor (their account, an order, a sign-in step). Search
// engines are asked to leave them out of results.
export const privatePageRobots = { follow: false, index: false } as const

type BuildStaticMetadataArgs = {
  description: string
  path?: string
  title: string
}

/**
 * The head of a public page: its title and description, and its own address as both the
 * canonical link and the link shown when it is shared. A page that leaves the address out
 * inherits the front page's, and so tells search engines it is a copy of the front page.
 */
export const buildStaticMetadata = ({
  description,
  path = '/',
  title,
}: BuildStaticMetadataArgs): Metadata => ({
  alternates: {
    canonical: path,
  },
  description,
  openGraph: {
    description,
    images: [defaultSocialImage],
    locale: 'en_US',
    siteName,
    title,
    type: 'website',
    url: path,
  },
  title,
  twitter: {
    card: 'summary_large_image',
    description,
    images: [defaultSocialImage.url],
    title,
  },
})
