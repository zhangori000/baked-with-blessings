import type { Access, CollectionConfig } from 'payload'

import { adminOnly } from '@/access/adminOnly'
import { adminOnlyFieldAccess } from '@/access/adminOnlyFieldAccess'
import { isAdminUser } from '@/access/utilities'

export const COMMUNITY_NOTE_BODY_MAX_LENGTH = 500
export const COMMUNITY_NOTE_PSEUDONYM_MAX_LENGTH = 60

// Admins read every note. Everyone else reads only the notes that are on the wall.
export const adminOrOnTheWall: Access = ({ req: { user } }) => {
  if (user && isAdminUser(user)) {
    return true
  }

  return {
    isHidden: {
      not_equals: true,
    },
  }
}

// The wall shows the note, the name it was signed with, what was ordered and the two counts.
// Everything else about a note is for admins only when it is read through the REST and GraphQL
// APIs. The storefront reads notes on the server with access overridden and decides there what
// to show.
const privateFieldAccess = { read: adminOnlyFieldAccess }

export const CommunityNotes: CollectionConfig = {
  slug: 'community-notes',
  labels: {
    plural: 'Post-it Notes',
    singular: 'Post-it Note',
  },
  access: {
    // Customers write and react to notes through /api/community-notes. Those routes check that
    // the order is the customer's own, allow one note per order, and keep the counts in step
    // with the votes, so the collection's own create and update are for admins.
    create: adminOnly,
    delete: adminOnly,
    read: adminOrOnTheWall,
    update: adminOnly,
  },
  admin: {
    defaultColumns: ['body', 'isHidden', 'likeCount', 'dislikeCount', 'createdAt'],
    description:
      'Customer-written post-it notes shown on the Community Post-it Wall. Toggle "isHidden" to take a note off the public wall without deleting it.',
    group: 'Community',
    useAsTitle: 'body',
  },
  fields: [
    {
      name: 'order',
      type: 'relationship',
      access: privateFieldAccess,
      admin: {
        description: 'The order this note was written for. One note per order.',
        position: 'sidebar',
      },
      index: true,
      relationTo: 'orders',
      required: true,
    },
    {
      name: 'customer',
      type: 'relationship',
      access: privateFieldAccess,
      admin: {
        description: 'The logged-in customer who posted this note.',
        position: 'sidebar',
      },
      index: true,
      relationTo: 'customers',
      required: true,
    },
    {
      name: 'body',
      type: 'textarea',
      admin: {
        description: `The handwritten message body, ${COMMUNITY_NOTE_BODY_MAX_LENGTH} characters max.`,
      },
      maxLength: COMMUNITY_NOTE_BODY_MAX_LENGTH,
      required: true,
    },
    {
      name: 'isAnonymous',
      type: 'checkbox',
      admin: {
        description: 'When on, the customer is shown as their pseudonym (or "Anonymous").',
      },
      defaultValue: false,
    },
    {
      name: 'pseudonym',
      type: 'text',
      admin: {
        condition: (_data, siblingData) => Boolean(siblingData?.isAnonymous),
        description: 'Pseudonym shown when posting anonymously. Blank → "Anonymous".',
      },
      maxLength: COMMUNITY_NOTE_PSEUDONYM_MAX_LENGTH,
    },
    {
      name: 'orderItemSnapshot',
      type: 'array',
      admin: {
        description:
          'Snapshot of the order items at the moment the note was posted. Frozen so wall content stays stable even if the order changes later.',
      },
      fields: [
        { name: 'productTitle', type: 'text', required: true },
        { name: 'quantity', type: 'number', defaultValue: 1, min: 1, required: true },
      ],
      minRows: 1,
    },
    {
      name: 'isHidden',
      type: 'checkbox',
      access: privateFieldAccess,
      admin: {
        description: 'Hide from the public Post-it Wall (admin moderation). Does not delete.',
        position: 'sidebar',
      },
      defaultValue: false,
      index: true,
    },
    {
      name: 'likeCount',
      type: 'number',
      admin: { position: 'sidebar', readOnly: true },
      defaultValue: 0,
      min: 0,
    },
    {
      name: 'dislikeCount',
      type: 'number',
      admin: { position: 'sidebar', readOnly: true },
      defaultValue: 0,
      min: 0,
    },
    {
      name: 'votes',
      type: 'array',
      access: privateFieldAccess,
      admin: {
        description: 'Per-customer like/dislike. Maintained by the vote endpoint.',
        readOnly: true,
      },
      fields: [
        {
          name: 'customer',
          type: 'relationship',
          relationTo: 'customers',
          required: true,
        },
        {
          name: 'value',
          type: 'select',
          options: [
            { label: 'Like', value: 'like' },
            { label: 'Dislike', value: 'dislike' },
          ],
          required: true,
        },
      ],
    },
  ],
  timestamps: true,
}
