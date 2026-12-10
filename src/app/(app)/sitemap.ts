import type { MetadataRoute } from 'next'

import configPromise from '@payload-config'
import {
  aboutHref,
  blessingsNetworkHref,
  blogHref,
  communityHref,
  contactHref,
  discussionBoardHref,
  featureRequestsHref,
  flavorVoteHref,
  menuHref,
  oldFlavorsHref,
  privacyHref,
  reviewsHref,
  rotationsHref,
  termsHref,
} from '@/utilities/routes'
import { isDatabaseConnectionError } from '@/utilities/databaseConnectionError'
import { getSitePages, type SitePagesFlags } from '@/utilities/getSitePages'
import { getServerSideURL } from '@/utilities/getURL'
import { getPayload } from 'payload'

// The list of pages the site hands to search engines. A page the owner has switched off in
// the admin (Site pages) answers "not found", and a list that sends a search engine to
// missing pages is trusted less, so those are listed only while they are switched on.
const publicRoutes: readonly { path: string; shownWhen?: keyof SitePagesFlags }[] = [
  { path: '/' },
  { path: rotationsHref },
  { path: menuHref },
  { path: aboutHref, shownWhen: 'aboutEnabled' },
  { path: reviewsHref, shownWhen: 'reviewsEnabled' },
  { path: oldFlavorsHref },
  { path: flavorVoteHref, shownWhen: 'flavorVoteEnabled' },
  { path: communityHref, shownWhen: 'communityEnabled' },
  { path: contactHref },
  { path: featureRequestsHref, shownWhen: 'featureRequestsEnabled' },
  { path: blogHref, shownWhen: 'blogEnabled' },
  { path: discussionBoardHref, shownWhen: 'discussionBoardEnabled' },
  { path: blessingsNetworkHref, shownWhen: 'blessingsNetworkEnabled' },
  { path: privacyHref },
  { path: termsHref },
]

// A page made in the admin cannot take one of these addresses, switched on or not.
const staticPublicRouteSet = new Set(publicRoutes.map((route) => route.path))

const toAbsoluteURL = (path: string) => new URL(path, getServerSideURL()).toString()

const staticEntries = (sitePages: SitePagesFlags): MetadataRoute.Sitemap =>
  publicRoutes
    .filter((route) => !route.shownWhen || sitePages[route.shownWhen])
    .map((route) => ({
      changeFrequency: 'weekly' as const,
      priority: route.path === '/' ? 1 : 0.75,
      url: toAbsoluteURL(route.path),
    }))

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const sitePages = await getSitePages()
  const entries = staticEntries(sitePages)

  try {
    return [...entries, ...(await publishedContentEntries(sitePages))]
  } catch (error) {
    if (!isDatabaseConnectionError(error)) throw error

    console.error(
      'Sitemap skipped published pages and posts because the database was unreachable. Static routes are still included.',
      error,
    )
    return entries
  }
}

const publishedContentEntries = async (
  sitePages: SitePagesFlags,
): Promise<MetadataRoute.Sitemap> => {
  const payload = await getPayload({ config: configPromise })

  const [pages, posts] = await Promise.all([
    payload.find({
      collection: 'pages',
      draft: false,
      limit: 1000,
      overrideAccess: false,
      pagination: false,
      select: {
        slug: true,
        updatedAt: true,
      },
      where: {
        _status: {
          equals: 'published',
        },
      },
    }),
    payload.find({
      collection: 'posts',
      draft: false,
      limit: 1000,
      overrideAccess: false,
      pagination: false,
      select: {
        slug: true,
        updatedAt: true,
      },
      where: {
        _status: {
          equals: 'published',
        },
      },
    }),
  ])

  const pageEntries = pages.docs
    .filter(
      (page) => page.slug && page.slug !== 'home' && !staticPublicRouteSet.has(`/${page.slug}`),
    )
    .map((page) => ({
      changeFrequency: 'weekly' as const,
      lastModified: page.updatedAt ? new Date(page.updatedAt) : undefined,
      priority: 0.7,
      url: toAbsoluteURL(`/${page.slug}`),
    }))

  // Posts are part of the blog: with the blog switched off, every post is "not found" too.
  const postEntries = (sitePages.blogEnabled ? posts.docs : [])
    .filter((post) => post.slug)
    .map((post) => ({
      changeFrequency: 'monthly' as const,
      lastModified: post.updatedAt ? new Date(post.updatedAt) : undefined,
      priority: 0.65,
      url: toAbsoluteURL(`/blog/${post.slug}`),
    }))

  return [...pageEntries, ...postEntries]
}
