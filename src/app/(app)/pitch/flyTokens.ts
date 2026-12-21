/**
 * Throws an order's share into its pots, so it is plain where the money went.
 * Coins leave the words that name the share, turn over in the air on roads of
 * their own, and drop into a pot's mouth one after another. When the share is
 * split between pots, the coins take turns between them, so every pot is seen
 * to get its part. A gift goes the same way as its own picture. Everything is
 * placed on the page, not on the screen, so it still lands in the pot when the
 * page scrolls under it. Purely for show: the numbers on the page change
 * whether or not this runs.
 */

/** One pot an order's share goes into. */
export type DropTarget = {
  /** How many coins go into this pot. A picture flies alone. */
  coins: number
  /** What went in, in words: "+25¢". It comes up out of the pot's mouth once its last coin is in. */
  label?: string
  /** The pot's drawing. Coins aim at the part marked `data-pot-mouth`, or the whole drawing. */
  pot: Element | null
}

type DropOptions = {
  /** Stretches every time below: Play runs slower than a person's own press. */
  pace?: number
  /**
   * A picture already on the page to throw in place of coins: the photo or
   * drawing of what was bought. One copy of it flies to each pot.
   */
  picture?: Element | null
}

export type Drop = {
  /** Milliseconds until the first coin is in a pot. */
  firstIn: number
  /** Milliseconds from the first coin going in to the last. */
  spread: number
}

/**
 * Milliseconds at a pace of 1: the wait before the first coin leaves, a coin's
 * time in the air, its time sinking into the mouth, the gap between two coins,
 * how long the pot dips when a coin goes in, and how long the words over the
 * mouth stay up.
 */
const lead = 160
const air = 820
const sink = 130
const gap = 105
const dip = 240
const said = 1700

/** Milliseconds from the press to the first coin going into a pot, at a pace of 1. */
export const dropTime = lead + air

/** How many points of its curve a coin's road is drawn through. */
const steps = 14

/** Everything above a coin's lower edge, and nothing below it. */
const aboveTheRim = 'polygon(-100% -100%, 200% -100%, 200% 100%, -100% 100%)'

type Point = { x: number; y: number }

/** The point `part` of the way along the curve from `from` to `to` that bends toward `bend`. */
const along = (from: Point, bend: Point, to: Point, part: number): Point => {
  const rest = 1 - part
  return {
    x: rest * rest * from.x + 2 * rest * part * bend.x + part * part * to.x,
    y: rest * rest * from.y + 2 * rest * part * bend.y + part * part * to.y,
  }
}

/**
 * One coin for each 10¢ a pot gets, so a bigger part is a longer stream. A
 * pot gets at least 3, or 2 when the share is split, so a small part is still
 * seen to go in.
 */
export const coinsFor = (cents: number, pots = 1): number =>
  Math.min(8, Math.max(pots > 1 ? 2 : 3, Math.round(cents / 10)))

type Aim = {
  /** The pot's drawing, which dips under each coin. */
  art: null | SVGSVGElement
  coins: number
  label?: string
  /** The turn of this pot's last coin. */
  last: number
  mouth: DOMRect
  /** The middle of the mouth, measured from the layer's corner. */
  rim: Point
  /** How many coins have been thrown at it so far. */
  thrown: number
}

