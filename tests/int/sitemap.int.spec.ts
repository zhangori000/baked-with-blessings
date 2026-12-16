import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { SitePagesFlags } from '@/utilities/getSitePages'

const site = vi.hoisted(() => ({
  pages: {} as Record<string, boolean>,
  posts: [{ slug: 'first-post' }],
}))

vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('payload', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getPayload: async () => ({
    find: async ({ collection }: { collection: string }) => ({
      docs: collection === 'posts' ? site.posts : [],
    }),
  }),
}))
vi.mock('@/utilities/getSitePages', () => ({ getSitePages: async () => site.pages }))

import sitemap from '@/app/(app)/sitemap'

const switches: (keyof SitePagesFlags)[] = [
  'aboutEnabled',
  'blessingsNetworkEnabled',
  'blogEnabled',
  'communityEnabled',
  'discussionBoardEnabled',
  'featureRequestsEnabled',
  'flavorVoteEnabled',
  'reviewsEnabled',
]
const switchablePaths = [
  '/about',
  '/blessings-network',
  '/blog',
  '/blog/first-post',
  '/community',
  '/discussion-board',
  '/feature-requests',
  '/reviews',
  '/vote',
]
const alwaysOnPaths = ['/', '/contact', '/menu', '/old-flavors', '/privacy', '/rotations', '/terms']

const listedPaths = async () => (await sitemap()).map((entry) => new URL(entry.url).pathname).sort()

describe('the list of pages handed to search engines', () => {
  beforeEach(() => {
    site.pages = Object.fromEntries(switches.map((name) => [name, true]))
  })

  it('lists every page while all of them are switched on, the blog posts included', async () => {
    expect(await listedPaths()).toEqual([...alwaysOnPaths, ...switchablePaths].sort())
  })

  it('leaves out every page the owner has switched off, so it never points at a missing page', async () => {
    site.pages = Object.fromEntries(switches.map((name) => [name, false]))

    expect(await listedPaths()).toEqual(alwaysOnPaths)
  })

  it('drops the posts with the blog, and nothing else', async () => {
    site.pages.blogEnabled = false

    expect(await listedPaths()).toEqual(
      [...alwaysOnPaths, ...switchablePaths.filter((path) => !path.startsWith('/blog'))].sort(),
    )
  })
})
