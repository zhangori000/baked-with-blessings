import { useEffect, useRef, useState } from 'react'

import { countGifts } from '@/features/giving-pots/describe'
import type { GiftCount, Pot } from '@/features/giving-pots/ledger'

import { GiftIcon } from './pots/GiftArt'
import { GiftPile, MoneyPile } from './pots/InsideArt'
import { MuseumPot } from './pots/MuseumPot'

/**
 * A post taking from a pot, as the volunteer's page shows it. The pot leans
 * over ('tip'), what the post uses pours out and stands beside the pot while
 * one number runs up and the other runs down ('pour'), and both are left
 * standing to be read ('rest').
 */
export type Take = {
  /** What the pot held when Post was pressed. */
  before: { cents: number; gifts: GiftCount[] }
  /** How many times slower than usual it runs. Play runs it slower, for a room. */
  pace: number
  phase: 'pour' | 'rest' | 'tip'
  potId: string
  /** What the post takes out. */
  used: { cents: number; gifts: GiftCount[] }
}

/** How long the pot takes to lean over, and to pour, in milliseconds at the usual pace. */
export const tipFor = 750
export const pourFor = 1900

/** How long one coin is in the air between the pot and the ground beside it. */
const flyFor = 620

/** One coin is poured for about every $1.50, so a bigger post is seen to pour more. */
const coinsFor = (cents: number) =>
  cents > 0 ? Math.min(12, Math.max(4, Math.round(cents / 150))) : 0

/** A running number is always written in dollars, so it does not change shape as it runs. */
const dollars = (cents: number) => `$${(cents / 100).toFixed(2)}`

/** At most this many of a post's gifts are drawn leaving the pot. */
const giftsFlown = 3

const giftsLeft = (before: GiftCount[], used: GiftCount[]): GiftCount[] =>
  before
    .map((gift) => ({
      ...gift,
      count: gift.count - (used.find((given) => given.kind === gift.kind)?.count ?? 0),
    }))
    .filter((gift) => gift.count > 0)

/** A number that runs to `target` instead of jumping, so it is seen to change. */
const useRunTo = (target: number, duration: number, delay: number): number => {
  const [shown, setShown] = useState(target)
  const at = useRef(target)

  useEffect(() => {
    const from = at.current
    if (from === target) return

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const began = performance.now() + delay
    let frame = 0
    const tick = (now: number) => {
      const part = still || duration <= 0 ? 1 : Math.min(1, Math.max(0, (now - began) / duration))
      const value = Math.round(from + (target - from) * part)
      at.current = value
      setShown(value)
      if (part < 1) frame = window.requestAnimationFrame(tick)
    }
    frame = window.requestAnimationFrame(tick)

    return () => window.cancelAnimationFrame(frame)
  }, [delay, duration, target])

  return shown
}

/** True once the first thing poured has had time to land. */
function useLanded(pouring: boolean, delay: number) {
  const [landed, setLanded] = useState(false)

  useEffect(() => {
    if (!pouring) return
    const timer = window.setTimeout(() => setLanded(true), delay)

    return () => window.clearTimeout(timer)
  }, [delay, pouring])

  return landed
}

type PotPourProps = {
  level: number
  pot: Pot
  take: Take
}

/**
 * The pot and, beside it, what one post takes out of it. Each side has its own
 * name and its own number under it, so the room can read how much left the pot
 * and how much is still in it without being told.
 */
export function PotPour({ level, pot, take }: PotPourProps) {
  const { before, pace, phase, used } = take
  const poured = phase === 'rest'

  // The number for what was taken out starts to run when the first coin lands.
  const out = useRunTo(
    phase === 'tip' ? 0 : used.cents,
    (pourFor - flyFor) * pace,
    flyFor * pace * 0.9,
  )
  const left = before.cents - out
  // The labels change when the first thing lands, so a still of the pour agrees with itself.
  const landed = useLanded(phase !== 'tip', flyFor * pace)
  const given = poured || landed
  const leftGifts = given ? giftsLeft(before.gifts, used.gifts) : before.gifts

  const coins = coinsFor(used.cents)
  const flown = used.gifts
    .flatMap((gift) => Array.from({ length: gift.count }, () => gift.kind))
    .slice(0, giftsFlown)
  const tokens = coins + flown.length
  const step = tokens > 1 ? (pourFor - flyFor) / (tokens - 1) : 0
  const things = (used.cents > 0 ? 1 : 0) + used.gifts.length
  const team = pot.team.toLowerCase()

  return (
    <div
      className="pitchPour"
      data-phase={phase}
      style={{ '--pour-pace': pace, '--pour-step': `${step}ms` } as React.CSSProperties}
    >
      <div className="pitchPourCol">
        <div className="pitchPotStage pitchPourPot" data-pot-art={pot.id}>
          <MuseumPot cause={pot.id} cents={left} level={level} />
        </div>
        <h3 className="pitchPotName">{pot.shortName}</h3>
        <p className="pitchPotAmount">
          <strong>{dollars(left)}</strong>
          <span>{phase === 'tip' ? 'in the pot' : 'left in the pot'}</span>
        </p>
        <p className="pitchPotGifts">
          {leftGifts.length > 0 ? `+ ${countGifts(leftGifts)} to give away` : ''}
        </p>
      </div>

      <div className="pitchPourCol pitchPourCol--out">
        {/* What the post took out stands on the ground beside the pot, in the middle of its side. */}
        <div className="pitchPourPile" data-things={things}>
          {phase === 'tip' ? null : (
            <>
              {used.cents > 0 ? <MoneyPile cents={used.cents} /> : null}
              {used.gifts.map((gift) => (
                <GiftPile count={gift.count} key={gift.kind} kind={gift.kind} />
              ))}
            </>
          )}
        </div>
        <h3 className="pitchPotName pitchPourName">
          {used.cents > 0 ? 'Taken out' : 'Handed out'}
        </h3>
        <p className="pitchPotAmount">
          <strong>{used.cents > 0 ? dollars(out) : given ? countGifts(used.gifts) : '0'}</strong>
          <span>{used.cents > 0 ? `used by the ${team}` : `by the ${team}`}</span>
        </p>
        <p className="pitchPotGifts">
          {used.cents > 0 && used.gifts.length > 0 && given
            ? `+ ${countGifts(used.gifts)} handed out`
            : ''}
        </p>
      </div>

      {/* What is in the air between the pot's mouth and the ground beside it. */}
      {phase === 'pour' ? (
        <span aria-hidden="true" className="pitchPourFlight">
          {Array.from({ length: tokens }, (_, index) => {
            const kind = index < coins ? null : flown[index - coins]

            return (
              <span
                className="pitchPourToken"
                key={index}
                style={
                  {
                    '--dx': `${((index * 37) % 5) - 2}`,
                    '--i': index,
                  } as React.CSSProperties
                }
              >
                {kind ? (
                  <GiftIcon className="pitchPourGift" kind={kind} />
                ) : (
                  <i className="pitchTokenCoin" />
                )}
              </span>
            )
          })}
        </span>
      ) : null}
    </div>
  )
}
