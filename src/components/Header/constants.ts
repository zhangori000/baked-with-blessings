import { getHolidayNotice, type HolidayNotice } from '@/features/holiday/holidaySpecial'
import type { Header } from '@/payload-types'
import type { SitePagesFlags } from '@/utilities/getSitePages'
import {
  aboutHref,
  blessingsNetworkHref,
  blogHref,
  communityHref,
  contactHref,
  discussionBoardHref,
  featureRequestsHref,
  blessingBoxesHref,
  flavorVoteHref,
  isContactLinkHint,
  menuHref,
  oldFlavorsHref,
  reviewsHref,
  rotationsHref,
} from '@/utilities/routes'

export type HeaderPanelLink = {
  href: string
  label: string
  description: string
}

export type HeaderPanelCard = {
  href: string
  eyebrow: string
  title: string
  description: string
  tone?: 'dark' | 'light' | 'muted'
}

export type HeaderAppPageIcon =
  | 'book-open-text'
  | 'clipboard-check'
  | 'cookie'
  | 'handshake'
  | 'lightbulb'
  | 'map-pin'
  | 'message-square-text'
  | 'sticky-note'

export type HeaderAppPage = {
  id: string
  description: string
  /** Pages without a flag are always enabled. */
  enabledFlag?: Exclude<keyof SitePagesFlags, 'flavorPageShows'>
  eyebrow: string
  href: string
  icon: HeaderAppPageIcon
  mobileDescription?: string
  mobileTitle?: string
  title: string
  tone?: HeaderPanelCard['tone']
}

export type HeaderNavigationItem = {
  id: string
  href: string
  label: string
  /** A few small words next to the label, for example "till Dec 20". */
  note?: string
  kind?: 'link' | 'apps' | 'announcements'
  panel: {
    eyebrow: string
    description: string
    cards: HeaderPanelCard[]
    links: HeaderPanelLink[]
  }
}

