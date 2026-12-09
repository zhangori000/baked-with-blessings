import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { readPaymentErrorMessage } from '@/utilities/paymentErrorMessage'

const checkout = vi.hoisted(() => ({
  clearSession: vi.fn(),
  confirmOrder: vi.fn(),
  confirmPayment: vi.fn(),
}))

vi.mock('@stripe/react-stripe-js', () => ({
  PaymentElement: ({ onReady }: { onReady: () => void }) => {
    React.useEffect(() => onReady(), [onReady])
    return <div>card fields</div>
  },
  useElements: () => ({ submit: async () => ({}) }),
  useStripe: () => ({ confirmPayment: checkout.confirmPayment }),
}))
vi.mock('@payloadcms/plugin-ecommerce/client/react', () => ({
  useEcommerce: () => ({ clearSession: checkout.clearSession }),
  usePayments: () => ({ confirmOrder: checkout.confirmOrder }),
}))
vi.mock('@/providers/Ecommerce', () => ({ ECOMMERCE_SESSION_RESET_EVENT: 'reset' }))

import { CheckoutForm } from '@/components/forms/CheckoutForm'

const payWithCard = async (onOrderComplete: () => void) => {
  render(<CheckoutForm onOrderComplete={onOrderComplete} setProcessingPayment={() => {}} />)

  fireEvent.click(screen.getByRole('button', { name: 'Pay now' }))
  // Lets the charge resolve, then runs out the waits between confirm attempts.
  await act(async () => {
    await vi.runAllTimersAsync()
  })
}

describe('card checkout, after the charge has gone through', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout'] })
    checkout.clearSession.mockReset()
    checkout.confirmOrder.mockReset()
    checkout.confirmPayment
      .mockReset()
      .mockResolvedValue({ paymentIntent: { id: 'pi_1', status: 'succeeded' } })
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('retries saving the order instead of reporting an error for a payment that succeeded', async () => {
    checkout.confirmOrder
      .mockRejectedValueOnce(new Error('{"message":"Error confirming order."}'))
      .mockResolvedValueOnce({ accessToken: 'order-token', orderID: 31 })
    const onOrderComplete = vi.fn()

    await payWithCard(onOrderComplete)

    expect(onOrderComplete).toHaveBeenCalledWith({ accessToken: 'order-token', orderID: 31 })
    expect(checkout.confirmPayment).toHaveBeenCalledTimes(1)
  })

  it('never offers Pay again when the order cannot be saved from the browser', async () => {
    checkout.confirmOrder.mockRejectedValue(new Error('Failed to fetch'))
    const onOrderComplete = vi.fn()

    await payWithCard(onOrderComplete)

    expect(screen.getByText('Your payment went through')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /pay/i })).toBeNull()
    expect(screen.getByRole('link', { name: 'View my orders' }).getAttribute('href')).toBe(
      '/orders',
    )
    // The cart stays as it is: emptying it would replace this notice.
    expect(checkout.clearSession).not.toHaveBeenCalled()
    expect(onOrderComplete).not.toHaveBeenCalled()
  })
})

describe('payment error wording', () => {
  it('never shows the customer a raw server response', () => {
    const fallback = 'We could not start the payment. Please try again in a moment.'

    // What the plugin's hook throws when its endpoint answers 500.
    expect(
      readPaymentErrorMessage(new Error('{"message":"Error initiating payment."}'), fallback),
    ).toBe(fallback)
    expect(readPaymentErrorMessage(new Error('<!DOCTYPE html><html>'), fallback)).toBe(fallback)
    // A reason the server chose to give is passed on untouched.
    expect(
      readPaymentErrorMessage(new Error('Online payment is turned off right now.'), fallback),
    ).toBe('Online payment is turned off right now.')
    expect(
      readPaymentErrorMessage(new Error('{"message":"A customer email is required."}'), fallback),
    ).toBe('A customer email is required.')
  })
})
