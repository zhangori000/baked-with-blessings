import type { DefaultServerCellComponentProps } from 'payload'

import type { Order } from '@/payload-types'
import { describeOrderPayment } from '@/utilities/orderPayment'

import { OrderPaymentPill } from './OrderPaymentPill'

/** The "Payment" column of the orders list: paid or not, for every kind of order. */
export const OrderPaymentCell = ({ rowData }: DefaultServerCellComponentProps) => (
  <OrderPaymentPill payment={describeOrderPayment(rowData as Partial<Order>)} />
)
