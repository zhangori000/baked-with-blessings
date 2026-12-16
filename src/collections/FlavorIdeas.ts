import type { CollectionConfig } from 'payload'

import { adminOnly } from '@/access/adminOnly'
import { FLAVOR_WALL_IDEA_MAX, FLAVOR_WALL_NAME_MAX } from '@/features/flavor-ideas/constants'

/** What people type in on /vote while it is collecting ideas. Everyone can see the ones not hidden. */
export const FlavorIdeas: CollectionConfig = {
  slug: 'flavor-ideas',
  labels: {
    plural: 'Flavor Ideas',
    singular: 'Flavor Idea',
  },
  access: {
    create: adminOnly,
    delete: adminOnly,
    read: adminOnly,
    update: adminOnly,
  },
  admin: {
    defaultColumns: ['idea', 'name', 'hidden', 'createdAt'],
    description:
      'Flavors people asked for on the Flavor Vote page, newest first. They show up on that page right away. Open one and tick “Hide it” to take it down.',
    group: 'Content',
    useAsTitle: 'idea',
  },
  defaultSort: '-createdAt',
  fields: [
    {
      name: 'idea',
      type: 'text',
      label: 'Flavor',
      maxLength: FLAVOR_WALL_IDEA_MAX,
      required: true,
    },
    {
      name: 'name',
      type: 'text',
      label: 'Name they chose to show',
      maxLength: FLAVOR_WALL_NAME_MAX,
      admin: { description: 'Empty means they stayed anonymous.' },
    },
    {
      name: 'hidden',
      type: 'checkbox',
      defaultValue: false,
      index: true,
      label: 'Hide it',
      admin: {
        description:
          'Ticked means only you can see it. The site ticks this itself when an idea or a name may have a rude word in it, so you can read it first. Untick it to put it on the page.',
      },
    },
    {
      name: 'voterKey',
      type: 'text',
      admin: { hidden: true },
      index: true,
      required: true,
    },
  ],
}
