'use client'

import { CheckoutForm } from '@/components/forms/CheckoutForm'
import { FulfillmentNote } from '@/components/checkout/FulfillmentNote'
import { Message } from '@/components/Message'
import { BakeryAction, BakeryCard } from '@/design-system/bakery'
import { useAuth } from '@/providers/Auth'
import { cssVariables } from '@/cssVariables'
import { readPaymentErrorMessage } from '@/utilities/paymentErrorMessage'
import { Elements } from '@stripe/react-stripe-js'
import { loadStripe } from '@stripe/stripe-js'
import { useCart, useEcommerce, usePayments } from '@payloadcms/plugin-ecommerce/client/react'
import React, { useCallback, useEffect, useMemo, useState } from 'react'

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || '')
const STRIPE_CONTACT_REQUIRED_ERROR =
  'Log in with an email or phone number before starting payment.'
const VENMO_CONTACT_REQUIRED_ERROR =
  'Log in with an email or phone number before reporting a Venmo payment.'
const PICKUP_CONTACT_REQUIRED_ERROR =
  'Log in with an email or phone number before confirming your order.'
const CART_LOADING_ERROR = 'Your cart is still loading. Try again in a moment.'

type PaymentCollectionMode = 'payAtPickup' | 'payNow' | 'both'

type CompleteOrder = {
  accessToken?: string
  orderID: number | string
  paymentMethod?: 'in_person' | 'stripe' | 'venmo'
}

type Props = {
  onOrderComplete: (result: CompleteOrder) => void
}

