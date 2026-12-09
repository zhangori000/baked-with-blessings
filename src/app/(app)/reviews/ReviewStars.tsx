'use client'

import { REVIEW_RATING_MAX, REVIEW_RATING_WORDS, ratingLabel } from '@/features/reviews/ratings'
import { Star } from 'lucide-react'
import { useState } from 'react'

const STEPS = Array.from({ length: REVIEW_RATING_MAX }, (_, index) => index + 1)

function StarRow({ className }: { className: string }) {
  return (
    <span aria-hidden="true" className={className}>
      {STEPS.map((step) => (
        <Star key={step} />
      ))}
    </span>
  )
}

/**
 * Read-only stars. A fractional value (an average) fills the last star partly: a row of filled
 * stars sits on a row of empty ones, cut to the value's width.
 */
export function ReviewStars({
  label,
  size = 'sm',
  value,
}: {
  /** Read aloud instead of the stars; defaults to "4 out of 5 stars". */
  label?: string
  size?: 'sm' | 'lg'
  value: number
}) {
  const width = `${(Math.min(Math.max(value, 0), REVIEW_RATING_MAX) / REVIEW_RATING_MAX) * 100}%`

  return (
    <span
      aria-label={label ?? ratingLabel(Math.round(value))}
      className="reviewStars"
      data-size={size}
      role="img"
    >
      <StarRow className="reviewStarsEmpty" />
      <span className="reviewStarsFill" style={{ width }}>
        <StarRow className="reviewStarsFilled" />
      </span>
    </span>
  )
}

/**
 * Picks 0 to 5 stars. Native radios (named `name`, so the form posts the value), drawn as stars.
 * Arrow keys move the pick; tapping the picked star again clears it, because stars are optional.
 */
export function ReviewStarsInput({
  name,
  onChange,
  value,
}: {
  name: string
  onChange: (value: number | null) => void
  value: number | null
}) {
  const [preview, setPreview] = useState<number | null>(null)
  const shown = preview ?? value ?? 0

  return (
    <div className="reviewStarsInput">
      <div className="reviewStarsInputRow" onPointerLeave={() => setPreview(null)}>
        {STEPS.map((step) => (
          <label
            className="reviewStarsInputStar"
            data-on={shown >= step || undefined}
            key={step}
            onPointerEnter={(event) => {
              if (event.pointerType === 'mouse') setPreview(step)
            }}
          >
            <input
              aria-label={`${step} ${step === 1 ? 'star' : 'stars'}, ${REVIEW_RATING_WORDS[step]}`}
              checked={value === step}
              className="sr-only"
              name={name}
              onChange={() => onChange(step)}
              onClick={() => {
                // A click on the star that is already picked fires no change: treat it as "clear".
                if (value !== step) return
                onChange(null)
                setPreview(null)
              }}
              type="radio"
              value={step}
            />
            <Star aria-hidden="true" />
          </label>
        ))}
      </div>
      {/* Each radio already says its word aloud; this is the sighted echo of the pick. */}
      <span
        aria-hidden="true"
        className="reviewStarsInputWord"
        data-picked={value ? '' : undefined}
      >
        {REVIEW_RATING_WORDS[shown] ?? REVIEW_RATING_WORDS[0]}
      </span>
    </div>
  )
}