export const headerAppPages: HeaderAppPage[] = [
  {
    description:
      'Who we are, where we bake, and how ordering, pickup, and meetup hand-offs work for our Plymouth, MN home kitchen.',
    enabledFlag: 'aboutEnabled',
    eyebrow: 'Our story',
    href: aboutHref,
    icon: 'map-pin',
    id: 'about',
    mobileDescription:
      'Meet the home kitchen behind the cookies, see where we are in Plymouth, MN, and learn how ordering and pickup work.',
    mobileTitle: 'About & how it works',
    title: 'About',
    tone: 'light',
  },
  {
    description:
      'Every flavor that has rotated off the menu. Any of them might come back, and all of them can be ordered through Catering.',
    eyebrow: 'Hall of Fame',
    href: oldFlavorsHref,
    icon: 'cookie',
    id: 'old-flavors',
    mobileDescription:
      'Browse past flavors that might come back, or order any of them through Catering.',
    mobileTitle: 'Old flavors',
    title: 'Old Flavors',
    tone: 'light',
  },
  {
    // The page either collects ideas or runs a vote (Site Pages decides), so this fits both.
    description: 'Tell us what you want us to bake next, and see what everyone else wants.',
    enabledFlag: 'flavorVoteEnabled',
    eyebrow: 'You pick, we bake',
    href: flavorVoteHref,
    icon: 'cookie',
    id: 'flavor-vote',
    mobileTitle: 'Pick our next flavors',
    title: 'Pick our next flavors!',
    tone: 'light',
  },
  {
    description: 'Vote for who should get our next Blessing Boxes. One tap and you are done.',
    enabledFlag: 'blessingBoxesEnabled',
    eyebrow: 'One tap to vote',
    href: blessingBoxesHref,
    icon: 'handshake',
    id: 'blessing-boxes',
    mobileTitle: 'Blessing Boxes',
    title: 'Blessing Boxes',
    tone: 'light',
  },
  {
    description:
      'Tiny letters from people who just ordered with us - react, scroll, and leave one of your own after you order.',
    enabledFlag: 'communityEnabled',
    eyebrow: 'Community',
    href: communityHref,
    icon: 'sticky-note',
    id: 'community',
    mobileTitle: 'Open the Post-it Wall',
    title: 'Post-it Wall',
    tone: 'light',
  },
  {
    description:
      'Reviews with photos, public responses, action logs, and boundaries around unfair claims.',
    enabledFlag: 'reviewsEnabled',
    eyebrow: 'Transparency',
    href: reviewsHref,
    icon: 'clipboard-check',
    id: 'reviews',
    mobileDescription: 'Read what customers said and how we replied, or leave your own review.',
    mobileTitle: 'Open reviews',
    title: 'Reviews',
    tone: 'dark',
  },
  {
    description:
      'Suggest pages, food, packaging, anything. Public requests get rated and replied to; private DMs go straight to the bakery owner.',
    enabledFlag: 'featureRequestsEnabled',
    eyebrow: 'Tell us what to build',
    href: featureRequestsHref,
    icon: 'lightbulb',
    id: 'feature-requests',
    title: 'Request Features',
    tone: 'light',
  },
  {
    description: 'Notes and essays about school, business, community, and building the bakery.',
    enabledFlag: 'blogEnabled',
    eyebrow: 'Writing',
    href: blogHref,
    icon: 'book-open-text',
    id: 'blog',
    mobileDescription:
      'Read or draft something while your order is coming together - notes about school, business, community, and the bakery. Limit testing this one, just for fun.',
    mobileTitle: 'Read the blog',
    title: 'Blog',
    tone: 'light',
  },
  {
    description: 'Open questions, replies, support paths, and challenges in one structured board.',
    enabledFlag: 'discussionBoardEnabled',
    eyebrow: 'Public reasoning',
    href: discussionBoardHref,
    icon: 'message-square-text',
    id: 'discussion-board',
    mobileDescription:
      'Drop a question, weigh in, or just lurk while you wait - structured questions, claims, support, and replies. Limit testing this one, just for fun.',
    mobileTitle: 'Open discussion board',
    title: 'Discussion Board',
    tone: 'dark',
  },
  {
    description: 'Practical owner advice paired with public business profiles and links.',
    enabledFlag: 'blessingsNetworkEnabled',
    eyebrow: 'Community advice',
    href: blessingsNetworkHref,
    icon: 'handshake',
    id: 'blessings-network',
    mobileDescription:
      'Browse practical advice from food and cafe owners while you wait - and discover the businesses behind each answer. Limit testing this one, just for fun.',
    mobileTitle: 'Open Community Advice',
    title: 'Community Advice',
    tone: 'light',
  },
]

const appPageEnabledFlagByHref = new Map(
  headerAppPages.map((page) => [page.href, page.enabledFlag] as const),
)

const isHeaderAppPageEnabled = (href: string, sitePages: SitePagesFlags) => {
  const enabledFlag = appPageEnabledFlagByHref.get(href)
  return enabledFlag ? sitePages[enabledFlag] : true
}

export const getEnabledHeaderAppPages = (sitePages: SitePagesFlags) => {
  return headerAppPages.filter((page) => (page.enabledFlag ? sitePages[page.enabledFlag] : true))
}

const buildAppPanelCard = (page: HeaderAppPage): HeaderPanelCard => ({
  description: page.mobileDescription ?? page.description,
  eyebrow: page.eyebrow,
  href: page.href,
  title: page.mobileTitle ?? page.title,
  tone: page.tone,
})

const buildAppPanelLink = (page: HeaderAppPage): HeaderPanelLink => ({
  description: `Go to ${page.title}.`,
  href: page.href,
  label: page.mobileTitle ?? page.title,
})

