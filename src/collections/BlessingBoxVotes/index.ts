import type { CollectionConfig } from 'payload'

import { adminOnly } from '@/access/adminOnly'

/** One row per browser. The owner reads these counted up at /admin/blessing-boxes. */
export const BlessingBoxVotes: CollectionConfig = {
  slug: 'blessing-box-votes',
  labels: {
    plural: 'Blessing Box Votes',
    singular: 'Blessing Box Vote',
  },
  access: {
    create: adminOnly,
    delete: adminOnly,
    read: adminOnly,
    update: adminOnly,
  },
  admin: {
    defaultColumns: ['choice', 'other', 'email', 'createdAt'],
    group: 'Content',
    hidden: true,
  },
  fields: [
    {
      name: 'choice',
      type: 'text',
      required: true,
    },
    {
      name: 'other',
      type: 'text',
    },
    {
      name: 'email',
      type: 'email',
    },
    {
      name: 'voterKey',
      type: 'text',
      required: true,
      unique: true,
    },
  ],
}
