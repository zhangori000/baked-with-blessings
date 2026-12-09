'use client'

import { usePersistentMenuSceneTone } from '@/components/scenery/usePersistentMenuSceneTone'
import { BakeryAction, BakeryPageShell, useBakeryAnnouncer } from '@/design-system/bakery'
import { reviewAnchorId } from '@/features/reviews/links'
import type {
  PublicReview,
  ReviewTone,
  ReviewWriteContext,
  ReviewsPageData,
} from '@/features/reviews/types'
import { PenLine } from 'lucide-react'
import { useRouter } from 'next/navigation'
import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from 'react'

import {
  MenuHero,
  menuSceneryTones,
  preloadSceneryAssets,
} from '../menu/_components/catering-menu-scenery'
import type { MenuSceneryTone } from '../menu/_components/catering-menu-types'
import { ReviewRow } from './ReviewRow'
import { ReviewWriteSheet } from './ReviewWriteSheet'

type Props = {
  initialData: ReviewsPageData
  initialSceneryTone?: MenuSceneryTone
  writeContext: ReviewWriteContext
}

type ReviewFilter = 'all' | ReviewTone

const PAGE_SIZE = 20
const STATUS_VISIBLE_MS = 6000
const HIGHLIGHT_MS = 2000
const SUCCESS_MESSAGE = 'Thank you! Your review is up.'
const OFFER_TEXT = 'Leave a review and get 20% off a future order.'
const WRITE_PARAMS = ['write', 'orderId', 'orderToken'] as const
const REVIEW_HASH_PREFIX = '#review-'

const countLabel = (count: number) => (count === 1 ? '1 review' : `${count} reviews`)

