'use client'

import { RichText } from '@/components/RichText'
import { formatOrderLine, formatReviewDate } from '@/features/reviews/format'
import { reviewAnchorId } from '@/features/reviews/links'
import type { PublicReview } from '@/features/reviews/types'
import { ChevronDown, ChevronUp, Heart, Lightbulb } from 'lucide-react'
import Image from 'next/image'
import type { MouseEvent } from 'react'
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

import { ReviewStars } from './ReviewStars'

type ReviewRowProps = {
  review: PublicReview
  expanded: boolean
  onToggle: (id: string) => void
  highlighted: boolean
}

const responseFlowerSources = [
  '/flowers/daisy-large.svg',
  '/flowers/menu-nav-flower.svg',
  '/flowers/moonlit-purple-flower.svg',
  '/flowers/pink-daisy-wildflower.svg',
  '/flowers/poppy.svg',
  '/flowers/rose.svg',
  '/flowers/sunflower.svg',
  '/flowers/tulip.svg',
  '/flowers/white-wildflower.svg',
]

export const getResponseFlowerSrc = (review: PublicReview) => {
  const seed = Array.from(review.id || review.title).reduce((total, character) => {
    return total + character.charCodeAt(0)
  }, 0)

  return responseFlowerSources[seed % responseFlowerSources.length] || responseFlowerSources[0]
}

// useLayoutEffect warns during server rendering; the row is rendered on the server first.
const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

const isClamped = (element: HTMLElement | null) =>
  Boolean(element && element.scrollHeight > element.clientHeight + 1)

const isTruncated = (element: HTMLElement | null) =>
  Boolean(element && element.scrollWidth > element.clientWidth + 1)

const interactiveSelector = 'a, button, input, label'

function ReviewFlower({ review }: { review: PublicReview }) {
  return (
    <Image
      alt=""
      aria-hidden="true"
      className="reviewRowFlower"
      height={44}
      src={getResponseFlowerSrc(review)}
      unoptimized
      width={32}
    />
  )
}

