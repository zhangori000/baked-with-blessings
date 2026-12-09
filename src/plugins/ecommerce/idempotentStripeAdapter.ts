import { stripeAdapter } from '@payloadcms/plugin-ecommerce/payments/stripe'
import type { PaymentAdapter } from '@payloadcms/plugin-ecommerce/types'
import type { CollectionSlug, DefaultDocumentIDType, Where } from 'payload'
import Stripe from 'stripe'

import { ALLOW_CUSTOMER_STRIPE_CUSTOMER_ID_WRITE } from '@/collections/Customers/hooks/customerPhoneIdentity'
import { sendOwnerOrderPaidOnlineNotification } from '@/utilities/email/sendOwnerOrderNotification'
import { isPayNowAllowed } from '@/utilities/storeSettings'

import { retireSiblingCartsOnPurchase } from './cartLifecycle'

type StripeAdapterArgs = Parameters<typeof stripeAdapter>[0]

type CartItemLike = Record<string, unknown> & {
  product?: DefaultDocumentIDType | { id?: DefaultDocumentIDType }
  quantity?: number
  variant?: DefaultDocumentIDType | { id?: DefaultDocumentIDType }
}

type CartLike = {
  id?: DefaultDocumentIDType
  items?: CartItemLike[]
  purchasedAt?: null | string
  subtotal?: number
}

type CustomerForStripe = {
  email?: null | string
  id?: DefaultDocumentIDType
  name?: null | string
  phone?: null | string
  stripeCustomerID?: null | string
}

type TransactionLike = {
  cart?: DefaultDocumentIDType | { id?: DefaultDocumentIDType } | null
  customer?: DefaultDocumentIDType | { id?: DefaultDocumentIDType } | null
  customerEmail?: null | string
  id?: DefaultDocumentIDType
  items?: CartItemLike[] | null
  order?: DefaultDocumentIDType | { accessToken?: null | string; id?: DefaultDocumentIDType } | null
  status?: null | string
}

type OrderLike = {
  accessToken?: null | string
  id?: DefaultDocumentIDType
}

type ExistingOrderLike = OrderLike & {
  amount?: null | number
  stripePaymentIntentID?: null | string
  transactions?: (DefaultDocumentIDType | { id?: DefaultDocumentIDType })[] | null
}

type FinalizeOrderFromPaymentIntentArgs = {
  cartsSlug: CollectionSlug
  customerEmail?: string
  ordersSlug: CollectionSlug
  paymentIntent?: Stripe.PaymentIntent
  paymentIntentID: string
  req: Parameters<PaymentAdapter['confirmOrder']>[0]['req']
  stripe: Stripe
  transactionsSlug: CollectionSlug
}

type FinalizeOrderFromPaymentIntentResult = {
  created: boolean
  order: OrderLike
  transactionID?: DefaultDocumentIDType
}

/**
 * A problem the customer can act on. The ecommerce plugin replaces anything an
 * adapter throws with a generic "Error initiating payment.", so these are
 * handed back in the response instead, where the storefront shows them as-is.
 */
class CheckoutUserError extends Error {}

/** Stripe reported a payment this site has no record of starting. */
export class UnknownPaymentIntentError extends Error {}

const getRelationshipID = (
  value: DefaultDocumentIDType | { id?: DefaultDocumentIDType } | null | undefined,
) => {
  if (!value) {
    return undefined
  }

  return typeof value === 'object' ? value.id : value
}

const findOrderByPaymentIntentID = async ({
  ordersSlug,
  paymentIntentID,
  req,
}: {
  ordersSlug: CollectionSlug
  paymentIntentID: string
  req: Parameters<PaymentAdapter['confirmOrder']>[0]['req']
}) => {
  const existingOrders = await req.payload.find({
    collection: ordersSlug,
    depth: 0,
    limit: 1,
    overrideAccess: true,
    pagination: false,
    req,
    where: {
      stripePaymentIntentID: {
        equals: paymentIntentID,
      },
    },
  })

  return existingOrders.docs[0] as OrderLike | undefined
}

const findTransactionByPaymentIntentID = async ({
  paymentIntentID,
  req,
  transactionsSlug,
}: {
  paymentIntentID: string
  req: Parameters<PaymentAdapter['confirmOrder']>[0]['req']
  transactionsSlug: CollectionSlug
}) => {
  const existingTransactions = await req.payload.find({
    collection: transactionsSlug,
    depth: 1,
    limit: 1,
    overrideAccess: true,
    pagination: false,
    req,
    where: {
      'stripe.paymentIntentID': {
        equals: paymentIntentID,
      },
    },
  })

  return existingTransactions.docs[0] as TransactionLike | undefined
}

const getString = (value: unknown) => (typeof value === 'string' && value.trim() ? value : '')

