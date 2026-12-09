'use client'

import { GuestOrderLookup } from '@/components/orders/GuestOrderLookup'
import { formatOrderedItems, formatReviewDate } from '@/features/reviews/format'
import { reviewAnchorId } from '@/features/reviews/links'
import type { ReviewLinkNotice, ReviewOrderChoice } from '@/features/reviews/types'
import Link from 'next/link'
import type { KeyboardEvent } from 'react'
import { useEffect, useId, useRef, useState } from 'react'

export type ReviewOrderPickerProps = {
  choices: ReviewOrderChoice[]
  selectedKey: string | null // null = "Not about an order"
  onSelect: (key: string | null) => void
  notice: ReviewLinkNotice | null
  existingReviewId: string | null
  isSignedIn: boolean
  signInHref: string
  onSeeReview: () => void // closes the sheet; the link's href is the anchor
}

const NONE_VALUE = 'none'

/** Where the emailed link leads: the order page's own "Review this order" opens this sheet again. */
const LOOKUP_NEXT_STEP = 'tap Review this order'

function OrderLabel({ choice }: { choice: ReviewOrderChoice | null }) {
  if (!choice) {
    return (
      <span className="reviewWriteOrderText">
        <span className="reviewWriteOrderDate">Not about an order</span>
      </span>
    )
  }

  const date = formatReviewDate(choice.orderedOn)
  const items = formatOrderedItems(choice.items)

  return (
    <span className="reviewWriteOrderText">
      <span className="reviewWriteOrderDate">{date}</span>
      {items ? <span className="reviewWriteOrderItems">{` · ${items}`}</span> : null}
    </span>
  )
}

function OrderNotice({
  existingReviewId,
  notice,
  onSeeReview,
  signInHref,
}: {
  existingReviewId: string | null
  notice: ReviewLinkNotice
  onSeeReview: () => void
  signInHref: string
}) {
  if (notice === 'sign_in') {
    return (
      <p className="reviewWriteOrderNotice">
        Sign in to link this review to your order. <Link href={signInHref}>Sign in</Link>
      </p>
    )
  }

  if (notice === 'already_reviewed') {
    return (
      <p className="reviewWriteOrderNotice">
        You already reviewed this order.
        {existingReviewId ? (
          <>
            {' '}
            <a href={`#${reviewAnchorId(existingReviewId)}`} onClick={onSeeReview}>
              See your review
            </a>
          </>
        ) : null}
      </p>
    )
  }

  if (notice === 'cancelled') {
    return (
      <p className="reviewWriteOrderNotice">
        That order was cancelled, so it can’t be linked. You can still write your review.
      </p>
    )
  }

  return (
    <p className="reviewWriteOrderNotice">
      We couldn’t find that order. You can still write your review.
    </p>
  )
}