const fallbackHeaderNavigation: HeaderNavigationItem[] = [
  {
    href: rotationsHref,
    id: 'cookies-of-the-month',
    label: 'Specials of the Week',
    panel: {
      eyebrow: 'Weekly specials',
      description:
        'Start with this week’s specials — the featured lineup we rotate whenever the bakery picks new favorites.',
      cards: [
        {
          description:
            'See this week’s featured specials first, with direct add-to-cart actions in one place.',
          eyebrow: 'Featured first',
          href: rotationsHref,
          title: 'View this week’s specials',
          tone: 'dark',
        },
      ],
      links: [
        {
          description: 'Open this week’s specials.',
          href: rotationsHref,
          label: 'View this week’s specials',
        },
      ],
    },
  },
  {
    href: menuHref,
    id: 'menu',
    label: 'Menu',
    panel: {
      eyebrow: 'Menu',
      description:
        'This week’s flavors as single cookies, build-your-own boxes, and catering in any flavor.',
      cards: [
        {
          description:
            'Order this week’s flavors as single cookies, switch to Bundles for build-your-own boxes, or Catering for any flavor we’ve ever baked.',
          eyebrow: 'Menu landing',
          href: menuHref,
          title: 'Open the menu',
          tone: 'dark',
        },
      ],
      links: [
        {
          description: 'Go to the menu page for regular orders, bundles, and catering.',
          href: menuHref,
          label: 'Open the menu',
        },
      ],
    },
  },
  {
    href: contactHref,
    id: 'contact',
    label: 'Contact us',
    panel: {
      eyebrow: 'Talk to a person',
      description:
        'Email, Facebook, Instagram, TikTok, or a quick note. Ask about custom orders, pickup, or anything else.',
      cards: [],
      links: [],
    },
  },
  {
    href: '#announcements',
    id: 'announcements',
    kind: 'announcements',
    label: 'Announcements',
    panel: {
      eyebrow: 'From the baker',
      description:
        'Bake days, market dates, pickup windows, and other news straight from the bakery.',
      cards: [],
      links: [],
    },
  },
  {
    href: blogHref,
    id: 'more',
    kind: 'apps',
    label: 'Apps',
    panel: {
      eyebrow: 'Bakery apps',
      description:
        'Open public tools connected to the bakery: writing, structured discussions, review transparency, and reusable customer-facing systems.',
      cards: headerAppPages.map(buildAppPanelCard),
      links: headerAppPages.map(buildAppPanelLink),
    },
  },
]

const labelToFallbackItem = new Map(
  fallbackHeaderNavigation.map((item) => [item.label.toLowerCase(), item] as const),
)

const fallbackItemById = new Map(fallbackHeaderNavigation.map((item) => [item.id, item] as const))

const navItemPriority: Array<HeaderNavigationItem['id']> = [
  'cookies-of-the-month',
  'menu',
  'contact',
  'announcements',
  'more',
]

const filterNavigationItemForSitePages = (
  item: HeaderNavigationItem,
  sitePages: SitePagesFlags,
): HeaderNavigationItem => {
  if (item.kind !== 'apps') return item

  return {
    ...item,
    panel: {
      ...item.panel,
      cards: item.panel.cards.filter((card) => isHeaderAppPageEnabled(card.href, sitePages)),
      links: item.panel.links.filter((link) => isHeaderAppPageEnabled(link.href, sitePages)),
    },
  }
}

export const headerAnnouncement =
  'Fresh bakes daily. Custom cake orders and pickup help are one click away.'

/**
 * Holiday run: "Specials of the Week" becomes "Holiday Specials" with the last
 * order day as a small note, and the copy that said "this week" says "holiday".
 * `notice` is null when the run is off or past its end date, which puts the
 * regular wording back with no edit here (see features/holiday/holidaySpecial).
 */