const createStripeClient = (args: StripeAdapterArgs) => {
  if (!args.secretKey) {
    throw new Error('Stripe secret key is required.')
  }

  return new Stripe(args.secretKey, {
    apiVersion: args.apiVersion,
    appInfo: args.appInfo || {
      name: 'Stripe Payload Plugin',
      url: 'https://payloadcms.com',
    },
  })
}

const CART_ALREADY_ORDERED_MESSAGE =
  'This cart was already ordered. Close the cart and start a new one.'

const assertCartIsActive = async ({
  cart,
  cartsSlug,
  req,
}: {
  cart: CartLike
  cartsSlug: CollectionSlug
  req: Parameters<PaymentAdapter['initiatePayment']>[0]['req']
}) => {
  if (!cart.id) {
    return
  }

  if (cart.purchasedAt) {
    throw new CheckoutUserError(CART_ALREADY_ORDERED_MESSAGE)
  }

  const latestCart = (await req.payload.findByID({
    id: cart.id,
    collection: cartsSlug,
    depth: 0,
    overrideAccess: true,
    req,
    select: {
      purchasedAt: true,
    },
  })) as CartLike | null

  if (latestCart?.purchasedAt) {
    throw new CheckoutUserError(CART_ALREADY_ORDERED_MESSAGE)
  }
}

const getPaymentCustomer = async ({
  customersSlug,
  req,
}: {
  customersSlug: CollectionSlug
  req: Parameters<PaymentAdapter['initiatePayment']>[0]['req']
}) => {
  if (!req.user?.id) {
    return undefined
  }

  if (req.user.collection && req.user.collection !== customersSlug) {
    throw new Error('A customer account is required to make a purchase.')
  }

  const customer = await req.payload.findByID({
    id: req.user.id,
    collection: customersSlug,
    depth: 0,
    overrideAccess: true,
    req,
    select: {
      email: true,
      name: true,
      phone: true,
      stripeCustomerID: true,
    },
  })

  return customer as CustomerForStripe
}

const setStripeCustomerID = async ({
  customersSlug,
  payloadCustomerID,
  req,
  stripeCustomerID,
}: {
  customersSlug: CollectionSlug
  payloadCustomerID: DefaultDocumentIDType
  req: Parameters<PaymentAdapter['initiatePayment']>[0]['req']
  stripeCustomerID: string
}) => {
  req.context = {
    ...(req.context || {}),
    [ALLOW_CUSTOMER_STRIPE_CUSTOMER_ID_WRITE]: true,
  }

  await req.payload.update({
    id: payloadCustomerID,
    collection: customersSlug,
    data: {
      stripeCustomerID,
    },
    overrideAccess: true,
    req,
  })
}

const ensureStripeCustomer = async ({
  args,
  customersSlug,
  payloadCustomer,
  req,
}: {
  args: StripeAdapterArgs
  customersSlug: CollectionSlug
  payloadCustomer?: CustomerForStripe
  req: Parameters<PaymentAdapter['initiatePayment']>[0]['req']
}) => {
  const stripe = createStripeClient(args)
  const email = getString(payloadCustomer?.email)
  const phone = getString(payloadCustomer?.phone)
  const name = getString(payloadCustomer?.name)
  const existingStripeCustomerID = getString(payloadCustomer?.stripeCustomerID)
  const payloadCustomerID = payloadCustomer?.id

  if (!payloadCustomerID && !email) {
    throw new Error('A customer account or email is required to make a purchase.')
  }

  const customerParams: Stripe.CustomerCreateParams = {
    ...(email ? { email } : {}),
    ...(phone ? { phone } : {}),
    ...(name ? { name } : {}),
    metadata: {
      ...(payloadCustomerID ? { payloadCustomerID: String(payloadCustomerID) } : {}),
      ...(email ? { customerEmail: email } : {}),
      ...(phone ? { customerPhone: phone } : {}),
    },
  }

  if (existingStripeCustomerID) {
    try {
      const existingStripeCustomer = await stripe.customers.retrieve(existingStripeCustomerID)

      if (!('deleted' in existingStripeCustomer && existingStripeCustomer.deleted)) {
        const updateParams: Stripe.CustomerUpdateParams = {
          ...(email && existingStripeCustomer.email !== email ? { email } : {}),
          ...(phone && existingStripeCustomer.phone !== phone ? { phone } : {}),
          ...(name && existingStripeCustomer.name !== name ? { name } : {}),
          metadata: {
            ...existingStripeCustomer.metadata,
            ...(payloadCustomerID ? { payloadCustomerID: String(payloadCustomerID) } : {}),
            ...(email ? { customerEmail: email } : {}),
            ...(phone ? { customerPhone: phone } : {}),
          },
        }

        if (
          updateParams.email ||
          updateParams.phone ||
          updateParams.name ||
          Object.keys(updateParams.metadata || {}).length
        ) {
          await stripe.customers.update(existingStripeCustomerID, updateParams)
        }

        return {
          stripe,
          stripeCustomerID: existingStripeCustomerID,
        }
      }
    } catch (error) {
      req.payload.logger.warn({
        err: error,
        msg: 'Stored Stripe customer could not be retrieved. Creating a replacement customer.',
        stripeCustomerID: existingStripeCustomerID,
      })
    }
  }

  const stripeCustomer = await stripe.customers.create(customerParams)

  if (payloadCustomerID) {
    await setStripeCustomerID({
      customersSlug,
      payloadCustomerID,
      req,
      stripeCustomerID: stripeCustomer.id,
    })
  }

  return {
    stripe,
    stripeCustomerID: stripeCustomer.id,
  }
}

