import type { Access, CollectionConfig, FieldAccess } from 'payload'

import { describe, expect, it, vi } from 'vitest'

import { FeatureRequestComments } from '@/collections/FeatureRequestComments'
import { FeatureRequests } from '@/collections/FeatureRequests'
import { fetchComments } from '@/features/feature-requests/services'

const admin = { id: 1, collection: 'admins' }
const customer = { id: 7, collection: 'customers' }

const everyoneButAdmins = [
  ['a signed-out visitor', null],
  ['a signed-in customer', customer],
] as const

const collectionAccess = (
  collection: CollectionConfig,
  operation: 'create' | 'delete' | 'read' | 'update',
  user: unknown,
) => {
  const access = collection.access?.[operation] as Access | undefined
  if (!access) throw new Error(`${collection.slug} has no ${operation} access rule`)

  return access({ req: { user } } as never)
}

const privateFieldsOf = (collection: CollectionConfig, shownOnThePage: string[]) =>
  collection.fields.flatMap((field) =>
    'name' in field && !shownOnThePage.includes(field.name)
      ? [{ name: field.name, read: (field as { access?: { read?: FieldAccess } }).access?.read }]
      : [],
  )

const expectAdminOnlyRead = (read: FieldAccess | undefined) => {
  expect(read).toBeTypeOf('function')
  expect(read?.({ req: { user: admin } } as never)).toBe(true)
  expect(read?.({ req: { user: customer } } as never)).toBe(false)
  expect(read?.({ req: { user: null } } as never)).toBe(false)
}

describe('feature request access', () => {
  const privateFields = privateFieldsOf(FeatureRequests, [
    'body',
    'displayMode',
    'pseudonym',
    'ratingCount',
    'ratingSum',
    'title',
  ])

  it('lets an admin read every request, private and hidden ones included', () => {
    expect(collectionAccess(FeatureRequests, 'read', admin)).toBe(true)
  })

  it.each(everyoneButAdmins)('shows %s only the public requests on the page', (_label, user) => {
    expect(collectionAccess(FeatureRequests, 'read', user)).toEqual({
      and: [{ visibility: { equals: 'public' } }, { isHidden: { not_equals: true } }],
    })
  })

  it.each(everyoneButAdmins)(
    'does not let %s create, change or delete a request directly',
    (_label, user) => {
      expect(collectionAccess(FeatureRequests, 'create', user)).toBe(false)
      expect(collectionAccess(FeatureRequests, 'update', user)).toBe(false)
      expect(collectionAccess(FeatureRequests, 'delete', user)).toBe(false)
    },
  )

  it('keeps the author, the visibility, the hidden flag and the ratings private', () => {
    expect(privateFields.map((field) => field.name).sort()).toEqual([
      'customer',
      'isHidden',
      'ratings',
      'visibility',
    ])
  })

  it.each(privateFields.map((field) => [field.name, field.read] as const))(
    'lets only an admin read "%s"',
    (_name, read) => expectAdminOnlyRead(read),
  )
})

describe('feature request comment access', () => {
  const privateFields = privateFieldsOf(FeatureRequestComments, [
    'body',
    'displayMode',
    'pseudonym',
    'request',
  ])

  it('lets an admin read every comment', () => {
    expect(collectionAccess(FeatureRequestComments, 'read', admin)).toBe(true)
  })

  it.each(everyoneButAdmins)(
    'shows %s only comments on the page, under a public request on the page',
    (_label, user) => {
      expect(collectionAccess(FeatureRequestComments, 'read', user)).toEqual({
        and: [
          { isHidden: { not_equals: true } },
          { 'request.visibility': { equals: 'public' } },
          { 'request.isHidden': { not_equals: true } },
        ],
      })
    },
  )

  it.each(everyoneButAdmins)(
    'does not let %s create, change or delete a comment directly',
    (_label, user) => {
      expect(collectionAccess(FeatureRequestComments, 'create', user)).toBe(false)
      expect(collectionAccess(FeatureRequestComments, 'update', user)).toBe(false)
      expect(collectionAccess(FeatureRequestComments, 'delete', user)).toBe(false)
    },
  )

  it('keeps the author and the hidden flag private', () => {
    expect(privateFields.map((field) => field.name).sort()).toEqual(['customer', 'isHidden'])
  })

  it.each(privateFields.map((field) => [field.name, field.read] as const))(
    'lets only an admin read "%s"',
    (_name, read) => expectAdminOnlyRead(read),
  )
})

describe('the comments shown under a request', () => {
  const comment = {
    id: 3,
    body: 'Yes please',
    createdAt: '2026-12-01T00:00:00.000Z',
    customer: 9,
    displayMode: 'anonymous',
    pseudonym: null,
  }

  const payloadWith = (request: Record<string, unknown> | null) => ({
    find: vi.fn().mockResolvedValue({ docs: [comment] }),
    findByID: request
      ? vi.fn().mockResolvedValue(request)
      : vi.fn().mockRejectedValue(new Error('Not Found')),
  })

  it('lists the comments under a public request', async () => {
    const payload = payloadWith({ id: 1, isHidden: false, visibility: 'public' })

    const comments = await fetchComments({ payload: payload as never, requestId: 1 })

    expect(comments.map((item) => item.body)).toEqual(['Yes please'])
  })

  it.each([
    ['a private request', { id: 1, isHidden: false, visibility: 'private' }],
    ['a hidden request', { id: 1, isHidden: true, visibility: 'public' }],
    ['a request that does not exist', null],
  ])('lists nothing under %s', async (_label, request) => {
    const payload = payloadWith(request)

    const comments = await fetchComments({ payload: payload as never, requestId: 1 })

    expect(comments).toEqual([])
    expect(payload.find).not.toHaveBeenCalled()
  })
})