function ReviewRowComponent({ review, expanded, onToggle, highlighted }: ReviewRowProps) {
  const anchorId = reviewAnchorId(review.id)
  const titleId = `${anchorId}-title`
  const moreId = `${anchorId}-more`
  const rowRef = useRef<HTMLLIElement | null>(null)
  const titleRef = useRef<HTMLHeadingElement | null>(null)
  const bodyRef = useRef<HTMLParagraphElement | null>(null)
  const replyRef = useRef<HTMLParagraphElement | null>(null)
  const hasExtras =
    review.photos.length > 0 ||
    review.actionLog.length > 0 ||
    Boolean(review.fairnessNote) ||
    review.publicSocials.length > 0
  const [hasClampedText, setHasClampedText] = useState(false)
  const canExpand = hasExtras || hasClampedText || expanded
  const hasReply = Boolean(review.replyPreview)
  const isSuggestion = review.reviewTone === 'suggestion'

  const measure = useCallback(() => {
    // Only a collapsed row can tell whether its text is cut off; an open row keeps the last answer.
    if (expanded) return
    setHasClampedText(
      isTruncated(titleRef.current) || isClamped(bodyRef.current) || isClamped(replyRef.current),
    )
  }, [expanded])

  useIsomorphicLayoutEffect(() => {
    measure()
  }, [measure])

  useEffect(() => {
    let isActive = true
    document.fonts?.ready.then(() => {
      if (isActive) measure()
    })

    const row = rowRef.current
    if (!row || typeof ResizeObserver === 'undefined') {
      return () => {
        isActive = false
      }
    }

    const observer = new ResizeObserver(() => measure())
    observer.observe(row)

    return () => {
      isActive = false
      observer.disconnect()
    }
  }, [measure])

  const handleArticleClick = (event: MouseEvent<HTMLElement>) => {
    if (!canExpand) return
    const target = event.target as HTMLElement | null
    if (target?.closest(interactiveSelector)) return
    if ((window.getSelection()?.toString() ?? '') !== '') return
    onToggle(review.id)
  }

  return (
    <li
      className="reviewRow"
      data-expanded={expanded || undefined}
      data-highlighted={highlighted || undefined}
      data-review-id={review.id}
      data-review-row=""
      ref={rowRef}
    >
      <article
        aria-labelledby={titleId}
        className="reviewRowArticle"
        data-can-expand={canExpand || undefined}
        id={anchorId}
        onClick={handleArticleClick}
      >
        <div className="reviewRowMeta">
          <p className="reviewRowMetaText">
            <span className="reviewRowTone" data-tone={isSuggestion ? 'suggestion' : 'loved_it'}>
              {/* A rated review leads with its stars; the tone word follows either way. */}
              {review.rating ? (
                <ReviewStars value={review.rating} />
              ) : isSuggestion ? (
                <Lightbulb aria-hidden="true" className="reviewRowToneIcon" />
              ) : (
                <Heart aria-hidden="true" className="reviewRowToneIcon" fill="currentColor" />
              )}
              {isSuggestion ? 'Suggestion' : 'Loved it'}
            </span>
            {/* When the line runs out of room, the name shortens; the tone and date stay whole. */}
            <span className="reviewRowMetaName">{review.customerName}</span>
            <time className="reviewRowMetaDate" dateTime={review.createdAt}>
              {formatReviewDate(review.createdAt)}
            </time>
          </p>
          <button
            aria-controls={moreId}
            aria-expanded={expanded}
            className="reviewRowToggle"
            onClick={() => onToggle(review.id)}
            style={{ visibility: canExpand ? 'visible' : 'hidden' }}
            tabIndex={canExpand ? undefined : -1}
            type="button"
          >
            {expanded ? 'Less' : 'More'}
            {expanded ? (
              <ChevronUp aria-hidden="true" className="reviewRowToggleIcon" />
            ) : (
              <ChevronDown aria-hidden="true" className="reviewRowToggleIcon" />
            )}
          </button>
        </div>

        <h3 className="reviewRowTitle" id={titleId} ref={titleRef}>
          {review.title}
        </h3>

        <p className="reviewRowBody" ref={bodyRef}>
          {review.body}
        </p>

        {review.order ? <p className="reviewRowOrder">{formatOrderLine(review.order)}</p> : null}

        {hasReply ? (
          <div className="reviewRowReply" hidden={expanded}>
            <ReviewFlower review={review} />
            <p className="reviewRowReplyText" ref={replyRef}>
              <strong>From the bakery</strong> {review.replyPreview}
            </p>
          </div>
        ) : null}

        <div className="reviewRowMore" hidden={!expanded} id={moreId}>
          {review.publicSocials.length ? (
            <p className="reviewRowSocials">
              {review.publicSocials.map((social, index) => (
                <span key={`${social.label}-${social.value}`}>
                  {index > 0 ? ' · ' : null}
                  {social.href ? (
                    <a href={social.href} rel="noreferrer" target="_blank">
                      {social.label} {social.value}
                    </a>
                  ) : (
                    `${social.label} ${social.value}`
                  )}
                </span>
              ))}
            </p>
          ) : null}

          {review.photos.length ? (
            <div className="reviewRowPhotos">
              {review.photos.map((photo) => (
                <div className="reviewRowPhoto" key={photo.id || photo.url}>
                  <Image
                    alt={photo.alt || 'Review photo'}
                    fill
                    sizes="(max-width: 767px) 45vw, 160px"
                    src={photo.url}
                  />
                </div>
              ))}
            </div>
          ) : null}

          {hasReply || review.fairnessNote || review.actionLog.length ? (
            <div className="reviewRowReply" data-full="">
              {hasReply ? <ReviewFlower review={review} /> : <span aria-hidden="true" />}
              <div className="reviewRowReplyFull">
                {hasReply ? (
                  <>
                    <p className="reviewRowReplyLabel">From the bakery</p>
                    {review.businessResponseRichText ? (
                      <RichText
                        className="reviewRowRichText"
                        data={review.businessResponseRichText}
                        enableGutter={false}
                        enableProse={false}
                      />
                    ) : (
                      <p className="reviewRowReplyBody">
                        {review.businessResponse || review.replyPreview}
                      </p>
                    )}
                  </>
                ) : null}

                {review.fairnessNote ? (
                  <div className="reviewRowNote">
                    <p className="reviewRowExtraHeading">A note from us</p>
                    <p className="reviewRowReplyBody">{review.fairnessNote}</p>
                  </div>
                ) : null}

                {review.actionLog.length ? (
                  <div className="reviewRowNote">
                    <p className="reviewRowExtraHeading">What we changed</p>
                    <ul className="reviewRowActions">
                      {review.actionLog.map((entry, index) => (
                        <li key={`${entry.date}-${entry.title}-${index}`}>
                          {entry.date ? `${formatReviewDate(entry.date)} · ` : null}
                          {entry.title}
                          {entry.detail ? `: ${entry.detail}` : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      </article>
    </li>
  )
}

export const ReviewRow = memo(ReviewRowComponent)