const stripArrayRowIDs = (value: unknown): unknown => {
  if (!Array.isArray(value)) {
    return value
  }

  return value.map((entry) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      return stripArrayRowIDs(entry)
    }

    const { id: _id, ...rest } = entry as Record<string, unknown>

    return Object.fromEntries(
      Object.entries(rest).map(([key, nestedValue]) => [key, stripArrayRowIDs(nestedValue)]),
    )
  })
}

const flattenCartItems = (cart: CartLike) =>
  (cart.items || []).map((item) => {
    const productID =
      item.product && typeof item.product === 'object' ? item.product.id : item.product
    const variantID =
      item.variant && typeof item.variant === 'object' ? item.variant.id : item.variant
    const { id: _id, product: _product, variant: _variant, ...customProperties } = item

    return {
      ...Object.fromEntries(
        Object.entries(customProperties).map(([key, value]) => [key, stripArrayRowIDs(value)]),
      ),
      product: productID,
      quantity: typeof item.quantity === 'number' ? item.quantity : 1,
      ...(variantID ? { variant: variantID } : {}),
    }
  })

const getStripePaymentIntentID = (transaction: Record<string, unknown>) => {
  const stripeData = transaction.stripe

  if (!stripeData || typeof stripeData !== 'object') {
    return ''
  }

  const paymentIntentID = (stripeData as { paymentIntentID?: unknown }).paymentIntentID

  return typeof paymentIntentID === 'string' ? paymentIntentID : ''
}

const isReusablePaymentIntentStatus = (status: Stripe.PaymentIntent.Status) =>
  status === 'requires_payment_method' ||
  status === 'requires_confirmation' ||
  status === 'requires_action'

const isStripePaymentIntent = (value: unknown): value is Stripe.PaymentIntent =>
  Boolean(
    value &&
    typeof value === 'object' &&
    'id' in value &&
    typeof (value as { id?: unknown }).id === 'string' &&
    'object' in value &&
    (value as { object?: unknown }).object === 'payment_intent',
  )

/**
 * Brings the cart and transaction in line with an order that already exists
 * for their PaymentIntent: the cart is closed and the transaction is marked
 * succeeded and linked. Only writes what is actually out of date.
 */
const completeCheckoutRecords = async ({
  cartsSlug,
  orderID,
  req,
  transaction,
  transactionsSlug,
}: {
  cartsSlug: CollectionSlug
  orderID: DefaultDocumentIDType
  req: Parameters<PaymentAdapter['confirmOrder']>[0]['req']
  transaction?: TransactionLike
  transactionsSlug: CollectionSlug
}) => {
  if (!transaction?.id) {
    return
  }

  const cartID = getRelationshipID(transaction.cart)

  if (cartID) {
    const cart = (await req.payload
      .findByID({
        id: cartID,
        collection: cartsSlug,
        depth: 0,
        overrideAccess: true,
        req,
        select: { purchasedAt: true },
      })
      .catch(() => null)) as CartLike | null

    if (cart && !cart.purchasedAt) {
      await req.payload.update({
        id: cartID,
        collection: cartsSlug,
        data: { purchasedAt: new Date().toISOString() },
        overrideAccess: true,
        req,
      })
    }
  }

  if (transaction.status !== 'succeeded' || !getRelationshipID(transaction.order)) {
    await req.payload.update({
      id: transaction.id,
      collection: transactionsSlug,
      data: { order: orderID, status: 'succeeded' },
      overrideAccess: true,
      req,
    })
  }
}

