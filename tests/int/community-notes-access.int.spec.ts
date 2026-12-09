import type { Access, FieldAccess } from 'payload'

import { describe, expect, it } from 'vitest'

import { CommunityNotes } from '@/collections/CommunityNotes'

const admin = { id: 1, collection: 'admins' }
const customer = { id: 7, collection: 'customers' }

const everyoneButAdmins = [
  ['a signed-out visitor', null],
  ['a signed-in customer', customer],
] as const

const collectionAccess = (operation: 'create' | 'delete' | 'read' | 'update', user: unknown) => {
  const access = CommunityNotes.access?.[operation] as Access | undefined
  if (!access) throw new Error(`community-notes has no ${operation} access rule`)

  return access({ req: { user } } as never)
}

// The fields the Community Post-it Wall shows. Every other field on a note is private.
const fieldsShownOnTheWall = [
  'body',
  'dislikeCount',
  'isAnonymous',
  'likeCount',
  'orderItemSnapshot',
  'pseudonym',
]

const namedFields = CommunityNotes.fields.flatMap((field) =>
  'name' in field
    ? [{ name: field.name, read: (field as { access?: { read?: FieldAccess } }).access?.read }]
    : [],
)
const privateFields = namedFields.filter((field) => !fieldsShownOnTheWall.includes(field.name))

describe('community notes access', () => {
  it('lets an admin read every note, hidden ones included', () => {
    expect(collectionAccess('read', admin)).toBe(true)
  })

  it.each(everyoneButAdmins)('shows %s only the notes that are on the wall', (_label, user) => {
    expect(collectionAccess('read', user)).toEqual({ isHidden: { not_equals: true } })
  })

  it.each(['create', 'update', 'delete'] as const)('lets an admin %s a note', (operation) => {
    expect(collectionAccess(operation, admin)).toBe(true)
  })

  it.each(everyoneButAdmins)(
    'does not let %s create, change or delete a note directly',
    (_label, user) => {
      expect(collectionAccess('create', user)).toBe(false)
      expect(collectionAccess('update', user)).toBe(false)
      expect(collectionAccess('delete', user)).toBe(false)
    },
  )

  it('keeps the order, the customer, the hidden flag and the votes private', () => {
    expect(privateFields.map((field) => field.name).sort()).toEqual([
      'customer',
      'isHidden',
      'order',
      'votes',
    ])
  })

  it.each(privateFields.map((field) => [field.name, field.read] as const))(
    'lets only an admin read "%s"',
    (_name, read) => {
      expect(read).toBeTypeOf('function')
      expect(read?.({ req: { user: admin } } as never)).toBe(true)
      expect(read?.({ req: { user: customer } } as never)).toBe(false)
      expect(read?.({ req: { user: null } } as never)).toBe(false)
    },
  )
})
