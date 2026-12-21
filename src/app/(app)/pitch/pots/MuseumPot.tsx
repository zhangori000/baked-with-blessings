/**
 * The giving pots, each drawn after a kind of pot that museums keep:
 * a Chinese blue-and-white jar, an Italian maiolica jar, a Greek prize
 * amphora, a pink Sèvres vase, an English jasper vase and a Korean celadon
 * bottle. See documentation/giving-pots/design-research.md for the museum
 * pieces they are drawn after.
 *
 * They are drawn the way the scenery creatures are: flat color, one soft shade,
 * no outline. The colors are the creatures' own (palette.ts).
 *
 * A pot is always drawn whole and solid, so its painting shows. To show what is
 * in it, it is drawn as two halves that are pulled apart (PotInside.tsx).
 */
import { useId } from 'react'

import {
  bluePale,
  blueWash,
  celadon,
  celadonDark,
  clay,
  clayDark,
  clayLine,
  cobalt,
  gold,
  goldDark,
  goldLight,
  green,
  greenBright,
  heart,
  ink,
  lilac,
  lilacDark,
  lilacPale,
  porcelain,
  rose,
  roseDeep,
  rosePale,
  shadow,
  stone,
  stoneShade,
  stoneTop,
  terracotta,
  terracottaDark,
  tin,
  white,
} from './palette'

/** What a pot has gained by its level: glaze at 2, its painting at 3, gold at 4. */
type Finish = { gilded: boolean; glazed: boolean; painted: boolean }

/** A band across the pot. It dips in the middle, the way a ring round a pot looks from above. */
const band = (y: number, height: number, dip = 2) =>
  `M0 ${y} Q60 ${y + dip * 2} 120 ${y} V${y + height} Q60 ${y + height + dip * 2} 0 ${y + height} Z`

/** One line across the pot, dipping the same way. */
const line = (y: number, dip = 2) => `M0 ${y} Q60 ${y + dip * 2} 120 ${y}`

/** How far a band with this dip has dropped at x. */
const dipAt = (x: number, dip: number) => 4 * dip * (x / 120) * (1 - x / 120)

const span = (from: number, to: number, step: number) =>
  Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, index) => from + index * step)

const star = (cx: number, cy: number, outer: number, inner: number) =>
  Array.from({ length: 10 }, (_, index) => {
    const radius = index % 2 === 0 ? outer : inner
    const angle = (Math.PI / 5) * index - Math.PI / 2
    const x = (cx + radius * Math.cos(angle)).toFixed(2)
    const y = (cy + radius * Math.sin(angle)).toFixed(2)
    return `${index === 0 ? 'M' : 'L'}${x} ${y}`
  }).join(' ') + ' Z'

type VesselProps = {
  /** The pot's shape. Everything in `children` is cut to it. */
  body: string
  children?: React.ReactNode
  clip: string
  coins: number
  /** Set when only one half of the pot is drawn: the side of the cut is shown as bare clay. */
  cut?: Half
  /** A slightly darker edge, so a pale pot does not melt into a pale page. */
  contour: string
  /** How far the pot's widest point is from its middle, so the shade hugs its right side. */
  edge: number
  ground: string
  handles?: React.ReactNode
  /** Where the shine sits on the pot's left side. */
  shine: [number, number, number]
  inside: string
  mouth: [number, number]
  rim: string
}

/** Which half of a pot is drawn, when it has been split down the middle. */
type Half = 'left' | 'right'

const coinSpots: [number, number][] = [
  [-4.6, -1.2],
  [5, -1.6],
  [0.4, -4.2],
]

/** A pot's body, its shading, its open mouth and the coins that show in it. */
function Vessel(props: VesselProps) {
  const { body, children, clip, coins, contour, edge, ground, handles, inside, mouth, rim, shine } =
    props
  const { cut } = props
  const [mouthY, mouthRx] = mouth
  const mouthRy = Math.max(2.4, mouthRx * 0.19)
  const [shineX, shineY, shineLength] = shine
  const left = 60 - mouthRx
  const right = 60 + mouthRx

  return (
    <>
      {handles}
      <path d={body} fill={ground} stroke={contour} strokeLinejoin="round" strokeWidth="2" />
      <g clipPath={`url(#${clip})`}>
        {children}
        {/* Where the pot was split, the wall shows as a strip of bare clay. */}
        {cut ? (
          <rect
            className="potCut"
            fill={clayLine}
            height="140"
            width="2.2"
            x={cut === 'left' ? 57.8 : 60}
          />
        ) : null}
        <ellipse cx={60 + edge + 23} cy="66" fill={ink} opacity="0.14" rx="34" ry="62" />
        <ellipse
          cx={shineX}
          cy={shineY}
          fill={white}
          opacity="0.5"
          rx="2.6"
          ry={shineLength}
          transform={`rotate(10 ${shineX} ${shineY})`}
        />
      </g>
      <path
        d={`M${left} ${mouthY} A${mouthRx} ${mouthRy} 0 0 1 ${right} ${mouthY}`}
        fill="none"
        stroke={rim}
        strokeLinecap="round"
        strokeWidth="2.6"
      />
      {/* `data-pot-mouth`: where an order's coins drop in. */}
      <ellipse
        cx="60"
        cy={mouthY}
        data-pot-mouth=""
        fill={inside}
        rx={mouthRx - 0.6}
        ry={mouthRy - 0.4}
      />
      {coinSpots.map(([x, y], index) => (
        <g key={`${x}-${y}`} transform={`translate(${60 + x} ${mouthY + y})`}>
          <g className="potCoin" data-in={index < coins ? 'true' : 'false'}>
            <ellipse cy="1.5" fill={goldDark} rx="6.4" ry="2.5" />
            <ellipse fill={goldLight} rx="6.4" ry="2.5" />
            <ellipse fill={gold} rx="3.8" ry="1.3" />
          </g>
        </g>
      ))}
      <path
        d={`M${left} ${mouthY} A${mouthRx} ${mouthRy} 0 0 0 ${right} ${mouthY}`}
        fill="none"
        stroke={rim}
        strokeLinecap="round"
        strokeWidth="2.6"
      />
    </>
  )
}