export const finalizeOrderFromPaymentIntent = async ({
  cartsSlug,
  customerEmail,
  ordersSlug,
  paymentIntent: providedPaymentIntent,
  paymentIntentID,
  req,
  stripe,
  transactionsSlug,
}: FinalizeOrderFromPaymentIntentArgs): Promise<FinalizeOrderFromPaymentIntentResult> => {
  req.payload.logger.info({
    msg: 'stripe.finalize.start',
    paymentIntentID,
  })

  const existingOrder = await findOrderByPaymentIntentID({
    ordersSlug,
    paymentIntentID,
    req,
  })
  const transaction = await findTransactionByPaymentIntentID({
    paymentIntentID,
    req,
    transactionsSlug,
  })

  if (existingOrder?.id) {
    req.payload.logger.info({
      msg: 'stripe.finalize.existing_order',
      orderID: existingOrder.id,
      paymentIntentID,
    })

    // The order is written first, the cart and transaction after it. If an
    // earlier run stopped in between, finish the job now, so the customer is
    // not left looking at a full cart they have already paid for.
    //
    // If that still cannot be done (saving a cart checks its items again, and a
    // flavor can leave the menu in the meantime), the order is saved all the
    // same and that is what gets reported. Paying for the cart again is not
    // possible either way: starting a payment asks Stripe first.
    try {
      await completeCheckoutRecords({
        cartsSlug,
        orderID: existingOrder.id,
        req,
        transaction,
        transactionsSlug,
      })
    } catch (error) {
      req.payload.logger.error({
        err: error,
        msg: 'stripe.finalize.checkout_records_failed',
        orderID: existingOrder.id,
        paymentIntentID,
      })
    }

    return {
      created: false,
      order: existingOrder,
    }
  }

  const existingOrderID = getRelationshipID(transaction?.order)

  if (transaction?.status === 'succeeded' && existingOrderID) {
    const order =
      typeof transaction.order === 'object' && transaction.order
        ? transaction.order
        : ((await req.payload.findByID({
            id: existingOrderID,
            collection: ordersSlug,
            depth: 0,
            overrideAccess: true,
            req,
          })) as OrderLike)

    req.payload.logger.info({
      msg: 'stripe.finalize.existing_transaction_order',
      orderID: existingOrderID,
      paymentIntentID,
      transactionID: transaction.id,
    })

    return {
      created: false,
      order: {
        ...(order && typeof order === 'object' && 'accessToken' in order
          ? { accessToken: order.accessToken }
          : {}),
        id: existingOrderID,
      },
    }
  }

  if (!transaction?.id) {
    throw new UnknownPaymentIntentError('No transaction found for the provided PaymentIntent ID')
  }

  const paymentIntent =
    providedPaymentIntent || (await stripe.paymentIntents.retrieve(paymentIntentID))

  if (paymentIntent.status !== 'succeeded') {
    throw new Error('Payment not completed.')
  }

  const cartID = paymentIntent.metadata.cartID || getRelationshipID(transaction.cart)
  const cartItemsSnapshot = transaction.items

  if (!cartID) {
    throw new Error('Cart ID not found in the PaymentIntent metadata')
  }

  if (!Array.isArray(cartItemsSnapshot)) {
    throw new Error('Cart items snapshot not found or invalid in the transaction snapshot')
  }

  const transactionCustomerID = getRelationshipID(transaction.customer)
  const requestCustomerID = req.user?.id
  const orderCustomerID = transactionCustomerID || requestCustomerID
  const orderCustomerEmail =
    transaction.customerEmail || customerEmail || paymentIntent.metadata.customerEmail

  let order: OrderLike

  try {
    order = (await req.payload.create({
      collection: ordersSlug,
      data: {
        amount: paymentIntent.amount,
        currency: paymentIntent.currency.toUpperCase() as 'USD',
        ...(orderCustomerID
          ? {
              customer: orderCustomerID,
            }
          : {
              customerEmail: orderCustomerEmail,
            }),
        items: cartItemsSnapshot as never,
        status: 'processing',
        stripePaymentIntentID: paymentIntentID,
        transactions: [transaction.id],
      },
      overrideAccess: true,
      req,
    })) as OrderLike
  } catch (error) {
    // The browser, the webhook and the return page can all record the same payment within
    // a second of each other. Only one of them gets to write the order; the others fail
    // here on the unique payment ID. Whatever the failure was, an order that now exists
    // for this payment is the answer, and the payment must not be reported as lost.
    const duplicateOrder = await findOrderByPaymentIntentID({
      ordersSlug,
      paymentIntentID,
      req,
    }).catch(() => undefined)

    if (duplicateOrder?.id) {
      return {
        created: false,
        order: duplicateOrder,
      }
    }

    throw error
  }

  const timestamp = new Date().toISOString()

  await req.payload.update({
    id: cartID,
    collection: cartsSlug,
    data: {
      purchasedAt: timestamp,
    },
    overrideAccess: true,
    req,
  })

  // Retire the customer's OTHER non-purchased carts so an abandoned one cannot
  // resurface after this purchase clears the active cart. Guests have no
  // customer relationship, so nothing can resurface for them.
  if (orderCustomerID) {
    await retireSiblingCartsOnPurchase({
      customerID: orderCustomerID,
      keepCartID: cartID,
      payload: req.payload,
      req,
    })
  }

  await req.payload.update({
    id: transaction.id,
    collection: transactionsSlug,
    data: {
      order: order.id,
      status: 'succeeded',
    },
    overrideAccess: true,
    req,
  })

  req.payload.logger.info({
    cartID,
    msg: 'stripe.finalize.created_order',
    orderID: order.id,
    paymentIntentID,
    transactionID: transaction.id,
  })

  return {
    created: true,
    order,
    transactionID: transaction.id,
  }
}

