'use client'

import { sendOrderAccessEmail } from './sendOrderAccessEmail'
import { BakeryAction } from '@/design-system/bakery'
import type { KeyboardEvent } from 'react'
import { useEffect, useId, useRef, useState } from 'react'

import './GuestOrderLookup.css'

type Props = {
  /** Move focus to the email field on mount: for when a tap just opened this. */
  focusOnMount?: boolean
  initialEmail?: string
  /** What to do with the link once it arrives, e.g. "tap Review this order". */
  nextStep?: string
}

/**
 * A guest asks for a link to their order: email and order number in, one email out.
 *
 * Plain fields and a button, not a <form>, so it can sit inside another form (the review sheet).
 * Enter in either field sends the request. The reply never says whether the order exists.
 */
export function GuestOrderLookup({ focusOnMount = false, initialEmail = '', nextStep }: Props) {
  const baseId = useId()
  const [email, setEmail] = useState(initialEmail)
  const [orderNumber, setOrderNumber] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [error, setError] = useState<string | null>(null)
  const emailRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (focusOnMount) emailRef.current?.focus()
  }, [focusOnMount])

  const send = async () => {
    const cleanEmail = email.trim()
    const cleanNumber = orderNumber.trim().replace(/^#/, '')

    if (!cleanEmail || !cleanNumber) {
      setError('Enter your email and order number.')
      return
    }
    if (!/^\d+$/.test(cleanNumber)) {
      setError('The order number is the number after # in your order email.')
      return
    }

    setError(null)
    setState('sending')
    try {
      await sendOrderAccessEmail({ email: cleanEmail, orderID: cleanNumber })
      setState('sent')
    } catch {
      setState('idle')
      setError('Something went wrong. Please try again.')
    }
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return
    // Inside the review sheet, Enter would post the review instead.
    event.preventDefault()
    void send()
  }

  if (state === 'sent') {
    return (
      <p className="guestOrderLookupSent" role="status">
        If that order is ours, a link to it is on its way to {email.trim()}.
        {nextStep ? ` Open it and ${nextStep}.` : ''}
      </p>
    )
  }

  return (
    <div className="guestOrderLookup">
      <div className="guestOrderLookupFields">
        <label className="guestOrderLookupField">
          <span>Email</span>
          <input
            autoComplete="email"
            id={`${baseId}-email`}
            inputMode="email"
            onChange={(event) => setEmail(event.target.value)}
            onKeyDown={onKeyDown}
            ref={emailRef}
            type="email"
            value={email}
          />
        </label>
        <label className="guestOrderLookupField guestOrderLookupNumber">
          <span>Order #</span>
          <input
            id={`${baseId}-number`}
            inputMode="numeric"
            onChange={(event) => setOrderNumber(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder="123"
            value={orderNumber}
          />
        </label>
      </div>
      {error ? (
        <p className="guestOrderLookupError" role="alert">
          {error}
        </p>
      ) : null}
      <BakeryAction
        disabled={state === 'sending'}
        onClick={() => void send()}
        size="sm"
        type="button"
        variant="secondary"
      >
        {state === 'sending' ? 'Sending…' : 'Email me a link'}
      </BakeryAction>
    </div>
  )
}
