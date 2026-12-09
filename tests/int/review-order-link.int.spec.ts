import type { Payload } from 'payload'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { formatOrderLine, formatOrderedItems, formatReviewDate } from '@/features/reviews/format'
import { serializeReview } from '@/features/reviews/services/reviewData'
import {
  ReviewSubmissionError,
  createReviewSubmission,
} from '@/features/reviews/services/reviewMutations'
import { getReviewWriteContext } from '@/features/reviews/services/reviewOrders'

type Doc = Record<string, unknown>
type FindArgs = { collection: string; where?: unknown }

const OWNER = { collection: 'customers', id: 7, name: 'Victor Liang' }
const TOKEN = '3f2b8c1e-9a4d-4c6b-8e2f-1a2b3c4d5e6f'
const ORDER_DATE = '2026-12-03T18:00:00.000Z'

const orderDoc = (overrides: Doc = {}): Doc => ({
  createdAt: ORDER_DATE,
  id: 123,
  items: [
    { product: { id: 1, title: 'A' } },
    { product: { id: 2, title: ' B ' } },
    { product: { id: 1, title: 'A' } },
    { product: null },
    { product: 5 },
  ],
  status: 'completed',
  ...overrides,
})

/**
 * A payload whose `find` answers per collection. `orders` gets the docs to return for orders
 * queries; `reviews` for reviews queries (the "already reviewed" check and the picker check).
 */
const makePayload = ({
  orders = [],
  reviews = [],
  user = null,
  createImpl,
}: {
  orders?: Doc[]
  reviews?: Doc[]
  user?: Doc | null
  createImpl?: (args: { data: Doc }) => Promise<Doc>
} = {}) => {
  const find = vi.fn(async (args: FindArgs) => ({
    docs: args.collection === 'orders' ? orders : args.collection === 'reviews' ? reviews : [],
  }))
  const create = vi.fn(
    createImpl ??
      (async ({ data }: { data: Doc }) => ({
        ...data,
        createdAt: '2026-12-09T12:00:00.000Z',
        id: 501,
      })),
  )
  const sendEmail = vi.fn().mockResolvedValue(undefined)
  const logger = { error: vi.fn(), warn: vi.fn() }
  const auth = vi.fn().mockResolvedValue({ user })
  const payload = { auth, create, find, logger, sendEmail } as unknown as Payload

  const ordersQueries = () =>
    find.mock.calls.map(([args]) => args).filter((args) => args.collection === 'orders')

  return { auth, create, find, ordersQueries, payload, sendEmail }
}

const reviewForm = (extra: Record<string, string> = {}) => {
  const formData = new FormData()
  formData.set('title', 'Lovely')
  formData.set('body', 'Great cookies.')
  formData.set('customerName', 'Victor L.')
  for (const [key, value] of Object.entries(extra)) formData.set(key, value)
  return formData
}

