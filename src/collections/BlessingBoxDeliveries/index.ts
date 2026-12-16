import type { CollectionConfig } from 'payload'

import { adminOnly } from '@/access/adminOnly'

export const BlessingBoxDeliveries: CollectionConfig = {
  slug: 'blessing-box-deliveries',
  labels: {
    plural: 'Where Blessing Boxes Went',
    singular: 'Blessing Box Delivery',
  },
  access: {
    create: adminOnly,
    delete: adminOnly,
    read: adminOnly,
    update: adminOnly,
  },
  admin: {
    defaultColumns: ['place', 'boxCount', 'deliveredOn'],
    description:
      'Add one entry each time boxes are dropped off. The public page lists every entry, newest first, and adds up the boxes for you.',
    group: 'Content',
    useAsTitle: 'place',
  },
  defaultSort: '-deliveredOn',
  fields: [
    {
      name: 'place',
      type: 'text',
      label: 'Where they went',
      maxLength: 120,
      required: true,
      admin: {
        description: 'Everyone can see this, for example the name of the food shelf.',
      },
    },
    {
      name: 'boxCount',
      type: 'number',
      label: 'How many boxes',
      min: 1,
      required: true,
      admin: { step: 1 },
      validate: (value: unknown) =>
        (typeof value === 'number' && Number.isInteger(value) && value >= 1) ||
        'Enter a whole number, 1 or more.',
    },
    {
      name: 'deliveredOn',
      type: 'date',
      label: 'Day they were dropped off',
      required: true,
      admin: { date: { displayFormat: 'MMM d, yyyy', pickerAppearance: 'dayOnly' } },
    },
    {
      name: 'note',
      type: 'textarea',
      label: 'Short note (optional)',
      maxLength: 280,
      admin: {
        description: 'A sentence or two for the public page. Leave out names of people who got a box.',
      },
    },
  ],
}
