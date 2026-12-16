import type { Metadata } from 'next'

import configPromise from '@payload-config'
import { headers as getHeaders } from 'next/headers.js'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createLocalReq, getPayload } from 'payload'
import React from 'react'

import { BakeryAction, BakeryPageShell, BakeryPageSurface } from '@/design-system/bakery'
import { resolveStripeReturn, type StripeReturnOutcome } from '@/plugins/ecommerce/stripeReturn'
import { getAuthenticatedCustomer } from '@/utilities/getAuthenticatedCustomer'
import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'
import { buildCustomerLoginHref, menuHref } from '@/utilities/routes'
import { getStripeServerClient } from '@/utilities/stripeServer'
import { privatePageRobots } from '@/utilities/buildStaticMetadata'

export const dynamic = 'force-dynamic'

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>

const firstValue = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value) ?? ''

type ReturnMessage = {
  action: { href: string; label: string }
  body: string
  title: string
}

const describeOutcome = (outcome: StripeReturnOutcome): ReturnMessage => {
  // Paid and saved, but this browser is not logged in to the account the order belongs
  // to (a bank app can hand the customer back in a different browser).
  if (outcome.kind === 'order') {
    return {
      action: {
        href: buildCustomerLoginHref({ redirect: `/orders/${outcome.orderID}` }),
        label: 'Log in to see my order',
      },
      body: `Your payment went through and order #${outcome.orderID} is saved. The bakery has it, so there is nothing more to do. Log in to see the order.`,
      title: 'Payment received',
    }
  }

  if (outcome.kind === 'processing') {
    return {
      action: outcome.orderID
        ? { href: `/orders/${outcome.orderID}`, label: 'Back to my order' }
        : { href: '/orders', label: 'View my orders' },
      body: outcome.orderID
        ? 'Your bank is still confirming this payment. Your order will show as paid as soon as it clears, so please do not pay again.'
        : 'Your bank is still confirming this payment. Your order will appear under Orders as soon as it clears, so please do not pay again.',
      title: 'Your payment is processing',
    }
  }

  if (outcome.kind === 'failed') {
    return {
      action: outcome.orderID
        ? { href: `/orders/${outcome.orderID}`, label: 'Back to my order' }
        : { href: menuHref, label: 'Back to the menu' },
      body: outcome.orderID
        ? 'Nothing was charged. You can try again from your order, or pay when you pick it up.'
        : 'Nothing was charged. Your cart is still saved, so you can open it and try again.',
      title: 'That payment did not go through',
    }
  }

  return {
    action: { href: '/orders', label: 'View my orders' },
    body: 'If you were charged, your order will appear under Orders within a few minutes. If it does not, contact the bakery before paying again.',
    title: 'We could not confirm this payment',
  }
}

export default async function ConfirmOrderPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: SearchParams
}) {
  const searchParams = await searchParamsPromise
  const paymentIntentID = firstValue(searchParams.payment_intent)

  if (!paymentIntentID) {
    redirect('/')
  }

  const stripe = getStripeServerClient()
  let outcome: StripeReturnOutcome = { kind: 'unknown' }
  let canOpenOrder = false

  if (stripe) {
    const payload = await getPayload({ config: configPromise })

    outcome = await resolveStripeReturn({
      clientSecret: firstValue(searchParams.payment_intent_client_secret),
      paymentIntentID,
      req: await createLocalReq({}, payload),
      stripe,
    })

    if (outcome.kind === 'order') {
      const visitor = outcome.customerID
        ? await getAuthenticatedCustomer(payload, await getHeaders())
        : null

      canOpenOrder = !outcome.customerID || String(visitor?.id) === String(outcome.customerID)
    }
  }

  if (outcome.kind === 'order' && canOpenOrder) {
    redirect(outcome.href)
  }

  const message = describeOutcome(outcome)

  return (
    <BakeryPageShell as="main" className="min-h-[90vh] flex" spacing="lg" width="container">
      <BakeryPageSurface className="flex" spacing="lg" width="full">
        <div className="flex w-full flex-col items-center justify-start gap-4 text-center">
          <h1 className="text-2xl">{message.title}</h1>
          <p className="max-w-xl text-sm leading-6">{message.body}</p>
          <BakeryAction as={Link} href={message.action.href} variant="primary">
            {message.action.label}
          </BakeryAction>
        </div>
      </BakeryPageSurface>
    </BakeryPageShell>
  )
}

export const metadata: Metadata = {
  description: 'Confirm order.',
  openGraph: mergeOpenGraph({
    title: 'Confirming order',
    url: '/checkout/confirm-order',
  }),
  robots: privatePageRobots,
  title: 'Confirming order',
}