export function ReviewOrderPicker({
  choices,
  existingReviewId,
  isSignedIn,
  notice,
  onSeeReview,
  onSelect,
  selectedKey,
  signInHref,
}: ReviewOrderPickerProps) {
  const baseId = useId()
  const listId = `${baseId}-list`
  const hintId = `${baseId}-hint`
  const [isListOpen, setIsListOpen] = useState(false)
  const [isLookupOpen, setIsLookupOpen] = useState(false)
  const changeButtonRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const pointerPickRef = useRef(false)
  const focusAfterCloseRef = useRef(false)

  const selected = choices.find((choice) => choice.key === selectedKey) ?? null

  useEffect(() => {
    if (isListOpen) {
      const checked = listRef.current?.querySelector<HTMLInputElement>('input:checked')
      checked?.focus()
      return
    }

    if (focusAfterCloseRef.current) {
      focusAfterCloseRef.current = false
      changeButtonRef.current?.focus()
    }
  }, [isListOpen])

  // Guests: orders placed on this device show up as choices on their own. For an order placed
  // elsewhere, the sheet emails a link to it, right here instead of on another page.
  const guestLookup = isLookupOpen ? (
    <GuestOrderLookup focusOnMount nextStep={LOOKUP_NEXT_STEP} />
  ) : (
    <button className="reviewWriteTextButton" onClick={() => setIsLookupOpen(true)} type="button">
      {choices.length > 0 ? 'Ordered on another device?' : 'Checked out as a guest?'}
    </button>
  )

  if (choices.length === 0 && !notice) {
    if (isSignedIn) return null

    return (
      <div className="reviewWriteOrderSignedOut">
        <p>
          Ordered from us? <Link href={signInHref}>Sign in</Link> to pick your order.
        </p>
        {guestLookup}
      </div>
    )
  }

  const closeList = (returnFocus: boolean) => {
    focusAfterCloseRef.current = returnFocus
    setIsListOpen(false)
  }

  const handlePick = (value: string) => {
    onSelect(value === NONE_VALUE ? null : value)
    // A tap picks and closes. Arrow keys only move the selection; Enter or Space closes.
    if (pointerPickRef.current) {
      pointerPickRef.current = false
      closeList(true)
    }
  }

  const handleListKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    // Enter would otherwise submit the form; Space picks the focused row. Both pick and close.
    event.preventDefault()
    const target = event.target
    if (target instanceof HTMLInputElement && target.type === 'radio') {
      onSelect(target.value === NONE_VALUE ? null : target.value)
    }
    closeList(true)
  }

  return (
    <fieldset className="reviewWriteGroup reviewWriteOrder">
      <legend className="reviewWriteLegend">
        <span>Which order?</span>
        <span className="reviewWriteLegendHint">Optional</span>
      </legend>

      {notice ? (
        <OrderNotice
          existingReviewId={existingReviewId}
          notice={notice}
          onSeeReview={onSeeReview}
          signInHref={signInHref}
        />
      ) : null}

      {choices.length > 0 ? (
        isListOpen ? (
          <div
            className="reviewWriteOrderList"
            id={listId}
            onKeyDown={handleListKeyDown}
            onPointerDown={() => {
              pointerPickRef.current = true
            }}
            ref={listRef}
          >
            {choices.map((choice) => (
              <label className="reviewWriteOrderRow" key={choice.key}>
                <input
                  checked={selectedKey === choice.key}
                  name={`${baseId}-order`}
                  onChange={() => handlePick(choice.key)}
                  onClick={() => {
                    // Tapping the row that is already selected fires no change event.
                    if (pointerPickRef.current && selectedKey === choice.key) {
                      pointerPickRef.current = false
                      closeList(true)
                    }
                  }}
                  type="radio"
                  value={choice.key}
                />
                <OrderLabel choice={choice} />
              </label>
            ))}
            <label className="reviewWriteOrderRow">
              <input
                checked={selectedKey === null}
                name={`${baseId}-order`}
                onChange={() => handlePick(NONE_VALUE)}
                onClick={() => {
                  if (pointerPickRef.current && selectedKey === null) {
                    pointerPickRef.current = false
                    closeList(true)
                  }
                }}
                type="radio"
                value={NONE_VALUE}
              />
              <OrderLabel choice={null} />
            </label>
          </div>
        ) : (
          <div className="reviewWriteOrderRow reviewWriteOrderReceipt">
            <OrderLabel choice={selected} />
            <button
              aria-controls={listId}
              aria-describedby={selected ? hintId : undefined}
              aria-expanded={false}
              className="reviewWriteTextButton"
              onClick={() => setIsListOpen(true)}
              ref={changeButtonRef}
              type="button"
            >
              Change
            </button>
          </div>
        )
      ) : null}

      {selected ? (
        <p className="reviewWriteHint" id={hintId}>
          Shows the date and what you got, nothing else.
        </p>
      ) : null}

      {!isSignedIn && !isListOpen ? guestLookup : null}
    </fieldset>
  )
}
