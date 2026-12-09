'use client'

import { useConfig, useDocumentInfo } from '@payloadcms/ui'
import React, { useEffect, useState } from 'react'

import type { Customer, Order } from '@/payload-types'
import { getOrderItemLines } from '@/utilities/email/orderItemLabels'
import { isCustomerReceiptMissing, isOwnerOrderAlertMissing } from '@/utilities/orderEmailStatus'
import { describeOrderPayment, type OrderPaymentDescription } from '@/utilities/orderPayment'

import { OrderPaymentPill } from './OrderPaymentPill'
import styles from './orders.module.css'

type LoadedOrder = { kind: 'error' } | { kind: 'loading' } | { kind: 'ready'; order: Order }

const formatMoney = (amount: null | number | undefined) =>
  typeof amount === 'number'
    ? new Intl.NumberFormat('en-US', { currency: 'USD', style: 'currency' }).format(amount / 100)
    : null

/** "+16125550142" reads as "(612) 555-0142"; anything else is shown as stored. */
const formatPhone = (phone: string) => {
  const usNumber = phone.match(/^\+?1?(\d{3})(\d{3})(\d{4})$/)

  return usNumber ? `(${usNumber[1]}) ${usNumber[2]}-${usNumber[3]}` : phone
}

const getNextStep = (status: Order['status'], payment: OrderPaymentDescription): string => {
  switch (status) {
    case 'processing':
      return 'New order. Message the customer to arrange pickup, then set Status to Confirmed.'
    case 'confirmed':
      return 'You are baking this. Once it is packed, set Status to Ready for pickup.'
    case 'ready':
      if (payment.tone === 'paid') {
        return 'Hand the order over, then set Status to Completed.'
      }

      return payment.kind === 'venmo'
        ? 'Check the Venmo payment before you hand the order over, then set Status to Completed.'
        : 'Collect payment when you hand the order over, then set Status to Completed.'
    case 'completed':
      return 'Handed over. Nothing left to do.'
    case 'cancelled':
    case 'refunded':
      return 'This order is closed.'
    default:
      return 'Set Status to show where this order is.'
  }
}

function CustomerContact({ order }: { order: Order }) {
  const customer =
    order.customer && typeof order.customer === 'object' ? (order.customer as Customer) : null
  const name = customer?.name || order.customerName
  const email = customer?.email || order.customerEmail
  const phone = customer?.phone

  return (
    <>
      <p className={styles.lead}>{name || 'No name on this order'}</p>
      {phone || email ? (
        <div className={styles.contactLinks}>
          {phone ? (
            <>
              <a href={`sms:${phone}`}>Text {formatPhone(phone)}</a>
              <a href={`tel:${phone}`}>Call</a>
            </>
          ) : null}
          {email ? <a href={`mailto:${email}`}>{email}</a> : null}
        </div>
      ) : (
        <p className={styles.text}>No phone number or email was saved with this order.</p>
      )}
      {!phone && email ? (
        <p className={styles.muted}>
          No phone number on their account, so email is the way to reach them.
        </p>
      ) : null}
    </>
  )
}

/**
 * The top of an order in the admin: has it been paid, who to contact, what to
 * make, and what to do next. Everything the owner needs to act on an order
 * without opening the item rows or the customer record.
 *
 * Shows the saved order, not unsaved edits, and reloads after each save.
 */
export const OrderOverview: React.FC<{ emailsAreLive: boolean }> = ({ emailsAreLive }) => {
  const { id, data, lastUpdateTime } = useDocumentInfo()
  const {
    config: {
      routes: { api },
    },
  } = useConfig()
  const [loaded, setLoaded] = useState<LoadedOrder>({ kind: 'loading' })

  useEffect(() => {
    if (!id) return

    const controller = new AbortController()

    fetch(`${api}/orders/${encodeURIComponent(String(id))}?depth=2`, {
      credentials: 'include',
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Order request failed with ${response.status}`)
        setLoaded({ kind: 'ready', order: (await response.json()) as Order })
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoaded({ kind: 'error' })
      })

    return () => controller.abort()
  }, [api, id, lastUpdateTime])

  // A new order that has not been saved yet has nothing to summarize.
  if (!id) return null

  const order = loaded.kind === 'ready' ? loaded.order : null
  // Payment and status come from the saved document, which is already on the
  // page, so they show at once; the customer and items need the fuller load.
  const saved = (data as Partial<Order> | undefined) ?? order

  if (!saved) {
    return (
      <div className={styles.overview}>
        <p className={styles.muted}>
          {loaded.kind === 'error'
            ? 'The order summary could not be loaded. The fields below are still correct.'
            : 'Loading order summary…'}
        </p>
      </div>
    )
  }

  const payment = describeOrderPayment(saved)
  const total = formatMoney(saved.amount)
  const itemLines = order ? getOrderItemLines(order.items) : []
  const customerEmail =
    order?.customer && typeof order.customer === 'object'
      ? (order.customer as Customer).email
      : order?.customerEmail
  const ownerAlertMissing = emailsAreLive && isOwnerOrderAlertMissing(saved)
  const receiptMissing = emailsAreLive && isCustomerReceiptMissing(saved, customerEmail)

  return (
    <div className={styles.overview}>
      <div className={styles.overviewGrid}>
        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Payment</h3>
          <div>
            <OrderPaymentPill payment={payment} />
          </div>
          <p className={styles.text}>{payment.ownerAction}</p>
          {total ? <p className={styles.muted}>Order total {total}</p> : null}
        </section>

        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Customer</h3>
          {order ? (
            <CustomerContact order={order} />
          ) : (
            <p className={styles.muted}>
              {loaded.kind === 'error' ? 'Could not load contact details.' : 'Loading…'}
            </p>
          )}
        </section>

        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>What they ordered</h3>
          {order ? (
            itemLines.length ? (
              <ul className={styles.itemList}>
                {itemLines.map((line, index) => (
                  <li className={styles.text} key={index}>
                    {line.quantity} × {line.title}
                    {line.selections.length ? (
                      <ul>
                        {line.selections.map((selection, selectionIndex) => (
                          <li key={selectionIndex}>
                            {selection.quantity} × {selection.title}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.text}>No items were saved on this order.</p>
            )
          ) : (
            <p className={styles.muted}>
              {loaded.kind === 'error' ? 'Could not load the items.' : 'Loading…'}
            </p>
          )}
        </section>
      </div>

      <section className={`${styles.section} ${styles.nextStep}`}>
        <h3 className={styles.sectionTitle}>Next step</h3>
        <p className={styles.text}>{getNextStep(saved.status, payment)}</p>
      </section>

      {ownerAlertMissing || receiptMissing ? (
        <section className={`${styles.section} ${styles.emailProblem}`} role="status">
          <h3 className={styles.sectionTitle}>Emails that did not send</h3>
          {ownerAlertMissing ? (
            <p className={styles.text}>
              The new-order email for this order did not go out, so nobody was emailed about it.
            </p>
          ) : null}
          {receiptMissing ? (
            <p className={styles.text}>
              The customer did not get their confirmation email. Message them so they know you have
              their order.
            </p>
          ) : null}
        </section>
      ) : null}
    </div>
  )
}
