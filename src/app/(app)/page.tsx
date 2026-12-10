import type { Metadata } from 'next'

import { RotationsShowcase } from '@/app/(app)/RotationsShowcase'
import { BakeryStructuredData } from '@/components/StructuredData/BakeryStructuredData'
import {
  defaultSocialImage,
  homeHeading,
  homeTitle,
  siteDescription,
  siteName,
} from '@/utilities/siteMetadata'

export const metadata: Metadata = {
  alternates: {
    canonical: '/',
  },
  description: siteDescription,
  openGraph: {
    description: siteDescription,
    images: [defaultSocialImage],
    locale: 'en_US',
    siteName,
    title: homeTitle,
    type: 'website',
    url: '/',
  },
  title: {
    absolute: homeTitle,
  },
  twitter: {
    card: 'summary_large_image',
    description: siteDescription,
    images: [defaultSocialImage.url],
    title: homeTitle,
  },
}

export default function HomePage() {
  return (
    <>
      <RotationsShowcase heading={homeHeading} />
      <BakeryStructuredData />
    </>
  )
}