type MotifProps = {
  children: React.ReactNode
  finish: Finish
  /** The color of the painter's first lines, before the painting is filled in. */
  sketch: string
}

/**
 * A pot's painting. On bare clay it is only scratched in, on a glazed pot it is
 * drawn in line, and from level 3 it is painted.
 */
function Motif({ children, finish, sketch }: MotifProps) {
  const mode = finish.painted ? 'painted' : finish.glazed ? 'sketch' : 'scratched'

  return (
    <g
      className="potMotif"
      data-mode={mode}
      style={{ '--pot-sketch': finish.glazed ? sketch : clayLine } as React.CSSProperties}
    >
      {children}
    </g>
  )
}

type PotProps = { clip: string; coins: number; cut?: Half; finish: Finish }

/* ---------- Homelessness: a blue-and-white jar ---------- */

const jarBody =
  'M43 22 H77 L76 29 C96 33 100 52 96 66 C92 84 84 98 82 106 L83 112 H37 L38 106 C36 98 28 84 24 66 C20 52 24 33 44 29 Z'

function BlueAndWhiteJar({ clip, coins, cut, finish }: PotProps) {
  const { gilded, glazed } = finish
  const lit = gilded ? goldLight : blueWash

  return (
    <Vessel
      body={jarBody}
      clip={clip}
      coins={coins}
      cut={cut}
      contour={glazed ? '#b3bfeb' : clayDark}
      edge={37}
      ground={glazed ? porcelain : clay}
      inside={glazed ? cobalt : clayLine}
      mouth={[22, 17]}
      rim={gilded ? gold : glazed ? porcelain : clayDark}
      shine={[31, 60, 13]}
    >
      {glazed ? (
        <>
          <path d={band(19, 11, 1)} fill={cobalt} />
          {span(-3, 3, 1).map((step) => {
            const x = 60 + step * 8.6
            const y = 32.4 + dipAt(x, 2.2)
            return (
              <path
                d={`M${x - 4.3} ${y} q4.3 13 8.6 0 Z`}
                fill={bluePale}
                key={step}
                stroke={cobalt}
                strokeWidth="1.2"
              />
            )
          })}
          <path
            d={line(46.4, 2.4)}
            fill="none"
            stroke={gilded ? gold : cobalt}
            strokeWidth={gilded ? 1.9 : 1.3}
          />
          <path d={line(48.8, 2.4)} fill="none" stroke={cobalt} strokeWidth="0.8" />
          <path
            d={line(90, 2.4)}
            fill="none"
            stroke={gilded ? gold : cobalt}
            strokeWidth={gilded ? 1.9 : 0.8}
          />
          <path d={band(92.4, 13.6, 2.2)} fill={cobalt} />
          {span(30, 86, 8).map((x) => (
            <path
              d={`M${x} ${103.6 + dipAt(x, 2.2)} a4 4.6 0 0 1 8 0`}
              fill="none"
              key={x}
              stroke={bluePale}
              strokeLinecap="round"
              strokeWidth="1.3"
            />
          ))}
          {span(34, 82, 8).map((x) => (
            <path
              d={`M${x} ${99 + dipAt(x, 2.2)} a4 4.6 0 0 1 8 0`}
              fill="none"
              key={x}
              stroke={blueWash}
              strokeLinecap="round"
              strokeWidth="1.1"
            />
          ))}
          <rect fill={gilded ? gold : porcelain} height="7" width="120" y="106" />
        </>
      ) : null}

      {/* A home on a hill, a pine beside it and its lights on. */}
      <Motif finish={finish} sketch={cobalt}>
        <path d="M22 86 Q38 64 53 80 Q66 60 83 76 Q92 70 100 86 V93 H22 Z" fill={bluePale} />
        <circle cx="45" cy="58.4" fill={gilded ? goldLight : bluePale} r="3.6" />
        <path d="M73 58 c1.6 -4.6 7.4 -4.6 8.4 -1 c3.8 -1.6 6.6 2 3.8 3.8 Z" fill={blueWash} />
        <path
          d="M37.6 89 V70"
          fill="none"
          stroke={cobalt}
          strokeLinecap="round"
          strokeWidth="1.8"
        />
        <ellipse cx="37.6" cy="74.6" fill={cobalt} rx="7.2" ry="3" />
        <ellipse cx="36.6" cy="69" fill={blueWash} rx="5.6" ry="2.7" />
        <ellipse cx="38.6" cy="64" fill={cobalt} rx="4" ry="2.3" />
        <rect fill={cobalt} height="7" width="3.6" x="66.8" y="60.6" />
        <rect fill={porcelain} height="17" width="23" x="49.5" y="71" />
        <path d="M45.6 72 L61 58.6 L76.4 72 Z" fill={cobalt} />
        <path d="M58.2 88 v-7.8 a2.8 2.8 0 0 1 5.6 0 V88 Z" fill={cobalt} />
        <rect fill={lit} height="4.8" rx="0.6" width="4.8" x="51.6" y="75.6" />
        <rect fill={lit} height="4.8" rx="0.6" width="4.8" x="65.6" y="75.6" />
        <path d="M27 88.4 Q60 93.4 93 88.4" fill="none" stroke={cobalt} strokeWidth="1.5" />
      </Motif>
    </Vessel>
  )
}

