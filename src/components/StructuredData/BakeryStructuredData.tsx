import { buildBakeryStructuredData } from '@/utilities/bakeryStructuredData'

/**
 * Prints the bakery's details for search engines (see `buildBakeryStructuredData`). It draws
 * nothing. Put it on the pages that are about the business itself: the front page and About.
 */
export function BakeryStructuredData() {
  return (
    <script
      // "<" is written as an escape so nothing in the details can close the script tag.
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(buildBakeryStructuredData()).replace(/</g, '\\u003c'),
      }}
      type="application/ld+json"
    />
  )
}
