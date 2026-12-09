import type { Access, CollectionConfig, Where } from 'payload'

import { adminOnly } from '@/access/adminOnly'
import { adminOnlyFieldAccess } from '@/access/adminOnlyFieldAccess'
import { isAdminUser } from '@/access/utilities'

export const FEATURE_REQUEST_TITLE_MAX_LENGTH = 60
export const FEATURE_REQUEST_BODY_MAX_LENGTH = 1000
export const FEATURE_REQUEST_PSEUDONYM_MAX_LENGTH = 60

// Admins read every request. Everyone else reads only the public requests that are on the page;
// private requests are messages to the owner.
const listedRequest = (): Where => ({
  and: [{ visibility: { equals: 'public' } }, { isHidden: { not_equals: true } }],
})

export const adminOrListedRequest: Access = ({ req: { user } }) => {
  if (user && isAdminUser(user)) {
    return true
  }

  return listedRequest()
}

// The page shows the title, the request, the name it was signed with and the rating. Everything
// else is for admins only when a request is read through the REST and GraphQL APIs. The storefront
// reads requests on the server with access overridden and decides there what to show.
const privateFieldAccess = { read: adminOnlyFieldAccess }

export const FeatureRequests: CollectionConfig = {
  slug: 'feature-requests',
  labels: {
    plural: 'Feature Requests',
    singular: 'Feature Request',
  },
  access: {
    // Customers submit and rate requests through /api/feature-requests, which sets the author
    // and keeps the rating totals in step with the ratings, so the collection's own create and
    // update are for admins.
    create: adminOnly,
    delete: adminOnly,
    read: adminOrListedRequest,
    update: adminOnly,
  },
  admin: {
    defaultColumns: ['title', 'visibility', 'isHidden', 'ratingCount', 'createdAt'],
    description:
      'Customer-submitted feature requests. Public requests appear on /feature-requests; private ones are direct messages only the bakery owner sees in this admin. Filter by visibility = "private" for your private inbox.',
    group: 'Community',
    useAsTitle: 'title',
  },
  fields: [
    {
      name: 'customer',
      type: 'relationship',
      access: privateFieldAccess,
      admin: {
        description: 'The logged-in customer who submitted this request.',
        position: 'sidebar',
      },
      index: true,
      relationTo: 'customers',
      required: true,
    },
    {
      name: 'visibility',
      type: 'select',
      access: privateFieldAccess,
      admin: {
        description:
          'Public: shows on /feature-requests for everyone to rate and comment on. Private: direct message to the bakery owner only.',
        position: 'sidebar',
      },
      defaultValue: 'public',
      index: true,
      options: [
        { label: 'Public', value: 'public' },
        { label: 'Private (DM)', value: 'private' },
      ],
      required: true,
    },
    {
      name: 'title',
      type: 'text',
      admin: {
        description: `Short headline for the request (${FEATURE_REQUEST_TITLE_MAX_LENGTH} chars max).`,
      },
      maxLength: FEATURE_REQUEST_TITLE_MAX_LENGTH,
      required: true,
    },
    {
      name: 'body',
      type: 'textarea',
      admin: {
        description: `The request itself (${FEATURE_REQUEST_BODY_MAX_LENGTH} chars max).`,
      },
      maxLength: FEATURE_REQUEST_BODY_MAX_LENGTH,
      required: true,
    },
    {
      name: 'displayMode',
      type: 'select',
      admin: {
        condition: (_data, siblingData) => siblingData?.visibility === 'public',
        description:
          'Only applies to public requests. "Self" shows the customer\'s real account name. "Anonymous" shows a pseudonym (or "Anonymous").',
      },
      defaultValue: 'self',
      options: [
        { label: 'Show real name', value: 'self' },
        { label: 'Anonymous / pseudonym', value: 'anonymous' },
      ],
    },
    {
      name: 'pseudonym',
      type: 'text',
      admin: {
        condition: (_data, siblingData) =>
          siblingData?.visibility === 'public' && siblingData?.displayMode === 'anonymous',
        description: 'Pseudonym shown when displayMode = "anonymous". Blank → "Anonymous".',
      },
      maxLength: FEATURE_REQUEST_PSEUDONYM_MAX_LENGTH,
    },
    {
      name: 'isHidden',
      type: 'checkbox',
      access: privateFieldAccess,
      admin: {
        description: 'Hide from the public list (admin moderation). Does not delete.',
        position: 'sidebar',
      },
      defaultValue: false,
      index: true,
    },
    {
      name: 'ratingCount',
      type: 'number',
      admin: { position: 'sidebar', readOnly: true },
      defaultValue: 0,
      min: 0,
    },
    {
      name: 'ratingSum',
      type: 'number',
      admin: { position: 'sidebar', readOnly: true },
      defaultValue: 0,
      min: 0,
    },
    {
      name: 'ratings',
      type: 'array',
      access: privateFieldAccess,
      admin: {
        description:
          'Per-customer 1–5 star rating. Maintained by the rating endpoint. ratingCount and ratingSum are derived.',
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
          type: 'number',
          max: 5,
          min: 1,
          required: true,
        },
      ],
    },
  ],
  timestamps: true,
}
