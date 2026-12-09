import { loadAdminDashboardData } from '@/components/AdminDashboard/data'
import { attentionOrderStatuses } from '@/components/AdminDashboard/orderQueue'
import type { Payload, PayloadRequest } from 'payload'
import { describe, expect, it, vi } from 'vitest'

const req = {} as PayloadRequest

const createPayload = (results: unknown[]) => {
  const find = vi.fn()

  for (const result of results) {
    if (result instanceof Error) {
      find.mockRejectedValueOnce(result)
    } else {
      find.mockResolvedValueOnce(result)
    }
  }

  return {
    find,
    payload: { find: find as unknown as Payload['find'] },
  }
}

describe('admin dashboard data', () => {
  it('keeps actionable orders oldest-first and returns only display-safe fields', async () => {
    const { find, payload } = createPayload([
      {
        docs: [
          {
            amount: 1800,
            createdAt: '2026-07-01T10:00:00.000Z',
            customerEmail: 'not-returned@example.com',
            customerName: 'First customer',
            id: 10,
            manualPaymentMethod: 'in_person',
            status: 'processing',
          },
          {
            amount: 2400,
            createdAt: '2026-07-02T10:00:00.000Z',
            customerName: 'Second customer',
            id: 11,
            // Placed as pay-at-pickup, then paid on the website.
            manualPaymentMethod: 'in_person',
            status: 'ready',
            stripePaymentIntentID: 'pi_paid_later',
          },
        ],
        totalDocs: 7,
      },
      { docs: [], totalDocs: 0 },
    ])

    const result = await loadAdminDashboardData({ payload, req })

    expect(result.attentionOrders).toEqual({
      docs: [
        {
          alertMissing: false,
          amount: 1800,
          createdAt: '2026-07-01T10:00:00.000Z',
          customerName: 'First customer',
          id: 10,
          payment: { label: 'Not paid yet', tone: 'unpaid' },
          status: 'processing',
        },
        {
          alertMissing: false,
          amount: 2400,
          createdAt: '2026-07-02T10:00:00.000Z',
          customerName: 'Second customer',
          id: 11,
          payment: { label: 'Paid online', tone: 'paid' },
          status: 'ready',
        },
      ],
      kind: 'ready',
      totalDocs: 7,
    })
    expect(find.mock.calls[0]?.[0]).toMatchObject({
      limit: 5,
      overrideAccess: false,
      sort: 'createdAt',
      where: { status: { in: [...attentionOrderStatuses] } },
    })
  })

  it.each([
    [{ docs: [], totalDocs: 0 }, { kind: 'none' }],
    [
      { docs: [{ id: 22, title: 'July cookies' }], totalDocs: 1 },
      { kind: 'active', rotation: { id: 22, title: 'July cookies' } },
    ],
    [
      { docs: [{ id: 22 }, { id: 23 }], totalDocs: 2 },
      { kind: 'multiple', totalDocs: 2 },
    ],
  ])('handles active rotation state %# without guessing', async (rotationResult, expected) => {
    const { payload } = createPayload([{ docs: [], totalDocs: 0 }, rotationResult])

    const result = await loadAdminDashboardData({ payload, req })

    expect(result.activeRotation).toEqual(expected)
  })

  it('counts open orders whose new-order email never went out, in production only', async () => {
    const orders = {
      docs: [
        {
          createdAt: '2026-07-01T10:00:00.000Z',
          id: 10,
          manualPaymentMethod: 'in_person',
          ownerNotificationSentAt: '2026-07-01T10:00:02.000Z',
          status: 'processing',
        },
        // Came from checkout, still open, and no record of the alert being sent.
        {
          createdAt: '2026-07-02T10:00:00.000Z',
          id: 11,
          status: 'processing',
          stripePaymentIntentID: 'pi_1',
        },
      ],
      totalDocs: 2,
    }
    const noRotation = { docs: [], totalDocs: 0 }

    vi.stubEnv('VERCEL_ENV', 'production')
    const live = createPayload([orders, noRotation, { docs: [{ id: 11 }], totalDocs: 3 }])
    const result = await loadAdminDashboardData({ payload: live.payload, req })

    expect(result.unsentOrderAlerts).toBe(3)
    expect(
      result.attentionOrders.kind === 'ready' &&
        result.attentionOrders.docs.map((order) => order.alertMissing),
    ).toEqual([false, true])

    // Local and preview builds have no mail provider, so nothing is flagged there.
    vi.stubEnv('VERCEL_ENV', 'preview')
    const preview = createPayload([orders, noRotation])
    const quiet = await loadAdminDashboardData({ payload: preview.payload, req })

    expect(quiet.unsentOrderAlerts).toBe(0)
    expect(preview.find).toHaveBeenCalledTimes(2)
    vi.unstubAllEnvs()
  })

  it('degrades each preview independently when a query fails', async () => {
    const { payload } = createPayload([
      new Error('orders unavailable'),
      { docs: [{ id: 22, title: 'July cookies' }], totalDocs: 1 },
    ])

    const result = await loadAdminDashboardData({ payload, req })

    expect(result.attentionOrders).toEqual({ kind: 'unavailable' })
    expect(result.activeRotation).toEqual({
      kind: 'active',
      rotation: { id: 22, title: 'July cookies' },
    })
  })
})
