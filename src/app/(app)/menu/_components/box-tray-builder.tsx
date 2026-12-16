'use client'

import { Check, ChevronDown, Minus, Plus, ShoppingBag } from 'lucide-react'
import React, { useEffect, useId, useMemo, useState } from 'react'

import { Price } from '@/components/Price'
import { ProgressGarden } from '@/components/ProgressGarden'

import { emptySlots, fitSlots, opensWithOneOfEach } from './box-slots'
import { CookieInfoNote } from './CookieInfoNote'
import type { SelectableFlavor } from './catering-menu-types'
import { TrayCookie } from './tray-cookie'

import '@/design-system/bakery/press-button.css'
import './cookie-tray-picker.css'
import './box-tray-builder.css'

/** How long the cookies take to leave the box after it is added to the cart. */
const LEAVING_MS = 700
const ADDED_MS = 1800
/** More flavors than this go in a list that swipes sideways on phones. */
const MAX_FLAVORS_LISTED = 6
/** The same for the box and the list, so a cookie is already loaded when it drops. */
const COOKIE_IMAGE_SIZE = '240px'

/** How many spots sit side by side, on a phone and on a wide screen. */
const columnsBySpots: Record<number, [narrow: number, wide: number]> = {
  3: [3, 3],
  4: [4, 2],
  5: [5, 5],
  6: [3, 3],
  10: [5, 5],
  12: [4, 6],
}

type BoxPhase = 'added' | 'leaving' | 'picking'

type BoxTrayBuilderProps = {
  addLabel?: string
  boxCounts: Record<number, number>
  /** Cookies in a full box. */
  capacity: number
  flavors: SelectableFlavor[]
  isPending: boolean
  /** Resolves to true once the box is in the cart. The box empties itself afterwards. */
  onAddBox: () => Promise<boolean>
  onClearBox: () => void
  onDecrement: (flavorId: number) => void
  onIncrement: (flavorId: number) => void
  priceInUSD?: null | number
  progressLabel?: string
  rareLabel?: string
  /** Cookies added at a time. One spot in the box holds this many. */
  step?: number
}

/**
 * Fills a box with any mix of flavors. Every cookie drops into its own spot on
 * the doily; tapping one in the box takes that one out again.
 */
