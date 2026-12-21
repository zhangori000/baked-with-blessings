import { Image as ImageIcon, Plus, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { countCustomers, countGifts, formatCents } from '@/features/giving-pots/describe'
import type { Pot, PotBalance } from '@/features/giving-pots/ledger'
import { potLevel } from '@/features/giving-pots/levels'
import { cn } from '@/utilities/cn'

import { initialsOf, maxPhotos } from './pitchState'
import { PotPour, type Take } from './PotPour'
import { MuseumPot } from './pots/MuseumPot'

const avatarTones = 4

/** The same person always gets the same tint, so they can be followed across slides. */
const toneOf = (id: string) =>
  [...id].reduce((total, letter) => total + letter.charCodeAt(0), 0) % avatarTones

type AvatarProps = { id: string; name: string; size?: 'lg' | 'md' | 'sm' }

export function Avatar({ id, name, size = 'md' }: AvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={cn('pitchAvatar', `pitchAvatar--${size}`)}
      data-tone={toneOf(id)}
    >
      {initialsOf(name)}
    </span>
  )
}

type PhotoSlotsProps = {
  className?: string
  count: number
  /** With these, the volunteer can add and take away photos. */
  onAdd?: () => void
  onRemove?: () => void
  size?: 'lg' | 'sm'
}

/**
 * Where the team's photos will go. No photo is uploaded on the pitch page, so
 * each one is drawn as an empty frame that says so.
 */
export function PhotoSlots({ className, count, onAdd, onRemove, size = 'lg' }: PhotoSlotsProps) {
  if (count === 0 && !onAdd) return null

  return (
    <div className={cn('pitchPhotos', `pitchPhotos--${size}`, className)} data-count={count}>
      {Array.from({ length: count }, (_, index) => (
        <div className="pitchPhoto" key={index}>
          <ImageIcon aria-hidden="true" className="pitchPhotoIcon" />
          <span className="pitchPhotoText">
            {count === 1 ? 'A photo goes here' : `Photo ${index + 1} goes here`}
          </span>
          {onRemove && index === count - 1 ? (
            <button
              aria-label={`Take away photo ${index + 1}`}
              className="pitchPhotoRemove"
              onClick={onRemove}
              type="button"
            >
              <X aria-hidden="true" />
            </button>
          ) : null}
        </div>
      ))}
      {onAdd && count < maxPhotos ? (
        <button className="pitchPhoto pitchPhoto--add" onClick={onAdd} type="button">
          <Plus aria-hidden="true" className="pitchPhotoIcon" />
          <span className="pitchPhotoText">Add a photo</span>
        </button>
      ) : null}
    </div>
  )
}

/** Counts the times `value` has changed since it was first drawn, so a change can be marked. */
const useChanges = (value: number) => {
  const [seen, setSeen] = useState(value)
  const [count, setCount] = useState(0)
  if (value !== seen) {
    setSeen(value)
    setCount(count + 1)
  }
  return count
}

/** A number that runs up to a higher value so it is seen to grow, and jumps to a lower one. */
const useRunUp = (value: number, duration: number): number => {
  const [shown, setShown] = useState(value)
  const at = useRef(value)

  useEffect(() => {
    const from = at.current
    if (from === value) return

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const jump = still || value < from
    const began = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const part = jump ? 1 : Math.min(1, Math.max(0, (now - began) / duration))
      const next = Math.round(from + (value - from) * part)
      at.current = next
      setShown(next)
      if (part < 1) frame = window.requestAnimationFrame(tick)
    }
    frame = window.requestAnimationFrame(tick)

    return () => window.cancelAnimationFrame(frame)
  }, [duration, value])

  return shown
}

type PotTileProps = {
  balance: PotBalance
  chosen?: boolean
  /** Pressing the pot opens it, to show what is inside. */
  onOpen: (potId: string) => void
  /** False where the pot opens where it stands, not in a pop-up over the page. */
  popup?: boolean
  pot: Pot
  /** False where the level is beside the point, as on the volunteer's page. */
  showLevel?: boolean
  size?: 'lg' | 'md'
  /** Set while a post takes from this pot: the pot pours what the post uses out beside it. */
  take?: null | Take
}

const burst = [0, 45, 90, 135, 180, 225, 270, 315]

/**
 * One cause's pot: what is in it right now, and its level. The pot is drawn
 * whole, so its painting shows. Pressing it opens it.
 *
 * A pot levels up on everything it has ever been given, so it never drops a
 * level when its team uses it. Give each pot its own `key`, so switching pots
 * is not mistaken for one pot levelling up.
 */