// Phase 3: settle an EXISTING order (e.g. a pay-at-pickup order) that the
// customer chose to pay online later. Its PaymentIntent carries `orderID`
// metadata instead of `cartID`, so rather than creating a new order we mark the
// existing one paid and flip its transaction to succeeded. Idempotent on the
// order's stripePaymentIntentID.
//
// Called from three places that can race each other: the Stripe webhook, the
// order page (which settles on view so the customer never waits on the
// webhook), and the pay route (before it would start another charge).
export const finalizeExistingOrderPayment = async ({
  orderID,
  ordersSlug,
  paymentIntent: providedPaymentIntent,
  paymentIntentID,
  req,
  stripe,
  transactionsSlug,
}: {
  orderID: string
  ordersSlug: CollectionSlug
  paymentIntent?: Stripe.PaymentIntent
  paymentIntentID: string
  req: Parameters<PaymentAdapter['confirmOrder']>[0]['req']
  stripe: Stripe
  transactionsSlug: CollectionSlug
}): Promise<FinalizeOrderFromPaymentIntentResult> => {
  const numericOrderID = Number.parseInt(orderID, 10)

  const order = (await req.payload
    .findByID({
      id: numericOrderID,
      collection: ordersSlug,
      depth: 0,
      overrideAccess: true,
      req,
    })
    .catch(() => null)) as ExistingOrderLike | null

  if (!order?.id) {
    throw new Error(`Order ${String(orderID)} was not found while finalizing its online payment.`)
  }

  // Idempotent: already settled by this PaymentIntent.
  if (order.stripePaymentIntentID === paymentIntentID) {
    return { created: false, order }
  }

  const paymentIntent =
    providedPaymentIntent || (await stripe.paymentIntents.retrieve(paymentIntentID))

  if (paymentIntent.status !== 'succeeded') {
    throw new Error('Payment not completed.')
  }

  if (getString(paymentIntent.metadata?.orderID) !== String(order.id)) {
    throw new Error(
      `PaymentIntent ${paymentIntentID} was not created for order ${String(order.id)}.`,
    )
  }

  const transaction = await findTransactionByPaymentIntentID({
    paymentIntentID,
    req,
    transactionsSlug,
  })

  if (order.stripePaymentIntentID) {
    // A different PaymentIntent already settled this order, so this one is a
    // second charge. Keep the first payment on the order, still record this
    // transaction against it so the money can be traced and refunded, and log
    // loudly: someone has to refund it by hand.
    if (transaction?.id) {
      await req.payload.update({
        id: transaction.id,
        collection: transactionsSlug,
        data: { order: order.id, status: 'succeeded' },
        overrideAccess: true,
        req,
      })
    }

    req.payload.logger.error({
      amount: paymentIntent.amount,
      msg: 'stripe.finalize.duplicate_order_payment',
      orderID: order.id,
      paymentIntentID,
      settledByPaymentIntentID: order.stripePaymentIntentID,
      transactionID: transaction?.id,
    })

    return { created: false, order, transactionID: transaction?.id }
  }

  if (typeof order.amount === 'number' && paymentIntent.amount !== order.amount) {
    req.payload.logger.warn({
      msg: 'stripe.finalize.existing_order_amount_mismatch',
      orderAmount: order.amount,
      orderID: order.id,
      paidAmount: paymentIntent.amount,
      paymentIntentID,
    })
  }

  const linkedTransactionIDs = (order.transactions || [])
    .map((entry) => getRelationshipID(entry))
    .filter((id): id is DefaultDocumentIDType => id !== undefined)

  // The order first: it is what the customer, the owner and the "may I charge
  // this again?" checks all read. The transaction is bookkeeping.
  await req.payload.update({
    id: order.id,
    collection: ordersSlug,
    data: {
      stripePaymentIntentID: paymentIntentID,
      ...(transaction?.id
        ? { transactions: [...new Set([...linkedTransactionIDs, transaction.id])] }
        : {}),
    },
    overrideAccess: true,
    req,
  })

  if (transaction?.id) {
    await req.payload.update({
      id: transaction.id,
      collection: transactionsSlug,
      data: { order: order.id, status: 'succeeded' },
      overrideAccess: true,
      req,
    })
  }

  req.payload.logger.info({
    msg: 'stripe.finalize.existing_order_paid',
    orderID: order.id,
    paymentIntentID,
    transactionID: transaction?.id,
  })

  const settledOrder: ExistingOrderLike = { ...order, stripePaymentIntentID: paymentIntentID }

  return { created: true, order: settledOrder, transactionID: transaction?.id }
}