export const dropIntoPots = (
  layer: HTMLElement | null,
  from: Element | null,
  targets: DropTarget[],
  { pace = 1, picture }: DropOptions = {},
): Drop | null => {
  if (!layer || !from || typeof window === 'undefined') return null
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null

  // Places are measured from the layer's own corner, so they hold while the page scrolls.
  const base = layer.getBoundingClientRect()
  const source = from.getBoundingClientRect()
  const start = {
    x: source.left + source.width / 2 - base.left,
    y: source.top + source.height / 2 - base.top,
  }

  const aims: Aim[] = targets.flatMap((target) => {
    if (!target.pot) return []
    const mouth = (
      target.pot.querySelector('[data-pot-mouth]') ?? target.pot
    ).getBoundingClientRect()
    return [
      {
        art: target.pot.querySelector('svg'),
        coins: picture ? 1 : Math.max(1, target.coins),
        label: target.label,
        last: 0,
        mouth,
        rim: {
          x: mouth.left + mouth.width / 2 - base.left,
          y: mouth.top + mouth.height / 2 - base.top,
        },
        thrown: 0,
      },
    ]
  })
  if (aims.length === 0) return null

  // The coins take turns between the pots: one for the first, one for the next, and round again.
  const turns: Aim[] = []
  const most = Math.max(...aims.map((aim) => aim.coins))
  for (let round = 0; round < most; round += 1) {
    for (const aim of aims) if (round < aim.coins) turns.push(aim)
  }

  // The words that name the share are marked in gold while their coins leave.
  if (!picture) from.setAttribute('data-leaving', 'true')

  turns.forEach((aim, turn) => {
    const index = aim.thrown
    aim.thrown += 1
    aim.last = turn

    const token = document.createElement('span')
    const inner = document.createElement('span')
    token.className = picture ? 'pitchDrop pitchDrop--gift' : 'pitchDrop'
    inner.className = picture ? 'pitchTokenGift' : 'pitchTokenCoin'
    if (picture) {
      const copy = picture.cloneNode(true) as Element
      copy.removeAttribute('class')
      copy.removeAttribute('style')
      inner.append(copy)
    }
    token.append(inner)
    layer.append(token)

    const size = token.getBoundingClientRect().height
    const leaves = (lead + turn * gap) * pace
    const flight = air * pace
    const goesIn = leaves + flight
    const { mouth, rim } = aim
    const far = Math.hypot(rim.x - start.x, rim.y - start.y)

    // No two coins take the same road: each leaves a little to one side and climbs to its own height.
    const side = index % 2 === 0 ? 1 : -1
    const own = (index * 0.618) % 1
    const off = { x: start.x + side * (3 + own * 9), y: start.y }
    // A coin stops with its lower edge on the line of the mouth, then sinks below that line.
    const room = Math.max(0, mouth.width / 2 - size / 2)
    const on = { x: rim.x + side * own * room * 0.6, y: rim.y - size / 2 }
    // It tops out this far above the mouth, then falls almost straight in. A coin
    // thrown from far below has to be aimed well above that to get there.
    const crest = Math.min(96, Math.max(60, far * 0.1)) * (0.78 + own * 0.5)
    const below = Math.max(0, off.y - on.y)
    const bend = {
      x: on.x + (off.x - on.x) * (0.1 + own * 0.12),
      y: on.y - (crest + Math.sqrt(crest * crest + crest * below)),
    }

    token.animate(
      Array.from({ length: steps + 1 }, (_, step) => {
        const spot = along(off, bend, on, step / steps)
        return { transform: `translate(${spot.x}px, ${spot.y}px)` }
      }),
      { delay: leaves, duration: flight, easing: 'linear', fill: 'both' },
    )
    // Below the mouth's line nothing shows, so the coin is seen to go in behind the rim.
    token.animate([{ clipPath: aboveTheRim }, { clipPath: aboveTheRim }], {
      delay: goesIn,
      duration: sink * pace,
      fill: 'forwards',
    })

    // The coin pops out, then turns over as it flies: thin and dark edge on, wide and bright face on.
    const frames: Keyframe[] = [
      { offset: 0, opacity: 0, transform: 'scale(0.2)' },
      { easing: 'ease-in-out', offset: 0.07, opacity: 1, transform: 'scale(1.15)' },
    ]
    const flips = picture ? 2 : (3 + (index % 2)) * 2
    for (let beat = 1; beat <= flips; beat += 1) {
      const part = 0.07 + (0.93 * beat) / flips
      const edgeOn = !picture && beat % 2 === 1
      // It is nearest the room at the top of its road, so it is drawn a little larger there.
      const near = 1 + (picture ? 0.35 : 0.28) * Math.sin(Math.PI * part)
      frames.push({
        easing: 'ease-in-out',
        filter: `brightness(${edgeOn ? 0.78 : 1.06})`,
        offset: part,
        opacity: 1,
        transform: `scale(${near}) scaleX(${edgeOn ? 0.14 : 1})`,
      })
    }
    inner.animate(frames, { delay: leaves, duration: flight, fill: 'both' })
    const sinking = inner.animate(
      [{ transform: 'translateY(0)' }, { transform: 'translateY(118%)' }],
      { delay: goesIn, duration: sink * pace, easing: 'ease-in', fill: 'forwards' },
    )
    sinking.finished.then(
      () => token.remove(),
      () => token.remove(),
    )

    // The pot gives a little under each coin.
    aim.art?.animate(
      [
        { transform: 'translateY(0) scale(1)' },
        { offset: 0.35, transform: 'translateY(2px) scale(1.04, 0.955)' },
        { transform: 'translateY(0) scale(1)' },
      ],
      { delay: goesIn, duration: dip * pace, easing: 'ease-out' },
    )
  })

  // Once a pot's last coin is in, what went into it is said in words over its mouth, and stays to be read.
  for (const aim of aims) {
    if (!aim.label) continue
    const plus = document.createElement('span')
    plus.className = 'pitchDropPlus'
    plus.textContent = aim.label
    layer.append(plus)

    // Beside the edge of a phone the words move in, so that none of them are cut off.
    const half = plus.getBoundingClientRect().width / 2 + 6
    const across = Math.min(Math.max(aim.rim.x, half), Math.max(half, base.width - half))
    const at = `translate(${across}px, ${aim.mouth.top - base.top}px) translate(-50%, -100%)`
    const shown = plus.animate(
      [
        { offset: 0, opacity: 0, transform: `${at} translateY(60%) scale(0.6)` },
        { offset: 0.12, opacity: 1, transform: `${at} translateY(-25%) scale(1.12)` },
        { offset: 0.2, opacity: 1, transform: `${at} translateY(-25%) scale(1)` },
        { offset: 0.82, opacity: 1, transform: `${at} translateY(-45%) scale(1)` },
        { offset: 1, opacity: 0, transform: `${at} translateY(-110%) scale(1)` },
      ],
      {
        delay: (dropTime + aim.last * gap + sink) * pace,
        duration: said * pace,
        easing: 'ease-out',
        fill: 'both',
      },
    )
    shown.finished.then(
      () => plus.remove(),
      () => plus.remove(),
    )
  }

  return { firstIn: dropTime * pace, spread: (turns.length - 1) * gap * pace }
}