/* ---------- Hunger: a maiolica jar ---------- */

const maiolicaBody =
  'M38 20 H82 C80 26 75 30 75 34 C92 38 98 54 96 68 C94 86 80 96 78 104 C78 108 82 110 84 112 H36 C38 110 42 108 42 104 C40 96 26 86 24 68 C22 54 28 38 45 34 C45 30 40 26 38 20 Z'

const leaves = Array.from({ length: 14 }, (_, index) => (index * 360) / 14)

function WheatEar({ color, x }: { color: string; x: number }) {
  const lean = x < 60 ? 1 : -1

  return (
    <g>
      <path
        d={`M${x} 85 Q${x - lean * 1.5} 70 ${x + lean * 1.2} 56`}
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeWidth="1.3"
      />
      {[0, 1, 2, 3].map((step) => {
        const y = 67 - step * 4
        const middle = x + lean * (0.2 + step * 0.3)
        return (
          <g key={step}>
            <ellipse
              cx={middle - 1.9}
              cy={y}
              fill={color}
              rx="1.4"
              ry="2.7"
              transform={`rotate(-26 ${middle - 1.9} ${y})`}
            />
            <ellipse
              cx={middle + 1.9}
              cy={y}
              fill={color}
              rx="1.4"
              ry="2.7"
              transform={`rotate(26 ${middle + 1.9} ${y})`}
            />
          </g>
        )
      })}
      <ellipse cx={x + lean * 1.3} cy="52.6" fill={color} rx="1.4" ry="2.8" />
    </g>
  )
}