const applyHolidayWording = (
  item: HeaderNavigationItem,
  notice: HolidayNotice | null,
): HeaderNavigationItem => {
  if (!notice) return item

  if (item.id === 'cookies-of-the-month') {
    const availability = `Available ${notice.navNote}`

    return {
      ...item,
      label: notice.navLabel,
      note: notice.navNote,
      panel: {
        ...item.panel,
        eyebrow: availability,
        description: `Four holiday flavors, baked for a short run. ${notice.deadline}.`,
        cards: [
          {
            description: `See the four holiday flavors, with direct add-to-cart actions in one place. ${notice.deadline}.`,
            eyebrow: availability,
            href: item.href,
            title: 'View the holiday specials',
            tone: 'dark',
          },
        ],
        links: [
          {
            description: 'Open the holiday specials.',
            href: item.href,
            label: 'View the holiday specials',
          },
        ],
      },
    }
  }

  if (item.id === 'menu') {
    return {
      ...item,
      panel: {
        ...item.panel,
        description:
          'The holiday flavors as single cookies or boxes of four, and catering in any flavor.',
        cards: item.panel.cards.map((card) => ({
          ...card,
          description:
            'Order the holiday flavors as single cookies, switch to Bundles for a box of four, or Catering for any flavor we’ve ever baked.',
        })),
      },
    }
  }

  return item
}

const resolveHeaderNavigation = (menu: Header['navItems'], sitePages?: SitePagesFlags) => {
  if (!menu?.length) {
    return sitePages
      ? fallbackHeaderNavigation.map((item) => filterNavigationItemForSitePages(item, sitePages))
      : fallbackHeaderNavigation
  }

  const items = menu
    .map((item) => {
      const label = item.link.label?.trim()
      if (!label) return null

      const fallbackItem = isContactLinkHint({ label })
        ? fallbackItemById.get('contact')
        : labelToFallbackItem.get(label.toLowerCase())
      if (!fallbackItem) return null

      return fallbackItem
    })
    .filter(Boolean) as HeaderNavigationItem[]

  const itemById = new Map(items.map((item) => [item.id, item] as const))

  const prioritizedItems = navItemPriority
    .map((id) => itemById.get(id) ?? fallbackItemById.get(id))
    .filter(Boolean) as HeaderNavigationItem[]

  const navigationItems = prioritizedItems.length ? prioritizedItems : fallbackHeaderNavigation

  return sitePages
    ? navigationItems.map((item) => filterNavigationItemForSitePages(item, sitePages))
    : navigationItems
}

export const buildHeaderNavigation = (
  menu: Header['navItems'],
  sitePages?: SitePagesFlags,
  now: Date = new Date(),
) => {
  const holidayNotice = getHolidayNotice(now)

  return resolveHeaderNavigation(menu, sitePages).map((item) =>
    applyHolidayWording(item, holidayNotice),
  )
}

const isRouteActive = (pathname: string, href: string) => {
  return pathname === href || pathname.startsWith(`${href}/`)
}

export const isHeaderNavigationItemActive = (
  pathname: string,
  item: Pick<HeaderNavigationItem, 'href' | 'id'>,
) => {
  if (isRouteActive(pathname, rotationsHref)) {
    return item.id === 'cookies-of-the-month'
  }

  if (isRouteActive(pathname, blogHref)) {
    return item.id === 'more'
  }

  if (isRouteActive(pathname, discussionBoardHref)) {
    return item.id === 'more'
  }

  if (isRouteActive(pathname, blessingsNetworkHref)) {
    return item.id === 'more'
  }

  if (isRouteActive(pathname, reviewsHref)) {
    return item.id === 'more'
  }

  if (isRouteActive(pathname, communityHref)) {
    return item.id === 'more'
  }

  if (isRouteActive(pathname, featureRequestsHref)) {
    return item.id === 'more'
  }

  if (isRouteActive(pathname, aboutHref)) {
    return item.id === 'more'
  }

  if (isRouteActive(pathname, oldFlavorsHref)) {
    return item.id === 'more'
  }

  if (isRouteActive(pathname, flavorVoteHref)) {
    return item.id === 'more'
  }

  if (isRouteActive(pathname, blessingBoxesHref)) {
    return item.id === 'more'
  }

  return isRouteActive(pathname, item.href)
}
