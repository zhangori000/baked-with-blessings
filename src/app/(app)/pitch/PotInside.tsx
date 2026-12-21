import { X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'

import { useOverlayDismiss } from '@/components/ImageLightbox/useOverlayDismiss'
import { countGifts, formatCents } from '@/features/giving-pots/describe'
import type { Pot, PotBalance } from '@/features/giving-pots/ledger'
import { potLevel } from '@/features/giving-pots/levels'

import { GiftPile, MoneyPile } from './pots/InsideArt'
import { MuseumPot } from './pots/MuseumPot'

/** One thing a pot holds: its money, or one kind of gift. */
type Thing = { count: number; id: string; kind: null | string }

type Row = Thing & { leaving: boolean }

const thingsIn = (balance: PotBalance): Thing[] => [
  ...(balance.cents > 0 ? [{ count: balance.cents, id: 'money', kind: null }] : []),
  ...balance.giftsByKind
    .filter((gift) => gift.count > 0)
    .map((gift) => ({ count: gift.count, id: `gift-${gift.kind}`, kind: gift.kind })),
]

/** How long something that was just used is still shown, lifting out of the pot. */
const leaveFor = 620

/** How long the pot takes to swing apart and show everything it holds, in milliseconds. */
const openFor = 1650

/**
 * What is drawn between the pot's halves. Something that has just been used
 * stays in its place for a moment, marked as leaving, so it is seen to go.
 */
const useRows = (things: Thing[]): Row[] => {
  const [rows, setRows] = useState<Row[]>(() =>
    things.map((thing) => ({ ...thing, leaving: false })),
  )
  const signature = things.map((thing) => `${thing.id}:${thing.count}`).join(' ')
  const [seen, setSeen] = useState(signature)

  if (signature !== seen) {
    setSeen(signature)
    const now = new Map(things.map((thing) => [thing.id, thing]))
    const kept = rows
      .filter((row) => !row.leaving)
      .map((row) => {
        const thing = now.get(row.id)
        return thing ? { ...thing, leaving: false } : { ...row, leaving: true }
      })
    const added = things
      .filter((thing) => !rows.some((row) => row.id === thing.id && !row.leaving))
      .map((thing) => ({ ...thing, leaving: false }))
    setRows([...kept, ...added])
  }

  const leaving = rows.some((row) => row.leaving)
  useEffect(() => {
    if (!leaving) return
    const timer = window.setTimeout(
      () => setRows((current) => current.filter((row) => !row.leaving)),
      leaveFor,
    )
    return () => window.clearTimeout(timer)
  }, [leaving])

  return rows
}

type PotSplitProps = {
  balance: PotBalance
  pot: Pot
}

/**
 * A pot pulled apart to show what it holds: its two halves, and between them
 * its money and each kind of gift, with how many and what they are. Something
 * that is used while it is shown lifts out and is gone.
 */
export function PotSplit({ balance, pot }: PotSplitProps) {
  const level = potLevel(balance.lifetimeCents).level
  const rows = useRows(thingsIn(balance))

  // Once the pot is open, anything new in it turns up at once: only the first
  // things wait for the halves to part.
  const [opened, setOpened] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setOpened(true), openFor)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <div className="potOpen" data-opened={opened ? 'true' : 'false'}>
      <span className="potOpenHalf" data-side="left">
        <MuseumPot cause={pot.id} cents={0} half="left" level={level} />
      </span>
      <ul aria-live="polite" className="potThings">
        {rows.map((row, index) => (
          <li
            className="potThing"
            data-leaving={row.leaving ? 'true' : 'false'}
            key={row.id}
            style={{ '--at': index } as React.CSSProperties}
          >
            {row.kind === null ? (
              <MoneyPile cents={row.count} />
            ) : (
              <GiftPile count={row.count} kind={row.kind} />
            )}
            {/* The count is redrawn when it changes, so a new amount is seen to land. */}
            <strong className="potThingCount" key={row.count}>
              {row.kind === null
                ? formatCents(row.count)
                : countGifts([{ count: row.count, kind: row.kind }])}
            </strong>
            <span className="potThingNote">
              {row.kind === null ? 'waiting to be used' : 'to give away'}
            </span>
          </li>
        ))}
        {rows.length === 0 ? (
          <li className="potThing potThing--none">
            <strong className="potThingCount">Empty</strong>
            <span className="potThingNote">until the next order</span>
          </li>
        ) : null}
      </ul>
      <span className="potOpenHalf" data-side="right">
        <MuseumPot cause={pot.id} cents={0} half="right" level={level} />
      </span>
    </div>
  )
}

type PotInsideProps = {
  balance: PotBalance
  onClose: () => void
  pot: Pot
}

/** The pop-up that opens when a pot is pressed: the pot, pulled apart to show what it holds. */
export function PotInside({ balance, onClose, pot }: PotInsideProps) {
  const titleId = useId()
  const close = useRef<HTMLButtonElement>(null)
  useOverlayDismiss({ focusRef: close, isOpen: true, onClose })

  return (
    <div
      aria-labelledby={titleId}
      aria-modal="true"
      className="pitchPop"
      onClick={onClose}
      role="dialog"
    >
      <div className="pitchPopCard" onClick={(event) => event.stopPropagation()}>
        <header className="pitchPopHead">
          <h2 className="pitchPopTitle" id={titleId}>
            Inside the {pot.shortName} pot
          </h2>
          <button
            aria-label="Close"
            className="pitchRound"
            onClick={onClose}
            ref={close}
            type="button"
          >
            <X aria-hidden="true" />
          </button>
        </header>
        <PotSplit balance={balance} pot={pot} />
      </div>
    </div>
  )
}