function MaiolicaJar({ clip, coins, cut, finish }: PotProps) {
  const { gilded, glazed } = finish
  const rope = glazed ? (gilded ? goldLight : gold) : clayDark

  return (
    <Vessel
      body={maiolicaBody}
      clip={clip}
      coins={coins}
      cut={cut}
      contour={glazed ? clay : clayDark}
      edge={36}
      ground={glazed ? tin : clay}
      handles={['M46 30 C24 22 12 48 27 60', 'M74 30 C96 22 108 48 93 60'].map((handle) => (
        <g key={handle}>
          <path d={handle} fill="none" stroke={rope} strokeLinecap="round" strokeWidth="5.4" />
          {glazed ? (
            <path
              d={handle}
              fill="none"
              stroke={gilded ? goldDark : cobalt}
              strokeDasharray="2 4.2"
              strokeWidth="5.4"
            />
          ) : null}
        </g>
      ))}
      inside={glazed ? terracottaDark : clayLine}
      mouth={[20, 22]}
      rim={gilded ? gold : glazed ? terracotta : clayDark}
      shine={[31, 62, 12]}
    >
      {glazed ? (
        <>
          <path d={band(16, 9, 1.4)} fill={terracotta} />
          <path d={band(25, 10.6, 1.6)} fill={cobalt} />
          {span(48, 72, 6).map((x) => (
            <circle cx={x} cy={30.4 + dipAt(x, 1.6)} fill={gold} key={x} r="1.5" />
          ))}
          <path d={band(38.6, 5.4, 2)} fill={gold} />
          {span(30, 90, 5).map((x) => (
            <path
              d={`M${x} ${39.4 + dipAt(x, 2)} v3.8`}
              fill="none"
              key={x}
              stroke={terracottaDark}
              strokeLinecap="round"
              strokeWidth="1.4"
            />
          ))}
          <path d={line(88, 2.6)} fill="none" stroke={cobalt} strokeWidth="1.2" />
          <path d={band(90, 7.6, 2.4)} fill={gold} />
          {span(36, 80, 5.5).map((x) => (
            <path
              d={`M${x} ${97 + dipAt(x, 2.4)} l2.75 -5.4 l2.75 5.4 Z`}
              fill={terracotta}
              key={x}
            />
          ))}
          <path d={band(97.6, 7, 2)} fill={cobalt} />
          <rect fill={gilded ? gold : terracotta} height="10" width="120" y="104.4" />
        </>
      ) : null}

      {/* A hot bowl of food inside a wreath, with wheat on either side. */}
      <Motif finish={finish} sketch={cobalt}>
        <WheatEar color={gilded ? goldDark : gold} x={31.6} />
        <WheatEar color={gilded ? goldDark : gold} x={88.4} />
        <circle cx="60" cy="67" fill="none" r="17" stroke={gold} strokeWidth="1.3" />
        {leaves.map((turn, index) => {
          const x = 60 + 17 * Math.cos((turn * Math.PI) / 180)
          const y = 67 + 17 * Math.sin((turn * Math.PI) / 180)
          return (
            <ellipse
              cx={x.toFixed(2)}
              cy={y.toFixed(2)}
              fill={index % 2 === 0 ? green : greenBright}
              key={turn}
              rx="3.7"
              ry="1.8"
              transform={`rotate(${(turn + 112).toFixed(1)} ${x.toFixed(2)} ${y.toFixed(2)})`}
            />
          )
        })}
        {[38.6, 141.4, 218.6, 321.4].map((turn) => (
          <circle
            cx={(60 + 17 * Math.cos((turn * Math.PI) / 180)).toFixed(2)}
            cy={(67 + 17 * Math.sin((turn * Math.PI) / 180)).toFixed(2)}
            fill={terracotta}
            key={turn}
            r="2.5"
          />
        ))}
        <path
          d="M56 62.6 c-2 -2.3 2 -3.7 0 -6.2 M64 62.6 c-2 -2.3 2 -3.7 0 -6.2"
          fill="none"
          stroke={cobalt}
          strokeLinecap="round"
          strokeWidth="1.5"
        />
        <path
          d="M49.6 66.4 H70.4 C70.4 73.4 65.8 77.4 60 77.4 C54.2 77.4 49.6 73.4 49.6 66.4 Z"
          fill={terracotta}
        />
        <ellipse cx="60" cy="66.4" fill={gilded ? goldLight : gold} rx="10.4" ry="2.5" />
        <path
          d="M56.4 78 h7.2"
          fill="none"
          stroke={terracottaDark}
          strokeLinecap="round"
          strokeWidth="1.9"
        />
      </Motif>
    </Vessel>
  )
}

/* ---------- Veterans: a prize amphora ---------- */

const amphoraBody =
  'M45 14 H75 L74 19 C71 20 70 21 70 24 L70 38 C86 42 93 54 91 64 C88 82 74 96 69 104 L76 107 L76 112 H44 L44 107 L51 104 C46 96 32 82 29 64 C27 54 34 42 50 38 L50 24 C50 21 49 20 46 19 Z'

/** A laurel leaf every few degrees, up each side of the wreath, open at the top. */
const laurel = [...span(108, 252, 24), ...span(-72, 72, 24)]

