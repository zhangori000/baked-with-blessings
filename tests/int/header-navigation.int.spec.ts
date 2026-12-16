import { describe, expect, it } from 'vitest'

import {
  buildHeaderNavigation,
  getEnabledHeaderAppPages,
  isHeaderNavigationItemActive,
} from '@/components/Header/constants'
import type { SitePagesFlags } from '@/utilities/getSitePages'

const sitePagesWithDraftAppsDisabled: SitePagesFlags = {
  aboutEnabled: false,
  blessingBoxesEnabled: false,
  blessingsNetworkEnabled: false,
  blogEnabled: false,
  communityEnabled: true,
  discussionBoardEnabled: false,
  featureRequestsEnabled: true,
  flavorPageShows: 'ideas',
  flavorVoteEnabled: true,
  reviewsEnabled: true,
}

const sitePagesWithAllAppsDisabled: SitePagesFlags = {
  aboutEnabled: false,
  blessingBoxesEnabled: false,
  blessingsNetworkEnabled: false,
  blogEnabled: false,
  communityEnabled: false,
  discussionBoardEnabled: false,
  featureRequestsEnabled: false,
  flavorPageShows: 'ideas',
  flavorVoteEnabled: false,
  reviewsEnabled: false,
}

describe('header navigation', () => {
  it('uses Site Pages toggles for mobile app cards', () => {
    const navigationItems = buildHeaderNavigation([], sitePagesWithDraftAppsDisabled)
    const appsItem = navigationItems.find((item) => item.kind === 'apps')

    expect(appsItem?.panel.cards.map((card) => card.href)).toEqual([
      '/old-flavors',
      '/vote',
      '/community',
      '/reviews',
      '/feature-requests',
    ])
  })

  it('uses the same enabled app routes for desktop and mobile', () => {
    const navigationItems = buildHeaderNavigation([], sitePagesWithDraftAppsDisabled)
    const appsItem = navigationItems.find((item) => item.kind === 'apps')
    const desktopRoutes = getEnabledHeaderAppPages(sitePagesWithDraftAppsDisabled).map(
      (page) => page.href,
    )

    expect(appsItem?.panel.cards.map((card) => card.href)).toEqual(desktopRoutes)
  })

  it('keeps only always-on pages when every toggleable app page is disabled', () => {
    const navigationItems = buildHeaderNavigation([], sitePagesWithAllAppsDisabled)
    const appsItem = navigationItems.find((item) => item.kind === 'apps')

    // Old Flavors has no Site Pages toggle, so it must survive even when
    // every other app is off.
    expect(appsItem?.panel.cards.map((card) => card.href)).toEqual(['/old-flavors'])
  })

  it('keeps Contact us in the main menu, whatever the admin menu says', () => {
    const labelled = (label: string) =>
      [{ id: '1', link: { label, type: 'custom', url: '/contact' } }] as Parameters<
        typeof buildHeaderNavigation
      >[0]

    for (const navItems of [[], labelled('Contact'), labelled('Menu')]) {
      const items = buildHeaderNavigation(navItems, sitePagesWithAllAppsDisabled)
      const contact = items.filter((item) => item.id === 'contact')

      expect(contact).toHaveLength(1)
      expect(items.map((item) => item.id)).toContain('announcements')
      expect(contact[0]).toMatchObject({ href: '/contact', label: 'Contact us' })
      expect(isHeaderNavigationItemActive('/contact', contact[0]!)).toBe(true)
    }
  })

  it('shows the About card only when its Site Pages toggle is on', () => {
    const hrefs = (flags: SitePagesFlags) => {
      const items = buildHeaderNavigation([], flags)
      return items.find((item) => item.kind === 'apps')?.panel.cards.map((card) => card.href)
    }

    expect(hrefs({ ...sitePagesWithAllAppsDisabled, aboutEnabled: true })).toContain('/about')
    expect(hrefs({ ...sitePagesWithAllAppsDisabled, aboutEnabled: false })).not.toContain('/about')
  })

  it('shows the Blessing Boxes card only when its Site Pages toggle is on', () => {
    const hrefs = (flags: SitePagesFlags) =>
      buildHeaderNavigation([], flags)
        .find((item) => item.kind === 'apps')
        ?.panel.cards.map((card) => card.href)

    expect(hrefs({ ...sitePagesWithAllAppsDisabled, blessingBoxesEnabled: true })).toContain(
      '/blessing-boxes',
    )
    expect(hrefs(sitePagesWithAllAppsDisabled)).not.toContain('/blessing-boxes')
  })

  it('shows the Flavor Vote card only when its Site Pages toggle is on', () => {
    const hrefs = (flags: SitePagesFlags) =>
      buildHeaderNavigation([], flags)
        .find((item) => item.kind === 'apps')
        ?.panel.cards.map((card) => card.href)

    expect(hrefs({ ...sitePagesWithAllAppsDisabled, flavorVoteEnabled: true })).toContain('/vote')
    expect(hrefs(sitePagesWithAllAppsDisabled)).not.toContain('/vote')
  })
})
