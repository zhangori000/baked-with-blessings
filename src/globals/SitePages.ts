import type { GlobalConfig } from 'payload'

import { adminOnly } from '@/access/adminOnly'

export const SITE_PAGES_DEFAULTS = {
  aboutEnabled: true,
  blessingBoxesEnabled: true,
  blessingsNetworkEnabled: false,
  blogEnabled: false,
  communityEnabled: true,
  discussionBoardEnabled: false,
  featureRequestsEnabled: true,
  flavorPageShows: 'ideas',
  flavorVoteEnabled: true,
  reviewsEnabled: true,
} as const

export const SitePages: GlobalConfig = {
  slug: 'site-pages',
  label: 'Site Pages',
  access: {
    read: () => true,
    update: adminOnly,
  },
  admin: {
    description:
      'Toggle individual public pages on or off. Disabling a page hides it from the Other Pages menu and 404s the route (and any sub-routes). New pages default to enabled.',
  },
  fields: [
    {
      name: 'aboutEnabled',
      type: 'checkbox',
      defaultValue: true,
      label: 'About (/about)',
      admin: {
        description: 'Untick to hide About from the Other Pages menu and 404 the /about route.',
      },
    },
    {
      name: 'communityEnabled',
      type: 'checkbox',
      defaultValue: true,
      label: 'Post-it Wall (/community)',
      admin: {
        description:
          'Untick to hide the Community Post-it Wall from the Other Pages menu and 404 the /community route.',
      },
    },
    {
      name: 'reviewsEnabled',
      type: 'checkbox',
      defaultValue: true,
      label: 'Reviews (/reviews)',
      admin: {
        description: 'Untick to hide Reviews from the Other Pages menu and 404 the /reviews route.',
      },
    },
    {
      name: 'blogEnabled',
      type: 'checkbox',
      defaultValue: false,
      label: 'Blog (/blog)',
      admin: {
        description:
          'Untick to hide the Blog from the Other Pages menu and 404 the /blog route (including /blog/[slug]).',
      },
    },
    {
      name: 'discussionBoardEnabled',
      type: 'checkbox',
      defaultValue: false,
      label: 'Discussion Board (/discussion-board)',
      admin: {
        description:
          'Untick to hide the Discussion Board from the Other Pages menu and 404 the /discussion-board route.',
      },
    },
    {
      name: 'blessingsNetworkEnabled',
      type: 'checkbox',
      defaultValue: false,
      label: 'Community Advice (/blessings-network)',
      admin: {
        description:
          'Untick to hide Community Advice from the Other Pages menu and 404 the /blessings-network route.',
      },
    },
    {
      name: 'featureRequestsEnabled',
      type: 'checkbox',
      defaultValue: true,
      label: 'Request Features (/feature-requests)',
      admin: {
        description:
          'Untick to hide Request Features from the Other Pages menu and 404 the /feature-requests route.',
      },
    },
    {
      name: 'flavorVoteEnabled',
      type: 'checkbox',
      defaultValue: true,
      label: 'Flavor Vote (/vote)',
      admin: {
        description:
          'Untick to hide Flavor Vote from the Other Pages menu and 404 the /vote route.',
      },
    },
    {
      name: 'flavorPageShows',
      type: 'select',
      defaultValue: SITE_PAGES_DEFAULTS.flavorPageShows,
      label: 'What the Flavor Vote page does',
      options: [
        { label: 'People type in their own flavor ideas', value: 'ideas' },
        { label: 'People vote on flavors you picked', value: 'vote' },
      ],
      required: true,
      admin: {
        condition: (data) => Boolean(data?.flavorVoteEnabled),
        description:
          'Switch back and forth any time. Nothing is deleted: the ideas and the votes are both kept.',
      },
    },
    {
      name: 'blessingBoxesEnabled',
      type: 'checkbox',
      defaultValue: true,
      label: 'Blessing Boxes (/blessing-boxes)',
      admin: {
        description:
          'Untick to close the Blessing Boxes vote and hide it from the Other Pages menu. The QR code and the page showing where boxes went stop working too.',
      },
    },
  ],
}