export function BoxTrayBuilder({
  addLabel = 'Add box',
  boxCounts,
  capacity,
  flavors,
  isPending,
  onAddBox,
  onClearBox,
  onDecrement,
  onIncrement,
  priceInUSD,
  progressLabel = 'Build your box',
  rareLabel = 'Rare flavor',
  step = 1,
}: BoxTrayBuilderProps) {
  const noteId = useId()
  const spots = Math.max(1, Math.round(capacity / step))
  const [narrow, wide] = columnsBySpots[spots] ?? [4, 6]
  const isLongList = flavors.length > MAX_FLAVORS_LISTED
  const flavorIds = useMemo(() => flavors.map((flavor) => flavor.id), [flavors])
  const [phase, setPhase] = useState<BoxPhase>('picking')
  const [openNote, setOpenNote] = useState<null | number>(null)
  const [savedSlots, setSlots] = useState(() => emptySlots(spots))
  const slots = fitSlots(savedSlots, boxCounts, flavorIds, step)
  if (slots !== savedSlots) setSlots(slots)

  const total = Object.values(boxCounts).reduce((sum, count) => sum + count, 0)
  const remaining = Math.max(0, capacity - total)
  const isFull = remaining === 0
  const canAdd = remaining >= step && phase !== 'leaving'

  const startBox = () => {
    if (opensWithOneOfEach({ capacity, flavors, step })) {
      flavors.forEach((flavor) => onIncrement(flavor.id))
    }
  }

  useEffect(() => {
    if (total === 0) startBox()
    // Only when the builder opens. A box the customer emptied stays empty.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const putIn = (flavorId: number) => {
    if (!canAdd) return
    setPhase('picking')
    onIncrement(flavorId)
  }

  const takeOut = (flavorId: number, spot?: number) => {
    if (phase === 'leaving') return
    setPhase('picking')
    if (spot !== undefined) {
      setSlots(slots.map((slot, index) => (index === spot ? { ...slot, isIn: false } : slot)))
    }
    onDecrement(flavorId)
  }

  const add = async () => {
    if (!isFull || isPending || phase === 'leaving') return
    if (!(await onAddBox())) return

    setPhase('leaving')
    window.setTimeout(() => {
      onClearBox()
      setSlots(emptySlots(spots))
      startBox()
      setPhase('added')
      window.setTimeout(
        () => setPhase((current) => (current === 'added' ? 'picking' : current)),
        ADDED_MS,
      )
    }, LEAVING_MS)
  }

  return (
    <div
      className="cookieTray boxTray"
      data-full={isFull ? '' : undefined}
      data-many={isLongList ? '' : undefined}
      data-phase={phase}
    >
      <ProgressGarden
        bloomEvery={step}
        className="boxTrayGarden"
        currentCount={total}
        label={progressLabel}
        title={
          step > 1
            ? `${total} of ${capacity} cookies, in sets of ${step}`
            : `${total} of ${capacity} cookies`
        }
        totalCount={capacity}
      />

      {/* The list below does the same job with named buttons, so screen readers skip this. */}
      <div aria-hidden="true" className="cookieTrayPaper boxTrayPaper">
        <div
          className="boxTraySpots"
          style={{
            ['--columns-narrow' as string]: narrow,
            ['--columns-wide' as string]: isLongList ? Math.min(spots, 10) : wide,
          }}
        >
          {slots.map((slot, spot) => {
            const flavor = flavors.find(({ id }) => id === slot.flavorId)

            return (
              <button
                className="boxTraySpot"
                data-in={slot.isIn ? '' : undefined}
                key={spot}
                onClick={() => {
                  if (slot.isIn && flavor) takeOut(flavor.id, spot)
                }}
                style={{
                  ['--spot' as string]: spot,
                  ['--wait' as string]: `${phase === 'leaving' ? spot * 20 : slot.wait * 90}ms`,
                }}
                tabIndex={-1}
                type="button"
              >
                {flavor ? (
                  <TrayCookie
                    cookie={flavor}
                    key={slot.drop}
                    layers={step > 1 ? 3 : 1}
                    motion={!slot.isIn ? 'eaten' : phase === 'leaving' ? 'leave' : 'drop'}
                    size={COOKIE_IMAGE_SIZE}
                  />
                ) : null}
                {step > 1 ? <span className="boxTraySet">{step}</span> : null}
              </button>
            )
          })}
        </div>
        <span className="boxTrayHint">
          {total > 0 ? 'Tap a cookie to take it out' : 'Pick flavors to fill it up'}
        </span>
      </div>

      <div className="cookieTrayControls">
        <ul className="boxTrayFlavors">
          {flavors.map((flavor) => {
            const count = boxCounts[flavor.id] ?? 0
            const isNoteOpen = openNote === flavor.id
            const each = step > 1 ? `${step}` : 'one'

            return (
              <li
                className="boxTrayFlavor"
                data-picked={count > 0 ? '' : undefined}
                key={flavor.id}
              >
                <button
                  aria-hidden="true"
                  className="boxTrayFlavorCookie"
                  onClick={() => putIn(flavor.id)}
                  tabIndex={-1}
                  type="button"
                >
                  <TrayCookie cookie={flavor} motion="still" size={COOKIE_IMAGE_SIZE} />
                </button>

                {flavor.receiptBody ? (
                  <button
                    aria-controls={`${noteId}-${flavor.id}`}
                    aria-expanded={isNoteOpen}
                    aria-label={`Info about ${flavor.title}`}
                    className="boxTrayFlavorName"
                    onClick={() => setOpenNote(isNoteOpen ? null : flavor.id)}
                    type="button"
                  >
                    <span>{flavor.title}</span>
                    <span className="boxTrayFlavorMore">
                      {flavor.isRare ? rareLabel : 'Info'}
                      <ChevronDown aria-hidden="true" size={14} strokeWidth={3} />
                    </span>
                  </button>
                ) : (
                  <span className="boxTrayFlavorName">
                    <span>{flavor.title}</span>
                    {flavor.isRare ? <span className="boxTrayFlavorMore">{rareLabel}</span> : null}
                  </span>
                )}

                <div className="cookieTrayStepper">
                  <button
                    aria-label={`Take out ${each} ${flavor.title}`}
                    className="bakeryPressButton cookieTrayStep"
                    disabled={count === 0 || phase === 'leaving'}
                    onClick={() => takeOut(flavor.id)}
                    type="button"
                  >
                    <Minus aria-hidden="true" size={17} strokeWidth={3} />
                  </button>
                  <span aria-live="polite" className="cookieTrayCount">
                    <span className="cookieTrayCountNumber" key={count}>
                      {count}
                    </span>
                  </span>
                  <button
                    aria-label={`Add ${each} ${flavor.title}`}
                    className="bakeryPressButton cookieTrayStep"
                    disabled={!canAdd}
                    onClick={() => putIn(flavor.id)}
                    type="button"
                  >
                    <Plus aria-hidden="true" size={17} strokeWidth={3} />
                  </button>
                </div>

                {flavor.receiptBody && isNoteOpen ? (
                  <div className="trayNote" id={`${noteId}-${flavor.id}`}>
                    <CookieInfoNote allergens={flavor.allergens} body={flavor.receiptBody} />
                  </div>
                ) : null}
              </li>
            )
          })}
        </ul>

        <div className="boxTrayBar">
          <button
            aria-busy={isPending}
            className="bakeryPressButton cookieTrayAdd"
            data-tone="sun"
            disabled={!isFull && phase === 'picking'}
            onClick={add}
            type="button"
          >
            {isPending ? (
              <span className="cookieTrayAddLabel">Adding</span>
            ) : phase !== 'picking' ? (
              <span className="cookieTrayAddLabel">
                <Check aria-hidden="true" size={18} strokeWidth={3} />
                In your cart
              </span>
            ) : isFull ? (
              <>
                <span className="cookieTrayAddLabel">
                  <ShoppingBag aria-hidden="true" size={18} strokeWidth={2.6} />
                  {addLabel}
                </span>
                {typeof priceInUSD === 'number' ? <Price amount={priceInUSD} as="span" /> : null}
              </>
            ) : (
              <span className="cookieTrayAddLabel">Pick {remaining} more</span>
            )}
          </button>
          <button
            className="cookieTrayInfo"
            disabled={total === 0 || phase === 'leaving'}
            onClick={onClearBox}
            type="button"
          >
            Clear
          </button>
        </div>
      </div>
    </div>
  )
}