const submitError = async (promise: Promise<unknown>) => {
  try {
    await promise
  } catch (error) {
    expect(error).toBeInstanceOf(ReviewSubmissionError)
    const e = error as ReviewSubmissionError
    return { code: e.code, message: e.message, status: e.status }
  }
  throw new Error('expected the submission to be refused')
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('createReviewSubmission order link', () => {
  it('1. with no order fields, creates without an order', async () => {
    const { create, find, payload } = makePayload()

    await createReviewSubmission({ formData: reviewForm(), payload, user: OWNER })

    expect(find).not.toHaveBeenCalled()
    const data = create.mock.calls[0][0].data
    expect(data).not.toHaveProperty('order')
    expect(data).not.toHaveProperty('orderedOn')
    expect(data).not.toHaveProperty('orderedItems')
  })

  it('2. owner + orderId: finds by id AND customer, creates with the order copy', async () => {
    const { create, ordersQueries, payload } = makePayload({ orders: [orderDoc()] })

    const result = await createReviewSubmission({
      formData: reviewForm({ orderId: '123' }),
      payload,
      user: OWNER,
    })

    expect(result).toEqual({ id: '501' })
    expect(ordersQueries()).toHaveLength(1)
    expect(ordersQueries()[0]).toMatchObject({
      limit: 1,
      overrideAccess: true,
      where: { and: [{ id: { equals: 123 } }, { customer: { equals: 7 } }] },
    })
    expect(create.mock.calls[0][0].data).toMatchObject({
      order: 123,
      orderedItems: 'A\nB',
      orderedOn: ORDER_DATE,
    })
  })

  it('3. orderId with no user: order_not_found, no orders query, nothing created', async () => {
    const { create, ordersQueries, payload } = makePayload({ orders: [orderDoc()] })

    const error = await submitError(
      createReviewSubmission({ formData: reviewForm({ orderId: '123' }), payload, user: null }),
    )

    expect(error).toEqual({
      code: 'order_not_found',
      message: 'We couldn’t link that order.',
      status: 400,
    })
    expect(ordersQueries()).toHaveLength(0)
    expect(create).not.toHaveBeenCalled()
  })

  it('3b. an admin session counts as signed out', async () => {
    const { create, ordersQueries, payload } = makePayload({ orders: [orderDoc()] })

    const error = await submitError(
      createReviewSubmission({
        formData: reviewForm({ orderId: '123' }),
        payload,
        user: { collection: 'admins', id: 1 },
      }),
    )

    expect(error.code).toBe('order_not_found')
    expect(ordersQueries()).toHaveLength(0)
    expect(create).not.toHaveBeenCalled()
  })

  it('4. someone else’s orderId gives the same answer as no user', async () => {
    const signedOut = makePayload()
    const foreign = makePayload({ orders: [] })

    const a = await submitError(
      createReviewSubmission({
        formData: reviewForm({ orderId: '123' }),
        payload: signedOut.payload,
        user: null,
      }),
    )
    const b = await submitError(
      createReviewSubmission({
        formData: reviewForm({ orderId: '123' }),
        payload: foreign.payload,
        user: OWNER,
      }),
    )

    expect(b).toEqual(a)
    expect(foreign.ordersQueries()).toHaveLength(1)
    expect(foreign.create).not.toHaveBeenCalled()
  })

  it.each(['12abc', '-1', '1 OR 1=1', '99999999999'])(
    '5. malformed orderId %j: order_not_found without a query',
    async (orderId) => {
      const { create, find, payload } = makePayload({ orders: [orderDoc()] })

      const error = await submitError(
        createReviewSubmission({ formData: reviewForm({ orderId }), payload, user: OWNER }),
      )

      expect(error.code).toBe('order_not_found')
      expect(find).not.toHaveBeenCalled()
      expect(create).not.toHaveBeenCalled()
    },
  )

  it('6. valid orderToken: found by accessToken, linked, works signed out', async () => {
    const { create, ordersQueries, payload } = makePayload({ orders: [orderDoc()] })

    await createReviewSubmission({
      formData: reviewForm({ orderToken: TOKEN }),
      payload,
      user: null,
    })

    expect(ordersQueries()).toHaveLength(1)
    expect(ordersQueries()[0]).toMatchObject({ where: { accessToken: { equals: TOKEN } } })
    expect(create.mock.calls[0][0].data).toMatchObject({ order: 123, orderedOn: ORDER_DATE })
  })

  it.each(['not-a-token', `${TOKEN}x`, TOKEN.replace(/-/g, ''), "' OR 1=1 --"])(
    '7. malformed orderToken %j: order_not_found without a query',
    async (orderToken) => {
      const { create, find, payload } = makePayload({ orders: [orderDoc()] })

      const error = await submitError(
        createReviewSubmission({ formData: reviewForm({ orderToken }), payload, user: null }),
      )

      expect(error.code).toBe('order_not_found')
      expect(find).not.toHaveBeenCalled()
      expect(create).not.toHaveBeenCalled()
    },
  )

  it('8. both orderId and orderToken: order_not_found', async () => {
    const { create, find, payload } = makePayload({ orders: [orderDoc()] })

    const error = await submitError(
      createReviewSubmission({
        formData: reviewForm({ orderId: '123', orderToken: TOKEN }),
        payload,
        user: OWNER,
      }),
    )

    expect(error.code).toBe('order_not_found')
    expect(find).not.toHaveBeenCalled()
    expect(create).not.toHaveBeenCalled()
  })

  it('9. cancelled order: 400 order_cancelled', async () => {
    const { create, payload } = makePayload({ orders: [orderDoc({ status: 'cancelled' })] })

    const error = await submitError(
      createReviewSubmission({ formData: reviewForm({ orderId: '123' }), payload, user: OWNER }),
    )

    expect(error).toEqual({
      code: 'order_cancelled',
      message: 'That order was cancelled, so it can’t be linked.',
      status: 400,
    })
    expect(create).not.toHaveBeenCalled()
  })

  it('10. already reviewed: 409 order_already_reviewed, nothing created', async () => {
    const { create, payload } = makePayload({
      orders: [orderDoc()],
      reviews: [{ id: 44, publicStatus: 'published' }],
    })

    const error = await submitError(
      createReviewSubmission({ formData: reviewForm({ orderId: '123' }), payload, user: OWNER }),
    )

    expect(error).toEqual({
      code: 'order_already_reviewed',
      message: 'You already reviewed this order.',
      status: 409,
    })
    expect(create).not.toHaveBeenCalled()
  })

  it.each([
    [
      'Payload ValidationError on order',
      { data: { errors: [{ path: 'order' }] }, name: 'ValidationError' },
    ],
    ['Postgres 23505', Object.assign(new Error('duplicate key'), { code: '23505' })],
    ['wrapped Postgres 23505', new Error('insert failed', { cause: { code: '23505' } })],
  ])('11. unique violation on create (%s): 409 order_already_reviewed', async (_label, thrown) => {
    const { payload } = makePayload({
      createImpl: async () => {
        throw thrown
      },
      orders: [orderDoc()],
    })

    const error = await submitError(
      createReviewSubmission({ formData: reviewForm({ orderId: '123' }), payload, user: OWNER }),
    )

    expect(error.code).toBe('order_already_reviewed')
    expect(error.status).toBe(409)
  })

  it('validation errors carry code invalid', async () => {
    const { payload } = makePayload()
    const formData = reviewForm()
    formData.set('title', '  ')

    const error = await submitError(createReviewSubmission({ formData, payload }))

    expect(error).toEqual({ code: 'invalid', message: 'Please add a review title.', status: 400 })
  })

  it('15. owner email names the order only when linked', async () => {
    const linked = makePayload({ orders: [orderDoc()] })
    await createReviewSubmission({
      formData: reviewForm({ orderId: '123' }),
      payload: linked.payload,
      user: OWNER,
    })
    const linkedMail = linked.sendEmail.mock.calls[0][0] as { html: string; text: string }
    expect(linkedMail.text).toContain('Order: #123 from Dec 3, 2026 (A, B)')
    expect(linkedMail.text).toContain('Order in Payload admin: ')
    expect(linkedMail.text).toContain('/admin/collections/orders/123')
    expect(linkedMail.html).toContain('Order: #123 from Dec 3, 2026 (A, B)')

    const unlinked = makePayload()
    await createReviewSubmission({ formData: reviewForm(), payload: unlinked.payload })
    const unlinkedMail = unlinked.sendEmail.mock.calls[0][0] as { html: string; text: string }
    expect(unlinkedMail.text).not.toContain('Order: #')
    expect(unlinkedMail.html).not.toContain('Order: #')
  })
})

describe('serializeReview public shape', () => {
  it('12. derives order from orderedOn/orderedItems and never copies the order or private fields', () => {
    const output = serializeReview({
      body: 'Nice',
      businessResponse: 'Thank   you\n\nso much.',
      createdAt: '2026-12-05T10:00:00.000Z',
      customerEmail: 'private.person@example.invalid',
      customerName: 'Victor L.',
      id: 9,
      moderationNote: 'secret note',
      order: {
        accessToken: TOKEN,
        amount: 98765,
        customerEmail: 'private.person@example.invalid',
        id: 123,
      },
      orderedItems: 'A\n  \n B \n',
      orderedOn: ORDER_DATE,
      title: 'Great',
    })

    expect(output.order).toEqual({ items: ['A', 'B'], orderedOn: ORDER_DATE })
    expect(output.replyPreview).toBe('Thank you so much.')

    const json = JSON.stringify(output)
    expect(json).not.toContain('123')
    expect(json).not.toContain('98765')
    expect(json).not.toContain(TOKEN)
    expect(json).not.toContain('private.person@example.invalid')
    expect(json).not.toContain('secret note')
    expect(Object.keys(output)).not.toContain('customerEmail')
  })

  it('order is null without a valid orderedOn; replyPreview reads rich text, a space between blocks', () => {
    const output = serializeReview({
      body: 'Nice',
      businessResponseRichText: {
        root: {
          children: [
            { children: [{ text: 'First  line.', type: 'text' }], type: 'paragraph' },
            {
              children: [
                { text: 'Second', type: 'text' },
                { type: 'linebreak' },
                { text: 'part.', type: 'text' },
              ],
              type: 'paragraph',
            },
          ],
          type: 'root',
        },
      },
      id: 10,
      orderedItems: 'A',
      orderedOn: 'not a date',
      title: 'Great',
    })

    expect(output.order).toBeNull()
    expect(output.replyPreview).toBe('First line. Second part.')
    expect(serializeReview({ id: 11, title: 'x' }).replyPreview).toBeNull()
  })
})

describe('format helpers', () => {
  const now = new Date('2026-12-09T12:00:00.000Z')

  it('13. formatReviewDate', () => {
    expect(formatReviewDate('2026-12-03T18:00:00.000Z', now)).toBe('Dec 3')
    expect(formatReviewDate('2025-12-03T18:00:00.000Z', now)).toBe('Dec 3, 2025')
    // 03:00 UTC on Dec 4 is still Dec 3 in the bakery's time zone (America/Chicago).
    expect(formatReviewDate('2026-12-04T03:00:00.000Z', now)).toBe('Dec 3')
    expect(formatReviewDate('nope', now)).toBe('')
  })

  it('13. formatOrderedItems', () => {
    expect(formatOrderedItems([])).toBe('')
    expect(formatOrderedItems(['A'])).toBe('A')
    expect(formatOrderedItems(['A', 'B'])).toBe('A, B')
    expect(formatOrderedItems(['A', 'B', 'C'])).toBe('A, B, C')
    expect(formatOrderedItems(['A', 'B', 'C', 'D', 'E'])).toBe('A, B, C and 2 more')
  })

  it('13. formatOrderLine', () => {
    expect(formatOrderLine({ items: ['A', 'B'], orderedOn: ORDER_DATE }, now)).toBe(
      'Ordered Dec 3: A, B',
    )
    expect(formatOrderLine({ items: [], orderedOn: ORDER_DATE }, now)).toBe('Ordered Dec 3')
  })
})

describe('getReviewWriteContext', () => {
  const headers = new Headers()

  it('14. signed out + orderId: notice sign_in, no orders query, sign-in returns to the link', async () => {
    const { ordersQueries, payload } = makePayload({ orders: [orderDoc()] })

    const context = await getReviewWriteContext({
      headers,
      params: { orderId: '123', write: '1' },
      payload,
    })

    expect(context).toMatchObject({
      choices: [],
      isSignedIn: false,
      notice: 'sign_in',
      openOnLoad: true,
      selectedKey: null,
      suggestedName: '',
    })
    expect(ordersQueries()).toHaveLength(0)
    expect(decodeURIComponent(context.signInHref)).toContain('/reviews?write=1&orderId=123')
  })

  it('14. someone else’s id and a nonexistent id give identical contexts', async () => {
    // The orders mock returns nothing for both: the id+customer query cannot tell them apart.
    const foreign = makePayload({ user: OWNER })
    const missing = makePayload({ user: OWNER })

    const a = await getReviewWriteContext({
      headers,
      params: { orderId: '17', write: '1' },
      payload: foreign.payload,
    })
    const b = await getReviewWriteContext({
      headers,
      params: { orderId: '999999', write: '1' },
      payload: missing.payload,
    })

    expect(a).toEqual(b)
    expect(a.notice).toBe('not_found')
    expect(a.selectedKey).toBeNull()
  })

  it('14. suggestedName rules', async () => {
    const name = async (user: Doc | null) =>
      (await getReviewWriteContext({ headers, params: {}, payload: makePayload({ user }).payload }))
        .suggestedName

    expect(await name({ ...OWNER, name: 'Victor Liang' })).toBe('Victor L.')
    expect(await name({ ...OWNER, name: '  Ana  Maria   de souza ' })).toBe('Ana S.')
    expect(await name({ ...OWNER, name: 'Cher' })).toBe('Cher')
    expect(
      await name({ ...OWNER, email: 'v@example.invalid', name: '', phone: '+15555550100' }),
    ).toBe('')
    expect(await name(null)).toBe('')
  })

  it('signed-in owner: picks the newest order within 60 days, keys never shown as text', async () => {
    const recent = orderDoc({ createdAt: new Date(Date.now() - 5 * 864e5).toISOString(), id: 13 })
    const older = orderDoc({ createdAt: new Date(Date.now() - 75 * 864e5).toISOString(), id: 16 })
    const { payload } = makePayload({ orders: [recent, older], user: OWNER })

    const context = await getReviewWriteContext({ headers, params: { write: '1' }, payload })

    expect(context.choices.map((choice) => choice.key)).toEqual(['id-13', 'id-16'])
    expect(context.choices[0].proof).toEqual({ kind: 'id', orderId: '13' })
    expect(context.selectedKey).toBe('id-13')
    expect(context.notice).toBeNull()
  })

  it('token link: the token choice comes first and is selected; no order id in it', async () => {
    const { payload } = makePayload({ orders: [orderDoc()] })

    const context = await getReviewWriteContext({
      headers,
      params: { orderToken: TOKEN, write: '1' },
      payload,
    })

    expect(context.choices).toEqual([
      {
        items: ['A', 'B'],
        key: 'token',
        orderedOn: ORDER_DATE,
        proof: { kind: 'token', orderToken: TOKEN },
      },
    ])
    expect(context.selectedKey).toBe('token')
    expect(JSON.stringify(context)).not.toContain('123')
  })
})
