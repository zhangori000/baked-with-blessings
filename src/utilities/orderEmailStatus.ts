import type { Where } from 'payload'

import type { Order } from '@/payload-types'
import { isProductionDeployment } from '@/utilities/deploymentEnvironment'

const OPEN_STATUSES = ['processing', 'confirmed', 'ready'] as const

type OrderEmailFields = Pick<
  Order,
  | 'customerNotificationSentAt'
  | 'manualPaymentMethod'
  | 'ownerNotificationSentAt'
  | 'status'
  | 'stripePaymentIntentID'
>

/**
 * Checkout emails the owners and the customer about every order it creates,
 * and stamps the order when the mail provider accepts each one. An order that
 * came from checkout (it has a payment method or a card payment), is still
 * open, and has no stamp is one whose email did not go out.
 */
const expectsCheckoutEmails = (order: Partial<OrderEmailFields>) =>
  Boolean(order.stripePaymentIntentID || order.manualPaymentMethod) &&
  OPEN_STATUSES.some((status) => status === order.status)

export const isOwnerOrderAlertMissing = (order: Partial<OrderEmailFields>) =>
  expectsCheckoutEmails(order) && !order.ownerNotificationSentAt

/** Customers who signed up by phone have no address to send a receipt to. */
export const isCustomerReceiptMissing = (
  order: Partial<OrderEmailFields>,
  customerEmail?: null | string,
) => Boolean(customerEmail) && expectsCheckoutEmails(order) && !order.customerNotificationSentAt

/** The same rule as isOwnerOrderAlertMissing, as a query. */
export const unsentOwnerOrderAlertsWhere: Where = {
  and: [
    { status: { in: [...OPEN_STATUSES] } },
    { ownerNotificationSentAt: { exists: false } },
    {
      or: [{ stripePaymentIntentID: { exists: true } }, { manualPaymentMethod: { exists: true } }],
    },
  ],
}

/**
 * Only production sends real order emails. Local and preview builds usually
 * have no mail provider, so every order there would look like a failed send.
 */
export const areOrderEmailsLive = isProductionDeployment
