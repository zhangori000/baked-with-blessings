import type { Metadata } from 'next'

import { privatePageRobots } from '@/utilities/buildStaticMetadata'

// An empty page: nothing here for a search result to show.
export const metadata: Metadata = {
  robots: privatePageRobots,
}

export default function MarketResearchPage() {
  return null
}
