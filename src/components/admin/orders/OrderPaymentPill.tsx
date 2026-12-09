import type { OrderPaymentDescription, OrderPaymentTone } from '@/utilities/orderPayment'

import styles from './orders.module.css'

/** A short status as a pill. The words carry the meaning; the color only backs them up. */
export const OrderPill = ({ label, tone }: { label: string; tone: OrderPaymentTone }) => (
  <span className={`${styles.pill} ${styles[tone]}`}>{label}</span>
)

export const OrderPaymentPill = ({
  payment,
}: {
  payment: Pick<OrderPaymentDescription, 'label' | 'tone'>
}) => <OrderPill label={payment.label} tone={payment.tone} />