function PrizeAmphora({ clip, coins, cut, finish }: PotProps) {
  const { gilded, glazed } = finish
  const slip = glazed ? ink : clayDark
  const honor = gilded ? goldLight : terracotta

  return (
    <Vessel
      body={amphoraBody}
      clip={clip}
      coins={coins}
      cut={cut}
      contour={glazed ? '#575465' : clayDark}
      edge={31}
      ground={glazed ? ink : clay}
      handles={['M51 21.6 C35 19 30 34 40 45', 'M69 21.6 C85 19 90 34 80 45'].map((handle) => (
        <path
          d={handle}
          fill="none"
          key={handle}
          stroke={slip}
          strokeLinecap="round"
          strokeWidth="4.6"
        />
      ))}
      inside={glazed ? terracottaDark : clayLine}
      mouth={[14, 15]}
      rim={gilded ? gold : glazed ? '#3b3947' : clayDark}
      shine={[37, 62, 11]}
    >
      {glazed ? (
        <>
          <path d={band(21, 16, 0.8)} fill={terracotta} />
          <path d={line(23, 0.8)} fill="none" stroke={ink} strokeWidth="1" />
          <path d={line(35, 0.8)} fill="none" stroke={ink} strokeWidth="1" />
          {[54.4, 60, 65.6].map((x) => (
            <path d={`M${x} 25.6 l2.3 4.2 l-2.3 4.2 l-2.3 -4.2 Z`} fill={ink} key={x} />
          ))}
          <path d={band(38.4, 8.4, 1.6)} fill={terracotta} />
          {span(36, 84, 4).map((x) => (
            <path
              d={`M${x} ${40 + dipAt(x, 1.6)} v5.2`}
              fill="none"
              key={x}
              stroke={ink}
              strokeLinecap="round"
              strokeWidth="1.8"
            />
          ))}
          <path d={band(83.6, 7.6, 2)} fill={terracotta} />
          {span(37, 79, 6).map((x) => {
            const y = 84.6 + dipAt(x, 2)
            return (
              <path
                d={`M${x} ${y + 5.6} V${y + 1} H${x + 4.2} V${y + 3.8} H${x + 2}`}
                fill="none"
                key={x}
                stroke={ink}
                strokeWidth="1.15"
              />
            )
          })}
          <path d={band(92.4, 12.4, 1.4)} fill={terracotta} />
          {span(45.6, 72, 4.8).map((x) => (
            <path d={`M${x} 105.4 l2.4 -11.4 l2.4 11.4 Z`} fill={ink} key={x} />
          ))}
          {gilded ? <rect fill={gold} height="6" width="120" y="107" /> : null}
        </>
      ) : null}

      {/* A star inside a laurel wreath: the prize for service. */}
      <Motif finish={finish} sketch={terracotta}>
        {laurel.map((turn) => {
          const x = 60 + 13 * Math.cos((turn * Math.PI) / 180)
          const y = 65.6 + 13 * Math.sin((turn * Math.PI) / 180)
          const tilt = turn > 90 ? turn + 62 : turn + 118
          return (
            <ellipse
              cx={x.toFixed(2)}
              cy={y.toFixed(2)}
              fill={honor}
              key={turn}
              rx="3.6"
              ry="1.6"
              transform={`rotate(${tilt.toFixed(1)} ${x.toFixed(2)} ${y.toFixed(2)})`}
            />
          )
        })}
        <path d={star(60, 65.2, 7.4, 3)} fill={honor} />
        <path
          d="M57.6 79.6 l2.4 -2 l2.4 2"
          fill="none"
          stroke={honor}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.6"
        />
      </Motif>
    </Vessel>
  )
}

/* ---------- Cancer support: a rose vase ---------- */

const vaseBody =
  'M44 16 H76 C74 22 69 25 69 30 C69 34 88 38 90 58 C91 76 74 88 68 94 C66 97 66 99 68 101 C72 103 78 104 78 106 V112 H42 V106 C42 104 48 103 52 101 C54 99 54 97 52 94 C46 88 29 76 30 58 C32 38 51 34 51 30 C51 25 46 22 44 16 Z'

const goldDots: [number, number][] = [
  [41, 44],
  [79, 44],
  [36, 56],
  [84, 56],
  [37, 68],
  [83, 68],
  [43, 78],
  [77, 78],
  [50, 38.6],
  [70, 38.6],
  [52, 84],
  [68, 84],
]

function RoseVase({ clip, coins, cut, finish }: PotProps) {
  const { gilded, glazed } = finish
  const trim = gilded ? gold : glazed ? roseDeep : clayDark

  return (
    <Vessel
      body={vaseBody}
      clip={clip}
      coins={coins}
      cut={cut}
      contour={glazed ? roseDeep : clayDark}
      edge={30}
      ground={glazed ? rose : clay}
      handles={[
        ['M36 43 C22 37 17 54 30 57.4', 30.6, 55.6],
        ['M84 43 C98 37 103 54 90 57.4', 89.4, 55.6],
      ].map(([handle, x, y]) => (
        <g key={handle}>
          <path d={`${handle}`} fill="none" stroke={trim} strokeLinecap="round" strokeWidth="3.6" />
          <circle cx={x} cy={y} fill={trim} r="2.7" />
        </g>
      ))}
      inside={glazed ? roseDeep : clayLine}
      mouth={[16, 16]}
      rim={trim}
      shine={[38, 60, 10]}
    >
      {glazed ? (
        <>
          <path d={band(13, 7.4, 1)} fill={trim} />
          <path d={band(26.6, 3.6, 0.8)} fill={gilded ? gold : white} />
          {gilded
            ? goldDots.map(([x, y]) => (
                <circle cx={x} cy={y} fill={goldLight} key={`${x}-${y}`} r="1" />
              ))
            : null}
          <ellipse cx="60" cy="60" fill={tin} rx="16.4" ry="20.4" />
          <ellipse
            cx="60"
            cy="60"
            fill="none"
            rx="16.4"
            ry="20.4"
            stroke={gilded ? gold : roseDeep}
            strokeWidth="1.7"
          />
          <path d={band(85.6, 4.6, 1.4)} fill={gilded ? gold : white} />
          <rect fill={trim} height="8.6" width="120" y="93.4" />
          <rect fill={trim} height="7" width="120" y="106" />
        </>
      ) : null}

      {/* A ribbon among blossom, in the oval the painters left white. */}
      <Motif finish={finish} sketch={roseDeep}>
        <ellipse
          cx="49.6"
          cy="68.4"
          fill={green}
          rx="3.4"
          ry="1.6"
          transform="rotate(38 49.6 68.4)"
        />
        <ellipse
          cx="70.4"
          cy="68.4"
          fill={green}
          rx="3.4"
          ry="1.6"
          transform="rotate(-38 70.4 68.4)"
        />
        <ellipse
          cx="50.4"
          cy="51"
          fill={greenBright}
          rx="3"
          ry="1.4"
          transform="rotate(-30 50.4 51)"
        />
        <ellipse
          cx="69.6"
          cy="51"
          fill={greenBright}
          rx="3"
          ry="1.4"
          transform="rotate(30 69.6 51)"
        />
        {[
          [48.4, 59.6],
          [71.6, 59.6],
        ].map(([x, y]) => (
          <g key={x}>
            <circle cx={x} cy={y} fill={rosePale} r="3" />
            <circle cx={x} cy={y} fill={gilded ? gold : roseDeep} r="1.1" />
          </g>
        ))}
        <path
          d="M53.4 75 L63 59 C66.6 53.2 64 47.4 60 47.4 C56 47.4 53.4 53.2 57 59 L66.6 75"
          fill="none"
          stroke={roseDeep}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="4.8"
        />
        <path
          d="M53.4 75 L63 59 C66.6 53.2 64 47.4 60 47.4 C56 47.4 53.4 53.2 57 59"
          fill="none"
          stroke={rose}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
        />
      </Motif>
    </Vessel>
  )
}