function PaymentGardenLoader() {
  return (
    <div
      aria-live="polite"
      className="mt-5 overflow-hidden rounded-3xl border border-[#e8ddc7] bg-[#fff8e8] px-4 pb-4 pt-3 text-[#3f351f] shadow-[inset_0_1px_0_rgba(255,255,255,0.72)]"
      role="status"
    >
      <div className="paymentGardenLoaderScene" aria-hidden="true">
        <span className="paymentGardenLoaderCloud paymentGardenLoaderCloudOne" />
        <span className="paymentGardenLoaderCloud paymentGardenLoaderCloudTwo" />
        <span className="paymentGardenLoaderFlower paymentGardenLoaderFlowerOne">
          <span />
        </span>
        <span className="paymentGardenLoaderFlower paymentGardenLoaderFlowerTwo">
          <span />
        </span>
        <span className="paymentGardenLoaderFlower paymentGardenLoaderFlowerThree">
          <span />
        </span>
        <span className="paymentGardenLoaderGround" />
      </div>
      <p className="mt-3 text-sm font-extrabold tracking-[0.08em] text-[#1f3d24] uppercase">
        Growing your secure checkout
      </p>
      <p className="mt-1 text-sm leading-6 text-[#5f4a32]">
        Creating or resuming the Stripe payment. This can take a few seconds locally.
      </p>

      <style jsx>{`
        .paymentGardenLoaderScene {
          background: linear-gradient(180deg, #b9def5 0%, #dff2fb 62%, #f3d66f 63%, #ead15f 100%);
          border-radius: 1.25rem;
          height: 5.5rem;
          overflow: hidden;
          position: relative;
        }

        .paymentGardenLoaderGround {
          background: linear-gradient(90deg, rgba(122, 162, 45, 0.65), rgba(157, 191, 68, 0.86));
          bottom: 0;
          height: 1rem;
          left: 0;
          position: absolute;
          right: 0;
        }

        .paymentGardenLoaderCloud {
          animation: paymentCloudDrift 4.8s ease-in-out infinite;
          background: rgba(255, 255, 255, 0.86);
          border-radius: 999px;
          height: 1rem;
          position: absolute;
          width: 3.8rem;
        }

        .paymentGardenLoaderCloud::before,
        .paymentGardenLoaderCloud::after {
          background: rgba(255, 255, 255, 0.88);
          border-radius: 999px;
          content: '';
          position: absolute;
        }

        .paymentGardenLoaderCloud::before {
          height: 1.7rem;
          left: 0.45rem;
          top: -0.7rem;
          width: 1.9rem;
        }

        .paymentGardenLoaderCloud::after {
          height: 1.55rem;
          right: 0.45rem;
          top: -0.58rem;
          width: 1.75rem;
        }

        .paymentGardenLoaderCloudOne {
          left: 12%;
          top: 1.1rem;
        }

        .paymentGardenLoaderCloudTwo {
          animation-delay: -2.2s;
          right: 10%;
          top: 1.8rem;
          transform: scale(0.82);
        }

        .paymentGardenLoaderFlower {
          animation: paymentFlowerGrow 1.8s cubic-bezier(0.2, 0.9, 0.2, 1) infinite;
          background: #8bbd4a;
          bottom: 0.78rem;
          height: 2.2rem;
          position: absolute;
          transform-origin: center bottom;
          width: 0.16rem;
        }

        .paymentGardenLoaderFlower::before {
          background: #8bbd4a;
          border-radius: 999px 999px 0 999px;
          content: '';
          height: 0.42rem;
          left: -0.42rem;
          position: absolute;
          top: 1.05rem;
          transform: rotate(24deg);
          width: 0.62rem;
        }

        .paymentGardenLoaderFlower::after {
          background: #8bbd4a;
          border-radius: 999px 999px 999px 0;
          content: '';
          height: 0.38rem;
          position: absolute;
          right: -0.48rem;
          top: 1.42rem;
          transform: rotate(-18deg);
          width: 0.58rem;
        }

        .paymentGardenLoaderFlower span {
          background: radial-gradient(circle, #8d6a1c 0 24%, #ffde3f 25% 100%);
          border-radius: 999px;
          box-shadow:
            0 -0.48rem 0 #ffde3f,
            0.48rem 0 0 #ffde3f,
            0 0.48rem 0 #ffde3f,
            -0.48rem 0 0 #ffde3f;
          display: block;
          height: 0.82rem;
          left: 50%;
          position: absolute;
          top: -0.38rem;
          transform: translateX(-50%);
          width: 0.82rem;
        }

        .paymentGardenLoaderFlowerOne {
          animation-delay: -0.2s;
          left: 32%;
        }

        .paymentGardenLoaderFlowerTwo {
          animation-delay: -0.55s;
          left: 51%;
          transform: scale(0.86);
        }

        .paymentGardenLoaderFlowerThree {
          animation-delay: -0.9s;
          left: 70%;
          transform: scale(0.72);
        }

        @keyframes paymentFlowerGrow {
          0%,
          100% {
            transform: scaleY(0.72);
          }

          45% {
            transform: scaleY(1);
          }
        }

        @keyframes paymentCloudDrift {
          0%,
          100% {
            translate: -0.35rem 0;
          }

          50% {
            translate: 0.35rem 0;
          }
        }
      `}</style>
    </div>
  )
}

