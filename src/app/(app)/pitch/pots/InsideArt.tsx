import { giftFoot, GiftShape } from './GiftArt'
import { coinEdge, gold, goldLight, green, shadow, tin } from './palette'

/**
 * The pictures of what a pot holds, shown when it is pulled apart: its money
 * as notes and stacked coins, and each kind of gift as itself.
 *
 * Both stand on the ground at y 9, the bottom edge of their picture, so they
 * line up side by side. A gift's picture is cropped closer than the money's,
 * so one cookie is not dwarfed by a heap of coins.
 */
const groundY = 9
const coinThick = 2.7
const perStack = 4
const mostCoins = perStack * 3

/** A pot shows one coin for about every $2.50 in it, up to three full stacks. */
const coinsFor = (cents: number) => Math.min(mostCoins, Math.max(1, Math.ceil(cents / 250)))

/** A note joins the coins at $5, and a second one at $15. */
const notesFor = (cents: number) => (cents >= 1500 ? 2 : cents >= 500 ? 1 : 0)

const stackX = [[0], [-7, 7], [-13.6, 0, 13.6]]

/** Where each note lies behind the coins: one in the middle, or two leaning out to either side. */
const noteTilts: [number, number, number][][] = [
  [],
  [[0, -8.4, -6]],
  [
    [-7.5, -8, -13],
    [6.5, -8.6, 9],
  ],
]

/** Half the width of what is drawn, so the picture is cropped close and its middle is the pile's middle. */
const halfWidth = (stacks: number, notes: number) =>
  Math.max([7.4, 14.4, 21][stacks - 1] ?? 21, [0, 12.4, 20.2][notes] ?? 20.2) + 1

/** The pot's money. How much there is to see grows with the amount; the label beside it says exactly. */
export function MoneyPile({ cents }: { cents: number }) {
  const coins = coinsFor(cents)
  const notes = notesFor(cents)
  const stacks = Math.ceil(coins / perStack)
  const half = halfWidth(stacks, notes)

  return (
    <svg
      aria-hidden="true"
      className="potThingArt"
      focusable="false"
      style={{ aspectRatio: `${half * 2} / 28` }}
      viewBox={`${-half} -19 ${half * 2} 28`}
    >
      <ellipse cy={groundY - 0.4} fill={shadow} opacity="0.14" rx={stacks * 6.6 + 3} ry="1.7" />
      {(noteTilts[notes] ?? []).map(([x, y, turn], index) => (
        <g key={turn} transform={`translate(${x} ${y}) rotate(${turn})`}>
          <g className="potNote" style={{ '--i': index } as React.CSSProperties}>
            <rect fill={green} height="12.4" rx="1.6" width="22" x="-11" y="-6.2" />
            <rect
              fill="none"
              height="8.8"
              opacity="0.7"
              rx="0.8"
              stroke={tin}
              strokeWidth="0.8"
              width="18.4"
              x="-9.2"
              y="-4.4"
            />
            <circle fill={tin} opacity="0.85" r="2.7" />
          </g>
        </g>
      ))}
      {Array.from({ length: coins }, (_, index) => {
        const x = stackX[stacks - 1]?.[Math.floor(index / perStack)] ?? 0
        const y = groundY - 3.4 - (index % perStack) * coinThick

        return (
          <g key={index} transform={`translate(${x} ${y})`}>
            <g className="potCoinDrop" style={{ '--i': index } as React.CSSProperties}>
              <path d="M-6.4 0 V1.9 A6.4 2.6 0 0 0 6.4 1.9 V0 Z" fill={coinEdge} />
              <ellipse fill={gold} rx="6.4" ry="2.6" />
              <ellipse fill={goldLight} rx="4.1" ry="1.5" />
            </g>
          </g>
        )
      })}
    </svg>
  )
}

const giftsDrawn = 3
const giftStep = 11.5

/** One kind of gift, drawn as many times as there are of it, up to three. */
export function GiftPile({ count, kind }: { count: number; kind: string }) {
  const drawn = Math.min(giftsDrawn, Math.max(1, count))
  const width = 22 + (drawn - 1) * giftStep

  return (
    <svg
      aria-hidden="true"
      className="potThingArt"
      focusable="false"
      style={{ aspectRatio: `${width} / 21` }}
      viewBox={`-11 -12 ${width} 21`}
    >
      <ellipse
        cx={((drawn - 1) * giftStep) / 2}
        cy={groundY - 0.4}
        fill={shadow}
        opacity="0.14"
        rx={8 + (drawn - 1) * 5.4}
        ry="1.7"
      />
      {/* The last one is drawn first, so each one overlaps the one behind it. */}
      {Array.from({ length: drawn }, (_, index) => drawn - 1 - index).map((spot) => (
        <g key={spot} transform={`translate(${spot * giftStep} ${groundY - giftFoot(kind)})`}>
          <g className="potGiftPop" style={{ '--i': spot } as React.CSSProperties}>
            <GiftShape kind={kind} />
          </g>
        </g>
      ))}
    </svg>
  )
}