/* ---------- Foster care: a jasper vase ---------- */

const jasperBody =
  'M27 20 H93 L92 25 C90 27 89 28 89 30 C89 56 88 78 78 92 C75 96 72 97 72 100 C72 103 83 104 83 107 V112 H37 V107 C37 104 48 103 48 100 C48 97 45 96 42 92 C32 78 31 56 31 30 C31 28 30 27 28 25 Z'

/** Where the garland under the lip is pinned up. */
const garlandPins = span(34, 86, 13)

function JasperVase({ clip, coins, cut, finish }: PotProps) {
  const { gilded, glazed } = finish
  const handle = glazed ? lilacDark : clayDark
  const trim = gilded ? gold : white

  return (
    <Vessel
      body={jasperBody}
      clip={clip}
      coins={coins}
      cut={cut}
      contour={glazed ? lilacDark : clayDark}
      edge={33}
      ground={glazed ? lilac : clay}
      handles={['M32 38 C20 36 20 53 32.6 55', 'M88 38 C100 36 100 53 87.4 55'].map((path) => (
        <path
          d={path}
          fill="none"
          key={path}
          stroke={handle}
          strokeLinecap="round"
          strokeWidth="3.8"
        />
      ))}
      inside={glazed ? lilacDark : clayLine}
      mouth={[20, 30]}
      rim={gilded ? gold : glazed ? lilacPale : clayDark}
      shine={[38, 54, 12]}
    >
      {glazed ? (
        <>
          <path d={band(26.4, 2.6, 1.4)} fill={trim} />
          {garlandPins.slice(0, -1).map((x) => (
            <path
              d={`M${x} ${33 + dipAt(x, 1.6)} q6.5 6.6 13 ${dipAt(x + 13, 1.6) - dipAt(x, 1.6)}`}
              fill="none"
              key={x}
              stroke={white}
              strokeLinecap="round"
              strokeWidth="1.3"
            />
          ))}
          {garlandPins.map((x) => (
            <circle cx={x} cy={33 + dipAt(x, 1.6)} fill={trim} key={x} r="1.4" />
          ))}
          {span(43.2, 76.8, 5.6).map((x) => (
            <path d={`M${x} 91 q-3 -6.4 0 -12 q3 5.6 0 12 Z`} fill={white} key={x} />
          ))}
          <path d={band(96.6, 1.8, 0.4)} fill={trim} />
          <rect fill={gilded ? gold : lilacPale} height="8" width="120" y="105" />
        </>
      ) : null}

      {/* A grown-up and a child, hand in hand, in white the way jasper shows its figures. */}
      <Motif finish={finish} sketch={white}>
        <path
          d="M42 70.8 Q60 72.4 78 70.8"
          fill="none"
          stroke={white}
          strokeLinecap="round"
          strokeWidth="1.4"
        />
        <circle cx="52" cy="43.6" fill={white} r="3.3" />
        <path d="M48.2 49.6 Q52 47.6 55.8 49.6 L59.2 70 H44.8 Z" fill={white} />
        <circle cx="68.4" cy="54" fill={white} r="2.7" />
        <path d="M65.4 58.8 Q68.4 57.2 71.4 58.8 L73.6 70 H63.2 Z" fill={white} />
        <path
          d="M56.6 56.4 L65 61.6"
          fill="none"
          stroke={white}
          strokeLinecap="round"
          strokeWidth="2"
        />
        <path
          d="M61.6 50.4 C58.4 48 58.6 44.8 60.4 44.6 C61.2 44.6 61.6 45.2 61.6 45.6 C61.6 45.2 62 44.6 62.8 44.6 C64.6 44.8 64.8 48 61.6 50.4 Z"
          fill={gilded ? goldLight : white}
        />
      </Motif>
    </Vessel>
  )
}