export function CartModalPayment({ onOrderComplete }: Props) {
  const { user } = useAuth()
  const { cart } = useCart()
  const { clearSession } = useEcommerce()
  const { initiatePayment } = usePayments()
  const [clientSecret, setClientSecret] = useState<null | string>(null)
  const [error, setError] = useState<null | string>(null)
  const [isInitiating, setIsInitiating] = useState(false)
  const [isProcessingPayment, setProcessingPayment] = useState(false)
  const [isSubmittingVenmo, setIsSubmittingVenmo] = useState(false)
  const [showVenmoInstructions, setShowVenmoInstructions] = useState(false)
  const [isConfirmingPickup, setIsConfirmingPickup] = useState(false)
  const [paymentMode, setPaymentMode] = useState<null | PaymentCollectionMode>(null)
  // When the owner allows both, the customer picks one here (defaults to pay-now).
  const [selectedMethod, setSelectedMethod] = useState<'payAtPickup' | 'payNow'>('payNow')

  const customerEmail = typeof user?.email === 'string' ? user.email : ''
  const customerPhone = typeof user?.phone === 'string' ? user.phone : ''

  const canStartPayment = Boolean(user && (customerEmail || customerPhone || user.id))

  useEffect(() => {
    if (!canStartPayment) return

    setError((current) =>
      current === STRIPE_CONTACT_REQUIRED_ERROR ||
      current === VENMO_CONTACT_REQUIRED_ERROR ||
      current === PICKUP_CONTACT_REQUIRED_ERROR
        ? null
        : current,
    )
  }, [canStartPayment])

  useEffect(() => {
    let cancelled = false

    const loadPaymentMode = async () => {
      try {
        const response = await fetch('/api/globals/store-settings')
        const settings = (await response.json()) as { paymentCollectionMode?: unknown }

        if (!cancelled) {
          const mode = settings?.paymentCollectionMode
          setPaymentMode(
            mode === 'payAtPickup' ? 'payAtPickup' : mode === 'both' ? 'both' : 'payNow',
          )
        }
      } catch {
        // The server enforces the real mode on every payment endpoint; the UI
        // just needs a sensible default if this read fails.
        if (!cancelled) {
          setPaymentMode('payNow')
        }
      }
    }

    void loadPaymentMode()

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!cart?.id) return

    setError((current) => (current === CART_LOADING_ERROR ? null : current))
  }, [cart?.id])

  const initiateModalPayment = useCallback(async () => {
    if (!canStartPayment) {
      setError(STRIPE_CONTACT_REQUIRED_ERROR)
      return
    }

    try {
      setError(null)
      setIsInitiating(true)

      const paymentData = (await initiatePayment('stripe', {
        additionalData: {},
      })) as Record<string, unknown>

      const paidOrderID = paymentData?.alreadyPaid ? paymentData.orderID : undefined

      if (typeof paidOrderID === 'number' || typeof paidOrderID === 'string') {
        // The server found this cart already paid for and saved the order, so
        // there is nothing to charge: go straight to "Order received".
        clearSession()
        onOrderComplete({
          accessToken:
            typeof paymentData.accessToken === 'string' ? paymentData.accessToken : undefined,
          orderID: paidOrderID,
          paymentMethod: 'stripe',
        })
        return
      }

      const nextClientSecret =
        typeof paymentData?.clientSecret === 'string' ? paymentData.clientSecret : ''

      if (!nextClientSecret) {
        throw new Error('Stripe did not return a client secret.')
      }

      setClientSecret(nextClientSecret)
    } catch (error) {
      setError(
        readPaymentErrorMessage(
          error,
          'We could not start the payment. Please try again in a moment.',
        ),
      )
    } finally {
      setIsInitiating(false)
    }
  }, [canStartPayment, clearSession, initiatePayment, onOrderComplete])

  const markVenmoSent = useCallback(async () => {
    if (!canStartPayment) {
      setError(VENMO_CONTACT_REQUIRED_ERROR)
      return
    }

    if (!cart?.id) {
      setError(CART_LOADING_ERROR)
      return
    }

    try {
      setError(null)
      setIsSubmittingVenmo(true)

      const response = await fetch('/api/payments/venmo/mark-sent', {
        body: JSON.stringify({
          cartID: cart.id,
        }),
        headers: {
          'Content-Type': 'application/json',
        },
        method: 'POST',
      })
      const responseData = (await response.json()) as {
        accessToken?: string
        error?: string
        message?: string
        orderID?: number | string
      }

      if (!response.ok) {
        throw new Error(responseData.error || 'Could not record the Venmo payment report.')
      }

      if (!responseData.orderID) {
        throw new Error('The Venmo order response did not include an order ID.')
      }

      clearSession()
      // Do NOT dispatch ECOMMERCE_SESSION_RESET_EVENT here — that listener
      // remounts the entire EcommerceProvider subtree (including this modal),
      // which would unmount before the parent can switch to the complete panel.
      // The dispatch is deferred to CartCompletePanel.finishOrderFlow when the
      // user closes the panel. Stripe's CheckoutForm path follows the same rule.
      onOrderComplete({
        accessToken: responseData.accessToken,
        orderID: responseData.orderID,
        paymentMethod: 'venmo',
      })
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Could not record the Venmo payment report.'
      setError(message)
    } finally {
      setIsSubmittingVenmo(false)
    }
  }, [canStartPayment, cart?.id, clearSession, onOrderComplete])

  const confirmPickupOrder = useCallback(async () => {
    if (!canStartPayment) {
      setError(PICKUP_CONTACT_REQUIRED_ERROR)
      return
    }

    if (!cart?.id) {
      setError(CART_LOADING_ERROR)
      return
    }

    try {
      setError(null)
      setIsConfirmingPickup(true)

      const response = await fetch('/api/payments/pickup/confirm-order', {
        body: JSON.stringify({
          cartID: cart.id,
        }),
        headers: {
          'Content-Type': 'application/json',
        },
        method: 'POST',
      })
      const responseData = (await response.json()) as {
        accessToken?: string
        error?: string
        message?: string
        orderID?: number | string
      }

      if (!response.ok) {
        throw new Error(responseData.error || 'Could not confirm the order.')
      }

      if (!responseData.orderID) {
        throw new Error('The order response did not include an order ID.')
      }

      clearSession()
      // Same rule as the Stripe and Venmo paths: do NOT dispatch
      // ECOMMERCE_SESSION_RESET_EVENT here - that listener remounts the whole
      // EcommerceProvider subtree before the parent can switch to the
      // complete panel. CartCompletePanel.finishOrderFlow handles it.
      onOrderComplete({
        accessToken: responseData.accessToken,
        orderID: responseData.orderID,
        paymentMethod: 'in_person',
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not confirm the order.'
      setError(message)
    } finally {
      setIsConfirmingPickup(false)
    }
  }, [canStartPayment, cart?.id, clearSession, onOrderComplete])

  const elementsOptions = useMemo(
    () => ({
      appearance: {
        theme: 'flat' as const,
        variables: {
          borderRadius: '14px',
          colorBackground: '#fffaf0',
          colorDanger: cssVariables.colors.error500,
          colorDangerText: cssVariables.colors.error500,
          colorIcon: '#5f4a32',
          colorPrimary: '#1f3d24',
          colorText: '#2a241a',
          colorTextPlaceholder: '#8b7a62',
          colorTextSecondary: '#5f4a32',
          fontFamily: 'Rubik, system-ui, sans-serif',
          fontSizeBase: '16px',
          fontWeightBold: '700',
          fontWeightNormal: '500',
          spacingUnit: '4px',
        },
        rules: {
          '.Input': {
            backgroundColor: '#fffefa',
            border: '1px solid rgba(74, 58, 35, 0.2)',
            boxShadow: 'none',
            color: '#2a241a',
          },
          '.Input:focus': {
            borderColor: '#1f3d24',
            boxShadow: '0 0 0 3px rgba(31, 61, 36, 0.14)',
          },
          '.Label': {
            color: '#5f4a32',
            fontWeight: '700',
          },
          '.Tab': {
            backgroundColor: '#fffefa',
            border: '1px solid rgba(74, 58, 35, 0.18)',
            boxShadow: 'none',
            color: '#2a241a',
          },
          '.Tab--selected': {
            backgroundColor: '#f5e6bf',
            borderColor: '#1f3d24',
            color: '#1f3d24',
          },
        },
      },
      clientSecret: clientSecret || undefined,
      fonts: [
        {
          cssSrc:
            'https://fonts.googleapis.com/css2?family=Rubik:wght@400;500;600;700;800&display=swap',
        },
      ],
    }),
    [clientSecret],
  )

  if (isProcessingPayment) {
    return (
      <BakeryCard className="bg-white px-5 py-5" radius="sm" spacing="none">
        <p className="text-2xl font-medium tracking-[-0.04em]">Processing payment</p>
        <p className="mt-2 text-sm leading-6 text-black/60">
          Keep this window open while Stripe confirms the payment.
        </p>
      </BakeryCard>
    )
  }

  if (paymentMode === null) {
    return (
      <BakeryCard className="bg-white px-5 py-5" radius="sm" spacing="none">
        <p className="text-2xl font-medium tracking-[-0.04em]">Checkout</p>
        <p className="mt-2 text-sm leading-6 text-black/60">Loading checkout options&#8230;</p>
      </BakeryCard>
    )
  }

  const activeMethod: 'payAtPickup' | 'payNow' =
    paymentMode === 'both' ? selectedMethod : paymentMode

  const methodToggle =
    paymentMode === 'both' ? (
      <div
        aria-label="Choose how to pay"
        className="mb-5 grid grid-cols-2 gap-2 rounded-[14px] border border-[#e4d7bd] bg-[#fff8e8] p-1"
        role="group"
      >
        {[
          { key: 'payNow' as const, label: 'Pay now', sub: 'Card or Venmo' },
          { key: 'payAtPickup' as const, label: 'Pay at pickup', sub: 'Settle in person' },
        ].map((option) => {
          const selected = selectedMethod === option.key
          return (
            <button
              aria-pressed={selected}
              className={`rounded-[10px] px-3 py-2 text-center transition ${
                selected ? 'bg-[#1f3d24] text-white shadow-sm' : 'text-[#5f4a32] hover:bg-[#f5e6bf]'
              }`}
              key={option.key}
              onClick={() => {
                setError(null)
                setSelectedMethod(option.key)
              }}
              type="button"
            >
              <span className="block text-sm font-bold leading-tight">{option.label}</span>
              <span
                className={`block text-[11px] font-semibold leading-tight ${
                  selected ? 'text-white/80' : 'text-[#8b7a62]'
                }`}
              >
                {option.sub}
              </span>
            </button>
          )
        })}
      </div>
    ) : null

  if (activeMethod === 'payAtPickup') {
    return (
      <BakeryCard className="bg-white px-5 py-5" radius="sm" spacing="none">
        {methodToggle}
        <div className="space-y-2">
          <p className="text-2xl font-medium tracking-[-0.04em]">Confirm your order</p>
          <p className="text-sm leading-6 text-black/60">
            Nothing’s charged now — you pay at pickup (card, Venmo, or cash).
          </p>
        </div>

        <FulfillmentNote className="mt-4" />

        <Message className="mb-0 mt-4" error={error} onDismiss={() => setError(null)} />

        <div className="mt-5 overflow-hidden rounded-[14px] border border-[#e4d7bd] bg-[#fff8e8] p-4 text-[#3f351f]">
          <p className="text-sm font-extrabold uppercase tracking-[0.12em] text-[#1f3d24]">
            Pay at pickup
          </p>
          <p className="mt-1 text-sm leading-6 text-[#5f4a32]">
            Confirming sends your order to the baker, who’ll message you to arrange pickup.
          </p>
          {!customerEmail && customerPhone ? (
            <p className="mt-2 text-sm font-semibold leading-6 text-[#1f3d24]">
              Phone-only account: no email receipt — the baker texts you every update.
            </p>
          ) : null}
        </div>

        <BakeryAction
          block
          className="mt-5 bg-[#1f3d24] text-base text-white shadow-sm hover:bg-[#163019]"
          disabled={isConfirmingPickup || !canStartPayment}
          onClick={confirmPickupOrder}
          size="lg"
          type="button"
          variant="primary"
        >
          {isConfirmingPickup ? 'Placing your order…' : 'Place order — pay at pickup'}
        </BakeryAction>
      </BakeryCard>
    )
  }

  return (
    <BakeryCard className="bg-white px-5 py-5" radius="sm" spacing="none">
      {methodToggle}
      <div className="space-y-2">
        <p className="text-2xl font-medium tracking-[-0.04em]">Payment</p>
        <p className="text-sm leading-6 text-black/60">
          Pay securely with Stripe — your card never touches this site.
        </p>
      </div>

      <FulfillmentNote className="mt-4" />

      <Message className="mb-0 mt-4" error={error} onDismiss={() => setError(null)} />

      {!clientSecret ? (
        <>
          {isInitiating ? <PaymentGardenLoader /> : null}
          <BakeryAction
            block
            className="mt-5 bg-[#1f3d24] text-base text-white shadow-sm hover:bg-[#163019]"
            disabled={isInitiating || !canStartPayment}
            onClick={initiateModalPayment}
            size="lg"
            type="button"
            variant="primary"
          >
            {isInitiating ? 'Starting payment…' : 'Pay with card'}
          </BakeryAction>

          <div className="my-5 flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.2em] text-black/35">
            <span className="h-px flex-1 bg-black/10" />
            <span>or</span>
            <span className="h-px flex-1 bg-black/10" />
          </div>

          <div className="overflow-hidden rounded-[14px] border border-[#e4d7bd] bg-[#fff8e8] p-4 text-[#3f351f]">
            <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-extrabold uppercase tracking-[0.12em] text-[#1f3d24]">
                  Venmo instead
                </p>
                <p className="mt-1 text-sm leading-6 text-[#5f4a32]">
                  Send the cart total to @bakedwithblessings first.
                </p>
              </div>
              <BakeryAction
                className="max-w-full shrink-0 whitespace-normal rounded-full border border-black/10 bg-white px-4 py-2 text-sm font-semibold leading-tight text-[#1f3d24] transition [white-space:normal] hover:border-black/20 hover:bg-[#f8edd2] sm:max-w-[11rem]"
                onClick={() => {
                  setError(null)
                  setShowVenmoInstructions((current) => !current)
                }}
                size="sm"
                type="button"
                variant="secondary"
              >
                Pay with Venmo
              </BakeryAction>
            </div>

            {showVenmoInstructions ? (
              <div className="mt-4 rounded-[12px] border border-[#d7c69f] bg-white/80 p-4">
                <p className="text-sm leading-6 text-[#4f4429]">
                  Send the cart total to{' '}
                  <a
                    className="font-bold underline decoration-[#9c7a31]/50 underline-offset-4"
                    href="https://venmo.com/u/bakedwithblessings"
                    rel="noreferrer"
                    target="_blank"
                  >
                    @bakedwithblessings
                  </a>
                  , with your name or order note if you can.
                </p>
                <p className="mt-2 text-sm leading-6 text-[#6b5835]">
                  This records your order — it doesn’t confirm payment. The baker checks Venmo, then
                  follows up to finalize.
                </p>
                <BakeryAction
                  block
                  className="mt-4 bg-[#1f3d24] text-white shadow-sm hover:bg-[#163019]"
                  disabled={isSubmittingVenmo || !canStartPayment}
                  onClick={markVenmoSent}
                  type="button"
                  variant="primary"
                >
                  {isSubmittingVenmo ? 'Recording Venmo order…' : 'I sent it through Venmo'}
                </BakeryAction>
              </div>
            ) : null}
          </div>
        </>
      ) : (
        <div className="mt-5">
          <Elements options={elementsOptions} stripe={stripePromise}>
            <CheckoutForm
              customerEmail={customerEmail}
              customerPhone={customerPhone}
              onOrderComplete={onOrderComplete}
              setProcessingPayment={setProcessingPayment}
            />
          </Elements>
        </div>
      )}
    </BakeryCard>
  )
}
