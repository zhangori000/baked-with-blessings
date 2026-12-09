import type { Access, CollectionConfig } from 'payload'

import path from 'path'
import { fileURLToPath } from 'url'

import { adminOnly } from '@/access/adminOnly'
import { isAdminUser } from '@/access/utilities'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export const REVIEW_PHOTOS_SLUG = 'review-photos'

// A customer's photo is held until the owner approves it on the review. Until then nobody but an
// admin can list it, read it through the API, or load its file: Payload checks this same rule
// when it serves /api/review-photos/file/..., so an unapproved photo's address leads nowhere.
const adminOrApprovedPhoto: Access = ({ req: { user } }) => {
  if (isAdminUser(user)) return true

  return { approved: { equals: true } }
}

export const ReviewPhotos: CollectionConfig = {
  slug: REVIEW_PHOTOS_SLUG,
  access: {
    create: adminOnly,
    delete: adminOnly,
    read: adminOrApprovedPhoto,
    update: adminOnly,
  },
  admin: {
    defaultColumns: ['filename', 'approved', 'createdAt'],
    description:
      'Photos customers sent with their reviews. Look at them and approve them on the review itself.',
    group: 'Review System',
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      required: true,
    },
    {
      name: 'approved',
      type: 'checkbox',
      admin: {
        description:
          'Follows the "Show customer photos on the site" box on the review. Change it there.',
        readOnly: true,
      },
      defaultValue: false,
      index: true,
      label: 'Showing on the site',
    },
  ],
  upload: {
    adminThumbnail: 'thumbnail',
    imageSizes: [{ name: 'thumbnail', width: 160 }],
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    // Outside public/: Next serves public/ as plain files, which would skip the rule above.
    staticDir: path.resolve(dirname, '../../../../uploads/review-photos'),
  },
}
