import type { Access, CollectionConfig, Where } from 'payload'

import { adminOnly } from '@/access/adminOnly'
import { adminOnlyFieldAccess } from '@/access/adminOnlyFieldAccess'
import { isAdminUser } from '@/access/utilities'

export const FEATURE_REQUEST_COMMENT_BODY_MAX_LENGTH = 500
export const FEATURE_REQUEST_COMMENT_PSEUDONYM_MAX_LENGTH = 60

// Admins read every comment. Everyone else reads only the comments that are on the page: not
// hidden, under a public request that is not hidden.
const listedComment = (): Where => ({
  and: [
    { isHidden: { not_equals: true } },
    { 'request.visibility': { equals: 'public' } },
    { 'request.isHidden': { not_equals: true } },
  ],
})

export const adminOrListedComment: Access = ({ req: { user } }) => {
  if (user && isAdminUser(user)) {
    return true
  }

  return listedComment()
}

// Who wrote a comment and whether it is hidden are for admins only when a comment is read through
// the REST and GraphQL APIs.
const privateFieldAccess = { read: adminOnlyFieldAccess }

export const FeatureRequestComments: CollectionConfig = {
  slug: 'feature-request-comments',
  labels: {
    plural: 'Feature Request Comments',
    singular: 'Feature Request Comment',
  },
  access: {
    // Customers comment through /api/feature-requests/[id]/comments, which sets the author and
    // refuses private and hidden requests, so the collection's own create and update are for
    // admins.
    create: adminOnly,
    delete: adminOnly,
    read: adminOrListedComment,
    update: adminOnly,
  },
  admin: {
    defaultColumns: ['request', 'body', 'isHidden', 'createdAt'],
    description:
      'Replies to feature requests. Owner moderation: tick "isHidden" to take a comment off the public thread without deleting it.',
    group: 'Community',
    useAsTitle: 'body',
  },
  fields: [
    {
      name: 'request',
      type: 'relationship',
      admin: {
        description: 'The feature request this comment replies to.',
        position: 'sidebar',
      },
      index: true,
      relationTo: 'feature-requests',
      required: true,
    },
    {
      name: 'customer',
      type: 'relationship',
      access: privateFieldAccess,
      admin: {
        description: 'The logged-in customer who posted this comment.',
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
        description: `The reply body (${FEATURE_REQUEST_COMMENT_BODY_MAX_LENGTH} chars max).`,
      },
      maxLength: FEATURE_REQUEST_COMMENT_BODY_MAX_LENGTH,
      required: true,
    },
    {
      name: 'displayMode',
      type: 'select',
      admin: {
        description:
          '"Self" shows the customer\'s real account name. "Anonymous" shows a pseudonym (or "Anonymous").',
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
        condition: (_data, siblingData) => siblingData?.displayMode === 'anonymous',
        description: 'Pseudonym shown when displayMode = "anonymous". Blank → "Anonymous".',
      },
      maxLength: FEATURE_REQUEST_COMMENT_PSEUDONYM_MAX_LENGTH,
    },
    {
      name: 'isHidden',
      type: 'checkbox',
      access: privateFieldAccess,
      admin: {
        description: 'Hide from the public thread (admin moderation). Does not delete.',
        position: 'sidebar',
      },
      defaultValue: false,
      index: true,
    },
  ],
  timestamps: true,
}
