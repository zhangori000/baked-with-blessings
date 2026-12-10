import {
  businessCity,
  businessState,
  businessStateFull,
  serviceAreaCities,
  serviceAreaShort,
  socialProfiles,
} from './businessInfo'
import { getServerSideURL } from './getURL'
import { menuHref } from './routes'
import { defaultSocialImage, siteName } from './siteMetadata'

// The logo on a plain card. Search engines ask for a logo that reads on white.
const logoPath = '/baked-with-blessings-social.png'

/**
 * The bakery, described in the vocabulary search engines read (schema.org `Bakery`): what it
 * is, where it is, the towns it serves and its social profiles. This is what lets a search
 * engine connect the site to "cookies near Plymouth" rather than only to its name.
 *
 * It is a service-area business run from a home kitchen: town and state only, never a street
 * address. It also carries no phone, hours or price range, because the bakery publishes none,
 * and no star rating: search engines ignore a business's own reviews of itself.
 *
 * Every page that prints this describes the same business, so `url` is always the site's
 * front page, whichever page it is printed on.
 */
export const buildBakeryStructuredData = (siteURL: string = getServerSideURL()) => {
  const absolute = (path: string) => new URL(path, siteURL).toString()

  return {
    '@context': 'https://schema.org',
    '@id': absolute('/#bakery'),
    '@type': 'Bakery',
    address: {
      '@type': 'PostalAddress',
      addressCountry: 'US',
      addressLocality: businessCity,
      addressRegion: businessState,
    },
    areaServed: [
      ...serviceAreaCities.map((city) => ({
        '@type': 'City',
        containedInPlace: { '@type': 'State', name: businessStateFull },
        name: city,
      })),
      { '@type': 'AdministrativeArea', name: 'West Twin Cities metro' },
    ],
    description: `Home-based bakery offering small-batch cookies and bundles for local pickup and meetup hand-off across ${serviceAreaShort}.`,
    image: [absolute(defaultSocialImage.url), absolute(logoPath)],
    logo: absolute(logoPath),
    menu: absolute(menuHref),
    name: siteName,
    sameAs: [socialProfiles.instagram, socialProfiles.tiktok],
    servesCuisine: 'Bakery',
    url: absolute('/'),
  }
}
