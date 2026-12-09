import type { Order } from '@/payload-types'

export type OrderPaymentKind = 'paid_online' | 'pickup' | 'unknown' | 'venmo'

/**
 * Single source of truth for which checkout path an order is on, so the owner
 * notification and the customer receipt never disagree about the same order.
 *
 * A recorded Stripe PaymentIntent means money was collected online and wins over
 * any manual method the order also carries: a pickup order can later be paid
 * through the online "pay now" flow, which leaves manualPaymentMethod set AND
 * attaches a stripePaymentIntentID.
 */
export const classifyOrderPayment = (
  order: Pick<Order, 'manualPaymentMethod' | 'stripePaymentIntentID'>,
): OrderPaymentKind => {
  if (order.stripePaymentIntentID) {
    return 'paid_online'
  }

  if (order.manualPaymentMethod === 'venmo') {
    return 'venmo'
  }

  if (order.manualPaymentMethod === 'in_person') {
    return 'pickup'
  }

  return 'unknown'
}

export type OrderPaymentTone = 'attention' | 'neutral' | 'paid' | 'unpaid'

export type OrderPaymentDescription = {
  kind: OrderPaymentKind
  /** A few words: enough to scan down a list of orders. */
  label: string
  /** One sentence telling the owner what, if anything, is left to do about money. */
  ownerAction: string
  tone: OrderPaymentTone
}

/**
 * Where the money stands on an order, in the owner's words. The admin order
 * list, the order screen and the dashboard all read from here so they can
 * never give three different answers to "has this been paid?".
 */
export const describeOrderPayment = (
  order: Pick<
    Order,
    'manualPaymentMethod' | 'manualPaymentStatus' | 'status' | 'stripePaymentIntentID'
  >,
): OrderPaymentDescription => {
  const kind = classifyOrderPayment(order)

  if (order.status === 'refunded') {
    return {
      kind,
      label: 'Refunded',
      ownerAction: 'This order was refunded. There is nothing to collect.',
      tone: 'neutral',
    }
  }

  if (kind === 'paid_online') {
    return order.status === 'cancelled'
      ? {
          kind,
          label: 'Paid online, then cancelled',
          ownerAction:
            'The customer paid on the website before this was cancelled. Refund it in Stripe if you have not already.',
          tone: 'attention',
        }
      : {
          kind,
          label: 'Paid online',
          ownerAction:
            'Paid by card or Apple Pay on the website. Do not collect payment at pickup.',
          tone: 'paid',
        }
  }

  if (kind === 'venmo') {
    if (order.manualPaymentStatus === 'verified') {
      return {
        kind,
        label: 'Paid by Venmo',
        ownerAction: 'You confirmed the Venmo payment arrived. There is nothing to collect.',
        tone: 'paid',
      }
    }

    if (order.manualPaymentStatus === 'rejected') {
      return {
        kind,
        label: 'Venmo not received',
        ownerAction:
          'You marked the Venmo payment as not received. Ask the customer to pay before you hand the order over.',
        tone: 'attention',
      }
    }

    return {
      kind,
      label: 'Venmo: check it arrived',
      ownerAction:
        'The customer says they sent Venmo. Open Venmo to confirm the money arrived, then set Venmo payment to Verified.',
      tone: 'attention',
    }
  }

  if (order.status === 'cancelled') {
    return {
      kind,
      label: 'Cancelled, not paid',
      ownerAction: 'This order was cancelled before any payment was recorded.',
      tone: 'neutral',
    }
  }

  // "Completed" is the owner saying the order was handed over and paid, so it
  // settles any order that was not paid online or by Venmo, including one she
  // entered herself with no payment details.
  if (order.status === 'completed') {
    return {
      kind,
      label: 'Paid at pickup',
      ownerAction: 'You marked this order handed over and paid in person.',
      tone: 'paid',
    }
  }

  if (kind === 'pickup') {
    return {
      kind,
      label: 'Not paid yet',
      ownerAction:
        'Nothing has been charged. Collect payment (cash, card or Venmo) when you hand the order over.',
      tone: 'unpaid',
    }
  }

  return {
    kind,
    label: 'No payment recorded',
    ownerAction:
      'This order has no payment information. Check with the customer before you hand it over.',
    tone: 'attention',
  }
}