const filterAnnouncement = (filter: ReviewFilter, count: number) => {
  if (filter === 'loved_it') {
    return count === 1 ? 'Showing 1 Loved it review' : `Showing ${count} Loved it reviews`
  }
  if (filter === 'suggestion') {
    return count === 1 ? 'Showing 1 suggestion' : `Showing ${count} suggestions`
  }
  return `Showing all ${count} reviews`
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

const matchesFilter = (review: PublicReview, filter: ReviewFilter) =>
  filter === 'all' || review.reviewTone === filter

export function ReviewsClient({ initialData, initialSceneryTone = 'dawn', writeContext }: Props) {
  const router = useRouter()
  const { announce } = useBakeryAnnouncer()
  const reviews = initialData.reviews
  const [heroSceneryTone, setHeroSceneryTone] = usePersistentMenuSceneTone(initialSceneryTone)
  const [isSceneryPickerOpen, setIsSceneryPickerOpen] = useState(false)
  const [isWriteOpen, setIsWriteOpen] = useState(writeContext.openOnLoad)
  const [filter, setFilter] = useState<ReviewFilter>('all')
  const [renderedCount, setRenderedCount] = useState(PAGE_SIZE)
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(() => new Set())
  const [highlightedId, setHighlightedId] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState('')
  const [scrollRequest, setScrollRequest] = useState(0)
  const scrollTargetRef = useRef<string | null>(null)
  const postedIdRef = useRef<string | null>(null)
  const [portalEl, setPortalEl] = useState<HTMLDivElement | null>(null)
  const [isRefreshing, startRefresh] = useTransition()
  // The in-page write button (top of the list from 768 px, or the empty state's). While one is on
  // screen the floating button stays away; once it scrolls off, the floating button takes over.
  // `position: sticky` cannot do this job here: body is the scroll container (globals.css).
  const [inlineWriteEl, setInlineWriteEl] = useState<HTMLElement | null>(null)
  const [inlineWriteState, setInlineWriteState] = useState<'hidden' | 'visible' | undefined>()

  const counts = useMemo(() => {
    let lovedIt = 0
    let suggestion = 0
    for (const review of reviews) {
      if (review.reviewTone === 'suggestion') suggestion += 1
      else lovedIt += 1
    }
    return { all: reviews.length, lovedIt, suggestion }
  }, [reviews])

  const filteredReviews = useMemo(
    () => reviews.filter((review) => matchesFilter(review, filter)),
    [reviews, filter],
  )
  const visibleReviews = filteredReviews.slice(0, renderedCount)
  const hasMore = filteredReviews.length > visibleReviews.length
  const isEmpty = reviews.length === 0
  const showChips = counts.lovedIt > 0 && counts.suggestion > 0

  useEffect(() => {
    for (const sceneryTone of menuSceneryTones) {
      preloadSceneryAssets(sceneryTone)
    }
  }, [])

  useEffect(() => {
    if (!inlineWriteEl || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => {
      setInlineWriteState(entry?.isIntersecting ? 'visible' : 'hidden')
    })
    observer.observe(inlineWriteEl)
    return () => observer.disconnect()
  }, [inlineWriteEl])

  // The write deep link opens the sheet once; take its params out of the address bar so a
  // reload or a shared link does not reopen it. `scene` and the hash stay.
  useEffect(() => {
    const url = new URL(window.location.href)
    const hadWriteParams = WRITE_PARAMS.some((name) => url.searchParams.has(name))
    if (!hadWriteParams) return
    for (const name of WRITE_PARAMS) url.searchParams.delete(name)
    const query = url.searchParams.toString()
    router.replace(`${url.pathname}${query ? `?${query}` : ''}${url.hash}`, { scroll: false })
  }, [router])

  const revealReview = useCallback(
    (reviewId: string, { expand, highlight }: { expand: boolean; highlight: boolean }) => {
      const index = reviews.findIndex((review) => review.id === reviewId)
      if (index === -1) return false
      const review = reviews[index]

      let nextFilter = filter
      if (!matchesFilter(review, filter)) {
        nextFilter = 'all'
        setFilter('all')
      }
      const position = reviews
        .filter((candidate) => matchesFilter(candidate, nextFilter))
        .findIndex((candidate) => candidate.id === reviewId)
      if (position >= renderedCount || nextFilter !== filter) {
        setRenderedCount(Math.max(PAGE_SIZE, Math.ceil((position + 1) / PAGE_SIZE) * PAGE_SIZE))
      }
      if (expand) {
        setOpenIds((current) => {
          if (current.has(reviewId)) return current
          const next = new Set(current)
          next.add(reviewId)
          return next
        })
      }
      if (highlight) setHighlightedId(reviewId)
      scrollTargetRef.current = reviewId
      setScrollRequest((current) => current + 1)
      return true
    },
    [filter, renderedCount, reviews],
  )

  const revealReviewRef = useRef(revealReview)
  useEffect(() => {
    revealReviewRef.current = revealReview
  }, [revealReview])

  // Deep links: /reviews#review-{id}, on load and when the hash changes.
  useEffect(() => {
    const handleHash = () => {
      const { hash } = window.location
      if (!hash.startsWith(REVIEW_HASH_PREFIX)) return
      revealReviewRef.current(decodeURIComponent(hash.slice(REVIEW_HASH_PREFIX.length)), {
        expand: true,
        highlight: false,
      })
    }
    handleHash()
    window.addEventListener('hashchange', handleHash)
    return () => window.removeEventListener('hashchange', handleHash)
  }, [])

  // Runs after the render that put the requested row on the page.
  useEffect(() => {
    const targetId = scrollTargetRef.current
    if (!targetId) return
    const element = document.getElementById(reviewAnchorId(targetId))
    if (!element) return
    scrollTargetRef.current = null
    element.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
  }, [scrollRequest])

  // After a post: wait for the refreshed list to contain the new review, then show it.
  useEffect(() => {
    const postedId = postedIdRef.current
    if (!postedId) return
    if (!reviews.some((review) => review.id === postedId)) return
    postedIdRef.current = null
    revealReview(postedId, { expand: false, highlight: true })
  }, [reviews, revealReview])

  useEffect(() => {
    if (!highlightedId) return
    const timer = window.setTimeout(() => setHighlightedId(null), HIGHLIGHT_MS)
    return () => window.clearTimeout(timer)
  }, [highlightedId])

  useEffect(() => {
    if (!statusMessage) return
    const timer = window.setTimeout(() => setStatusMessage(''), STATUS_VISIBLE_MS)
    return () => window.clearTimeout(timer)
  }, [statusMessage])

  const handleSelectHeroScenery = (nextSceneryTone: MenuSceneryTone) => {
    if (nextSceneryTone === heroSceneryTone) return

    setIsSceneryPickerOpen(false)
    startTransition(() => {
      setHeroSceneryTone(nextSceneryTone)
    })
    preloadSceneryAssets(nextSceneryTone)
  }

  const handleSelectFilter = (nextFilter: ReviewFilter) => {
    if (nextFilter === filter) return
    setFilter(nextFilter)
    setRenderedCount(PAGE_SIZE)
    const nextCount =
      nextFilter === 'all'
        ? counts.all
        : nextFilter === 'loved_it'
          ? counts.lovedIt
          : counts.suggestion
    announce(filterAnnouncement(nextFilter, nextCount))
  }

  const handleToggleRow = useCallback((reviewId: string) => {
    setOpenIds((current) => {
      const next = new Set(current)
      if (next.has(reviewId)) next.delete(reviewId)
      else next.add(reviewId)
      return next
    })
  }, [])

  const handlePosted = useCallback(
    ({ reviewId }: { reviewId: string }) => {
      setFilter('all')
      setRenderedCount(PAGE_SIZE)
      setStatusMessage(SUCCESS_MESSAGE)
      postedIdRef.current = reviewId
      startRefresh(() => {
        router.refresh()
      })
    },
    [router],
  )

  const openWriteSheet = () => setIsWriteOpen(true)

  const chips: Array<{ count: number; label: string; value: ReviewFilter }> = [
    { count: counts.all, label: 'All', value: 'all' },
    { count: counts.lovedIt, label: 'Loved it', value: 'loved_it' },
    { count: counts.suggestion, label: 'Suggestions', value: 'suggestion' },
  ]

  return (
    <main
      aria-busy={isRefreshing}
      className="reviewsPage"
      style={{ fontFamily: 'var(--font-rounded-body)' }}
    >
      <div className="cateringMenuExperience reviewsHeroExperience">
        <MenuHero
          eyebrow="Baked with Blessings"
          isSceneryPickerOpen={isSceneryPickerOpen}
          isSceneChanging={false}
          onSelectScenery={handleSelectHeroScenery}
          onToggleSceneryPicker={() => setIsSceneryPickerOpen((current) => !current)}
          sceneryTone={heroSceneryTone}
          summary=""
          title="Reviews"
        />
      </div>

      <BakeryPageShell as="div" className="reviewsShell" spacing="none" width="container">
        <div className="reviewsBody" data-empty={isEmpty || undefined}>
          {isEmpty ? null : (
            <div className="reviewsTools">
              <div className="reviewsToolsRow">
                {showChips ? (
                  <div aria-label="Show reviews" className="reviewsChips" role="group">
                    {chips.map((chip) => (
                      <button
                        aria-pressed={filter === chip.value}
                        className="reviewsChip"
                        key={chip.value}
                        onClick={() => handleSelectFilter(chip.value)}
                        type="button"
                      >
                        {chip.label} <span className="reviewsChipCount">{chip.count}</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="reviewsCountText">{countLabel(counts.all)}</p>
                )}
                <BakeryAction
                  aria-haspopup="dialog"
                  className="reviewsInlineWrite"
                  onClick={openWriteSheet}
                  ref={setInlineWriteEl}
                  size="md"
                  start={<PenLine aria-hidden="true" className="reviewsButtonIcon" />}
                  type="button"
                  variant="primary"
                >
                  Write a review
                </BakeryAction>
              </div>
              <p className="reviewsOffer">{OFFER_TEXT}</p>
            </div>
          )}

          <div className="reviewsListArea">
            {isEmpty ? (
              <div className="reviewsEmpty">
                <h2 className="reviewsEmptyTitle">No reviews yet</h2>
                <p className="reviewsEmptyText">Tried our cookies? Tell us how they were.</p>
                <p className="reviewsOffer">{OFFER_TEXT}</p>
                <BakeryAction
                  aria-haspopup="dialog"
                  onClick={openWriteSheet}
                  ref={setInlineWriteEl}
                  size="md"
                  start={<PenLine aria-hidden="true" className="reviewsButtonIcon" />}
                  type="button"
                  variant="primary"
                >
                  Write a review
                </BakeryAction>
              </div>
            ) : (
              <>
                <h2 className="sr-only">All reviews</h2>
                <ul className="reviewsList">
                  {visibleReviews.map((review) => (
                    <ReviewRow
                      expanded={openIds.has(review.id)}
                      highlighted={highlightedId === review.id}
                      key={review.id}
                      onToggle={handleToggleRow}
                      review={review}
                    />
                  ))}
                </ul>
                {hasMore ? (
                  <div className="reviewsShowMore">
                    <BakeryAction
                      onClick={() => setRenderedCount((current) => current + PAGE_SIZE)}
                      size="sm"
                      type="button"
                      variant="secondary"
                    >
                      Show more reviews
                    </BakeryAction>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>
      </BakeryPageShell>

      <p className="reviewsStatus" data-visible={statusMessage ? '' : undefined} role="status">
        {statusMessage}
      </p>

      <BakeryAction
        aria-haspopup="dialog"
        className="reviewsWriteFab"
        data-inline-write={inlineWriteState}
        hidden={isWriteOpen}
        onClick={openWriteSheet}
        size="md"
        start={<PenLine aria-hidden="true" className="reviewsButtonIcon" />}
        type="button"
        variant="primary"
      >
        Write a review
      </BakeryAction>

      <ReviewWriteSheet
        context={writeContext}
        onOpenChange={setIsWriteOpen}
        onPosted={handlePosted}
        open={isWriteOpen}
        portalContainer={portalEl}
      />

      <div className="reviewsPortalRoot" ref={setPortalEl} />
    </main>
  )
}
