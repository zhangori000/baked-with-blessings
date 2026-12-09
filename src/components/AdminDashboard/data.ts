import type { Payload, PayloadRequest } from 'payload'

import {
  areOrderEmailsLive,
  isOwnerOrderAlertMissing,
  unsentOwnerOrderAlertsWhere,
} from '@/utilities/orderEmailStatus'
import { describeOrderPayment, type OrderPaymentDescription } from '@/utilities/orderPayment'

import { attentionOrderStatuses } from './orderQueue'

export type AttentionOrder = {
  /** The new-order email for this order was never accepted by the mail provider. */
  alertMissing: boolean
  amount: number | null
  createdAt: string
  customerName: string | null
  id: number
  payment: Pick<OrderPaymentDescription, 'label' | 'tone'>
  status: (typeof attentionOrderStatuses)[number]
}

export type AttentionOrdersState =
  | {
      docs: AttentionOrder[]
      kind: 'ready'
      totalDocs: number
    }
  | { kind: 'unavailable' }

export type ActiveRotationState =
  | { kind: 'active'; rotation: { id: number; title: string } }
  | { kind: 'multiple'; totalDocs: number }
  | { kind: 'none' }
  | { kind: 'unavailable' }

export type AdminDashboardData = {
  activeRotation: ActiveRotationState
  attentionOrders: AttentionOrdersState
  /** Open orders whose new-order email did not go out. Always 0 outside production. */
  unsentOrderAlerts: number
}

type DashboardDataSource = Pick<Payload, 'find'>

export const loadAdminDashboardData = async ({
  payload,
  req,
}: {
  payload: DashboardDataSource
  req: PayloadRequest
}): Promise<AdminDashboardData> => {
  const emailsAreLive = areOrderEmailsLive()
  const [ordersResult, rotationResult, unsentAlertsResult] = await Promise.allSettled([
    payload.find({
      collection: 'orders',
      depth: 0,
      limit: 5,
      overrideAccess: false,
      req,
      select: {
        amount: true,
        createdAt: true,
        customerName: true,
        manualPaymentMethod: true,
        manualPaymentStatus: true,
        ownerNotificationSentAt: true,
        status: true,
        stripePaymentIntentID: true,
      },
      sort: 'createdAt',
      where: {
        status: {
          in: [...attentionOrderStatuses],
        },
      },
    }),
    payload.find({
      collection: 'flavor-rotations',
      depth: 0,
      limit: 2,
      overrideAccess: false,
      req,
      select: {
        title: true,
      },
      where: {
        status: {
          equals: 'active',
        },
      },
    }),
    emailsAreLive
      ? payload.find({
          collection: 'orders',
          depth: 0,
          limit: 1,
          overrideAccess: false,
          req,
          select: {},
          where: unsentOwnerOrderAlertsWhere,
        })
      : null,
  ])

  const attentionOrders: AttentionOrdersState =
    ordersResult.status === 'fulfilled'
      ? {
          docs: ordersResult.value.docs.flatMap((order) => {
            if (
              !order.status ||
              !attentionOrderStatuses.includes(
                order.status as (typeof attentionOrderStatuses)[number],
              )
            ) {
              return []
            }

            const { label, tone } = describeOrderPayment(order)

            return [
              {
                alertMissing: emailsAreLive && isOwnerOrderAlertMissing(order),
                amount: order.amount ?? null,
                createdAt: order.createdAt,
                customerName: order.customerName ?? null,
                id: order.id,
                payment: { label, tone },
                status: order.status as (typeof attentionOrderStatuses)[number],
              },
            ]
          }),
          kind: 'ready',
          totalDocs: ordersResult.value.totalDocs,
        }
      : { kind: 'unavailable' }

  let activeRotation: ActiveRotationState

  if (rotationResult.status === 'rejected') {
    activeRotation = { kind: 'unavailable' }
  } else if (rotationResult.value.totalDocs === 0) {
    activeRotation = { kind: 'none' }
  } else if (rotationResult.value.totalDocs > 1) {
    activeRotation = { kind: 'multiple', totalDocs: rotationResult.value.totalDocs }
  } else {
    const rotation = rotationResult.value.docs[0]
    activeRotation = rotation
      ? {
          kind: 'active',
          rotation: {
            id: rotation.id,
            title: rotation.title,
          },
        }
      : { kind: 'unavailable' }
  }

  return {
    activeRotation,
    attentionOrders,
    unsentOrderAlerts:
      unsentAlertsResult.status === 'fulfilled' ? (unsentAlertsResult.value?.totalDocs ?? 0) : 0,
  }
}