/* ---------- Nursing homes: a celadon plum bottle ---------- */

const celadonBody =
  'M49 16 H71 L70 20 C85 22 95 34 94 46 C93 66 80 86 77 98 C76 104 80 108 81 112 H39 C40 108 44 104 43 98 C40 86 27 66 26 46 C25 34 35 22 50 20 Z'

/** A small flat-bottomed cloud, about 11 wide, with its left end at x, y. */
const cloud = (x: number, y: number) =>
  `M${x} ${y} a2.4 2.4 0 0 1 4 -2.2 a3.1 3.1 0 0 1 5.8 0.6 a2.2 2.2 0 0 1 1 4 h-9.6 a1.7 1.7 0 0 1 -1.2 -2.4 Z`

function CeladonBottle({ clip, coins, cut, finish }: PotProps) {
  const { gilded, glazed } = finish
  const inlay = gilded ? gold : white

  return (
    <Vessel
      body={celadonBody}
      clip={clip}
      coins={coins}
      cut={cut}
      contour={glazed ? celadonDark : clayDark}
      edge={34}
      ground={glazed ? celadon : clay}
      inside={glazed ? celadonDark : clayLine}
      mouth={[16, 11]}
      rim={gilded ? gold : glazed ? porcelain : clayDark}
      shine={[33, 56, 13]}
    >
      {glazed ? (
        <>
          <path d={line(22.6, 0.8)} fill="none" stroke={inlay} strokeWidth="1.2" />
          {span(42, 72, 6).map((x) => (
            <path
              d={`M${x} ${24.4 + dipAt(x, 1)} a3 3.2 0 0 0 6 0`}
              fill="none"
              key={x}
              stroke={white}
              strokeLinecap="round"
              strokeWidth="1.1"
            />
          ))}
          <path d={line(89.4, 2)} fill="none" stroke={inlay} strokeWidth="1.2" />
          {span(45, 69, 6).map((x) => (
            <path
              d={`M${x} 104 v-6.4 q3 -5 6 0 v6.4`}
              fill="none"
              key={x}
              stroke={white}
              strokeLinejoin="round"
              strokeWidth="1.1"
            />
          ))}
          <rect fill={gilded ? gold : celadonDark} height="8" width="120" y="105.4" />
        </>
      ) : null}

      {/* A crane among clouds. On these bottles a crane stands for a long life. */}
      <Motif finish={finish} sketch={white}>
        <path d={cloud(33.6, 55)} fill={white} />
        <path d={cloud(71, 38.4)} fill={white} />
        <path d={cloud(67.6, 84)} fill={white} />
        <g transform="translate(58 63) rotate(-34)">
          <path d="M-2.6 -1.6 Q-6 -12 2.6 -16.6 Q5 -9 2.8 -1.6 Z" fill={white} />
          <path d="M-2.6 1.6 Q-6 12 2.6 16.6 Q5 9 2.8 1.6 Z" fill={white} />
          <path d="M2.6 -16.6 Q-0.6 -15.6 -2.6 -12.4 L0.4 -12.8 Z" fill={ink} />
          <path d="M2.6 16.6 Q-0.6 15.6 -2.6 12.4 L0.4 12.8 Z" fill={ink} />
          <path
            d="M-7.6 0 H-14.4"
            fill="none"
            stroke={ink}
            strokeLinecap="round"
            strokeWidth="0.9"
          />
          <path d="M-4.2 -1.8 L-8.6 0 L-4.2 1.8 Z" fill={ink} />
          <ellipse fill={white} rx="5.2" ry="2.5" />
          <path
            d="M4.4 0 Q9 -1.8 13 -0.2"
            fill="none"
            stroke={white}
            strokeLinecap="round"
            strokeWidth="1.7"
          />
          <circle cx="13.6" cy="-0.2" fill={white} r="1.6" />
          <circle cx="13.4" cy="-1.1" fill={heart} r="0.8" />
          <path
            d="M15 -0.1 L19.4 0.5"
            fill="none"
            stroke={ink}
            strokeLinecap="round"
            strokeWidth="1.1"
          />
        </g>
      </Motif>
    </Vessel>
  )
}

const pots: Record<string, { body: string; Pot: (props: PotProps) => React.JSX.Element }> = {
  cancer: { body: vaseBody, Pot: RoseVase },
  'foster-care': { body: jasperBody, Pot: JasperVase },
  homelessness: { body: jarBody, Pot: BlueAndWhiteJar },
  hunger: { body: maiolicaBody, Pot: MaiolicaJar },
  'nursing-homes': { body: celadonBody, Pot: CeladonBottle },
  veterans: { body: amphoraBody, Pot: PrizeAmphora },
}