/**
 * Records a successful PaymentIntent, whichever checkout started it. A cart
 * checkout carries `cartID` metadata and becomes a new order; a payment for an
 * order that already exists carries `orderID` and settles that order.
 * Idempotent, so the webhook and the return page can both call it.
 */
export const finalizeStripePaymentIntent = async ({
  paymentIntent: providedPaymentIntent,
  paymentIntentID,
  req,
  stripe,
}: {
  paymentIntent?: Stripe.PaymentIntent
  paymentIntentID: string
  req: Parameters<PaymentAdapter['confirmOrder']>[0]['req']
  stripe: Stripe
}): Promise<FinalizeOrderFromPaymentIntentResult> => {
  const paymentIntent =
    providedPaymentIntent || (await stripe.paymentIntents.retrieve(paymentIntentID))
  const orderIDFromMetadata = getString(paymentIntent.metadata?.orderID)

  return orderIDFromMetadata
    ? finalizeExistingOrderPayment({
        orderID: orderIDFromMetadata,
        ordersSlug: 'orders' as CollectionSlug,
        paymentIntent,
        paymentIntentID,
        req,
        stripe,
        transactionsSlug: 'transactions' as CollectionSlug,
      })
    : finalizeOrderFromPaymentIntent({
        cartsSlug: 'carts' as CollectionSlug,
        ordersSlug: 'orders' as CollectionSlug,
        paymentIntent,
        paymentIntentID,
        req,
        stripe,
        transactionsSlug: 'transactions' as CollectionSlug,
      })
}

