import type { OrderPaymentDescription } from '@/utilities/orderPayment'

import styles from './orders.module.css'

/**
 * The payment state as a pill. The words carry the meaning; the color only
 * backs them up.
 */
export const OrderPaymentPill = ({
  payment,
}: {
  payment: Pick<OrderPaymentDescription, 'label' | 'tone'>
}) => <span className={`${styles.pill} ${styles[payment.tone]}`}>{payment.label}</span>