/** What each level adds, in a word, for anywhere the levels are listed. */
export const levelFinish = ['Plain clay', 'Glazed', 'Painted', 'Trimmed in gold', 'Museum piece']

/** The kind of museum pot each cause's pot is drawn after. */
export const potKind: Record<string, string> = {
  cancer: 'A rose vase, after French Sèvres porcelain',
  'foster-care': 'A jasper vase with white figures, after English Wedgwood',
  homelessness: 'A blue-and-white jar, after Chinese porcelain',
  hunger: 'A painted jar, after Italian maiolica',
  'nursing-homes': 'A celadon plum bottle with a crane, after Korean Goryeo ware',
  veterans: 'A prize amphora, after ancient Greek vases',
}

const sparkle = 'M0 -1 Q0.16 -0.16 1 0 Q0.16 0.16 0 1 Q-0.16 0.16 -1 0 Q-0.16 -0.16 0 -1 Z'
const sparkles: [number, number, number][] = [
  [106, 34, 5.4],
  [13, 50, 4.2],
  [99, 12, 3.6],
  [20, 18, 4.4],
]

/** A pot grows a little with each level, then stands smaller on its stand at the top one. */
const sizes = [0.86, 0.9, 0.95, 1, 0.9]

/** A pot holding this much shows all three coins at its mouth. */
const centsForThreeCoins = 1600

type MuseumPotProps = {
  /** The pot's id: it picks which pot is drawn. */
  cause: string
  cents: number
  /**
   * Draws only this half of the pot, cut down the middle, with no stand, no
   * shadow and no coins. Two of them side by side make a pot that can be
   * pulled apart.
   */
  half?: Half
  /**
   * A pot is finer at each level: 1 is plain clay with its painting scratched
   * in, 2 is glazed, 3 is painted, 4 is trimmed in gold, and 5 stands on a
   * museum stand under a light.
   */
  level: number
}

/** One cause's pot. Coins show at its mouth when it holds money. */
export function MuseumPot({ cause, cents, half, level }: MuseumPotProps) {
  const id = useId()
  const { body, Pot } = pots[cause] ?? pots.homelessness
  const finish: Finish = { gilded: level >= 4, glazed: level >= 2, painted: level >= 3 }
  const size = sizes[Math.min(sizes.length, Math.max(1, level)) - 1]
  const coins = cents <= 0 ? 0 : Math.min(3, 1 + Math.floor((cents / centsForThreeCoins) * 2))

  if (half) {
    return (
      <svg
        aria-hidden="true"
        className="potArt potArt--half"
        data-level={level}
        focusable="false"
        viewBox={`${half === 'left' ? 4 : 60} 12 56 120`}
      >
        <defs>
          <clipPath id={`${id}-body`}>
            <path d={body} />
          </clipPath>
        </defs>
        <g transform={`translate(60 124) scale(${size}) translate(-60 -112)`}>
          <Pot clip={`${id}-body`} coins={0} cut={half} finish={finish} />
        </g>
      </svg>
    )
  }

  const shown = level >= 5
  const floor = shown ? 106 : 124

  return (
    <svg
      aria-hidden="true"
      className="potArt"
      data-level={level}
      focusable="false"
      viewBox="4 12 112 120"
    >
      <defs>
        <clipPath id={`${id}-body`}>
          <path d={body} />
        </clipPath>
        <radialGradient id={`${id}-light`}>
          <stop offset="0.2" stopColor={goldLight} stopOpacity="0.6" />
          <stop offset="1" stopColor={goldLight} stopOpacity="0" />
        </radialGradient>
      </defs>

      {shown ? <circle cx="60" cy="60" fill={`url(#${id}-light)`} r="64" /> : null}
      <ellipse
        cx="60"
        cy={shown ? 128.6 : 124.6}
        fill={shadow}
        opacity="0.18"
        rx={shown ? 40 : 30 * size}
        ry={shown ? 3.4 : 4}
      />
      {shown ? (
        <g>
          <rect fill={stoneShade} height="5" rx="1.4" width="66" x="27" y="123.4" />
          <rect fill={stone} height="14.4" width="56" x="32" y="109.6" />
          <rect fill={stoneShade} height="14.4" opacity="0.55" width="15" x="73" y="109.6" />
          <rect fill={stoneTop} height="4.6" rx="1.4" width="66" x="27" y="105.6" />
        </g>
      ) : null}

      <g transform={`translate(60 ${floor}) scale(${size}) translate(-60 -112)`}>
        <Pot clip={`${id}-body`} coins={coins} finish={finish} />
      </g>

      {finish.gilded
        ? sparkles.slice(0, shown ? 4 : 2).map(([x, y, scale], index) => (
            <g key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(${scale})`}>
              <path
                className="potSparkle"
                d={sparkle}
                fill={goldLight}
                style={{ '--i': index } as React.CSSProperties}
              />
            </g>
          ))
        : null}
    </svg>
  )
}
