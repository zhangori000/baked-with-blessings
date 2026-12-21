import { isGiftKind, type GiftKind } from '@/features/giving-pots/giftKinds'

import { brown, clay, clayDark, crumb, crust, ginger, gingerDark, heart, ink, tin } from './palette'

/**
 * A picture for each kind of gift, drawn like the pots: flat color, one soft
 * shade, no outline. Each one is drawn around 0,0 and fits a box 18 wide, so
 * any of them can stand in the same spot beside a pot.
 *
 * A kind with no picture here is drawn as a bakery bag.
 */

function Cookie() {
  return (
    <>
      <circle fill={ginger} r="8.2" />
      <path d="M4.4 -6.9 A8.2 8.2 0 0 1 -1.6 8 A9.4 9.4 0 0 0 4.4 -6.9 Z" fill={gingerDark} />
      <circle cx="-3.2" cy="-2.6" fill={brown} r="1.4" />
      <circle cx="1.6" cy="-4.2" fill={brown} r="1.1" />
      <circle cx="-1" cy="2.6" fill={brown} r="1.5" />
      <circle cx="3.6" cy="0.8" fill={brown} r="1.1" />
      <circle cx="-4.6" cy="2.2" fill={brown} r="0.9" />
    </>
  )
}

/** A paper cup with a lid and a sleeve, the way coffee is carried out of a shop. */
function Coffee() {
  return (
    <>
      <path d="M-5.6 -4.6 H5.6 L4.3 7.8 Q4.2 8.8 3.2 8.8 H-3.2 Q-4.2 8.8 -4.3 7.8 Z" fill={tin} />
      <path d="M-5.2 -0.8 H5.2 L4.62 4.8 H-4.62 Z" fill={ginger} />
      <circle cx="-0.6" cy="2" fill={tin} r="1.5" />
      <path d="M1.8 -4.6 H5.6 L4.3 7.8 Q4.2 8.8 3.2 8.8 H1.2 Z" fill={ink} opacity="0.13" />
      <path d="M-4.4 -6.6 L-3.8 -8.6 H3.8 L4.4 -6.6 Z" fill={brown} />
      <rect fill={brown} height="2.7" rx="1.1" width="13.2" x="-6.6" y="-6.9" />
      <rect fill={ink} height="0.9" opacity="0.2" width="11.2" x="-5.6" y="-4.6" />
    </>
  )
}

/** A round loaf, scored three times across the top. */
function Bread() {
  return (
    <>
      <path
        d="M-9 1.4 C-9 -4.8 -4.8 -7 0 -7 C4.8 -7 9 -4.8 9 1.4 C9 5.2 6.6 6.4 0 6.4 C-6.6 6.4 -9 5.2 -9 1.4 Z"
        fill={crust}
      />
      <path
        d="M9 1.4 C9 5.2 6.6 6.4 0 6.4 C-6.6 6.4 -9 5.2 -9 1.4 C-7.4 3.8 -3.4 4.5 0 4.5 C3.4 4.5 7.4 3.8 9 1.4 Z"
        fill={gingerDark}
      />
      <path
        d="M-5.1 -2.7 L-3.3 1.1 M-0.9 -3.7 L0.9 0.3 M3.3 -2.9 L5.1 0.9"
        fill="none"
        stroke={crumb}
        strokeLinecap="round"
        strokeWidth="1.6"
      />
    </>
  )
}

/** A folded paper bag, for anything that has no picture of its own yet. */
function Bag() {
  return (
    <>
      <path d="M-6 -5.4 H6 L7 8.8 H-7 Z" fill={clay} />
      <path d="M2.4 -5.4 H6 L7 8.8 H3.2 Z" fill={ink} opacity="0.1" />
      <path
        d="M-6 -5.4 H6 L5.4 -8.4 L3.6 -6.9 L1.8 -8.4 L0 -6.9 L-1.8 -8.4 L-3.6 -6.9 L-5.4 -8.4 Z"
        fill={clayDark}
      />
      <path
        d="M0 4.6 C-3.6 2 -2.8 -1.1 -1 -1.1 C-0.3 -1.1 0 -0.6 0 -0.2 C0 -0.6 0.3 -1.1 1 -1.1 C2.8 -1.1 3.6 2 0 4.6 Z"
        fill={heart}
      />
    </>
  )
}

const shapes: Record<GiftKind, () => React.JSX.Element> = {
  bread: Bread,
  coffee: Coffee,
  cookie: Cookie,
}

/** How far below 0,0 each picture reaches, so it can be stood on the ground. */
const feet: Record<GiftKind, number> = { bread: 6.4, coffee: 8.8, cookie: 8.2 }

export const giftFoot = (kind: string): number => (isGiftKind(kind) ? feet[kind] : 8.8)

/** One gift's picture, to place inside another drawing. */
export function GiftShape({ kind }: { kind: string }) {
  const Shape = isGiftKind(kind) ? shapes[kind] : Bag

  return <Shape />
}

type GiftIconProps = { className?: string; kind: string }

/** One gift's picture on its own, for a line of text or a button. */
export function GiftIcon({ className, kind }: GiftIconProps) {
  return (
    <svg
      aria-hidden="true"
      className={className ? `giftIcon ${className}` : 'giftIcon'}
      data-kind={kind}
      focusable="false"
      viewBox="-10 -10 20 20"
    >
      <GiftShape kind={kind} />
    </svg>
  )
}