export const idempotentStripeAdapter = (args: StripeAdapterArgs): PaymentAdapter => {
  const existingPaymentIntentSucceededWebhook = args.webhooks?.['payment_intent.succeeded']
  const adapter = stripeAdapter({
    ...args,
    webhooks: {
      ...args.webhooks,
      'payment_intent.succeeded': async ({ event, req, stripe }) => {
        const paymentIntent = event.data.object

        if (!isStripePaymentIntent(paymentIntent)) {
          req.payload.logger.warn({
            eventID: event.id,
            eventType: event.type,
            msg: 'Stripe webhook did not include a PaymentIntent payload.',
          })
          return
        }

        req.payload.logger.info({
          eventID: event.id,
          msg: 'stripe.webhook.payment_intent_succeeded.received',
          paymentIntentID: paymentIntent.id,
          status: paymentIntent.status,
        })

        let result: FinalizeOrderFromPaymentIntentResult

        try {
          result = await finalizeStripePaymentIntent({
            paymentIntent,
            paymentIntentID: paymentIntent.id,
            req,
            stripe,
          })
        } catch (error) {
          if (!(error instanceof UnknownPaymentIntentError)) {
            throw error
          }

          // The Stripe account also takes payments that never touch this site
          // (a card at the market stand, a payment link). Answering those with
          // an error makes Stripe retry for days and can get the endpoint
          // disabled, which would stop real orders from being recorded.
          req.payload.logger.info({
            eventID: event.id,
            msg: 'stripe.webhook.payment_intent_succeeded.ignored_not_from_checkout',
            paymentIntentID: paymentIntent.id,
          })
          return
        }

        req.payload.logger.info({
          created: result.created,
          eventID: event.id,
          msg: 'stripe.webhook.payment_intent_succeeded.finalized',
          orderID: result.order.id,
          paymentIntentID: paymentIntent.id,
          transactionID: result.transactionID,
        })

        // A pay-at-pickup order paid online afterwards. The owner was told to
        // collect payment at the handoff, so tell her it is settled. Sent from
        // the webhook alone, which Stripe normally delivers once per payment,
        // rather than from wherever the order was settled: the order page can
        // settle the same payment at the same moment and would send a second.
        if (getString(paymentIntent.metadata?.orderID)) {
          try {
            await sendOwnerOrderPaidOnlineNotification({
              order: result.order as Parameters<
                typeof sendOwnerOrderPaidOnlineNotification
              >[0]['order'],
              payload: req.payload,
            })
          } catch (error) {
            req.payload.logger.error({
              err: error,
              msg: 'stripe.webhook.owner_paid_online_notification_failed',
              orderID: result.order.id,
            })
          }
        }

        await existingPaymentIntentSucceededWebhook?.({ event, req, stripe })
      },
    },
  })

  const checkoutAdapter: PaymentAdapter = {
    ...adapter,
    initiatePayment: async (initiateArgs) => {
      const payload = initiateArgs.req.payload

      // Mode is enforced here (initiation) but never in confirmOrder or the
      // webhook: once Stripe has taken money, the order must be recorded.
      if (!(await isPayNowAllowed(payload))) {
        throw new CheckoutUserError(
          'Online payment is turned off right now. Place your order and pay when you pick it up.',
        )
      }
      const customersSlug = 'customers' as CollectionSlug
      const transactionsSlug = (initiateArgs.transactionsSlug || 'transactions') as CollectionSlug
      const cart = initiateArgs.data.cart as CartLike | undefined
      const currency =
        typeof initiateArgs.data.currency === 'string'
          ? initiateArgs.data.currency.toLowerCase()
          : ''
      const amount = cart?.subtotal
      const payloadCustomer = await getPaymentCustomer({
        customersSlug,
        req: initiateArgs.req,
      })
      const guestEmail = getString(initiateArgs.data.customerEmail)
      const paymentCustomer = payloadCustomer || (guestEmail ? { email: guestEmail } : undefined)

      if (!currency) {
        throw new Error('Currency is required.')
      }

      if (!cart || !cart.items || cart.items.length === 0) {
        throw new Error('Cart is empty or not provided.')
      }

      await assertCartIsActive({
        cart,
        cartsSlug: 'carts' as CollectionSlug,
        req: initiateArgs.req,
      })

      if (!amount || typeof amount !== 'number' || amount <= 0) {
        throw new Error('A valid amount is required to initiate a payment.')
      }

      if (!paymentCustomer) {
        throw new Error('A customer account or email is required to make a purchase.')
      }

      payload.logger.info({
        amount,
        cartID: cart.id,
        currency,
        hasPayloadCustomer: Boolean(paymentCustomer.id),
        itemCount: cart.items.length,
        msg: 'stripe.initiate.start',
      })

      try {
        const { stripe, stripeCustomerID } = await ensureStripeCustomer({
          args,
          customersSlug,
          payloadCustomer: paymentCustomer,
          req: initiateArgs.req,
        })
        const flattenedCart = flattenCartItems(cart)
        const customerEmail = getString(paymentCustomer.email)
        const customerPhone = getString(paymentCustomer.phone)
        const customerWhere: Where =
          paymentCustomer.id && String(paymentCustomer.id)
            ? {
                customer: {
                  equals: paymentCustomer.id,
                },
              }
            : {
                customerEmail: {
                  equals: customerEmail,
                },
              }
        const existingPendingTransactions = await payload.find({
          collection: transactionsSlug,
          depth: 0,
          limit: 5,
          overrideAccess: true,
          pagination: false,
          req: initiateArgs.req,
          sort: '-createdAt',
          where: {
            and: [
              {
                cart: {
                  equals: cart.id,
                },
              },
              {
                paymentMethod: {
                  equals: 'stripe',
                },
              },
              {
                status: {
                  equals: 'pending',
                },
              },
              customerWhere,
            ],
          },
        })

        for (const existingTransaction of existingPendingTransactions.docs) {
          const paymentIntentID = getStripePaymentIntentID(
            existingTransaction as unknown as Record<string, unknown>,
          )

          if (!paymentIntentID) {
            continue
          }

          const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentID)

          if (paymentIntent.status === 'succeeded') {
            // This cart was already paid for, but the order was never recorded
            // (the connection dropped after the charge and the webhook has not
            // landed). Record it now. Starting a new PaymentIntent here would
            // charge the customer a second time for the same cart.
            const { order } = await finalizeOrderFromPaymentIntent({
              cartsSlug: 'carts' as CollectionSlug,
              ordersSlug: 'orders' as CollectionSlug,
              paymentIntent,
              paymentIntentID,
              req: initiateArgs.req,
              stripe,
              transactionsSlug,
            })

            payload.logger.info({
              cartID: cart.id,
              msg: 'stripe.initiate.cart_already_paid',
              orderID: order.id,
              paymentIntentID,
            })

            return {
              ...(order.accessToken ? { accessToken: order.accessToken } : {}),
              alreadyPaid: true,
              message: 'This cart was already paid for. Your order is saved.',
              orderID: order.id,
            }
          }

          if (paymentIntent.status === 'processing') {
            throw new CheckoutUserError(
              'Your earlier payment for this cart is still processing. Give it a minute before trying again.',
            )
          }

          if (
            !isReusablePaymentIntentStatus(paymentIntent.status) ||
            paymentIntent.currency !== currency ||
            paymentIntent.customer !== stripeCustomerID
          ) {
            continue
          }

          const reusablePaymentIntent =
            paymentIntent.amount === amount
              ? paymentIntent
              : await stripe.paymentIntents.update(paymentIntent.id, {
                  amount,
                  metadata: {
                    cartID: String(cart.id),
                    ...(paymentCustomer.id
                      ? { payloadCustomerID: String(paymentCustomer.id) }
                      : {}),
                    ...(customerEmail ? { customerEmail } : {}),
                    ...(customerPhone ? { customerPhone } : {}),
                  },
                })

          await payload.update({
            id: existingTransaction.id,
            collection: transactionsSlug,
            data: {
              ...(paymentCustomer.id
                ? {
                    customer: paymentCustomer.id,
                  }
                : {
                    customerEmail,
                  }),
              amount: reusablePaymentIntent.amount,
              billingAddress: initiateArgs.data.billingAddress,
              cart: cart.id,
              currency: reusablePaymentIntent.currency.toUpperCase() as 'USD',
              items: flattenedCart as never,
              paymentMethod: 'stripe',
              status: 'pending',
              stripe: {
                customerID: stripeCustomerID,
                paymentIntentID: reusablePaymentIntent.id,
              },
            },
            overrideAccess: true,
            req: initiateArgs.req,
          })

          payload.logger.info({
            amount: reusablePaymentIntent.amount,
            cartID: cart.id,
            currency: reusablePaymentIntent.currency,
            msg: 'stripe.initiate.reused_payment_intent',
            paymentIntentID: reusablePaymentIntent.id,
            status: reusablePaymentIntent.status,
            transactionID: existingTransaction.id,
          })

          return {
            clientSecret: reusablePaymentIntent.client_secret || '',
            message: 'Payment resumed successfully',
            paymentIntentID: reusablePaymentIntent.id,
            transactionID: existingTransaction.id,
          }
        }

        const paymentIntent = await stripe.paymentIntents.create({
          amount,
          automatic_payment_methods: {
            enabled: true,
          },
          currency,
          customer: stripeCustomerID,
          metadata: {
            cartID: String(cart.id),
            ...(paymentCustomer.id ? { payloadCustomerID: String(paymentCustomer.id) } : {}),
            ...(customerEmail ? { customerEmail } : {}),
            ...(customerPhone ? { customerPhone } : {}),
          },
        })

        const transaction = await payload.create({
          collection: transactionsSlug,
          data: {
            ...(paymentCustomer.id
              ? {
                  customer: paymentCustomer.id,
                }
              : {
                  customerEmail,
                }),
            amount: paymentIntent.amount,
            billingAddress: initiateArgs.data.billingAddress,
            cart: cart.id,
            currency: paymentIntent.currency.toUpperCase() as 'USD',
            items: flattenedCart as never,
            paymentMethod: 'stripe',
            status: 'pending',
            stripe: {
              customerID: stripeCustomerID,
              paymentIntentID: paymentIntent.id,
            },
          },
          req: initiateArgs.req,
        })

        payload.logger.info({
          amount: paymentIntent.amount,
          cartID: cart.id,
          currency: paymentIntent.currency,
          msg: 'stripe.initiate.created_payment_intent',
          paymentIntentID: paymentIntent.id,
          status: paymentIntent.status,
          transactionID: transaction.id,
        })

        return {
          clientSecret: paymentIntent.client_secret || '',
          message: 'Payment initiated successfully',
          paymentIntentID: paymentIntent.id,
          transactionID: transaction.id,
        }
      } catch (error) {
        if (error instanceof CheckoutUserError) {
          throw error
        }

        payload.logger.error({
          cartID: cart.id,
          err: error,
          msg: 'Error initiating payment with Stripe',
        })
        throw new Error(error instanceof Error ? error.message : 'Unknown error initiating payment')
      }
    },
    confirmOrder: async (confirmArgs) => {
      const paymentIntentID =
        typeof confirmArgs.data.paymentIntentID === 'string' ? confirmArgs.data.paymentIntentID : ''
      const ordersSlug = (confirmArgs.ordersSlug || 'orders') as CollectionSlug
      const transactionsSlug = (confirmArgs.transactionsSlug || 'transactions') as CollectionSlug
      const cartsSlug = (confirmArgs.cartsSlug || 'carts') as CollectionSlug

      if (paymentIntentID) {
        const stripe = createStripeClient(args)
        confirmArgs.req.payload.logger.info({
          msg: 'stripe.confirm.start',
          paymentIntentID,
        })

        const { created, order, transactionID } = await finalizeOrderFromPaymentIntent({
          cartsSlug,
          customerEmail: confirmArgs.data.customerEmail,
          ordersSlug,
          paymentIntentID,
          req: confirmArgs.req,
          stripe,
          transactionsSlug,
        })

        confirmArgs.req.payload.logger.info({
          created,
          msg: 'stripe.confirm.done',
          orderID: order.id,
          paymentIntentID,
          transactionID,
        })

        const response = {
          ...(order.accessToken ? { accessToken: order.accessToken } : {}),
          message: created ? 'Payment confirmed successfully' : 'Order already confirmed.',
          orderID: order.id as DefaultDocumentIDType,
          ...(created && transactionID ? { transactionID } : {}),
        }

        return response as Awaited<ReturnType<PaymentAdapter['confirmOrder']>>
      }

      return adapter.confirmOrder(confirmArgs)
    },
  }

  return {
    ...checkoutAdapter,
    initiatePayment: async (initiateArgs) => {
      try {
        return await checkoutAdapter.initiatePayment(initiateArgs)
      } catch (error) {
        if (error instanceof CheckoutUserError) {
          return { error: error.message, message: error.message }
        }

        throw error
      }
    },
  }
}