/**
 * On a phone a slide is taller than the screen. When part of what is about to
 * change is out of sight, this scrolls it into view and gives the milliseconds
 * to wait for the scroll before anything moves. Each thing counts down to its
 * part marked `data-seen-to`, if it has one: a pot's tile down to its amount,
 * not the level bar under it.
 *
 * Several things are brought up together, the highest at the top with its
 * usual room above it. If they only fit with less room, they get less. If they
 * do not fit at all, as with two pots three rows apart, the lowest is shown:
 * it is nearest the order, so every coin is seen to rise, and those for a
 * higher pot fly on up out of sight.
 */
export const bringIntoView = (target: Element | null | (Element | null)[]): number => {
  if (typeof window === 'undefined') return 0
  const shown = (Array.isArray(target) ? target : [target]).flatMap((item) => {
    if (!item) return []
    const end = item.querySelector('[data-seen-to]') ?? item
    return [
      { bottom: end.getBoundingClientRect().bottom, item, top: item.getBoundingClientRect().top },
    ]
  })
  if (shown.length === 0) return 0

  const top = Math.min(...shown.map((thing) => thing.top))
  const bottom = Math.max(...shown.map((thing) => thing.bottom))
  const highest = shown.find((thing) => thing.top === top) ?? shown[0]
  const lowest = shown.reduce((low, thing) => (thing.top > low.top ? thing : low), shown[0])
  if (!highest || !lowest) return 0

  // The slide controls stay stuck to the top of the screen and cover what is under them.
  // The usual room is more than that, so coins have air to fall through. The least
  // room clears the controls and the words that come up over a pot.
  const covered = Number.parseFloat(getComputedStyle(highest.item).scrollMarginTop) || 0
  const least = covered * 0.55
  if (top >= covered && bottom <= window.innerHeight) return 0

  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const behavior = still ? 'auto' : 'smooth'
  const tall = bottom - top
  if (tall <= window.innerHeight - covered) {
    highest.item.scrollIntoView({ behavior, block: 'start' })
  } else if (tall <= window.innerHeight - least) {
    // Whatever room is left is shared above and below.
    const spare = window.innerHeight - least - tall
    window.scrollBy({ behavior, top: top - least - spare / 2 })
  } else {
    lowest.item.scrollIntoView({ behavior, block: 'start' })
  }
  return still ? 0 : 520
}