export function PotTile({
  balance,
  chosen = false,
  onOpen,
  popup = true,
  pot,
  showLevel = true,
  size = 'md',
  take = null,
}: PotTileProps) {
  const stage = useRef<HTMLButtonElement>(null)
  const before = useRef(balance.cents + balance.gifts)
  const level = potLevel(balance.lifetimeCents)
  // A number that has just changed is marked in gold for a moment.
  const moneyChanges = useChanges(balance.cents)
  const giftChanges = useChanges(balance.gifts)
  // The amount runs up while an order's coins drop in, one after another.
  const cents = useRunUp(balance.cents, 560)

  // The level this tile last drew, so a higher one can be celebrated once.
  const [drawn, setDrawn] = useState(level.level)
  const [reached, setReached] = useState<null | number>(null)
  if (level.level !== drawn) {
    setDrawn(level.level)
    setReached(level.level > drawn ? level.level : null)
  }

  // The pot gives a small bounce when something lands in it or is taken out.
  useEffect(() => {
    const now = balance.cents + balance.gifts
    const grew = now > before.current
    const changed = now !== before.current
    before.current = now

    if (!changed || !stage.current?.animate) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    stage.current.animate(
      [
        { transform: 'scale(1)' },
        { transform: grew ? 'scale(1.07, 0.95)' : 'scale(0.95, 1.05)' },
        { transform: 'scale(0.98, 1.02)' },
        { transform: 'scale(1)' },
      ],
      { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    )
  }, [balance.cents, balance.gifts])

  const percent = Math.round(level.progress * 100)

  if (take) {
    return (
      <article className={cn('pitchPot', `pitchPot--${size}`)} data-chosen="true">
        <PotPour level={level.level} pot={pot} take={take} />
      </article>
    )
  }

  return (
    <article
      className={cn('pitchPot', `pitchPot--${size}`)}
      data-chosen={chosen ? 'true' : 'false'}
      data-pot={pot.id}
    >
      <button
        aria-expanded={popup ? undefined : false}
        aria-haspopup={popup ? 'dialog' : undefined}
        aria-label={`Open the ${pot.shortName} pot to see what is inside`}
        className="pitchPotStage"
        data-pot-art={pot.id}
        onClick={() => onOpen(pot.id)}
        ref={stage}
        type="button"
      >
        <MuseumPot cause={pot.id} cents={balance.cents} level={level.level} />
        {reached ? (
          <span aria-hidden="true" className="pitchLevelUp" key={reached}>
            {burst.map((turn) => (
              <i key={turn} style={{ '--turn': `${turn}deg` } as React.CSSProperties} />
            ))}
          </span>
        ) : null}
      </button>
      <h3 className="pitchPotName">{pot.shortName}</h3>
      {/* When the page scrolls to show this pot, it shows it down to here. */}
      <p className="pitchPotAmount" data-seen-to="">
        <strong data-changed={moneyChanges > 0 ? 'true' : 'false'} key={moneyChanges}>
          {cents > 0 ? formatCents(cents) : 'Empty'}
        </strong>
        <span>{cents > 0 ? 'in the pot now' : 'until the next order'}</span>
      </p>
      {/* Always a line, so the level bars of pots side by side line up. */}
      <p
        className="pitchPotGifts"
        data-changed={giftChanges > 0 ? 'true' : 'false'}
        key={giftChanges}
      >
        {balance.gifts > 0 ? `+ ${countGifts(balance.giftsByKind)} to give away` : ''}
      </p>

      {showLevel ? (
        <div className="pitchLevel">
          <p className="pitchLevelRow">
            <span
              className="pitchLevelName"
              data-new={reached ? 'true' : 'false'}
              key={reached ?? 0}
            >
              Level {level.level}
            </span>
            <span className="pitchLevelGo">
              {level.nextGoal === null
                ? 'Top level'
                : `${formatCents(level.toGo)} to level ${level.level + 1}`}
            </span>
          </p>
          <div
            aria-label={
              level.nextGoal === null
                ? `${pot.shortName} is at the top level`
                : `${pot.shortName}: ${percent}% of the way to level ${level.level + 1}`
            }
            aria-valuemax={100}
            aria-valuemin={0}
            aria-valuenow={percent}
            className="pitchLevelBar"
            role="progressbar"
          >
            <span
              className="pitchLevelFill"
              style={{ '--progress': level.progress } as React.CSSProperties}
            />
          </div>
          <p className="pitchLevelRow pitchLevelTotal">
            <span>{formatCents(balance.lifetimeCents)} all time</span>
            <span>from {countCustomers(balance.customersEver)}</span>
          </p>
        </div>
      ) : null}
      <span className="pitchSrOnly" role="status">
        {reached ? `${pot.shortName} reached level ${reached}.` : ''}
      </span>
    </article>
  )
}
