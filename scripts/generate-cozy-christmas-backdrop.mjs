// Paints the Cozy Christmas backdrops: public/sceneries/cozy-christmas.svg (1200x600) and
// cozy-christmas-mobile.svg (430x860). Both rooms are built from the same parts (window,
// curtains, fireplace, rug, table); the phone room is a different arrangement, not a crop,
// and has no couch.
//
// The phone painting keeps its bottom edge, so a shorter phone cuts more off the top, and the
// site's header (logo and icons, with nothing behind them) can land anywhere in its top 300
// pixels. Nothing thin and bright may cross there: see the note on the `mobile` layout.
//
// After changing a part or a layout below, run:
//
//   node scripts/generate-cozy-christmas-backdrop.mjs
//   pnpm generate:scenery-previews
//
// (The second remakes the blurred copy of the room that shows before the painting arrives.)
//
// It also writes the pictures that are laid over the paintings to make parts of them move:
//   - cozy-christmas-candles.svg and -candles-mobile.svg: a flickering flame and a breathing
//     halo for each candle painted on the mantel
//   - cozy-christmas-fire.svg and -fire-mobile.svg: the fire burning in the fireplace, its
//     sparks, and its light on the hearth and the floor
// Each is drawn in the painting's own coordinates and its viewBox is the patch of the painting
// it covers.
//
// The cast needs to know where the furniture ended up. If the window, the couch, the coffee
// table, the fireplace or the floor moves, update:
//   - `roomDesktop` and `roomMobile` in src/components/scenery/ecosystem/species/cozy-christmas.ts
//   - the window snow box in .../species/cozy-christmas.css
//   - the `--cozy-fire-*` and `--cozy-candles-*` numbers in that stylesheet, which this script
//     prints (a test checks them against the pictures)
//   - the walk line in src/components/scenery/ecosystem/backdropLines.ts

import fs from 'node:fs'
import nodePath from 'node:path'
import { fileURLToPath } from 'node:url'

const n = (v) => (Math.round(v * 10) / 10).toString()
const attrs = (o = {}) =>
  Object.entries(o)
    .filter(([, v]) => v !== undefined && v !== null)
    .map(([k, v]) => ` ${k}="${typeof v === 'number' ? n(v) : v}"`)
    .join('')
const rect = (x, y, w, h, fill, o = {}) =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}"${attrs(o)}/>`
const ell = (cx, cy, rx, ry, fill, o = {}) =>
  `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}" fill="${fill}"${attrs(o)}/>`
const circ = (cx, cy, r, fill, o = {}) =>
  `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" fill="${fill}"${attrs(o)}/>`
const path = (d, fill, o = {}) => `<path d="${d}" fill="${fill}"${attrs(o)}/>`
const g = (inner, o = {}) => `<g${attrs(o)}>${inner}</g>`

function rng(seed) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ---------------------------------------------------------------- palette (the room's own)
const C = {
  wallTop: '#2a1930',
  wallMid: '#402539',
  wallLow: '#5a3142',
  breast: '#4b2b3e',
  base: '#7a4c56',
  baseShade: '#5d3745',
  floorA: '#93603f',
  floorB: '#6a4130',
  plank: '#4f2e25',
  frame: '#ecd9c6',
  frameShade: '#c9ad9b',
  curtain: '#8f2f3b',
  curtainDark: '#6c2030',
  curtainLight: '#a94250',
  brass: '#d1a04a',
  couch: '#2f6a63',
  couchDark: '#24544f',
  couchLight: '#3d8076',
  mustard: '#e3a93f',
  cream: '#f4e3c8',
  red: '#c9423a',
  redDark: '#96302f',
  rug: '#a8423c',
  rugDark: '#8d3534',
  rugCream: '#efd7b0',
  wood: '#b9794f',
  woodDark: '#8a5334',
  woodDeep: '#6e3f2a',
  stone: '#d6bca4',
  stoneLight: '#e8d3bc',
  stoneShade: '#b3957f',
  firebox: '#2a1418',
  green: '#2f6b4a',
  greenLight: '#44905f',
  greenDark: '#22513a',
  berry: '#d9433c',
  light: '#ffe9b0',
  flameA: '#f2672e',
  flameB: '#ff9a3c',
  flameC: '#ffd66b',
  flameD: '#fff3c4',
  night: '#2c2a5e',
  snow: '#fbe6ee',
  snowShade: '#e9c3d6',
  cityFar: '#a2648f',
  cityMid: '#6f4680',
  cityNear: '#46305f',
  lit: '#ffd27a',
}

// ---------------------------------------------------------------- shared pieces

// The fire's light on the room, and the glow at the back of the firebox. The fire overlay
// repaints the firebox, so it needs the same three.
const fireLight =
  '<radialGradient id="cz-fireglow"><stop offset="0" stop-color="#ffb866" stop-opacity=".62"/><stop offset=".4" stop-color="#ff9a52" stop-opacity=".26"/><stop offset="1" stop-color="#ff8a4a" stop-opacity="0"/></radialGradient>\n' +
  '<radialGradient id="cz-pool"><stop offset="0" stop-color="#ffc27a" stop-opacity=".5"/><stop offset=".55" stop-color="#ffa860" stop-opacity=".2"/><stop offset="1" stop-color="#ffa860" stop-opacity="0"/></radialGradient>'
const emberBed =
  '<radialGradient id="cz-ember" cx="50%" cy="100%" r="80%"><stop offset="0" stop-color="#ff9a3c" stop-opacity=".95"/><stop offset=".6" stop-color="#c8442a" stop-opacity=".5"/><stop offset="1" stop-color="#6a1f1c" stop-opacity="0"/></radialGradient>'

function defs(L) {
  const f = L.fire
  return `<defs>
<linearGradient id="cz-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.wallTop}"/><stop offset=".55" stop-color="${C.wallMid}"/><stop offset="1" stop-color="${C.wallLow}"/></linearGradient>
<linearGradient id="cz-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.floorA}"/><stop offset="1" stop-color="${C.floorB}"/></linearGradient>
<linearGradient id="cz-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.night}"/><stop offset=".3" stop-color="#5a3c7d"/><stop offset=".58" stop-color="#b05a82"/><stop offset=".8" stop-color="#ee8d70"/><stop offset="1" stop-color="#ffc38a"/></linearGradient>
<radialGradient id="cz-sun" cx="50%" cy="100%" r="70%"><stop offset="0" stop-color="#ffe2a8" stop-opacity=".9"/><stop offset=".5" stop-color="#ffb07a" stop-opacity=".35"/><stop offset="1" stop-color="#ff9a7a" stop-opacity="0"/></radialGradient>
${fireLight}
<radialGradient id="cz-winpool"><stop offset="0" stop-color="#ffb3b8" stop-opacity=".2"/><stop offset="1" stop-color="#ffb3b8" stop-opacity="0"/></radialGradient>
<radialGradient id="cz-halo"><stop offset="0" stop-color="#fff0c0" stop-opacity=".95"/><stop offset=".3" stop-color="#ffd98a" stop-opacity=".45"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>
${emberBed}
<linearGradient id="cz-top" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#170c1c" stop-opacity=".55"/><stop offset="1" stop-color="#170c1c" stop-opacity="0"/></linearGradient>
<linearGradient id="cz-rug" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b24a40"/><stop offset="1" stop-color="#963a38"/></linearGradient>
<clipPath id="cz-glass"><rect x="${n(L.win.x)}" y="${n(L.win.y)}" width="${n(L.win.w)}" height="${n(L.win.h)}"/></clipPath>
<clipPath id="cz-arch"><path d="${archPath(f)}"/></clipPath>
<clipPath id="cz-hearth"><path d="${hearthPath(f)}"/></clipPath>
</defs>`
}

// The fireplace opening: straight sides, arched top.
function archPath(f) {
  const x0 = f.cx - f.openW / 2
  const x1 = f.cx + f.openW / 2
  const rise = f.openW * 0.36
  return `M${n(x0)} ${n(f.base)}V${n(f.openTop + rise)}Q${n(x0)} ${n(f.openTop)} ${n(f.cx)} ${n(f.openTop)}Q${n(x1)} ${n(f.openTop)} ${n(x1)} ${n(f.openTop + rise)}V${n(f.base)}Z`
}

// The opening as far down as the hearth slab, which covers its last pixel.
const hearthPath = (f) => archPath({ ...f, base: f.base - 1 })

function wall(L) {
  let s = rect(0, 0, L.W, L.floorTop, 'url(#cz-wall)')
  // Faint wallpaper stripes, so the wall is not one flat sheet.
  let stripes = ''
  for (let x = L.stripe / 2; x < L.W; x += L.stripe * 2) {
    stripes += rect(x, 0, L.stripe, L.floorTop, '#ffffff')
  }
  s += g(stripes, { opacity: '.028' })
  return s
}

function baseboard(L) {
  const h = L.baseH
  return (
    rect(0, L.floorTop - h, L.W, h, C.base) +
    rect(0, L.floorTop - h, L.W, h * 0.28, '#8f5f66') +
    rect(0, L.floorTop - 2, L.W, 2.4, C.baseShade)
  )
}

function floor(L) {
  let s = rect(0, L.floorTop, L.W, L.H - L.floorTop, 'url(#cz-floor)')
  const r = rng(11)
  let lines = ''
  let y = L.floorTop
  let gap = L.plank
  let row = 0
  while (y < L.H) {
    y += gap
    gap *= 1.22
    lines += rect(0, y, L.W, 1.6 + row * 0.25, C.plank, { opacity: '.34' })
    // Board ends, staggered row by row.
    const step = L.W / (5 + (row % 2))
    for (let x = (row % 2 ? step * 0.5 : step * 0.18) + r() * 30; x < L.W; x += step) {
      lines += rect(x, y - gap / 1.22, 1.6, gap / 1.22, C.plank, { opacity: '.22' })
    }
    row += 1
  }
  s += lines
  return s
}

function skyline(r, o) {
  let s = ''
  // Every window of one colour goes into one path, which keeps the file small.
  let litD = ''
  let dimD = ''
  let x = o.x0 - 6
  while (x < o.x1) {
    const w = o.minW + r() * (o.maxW - o.minW)
    const h = o.minH + r() * (o.maxH - o.minH)
    const top = o.baseY - h
    let b = rect(x, top, w, h + 4, o.fill)
    const kind = r()
    if (kind < 0.26) {
      // gabled roof
      b += path(
        `M${n(x - 1)} ${n(top + 0.5)}L${n(x + w / 2)} ${n(top - w * 0.34)}L${n(x + w + 1)} ${n(top + 0.5)}Z`,
        o.fill,
      )
      if (o.snow) {
        b += path(
          `M${n(x - 1)} ${n(top + 0.5)}L${n(x + w / 2)} ${n(top - w * 0.34)}L${n(x + w + 1)} ${n(top + 0.5)}L${n(x + w - 3)} ${n(top + 0.5)}L${n(x + w / 2)} ${n(top - w * 0.34 + 4.5)}L${n(x + 3)} ${n(top + 0.5)}Z`,
          o.snow,
        )
      }
    } else {
      if (o.snow) {
        b += rect(x - 1, top - 2.4, w + 2, 4.2, o.snow, { rx: 2 })
      }
      if (kind < 0.5) {
        // a stepped top
        const sw = w * 0.5
        b += rect(x + w * 0.25, top - 9, sw, 9.5, o.fill)
        if (o.snow) b += rect(x + w * 0.25 - 1, top - 11, sw + 2, 3.6, o.snow, { rx: 1.8 })
      } else if (kind < 0.62) {
        // a water tank on legs
        b += rect(x + w * 0.3, top - 11, w * 0.34, 7, o.fill, { rx: 1.5 })
        b +=
          rect(x + w * 0.34, top - 4.5, 1.4, 4.5, o.fill) +
          rect(x + w * 0.58, top - 4.5, 1.4, 4.5, o.fill)
        if (o.snow)
          b += rect(x + w * 0.3 - 0.6, top - 12.4, w * 0.34 + 1.2, 2.6, o.snow, { rx: 1.3 })
      } else if (kind < 0.72) {
        // an aerial
        b += rect(x + w * 0.5, top - 15, 1.2, 15, o.fill)
      } else if (kind < 0.84 && o.snow) {
        // a chimney
        b +=
          rect(x + w * 0.66, top - 8, 5, 8, o.fill) +
          rect(x + w * 0.66 - 0.8, top - 9.6, 6.6, 2.6, o.snow, { rx: 1.3 })
      }
    }
    if (o.lit) {
      const cols = Math.max(2, Math.floor(w / 7))
      const rows = Math.max(2, Math.floor(h / 9))
      const cw = w / cols
      for (let i = 0; i < cols; i += 1) {
        for (let j = 0; j < rows; j += 1) {
          const roll = r()
          if (roll > o.density) continue
          const wx = x + i * cw + cw * 0.28
          const wy = top + 5 + j * 9
          if (wy > o.baseY - 4) continue
          const pane = `M${n(wx)} ${n(wy)}h${n(cw * 0.44)}v4.2h${n(-cw * 0.44)}z`
          if (roll < o.density * 0.72) litD += pane
          else dimD += pane
        }
      }
    }
    s += b
    x += w + (r() < 0.3 ? r() * 5 : 0.4)
  }
  if (dimD) s += path(dimD, o.dim)
  if (litD) s += path(litD, o.lit)
  return s
}

function windowView(L) {
  const w = L.win
  const r = rng(L.seed)
  const bottom = w.y + w.h
  // The view is the sunset and the city under it, `view` tall up from the sill. A window
  // that runs higher than that has plain night sky above it.
  const view = w.view ?? w.h
  const viewY = bottom - view
  let s = rect(w.x, viewY, w.w, view, 'url(#cz-sky)')
  if (viewY > w.y) s += rect(w.x, w.y, w.w, viewY - w.y + 0.5, C.night)
  s += rect(w.x, viewY, w.w, view, 'url(#cz-sun)')
  // Three depths of city, paler the further off.
  s += g(
    skyline(r, {
      x0: w.x,
      x1: w.x + w.w,
      baseY: bottom,
      minH: view * L.city[0][0],
      maxH: view * L.city[0][1],
      minW: 16,
      maxW: 34,
      fill: C.cityFar,
    }),
    { opacity: '.62' },
  )
  s += skyline(r, {
    x0: w.x,
    x1: w.x + w.w,
    baseY: bottom,
    minH: view * L.city[1][0],
    maxH: view * L.city[1][1],
    minW: 20,
    maxW: 42,
    fill: C.cityMid,
    snow: C.snowShade,
    lit: C.lit,
    dim: '#8a5b8f',
    density: 0.42,
  })
  s += skyline(r, {
    x0: w.x,
    x1: w.x + w.w,
    baseY: bottom,
    minH: view * L.city[2][0],
    maxH: view * L.city[2][1],
    minW: 26,
    maxW: 54,
    fill: C.cityNear,
    snow: C.snow,
    lit: C.lit,
    dim: '#6b4a7c',
    density: 0.5,
  })
  // Snow lying on the ledge outside.
  let ledge = `M${n(w.x)} ${n(bottom)}V${n(bottom - 7)}`
  const bumps = Math.round(w.w / 46)
  for (let i = 0; i < bumps; i += 1) {
    const x0 = w.x + (w.w / bumps) * i
    const x1 = w.x + (w.w / bumps) * (i + 1)
    ledge += `Q${n((x0 + x1) / 2)} ${n(bottom - 13 - r() * 6)} ${n(x1)} ${n(bottom - 7 - r() * 2)}`
  }
  ledge += `V${n(bottom)}Z`
  s += path(ledge, C.snow)
  // A few flakes painted in, so it is snowing out there even where the page adds no motion.
  let flakes = ''
  const count = Math.round((w.w * w.h) / 2100)
  for (let i = 0; i < count; i += 1) {
    flakes += circ(w.x + r() * w.w, w.y + r() * (w.h - 10), 0.8 + r() * 1.5, '#ffffff', {
      opacity: n(0.45 + r() * 0.45),
    })
  }
  s += flakes
  // Reflections of the room on the glass.
  s += path(
    `M${n(w.x + w.w * 0.08)} ${n(w.y)}L${n(w.x + w.w * 0.2)} ${n(w.y)}L${n(w.x + w.w * 0.06)} ${n(bottom)}L${n(w.x - w.w * 0.06)} ${n(bottom)}Z M${n(w.x + w.w * 0.62)} ${n(w.y)}L${n(w.x + w.w * 0.68)} ${n(w.y)}L${n(w.x + w.w * 0.54)} ${n(bottom)}L${n(w.x + w.w * 0.48)} ${n(bottom)}Z`,
    '#ffffff',
    { opacity: '.05' },
  )
  return g(s, { 'clip-path': 'url(#cz-glass)' })
}

function windowFrame(L) {
  const w = L.win
  const t = L.frameT
  const m = L.mullion
  let s = ''
  // Mullions. A window with a transom has one rail across at that height, upright bars below
  // it only, and a single big pane above.
  const barsFrom = w.transom ?? w.y
  const barsTall = w.y + w.h - barsFrom
  for (let i = 1; i < w.cols; i += 1) {
    const x = w.x + (w.w / w.cols) * i
    s +=
      rect(x - m / 2, barsFrom, m, barsTall, C.frame) +
      rect(x + m / 2 - 1.2, barsFrom, 1.2, barsTall, C.frameShade)
  }
  for (const y of w.transom
    ? [w.transom]
    : Array.from({ length: w.rows - 1 }, (_, j) => w.y + (w.h / w.rows) * (j + 1))) {
    s += rect(w.x, y - m / 2, w.w, m, C.frame) + rect(w.x, y + m / 2 - 1.2, w.w, 1.2, C.frameShade)
  }
  // Outer frame.
  s += path(
    `M${n(w.x - t)} ${n(w.y - t)}H${n(w.x + w.w + t)}V${n(w.y + w.h + 1)}H${n(w.x - t)}Z M${n(w.x)} ${n(w.y)}V${n(w.y + w.h)}H${n(w.x + w.w)}V${n(w.y)}Z`,
    C.frame,
    { 'fill-rule': 'evenodd' },
  )
  s += rect(w.x - t, w.y - t, w.w + t * 2, 2, '#fbefe0')
  // Sill.
  const sl = L.sill
  s += rect(sl.x, sl.y, sl.w, sl.h * 0.55, '#f6e7d6', { rx: 2 })
  s += rect(sl.x + 3, sl.y + sl.h * 0.5, sl.w - 6, sl.h * 0.5, C.frameShade)
  return s
}

function stringLights(L) {
  const w = L.win
  // Along the top of the window, or under its transom.
  const y0 = (L.lightsY ?? w.y) + 3
  const sag = L.lightSag
  const spans = L.lightSpans
  const x0 = w.x + 6
  const x1 = w.x + w.w - 6
  let wire = `M${n(x0)} ${n(y0)}`
  let bulbs = ''
  const colours = ['#ffe9b0', '#ff9c8a', '#ffe9b0', '#9fe0b4', '#ffe9b0', '#ffc46b']
  let k = 0
  for (let i = 0; i < spans; i += 1) {
    const a = x0 + ((x1 - x0) / spans) * i
    const b = x0 + ((x1 - x0) / spans) * (i + 1)
    wire += `Q${n((a + b) / 2)} ${n(y0 + sag * 2)} ${n(b)} ${n(y0)}`
    for (let j = 1; j <= L.bulbsPerSpan; j += 1) {
      const t = j / (L.bulbsPerSpan + 1)
      const bx = a + (b - a) * t
      const by = y0 + sag * 2 * 2 * t * (1 - t)
      const col = colours[k % colours.length]
      k += 1
      bulbs +=
        circ(bx, by + 2.4, 6.5, 'url(#cz-halo)', { opacity: '.55' }) +
        ell(bx, by + 2.4, 1.9, 2.5, col)
    }
  }
  return path(wire, 'none', { stroke: '#3a2233', 'stroke-width': 1.1, opacity: '.8' }) + bulbs
}

function curtain(x0, top, bottom, side, W, L) {
  // side: 1 hangs to the right of x0 (left curtain), -1 mirrors.
  const d = side
  const tie = top + (bottom - top) * L.tieAt
  const outer = x0
  const xt = (v) => n(outer + d * v)
  const body = `M${xt(-4)} ${n(top)}H${xt(W.top)}C${xt(W.top + 2)} ${n(top + (tie - top) * 0.5)} ${xt(W.tie + 10)} ${n(tie - 26)} ${xt(W.tie)} ${n(tie)}C${xt(W.tie + 6)} ${n(tie + 30)} ${xt(W.bot - 2)} ${n(bottom - 30)} ${xt(W.bot)} ${n(bottom)}Q${xt(W.bot * 0.7)} ${n(bottom + 7)} ${xt(W.bot * 0.45)} ${n(bottom)}Q${xt(W.bot * 0.2)} ${n(bottom + 6)} ${xt(-4)} ${n(bottom)}Z`
  let s = path(body, C.curtain)
  // Folds.
  for (const [f, col, op] of [
    [0.2, C.curtainDark, 0.55],
    [0.5, C.curtainLight, 0.4],
    [0.76, C.curtainDark, 0.5],
  ]) {
    s += path(
      `M${xt(W.top * f)} ${n(top)}C${xt(W.top * f + 1)} ${n(top + (tie - top) * 0.5)} ${xt(W.tie * f + 4)} ${n(tie - 20)} ${xt(W.tie * f)} ${n(tie)}C${xt(W.tie * f + 3)} ${n(tie + 30)} ${xt(W.bot * f)} ${n(bottom - 30)} ${xt(W.bot * f)} ${n(bottom)}L${xt(W.bot * f + 5)} ${n(bottom)}C${xt(W.bot * f + 5)} ${n(bottom - 30)} ${xt(W.tie * f + 7)} ${n(tie + 30)} ${xt(W.tie * f + 4)} ${n(tie)}C${xt(W.tie * f + 8)} ${n(tie - 20)} ${xt(W.top * f + 6)} ${n(top + (tie - top) * 0.5)} ${xt(W.top * f + 5)} ${n(top)}Z`,
      col,
      { opacity: n(op) },
    )
  }
  // Tie-back.
  s += path(
    `M${xt(-4)} ${n(tie - 4)}Q${xt(W.tie * 0.5)} ${n(tie + 3)} ${xt(W.tie + 1)} ${n(tie - 4)}V${n(tie + 3)}Q${xt(W.tie * 0.5)} ${n(tie + 10)} ${xt(-4)} ${n(tie + 3)}Z`,
    C.brass,
  )
  return s
}

function curtains(L) {
  const k = L.curtain
  let s = ''
  s += curtain(k.left, k.top, k.bottom, 1, k.W, L)
  s += curtain(k.right, k.top, k.bottom, -1, k.W, L)
  // Rod and finials, unless the curtains run off the top of the picture.
  if (k.rod === false) return s
  s += rect(k.left - 16, k.top - 6, k.right - k.left + 32, 4.6, C.brass, { rx: 2.3 })
  s += rect(k.left - 16, k.top - 6, k.right - k.left + 32, 1.5, '#f0cf86', { rx: 0.7 })
  s += circ(k.left - 17, k.top - 3.7, 4.6, C.brass) + circ(k.right + 17, k.top - 3.7, 4.6, C.brass)
  return s
}

function couch(L) {
  const c = L.couch
  if (!c) return ''
  const x0 = c.x
  const x1 = c.x + c.w
  const seat = c.seat
  let s = ''
  s += ell((x0 + x1) / 2, c.base + 5, c.w * 0.54, 7, '#1c0d18', { opacity: '.32' })
  // Feet.
  for (const fx of [x0 + 18, x1 - 26]) s += rect(fx, c.base - 2, 8, 9, C.woodDeep, { rx: 1.5 })
  // Back.
  s += rect(x0 + 10, c.top, c.w - 20, seat - c.top + 16, C.couch, { rx: 20 })
  s += rect(x0 + 22, c.top + 5, c.w - 44, 9, C.couchLight, { rx: 4.5, opacity: '.6' })
  // Back cushions.
  const half = (c.w - 60) / 2
  s += rect(x0 + 30, c.top + 12, half - 3, seat - c.top - 6, C.couchLight, {
    rx: 12,
    opacity: '.5',
  })
  s += rect(x0 + 30 + half + 3, c.top + 12, half - 3, seat - c.top - 6, C.couchLight, {
    rx: 12,
    opacity: '.5',
  })
  // Base and seat cushions.
  s += rect(x0 + 8, seat + 16, c.w - 16, c.base - seat - 16, C.couchDark, { rx: 6 })
  s += rect(x0 + 26, seat, half + 1, 24, C.couchLight, { rx: 9 })
  s += rect(x0 + 30 + half + 3, seat, half + 1, 24, C.couchLight, { rx: 9 })
  s += rect(x0 + 26, seat + 17, c.w - 52, 7, C.couch, { rx: 3.5, opacity: '.7' })
  // Arms.
  for (const ax of [x0 - 4, x1 - 34]) {
    s += rect(ax, seat - 20, 38, c.base - seat + 20, C.couch, { rx: 15 })
    s += rect(ax + 5, seat - 16, 28, 10, C.couchLight, { rx: 5, opacity: '.55' })
    s += rect(ax, seat + 22, 38, c.base - seat - 22, C.couchDark, { rx: 5, opacity: '.55' })
  }
  // A mustard cushion, a cream one with a red star, and a plaid throw over the back.
  s += g(
    rect(-17, -15, 34, 30, C.mustard, { rx: 7 }) +
      rect(-17, 5, 34, 10, '#c98a2a', { rx: 5, opacity: '.5' }),
    {
      transform: `translate(${n(x0 + 52)} ${n(seat - 8)}) rotate(-12)`,
    },
  )
  s += g(
    rect(-16, -15, 32, 30, C.cream, { rx: 7 }) +
      path('M0-8L2.4-2.6L8-2.4L3.6 1.2L5 6.8L0 3.6L-5 6.8L-3.6 1.2L-8-2.4L-2.4-2.6Z', C.red),
    { transform: `translate(${n(x1 - 54)} ${n(seat - 8)}) rotate(10)` },
  )
  const tx = x1 - 118
  let throwS = rect(tx, c.top - 3, 44, 46, C.red, { rx: 5 })
  for (let i = 1; i < 4; i += 1)
    throwS += rect(tx + i * 11 - 1, c.top - 3, 2, 46, C.cream, { opacity: '.7' })
  for (let i = 1; i < 4; i += 1)
    throwS += rect(tx, c.top - 3 + i * 11.5 - 1, 44, 2, C.cream, { opacity: '.7' })
  throwS += rect(tx, c.top + 37, 44, 6, C.redDark, { rx: 3, opacity: '.6' })
  s += throwS
  return s
}

function table(L) {
  const t = L.table
  const cx = (t.x0 + t.x1) / 2
  const rx = (t.x1 - t.x0) / 2
  let s = ''
  s += ell(cx, t.feet + 3, rx * 0.95, 5.5, '#1c0d18', { opacity: '.3' })
  // Splayed legs.
  for (const d of [-1, 1]) {
    s += path(
      `M${n(cx + d * rx * 0.6)} ${n(t.top + 6)}L${n(cx + d * rx * 0.76)} ${n(t.feet)}L${n(cx + d * rx * 0.76 - d * 6)} ${n(t.feet)}L${n(cx + d * rx * 0.6 - d * 8)} ${n(t.top + 6)}Z`,
      C.woodDeep,
    )
  }
  s += rect(cx - rx * 0.6, t.top + 17, rx * 1.2, 3.6, C.woodDeep, { rx: 1.5, opacity: '.8' })
  // Top: an oval slab seen a little from above, like the rug.
  s += ell(cx, t.top + 3.5, rx, 8.5, C.woodDark)
  s += ell(cx, t.top, rx, 8.5, C.wood)
  s += ell(cx, t.top - 0.6, rx - 5, 6.2, '#c98a5c')
  s += ell(cx - rx * 0.3, t.top - 2.4, rx * 0.42, 2, '#e0a878', { opacity: '.7' })
  return s
}

function rug(L) {
  const r = L.rug
  let s = ell(r.cx, r.cy + 3, r.rx + 3, r.ry + 2, '#2a1418', { opacity: '.28' })
  s += ell(r.cx, r.cy, r.rx, r.ry, C.rugCream)
  s += ell(r.cx, r.cy, r.rx - 5, r.ry - 3, 'url(#cz-rug)')
  s += ell(r.cx, r.cy, r.rx - 18, r.ry - 9, 'none', {
    stroke: C.rugCream,
    'stroke-width': 2.2,
    opacity: '.75',
  })
  s += ell(r.cx, r.cy, r.rx - 26, r.ry - 13, 'none', {
    stroke: C.rugDark,
    'stroke-width': 5,
    opacity: '.55',
  })
  // A ring of small diamonds.
  let marks = ''
  const count = Math.round(r.rx / 13)
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2
    const x = r.cx + Math.cos(a) * (r.rx - 11.5)
    const y = r.cy + Math.sin(a) * (r.ry - 6)
    marks += path(
      `M${n(x - 3.4)} ${n(y)}L${n(x)} ${n(y - 1.7)}L${n(x + 3.4)} ${n(y)}L${n(x)} ${n(y + 1.7)}Z`,
      C.mustard,
    )
  }
  s += g(marks, { opacity: '.85' })
  return s
}

// What is in the firebox, back to front: the glow of the ember bed, two logs crossed at the
// back, the tongues of flame (as arguments to `flame`: three big outer ones, three inside
// them, and the bright core), and the log and embers in front.
function fireParts(f) {
  const lw = f.openW * 0.74
  const fh = (f.base - f.openTop) * 0.74
  return {
    bed: rect(f.cx - f.openW / 2, f.openTop, f.openW, f.base - f.openTop, 'url(#cz-ember)'),
    front:
      rect(f.cx - lw / 2 - 2, f.base - 6, lw + 6, 7, '#4a2a1e', { rx: 3.5 }) +
      ell(f.cx, f.base - 5, lw * 0.36, 2.4, C.flameB, { opacity: '.8' }),
    height: fh,
    logs:
      rect(f.cx - lw / 2, f.base - 11, lw, 9, '#5a3324', {
        rx: 4.5,
        transform: `rotate(-5 ${n(f.cx)} ${n(f.base - 7)})`,
      }) +
      rect(f.cx - lw / 2 + 4, f.base - 15, lw, 9, '#6e4029', {
        rx: 4.5,
        transform: `rotate(6 ${n(f.cx)} ${n(f.base - 10)})`,
      }),
    tongues: [
      [f.cx - lw * 0.22, f.base - 9, lw * 0.36, fh * 0.72, C.flameA, -3],
      [f.cx + lw * 0.2, f.base - 9, lw * 0.4, fh * 0.82, C.flameA, 4],
      [f.cx, f.base - 8, lw * 0.5, fh, C.flameA, 1],
      [f.cx - lw * 0.16, f.base - 8, lw * 0.26, fh * 0.52, C.flameB, -2],
      [f.cx + lw * 0.14, f.base - 8, lw * 0.3, fh * 0.66, C.flameB, 3],
      [f.cx + 1, f.base - 8, lw * 0.32, fh * 0.74, C.flameB, 0],
      [f.cx, f.base - 8, lw * 0.19, fh * 0.48, C.flameC, 1],
      [f.cx, f.base - 8, lw * 0.1, fh * 0.28, C.flameD, 0],
    ],
    width: lw,
  }
}

function flame(cx, base, w, h, fill, lean = 0) {
  return path(
    `M${n(cx - w / 2)} ${n(base)}C${n(cx - w * 0.62)} ${n(base - h * 0.42)} ${n(cx - w * 0.1 + lean)} ${n(base - h * 0.62)} ${n(cx + lean)} ${n(base - h)}C${n(cx + w * 0.16 + lean)} ${n(base - h * 0.62)} ${n(cx + w * 0.62)} ${n(base - h * 0.4)} ${n(cx + w / 2)} ${n(base)}Z`,
    fill,
  )
}

function candle(x, shelf, h, w = 6.4) {
  let s = circ(x, shelf - h - 8, 15, 'url(#cz-halo)', { opacity: '.75' })
  s += rect(x - w / 2 - 2, shelf - 3.4, w + 4, 3.4, C.brass, { rx: 1.2 })
  s += rect(x - w / 2, shelf - h - 2, w, h, '#fbf0dc', { rx: 1.4 })
  s += rect(x + w / 2 - 2, shelf - h - 2, 2, h, '#e2cdb0', { rx: 1 })
  s += flame(x, shelf - h - 2.6, 4.6, 9.5, C.flameB) + flame(x, shelf - h - 2.6, 2.6, 6, C.flameD)
  return s
}

function stocking(x, top, colour, cuff, toe) {
  // Hangs from a little loop; the foot points right.
  let s = rect(x - 0.8, top - 3, 1.6, 5, C.brass)
  s += path(
    `M${n(x - 6)} ${n(top + 2)}H${n(x + 6)}V${n(top + 19)}Q${n(x + 6.5)} ${n(top + 23)} ${n(x + 12)} ${n(top + 24)}Q${n(x + 17)} ${n(top + 25.5)} ${n(x + 16)} ${n(top + 30.5)}Q${n(x + 14.5)} ${n(top + 34)} ${n(x + 6)} ${n(top + 34)}Q${n(x - 6)} ${n(top + 34)} ${n(x - 6)} ${n(top + 24)}Z`,
    colour,
  )
  s += path(
    `M${n(x + 10)} ${n(top + 34)}Q${n(x + 16)} ${n(top + 33.5)} ${n(x + 16.2)} ${n(top + 29)}Q${n(x + 12)} ${n(top + 27.6)} ${n(x + 9.4)} ${n(top + 30)}Z`,
    toe,
  )
  s += rect(x - 7.4, top + 1, 14.8, 7, cuff, { rx: 3 })
  return s
}

function garland(x0, x1, y, drop, r) {
  // A swag along the mantel edge: overlapping tufts, berries and lights.
  let tufts = ''
  let extras = ''
  const swags = Math.max(2, Math.round((x1 - x0) / 62))
  const steps = swags * 9
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps
    const x = x0 + (x1 - x0) * t
    const local = (t * swags) % 1
    const yy = y + drop * 4 * local * (1 - local)
    const col = [C.green, C.greenLight, C.greenDark][i % 3]
    tufts += ell(x, yy + 3 + r() * 2, 7.5 + r() * 2.5, 5.2 + r() * 1.6, col)
    if (i % 3 === 1)
      extras += circ(x + 1, yy + 5.5, 2.3, C.berry) + circ(x - 2.6, yy + 7, 1.8, C.berry)
    if (i % 4 === 2)
      extras +=
        circ(x, yy + 2.5, 5.5, 'url(#cz-halo)', { opacity: '.6' }) + circ(x, yy + 2.5, 1.5, C.light)
  }
  return tufts + extras
}

function wreath(cx, cy, R, r) {
  let s = ''
  const count = 22
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2
    s += ell(
      cx + Math.cos(a) * R,
      cy + Math.sin(a) * R,
      R * 0.36,
      R * 0.27,
      [C.green, C.greenLight, C.greenDark][i % 3],
      {
        transform: `rotate(${n((a * 180) / Math.PI + 90)} ${n(cx + Math.cos(a) * R)} ${n(cy + Math.sin(a) * R)})`,
      },
    )
  }
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2 + 0.5
    s += circ(
      cx + Math.cos(a) * R * (0.92 + r() * 0.16),
      cy + Math.sin(a) * R * (0.92 + r() * 0.16),
      R * 0.075,
      C.berry,
    )
  }
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + 1.1
    const x = cx + Math.cos(a) * R
    const y = cy + Math.sin(a) * R
    s += circ(x, y, R * 0.2, 'url(#cz-halo)', { opacity: '.55' }) + circ(x, y, R * 0.05, C.light)
  }
  // Bow.
  const by = cy + R
  s += path(
    `M${n(cx)} ${n(by)}C${n(cx - R * 0.5)} ${n(by - R * 0.36)} ${n(cx - R * 0.56)} ${n(by + R * 0.3)} ${n(cx)} ${n(by)}C${n(cx + R * 0.5)} ${n(by - R * 0.36)} ${n(cx + R * 0.56)} ${n(by + R * 0.3)} ${n(cx)} ${n(by)}Z`,
    C.red,
  )
  s += path(
    `M${n(cx - 1)} ${n(by)}L${n(cx - R * 0.3)} ${n(by + R * 0.56)}L${n(cx - R * 0.08)} ${n(by + R * 0.44)}Z M${n(cx + 1)} ${n(by)}L${n(cx + R * 0.3)} ${n(by + R * 0.56)}L${n(cx + R * 0.08)} ${n(by + R * 0.44)}Z`,
    C.redDark,
  )
  s += circ(cx, by, R * 0.1, C.redDark)
  return s
}

function fireplace(L) {
  const f = L.fire
  const r = rng(5)
  const x0 = f.cx - f.w / 2
  const x1 = f.cx + f.w / 2
  let s = ''
  // The chimney breast stands a little proud of the wall.
  if (f.breast) s += rect(x0 - 10, 0, f.w + 20, f.base, C.breast, { opacity: '.5' })
  // Surround.
  s += rect(x0, f.top, f.w, f.base - f.top, C.stone)
  s += rect(x1 - 9, f.top, 9, f.base - f.top, C.stoneShade, { opacity: '.6' })
  s += rect(x0, f.top, 5, f.base - f.top, C.stoneLight, { opacity: '.6' })
  // Stone courses.
  let joints = ''
  const course = (f.base - f.top) / f.courses
  for (let j = 1; j < f.courses; j += 1) {
    joints += rect(x0, f.top + course * j - 0.7, f.w, 1.4, C.stoneShade)
    const blocks = 3 + (j % 2)
    for (let i = 1; i < blocks; i += 1) {
      joints += rect(
        x0 + (f.w / blocks) * i + (j % 2 ? 6 : -8),
        f.top + course * (j - 1),
        1.4,
        course,
        C.stoneShade,
      )
    }
  }
  s += g(joints, { opacity: '.5' })
  // The firebox and the glow of its ember bed. The fire itself is painted later, over the
  // room's lighting (see `hearthFire`).
  s += path(archPath({ ...f, openW: f.openW + 10, openTop: f.openTop - 6 }), C.stoneShade)
  s += path(archPath(f), C.firebox)
  s += g(fireParts(f).bed, { 'clip-path': 'url(#cz-arch)' })
  // Mantel shelf.
  s += rect(x0 - 12, f.mantel, f.w + 24, 9, C.stoneLight, { rx: 2 })
  s += rect(x0 - 8, f.mantel + 8, f.w + 16, 5, C.stoneShade)
  // Stockings.
  const stock = f.stockings
  const looks = [
    [C.red, '#fbf0dc', '#fbf0dc'],
    ['#2f7a55', '#fbf0dc', C.red],
    ['#f0dcc0', C.red, C.red],
  ]
  stock.forEach((sx, i) => {
    s += stocking(sx, f.mantel + 13, ...looks[i % looks.length])
  })
  // Garland, candles and a plate of cookies for whoever comes down the chimney.
  s += garland(x0 - 8, x1 + 8, f.mantel - 1, f.garlandDrop, r)
  f.candles.forEach(([cx, h]) => {
    s += candle(cx, f.mantel, h)
  })
  if (f.plate) {
    const px = f.plate
    s += ell(px, f.mantel - 0.6, 12, 2.6, '#fbf0dc')
    s +=
      ell(px - 4, f.mantel - 3.4, 5.4, 2.6, '#c98a4b') +
      ell(px + 3.6, f.mantel - 3.6, 5.4, 2.6, '#b9793f')
    s += ell(px, f.mantel - 5.6, 5.4, 2.6, '#d39a59')
    s +=
      circ(px - 1.6, f.mantel - 5.8, 0.8, '#5a3324') +
      circ(px + 1.8, f.mantel - 5.4, 0.8, '#5a3324') +
      circ(px - 5, f.mantel - 3.4, 0.8, '#5a3324')
  }
  if (f.photo) {
    // A photograph of somebody important, propped against the wall.
    const px = f.photo
    const top = f.mantel - 30
    s +=
      rect(px - 11, top, 22, 29, C.brass, { rx: 1.6 }) +
      rect(px - 11, top, 22, 1.6, '#f0cf86', { rx: 0.8 })
    s += rect(px - 8, top + 3, 16, 23, '#f4e3c8')
    s += path(`M${n(px - 7)} ${n(top + 26)}A7 7.4 0 0 1 ${n(px + 7)} ${n(top + 26)}Z`, '#e58a3c')
    s += circ(px, top + 14.4, 5, '#e58a3c')
    s += path(
      `M${n(px - 4.8)} ${n(top + 12.6)}L${n(px - 4.2)} ${n(top + 7)}L${n(px - 0.8)} ${n(top + 10.4)}Z M${n(px + 4.8)} ${n(top + 12.6)}L${n(px + 4.2)} ${n(top + 7)}L${n(px + 0.8)} ${n(top + 10.4)}Z`,
      '#e58a3c',
    )
    s +=
      circ(px - 1.9, top + 14, 0.8, '#2a1930') +
      circ(px + 1.9, top + 14, 0.8, '#2a1930') +
      ell(px, top + 16.4, 2, 1.2, '#fbe9d2')
  }
  if (f.wreath) s += wreath(f.cx, f.wreath.y, f.wreath.r, r)
  return s
}

// The logs and the flames, painted over the room's lighting so the fire is the brightest
// thing in the room and not washed out by its own glow. These flames are still: the fire
// overlay covers them with ones that move, and the painting alone (the scenery picker, the
// cart banner, a visitor who asked for less motion) still shows a lit fire.
function hearthFire(L) {
  const fire = fireParts(L.fire)
  return g(fire.logs + fire.tongues.map((tongue) => flame(...tongue)).join('') + fire.front, {
    'clip-path': 'url(#cz-hearth)',
  })
}

// The stone slab in front of the fire. It lies on the floor, so it is painted after it.
function hearthSlab(L) {
  const f = L.fire
  const x0 = f.cx - f.w / 2
  return (
    rect(x0 - 14, f.base - 1, f.w + 28, f.hearthH, C.stoneLight, { rx: 2 }) +
    rect(x0 - 14, f.base + f.hearthH * 0.55, f.w + 28, f.hearthH * 0.5, C.stoneShade, { rx: 2 })
  )
}

function frames(L) {
  if (!L.frames) return ''
  let s = ''
  for (const [x, y, w, h, kind] of L.frames) {
    s += rect(x - 4, y - 4, w + 8, h + 8, C.brass, { rx: 2 })
    s += rect(x - 4, y - 4, w + 8, 2, '#f0cf86', { rx: 1 })
    s += rect(x, y, w, h, kind === 'cat' ? '#f4e3c8' : '#9dc4d6')
    if (kind === 'cat') {
      // A portrait of somebody important.
      const cx = x + w / 2
      const cy = y + h * 0.62
      s += path(
        `M${n(cx - w * 0.36)} ${n(y + h)}A${n(w * 0.36)} ${n(h * 0.36)} 0 0 1 ${n(cx + w * 0.36)} ${n(y + h)}Z`,
        '#e58a3c',
      )
      s += circ(cx, cy - h * 0.12, w * 0.24, '#e58a3c')
      s += path(
        `M${n(cx - w * 0.23)} ${n(cy - h * 0.2)}L${n(cx - w * 0.2)} ${n(cy - h * 0.46)}L${n(cx - w * 0.04)} ${n(cy - h * 0.3)}Z M${n(cx + w * 0.23)} ${n(cy - h * 0.2)}L${n(cx + w * 0.2)} ${n(cy - h * 0.46)}L${n(cx + w * 0.04)} ${n(cy - h * 0.3)}Z`,
        '#e58a3c',
      )
      s +=
        circ(cx - w * 0.09, cy - h * 0.14, 1.5, '#2a1930') +
        circ(cx + w * 0.09, cy - h * 0.14, 1.5, '#2a1930')
      s += ell(cx, cy - h * 0.05, w * 0.1, h * 0.05, '#fbe9d2')
    } else {
      s += path(
        `M${n(x)} ${n(y + h)}L${n(x + w * 0.3)} ${n(y + h * 0.42)}L${n(x + w * 0.52)} ${n(y + h * 0.7)}L${n(x + w * 0.72)} ${n(y + h * 0.3)}L${n(x + w)} ${n(y + h * 0.78)}V${n(y + h)}Z`,
        '#5f86a6',
      )
      s += path(
        `M${n(x + w * 0.62)} ${n(y + h * 0.5)}L${n(x + w * 0.72)} ${n(y + h * 0.3)}L${n(x + w * 0.82)} ${n(y + h * 0.48)}L${n(x + w * 0.74)} ${n(y + h * 0.44)}Z`,
        '#ffffff',
      )
      s += rect(x, y + h * 0.84, w, h * 0.16, '#ffffff')
      s += circ(x + w * 0.2, y + h * 0.24, 3.2, '#fff3c4')
    }
  }
  return s
}

function bookcase(L) {
  const b = L.bookcase
  if (!b) return ''
  const r = rng(23)
  let s = rect(b.x, b.y, b.w, L.floorTop - b.y - 2, C.woodDeep, { rx: 3 })
  s += rect(b.x + 6, b.y + 6, b.w - 12, L.floorTop - b.y - 14, '#3a2028')
  const shelves = 4
  const sh = (L.floorTop - b.y - 14) / shelves
  const spines = [C.red, C.mustard, C.couchLight, C.cream, '#6f4680', C.greenLight, '#c9773c']
  for (let j = 0; j < shelves; j += 1) {
    const sy = b.y + 6 + sh * (j + 1)
    let x = b.x + 9
    while (x < b.x + b.w - 16) {
      const bw = 5 + r() * 5
      const bh = sh * (0.56 + r() * 0.3)
      if (r() < 0.86)
        s += rect(x, sy - 4 - bh, bw, bh, spines[Math.floor(r() * spines.length)], { rx: 1 })
      x += bw + 1
    }
    s += rect(b.x + 3, sy - 4, b.w - 6, 4, C.woodDark)
  }
  // A plant on top.
  const px = b.x + b.w * 0.5
  s += rect(px - 10, b.y - 14, 20, 14, '#c9773c', { rx: 3 })
  for (const [dx, dy, rot] of [
    [-11, -24, -34],
    [0, -31, 0],
    [11, -24, 34],
    [-5, -22, -14],
    [6, -22, 16],
  ]) {
    s += ell(px + dx, b.y + dy, 5.5, 13, [C.green, C.greenLight][Math.abs(dx) % 2], {
      transform: `rotate(${rot} ${n(px + dx)} ${n(b.y + dy)})`,
    })
  }
  return s
}

function armchair(L) {
  const a = L.armchair
  if (!a) return ''
  let s = ''
  // Floor lamp behind it.
  const lx = a.x + a.w + 26
  s += circ(lx, a.y - 88, 70, 'url(#cz-halo)', { opacity: '.5' })
  s += rect(lx - 1.6, a.y - 78, 3.2, L.floorTop - a.y + 78, C.brass)
  s += ell(lx, L.floorTop + 2, 14, 3.4, C.brass)
  s += path(
    `M${n(lx - 15)} ${n(a.y - 78)}L${n(lx - 22)} ${n(a.y - 44)}H${n(lx + 22)}L${n(lx + 15)} ${n(a.y - 78)}Z`,
    '#f6dfb4',
  )
  s += path(
    `M${n(lx - 15)} ${n(a.y - 78)}L${n(lx - 22)} ${n(a.y - 44)}H${n(lx - 8)}L${n(lx - 6)} ${n(a.y - 78)}Z`,
    '#ffffff',
    { opacity: '.3' },
  )
  // Chair.
  s += ell(a.x + a.w / 2, L.floorTop + 16, a.w * 0.56, 6, '#1c0d18', { opacity: '.3' })
  s += rect(a.x + 8, a.y, a.w - 16, 70, C.mustard, { rx: 22 })
  s += rect(a.x, a.y + 44, a.w, L.floorTop + 12 - a.y - 44, '#c98a2a', { rx: 12 })
  s += rect(a.x + 18, a.y + 40, a.w - 36, 24, '#f0bd5a', { rx: 9 })
  s += rect(a.x - 2, a.y + 34, 24, L.floorTop + 6 - a.y - 34, C.mustard, { rx: 11 })
  s += rect(a.x + a.w - 22, a.y + 34, 24, L.floorTop + 6 - a.y - 34, C.mustard, { rx: 11 })
  return s
}

// The fire's steady light on the wall and the floor.
function firelight(L) {
  const f = L.fire
  return (
    circ(f.cx, f.base - (f.base - f.openTop) * 0.5, L.glowR, 'url(#cz-fireglow)') +
    ell(f.cx, f.base + L.poolDY, L.poolRX, L.poolRY, 'url(#cz-pool)')
  )
}

function lighting(L) {
  // The fire's light, and a faint pink wash under the window.
  return (
    firelight(L) +
    ell(L.win.x + L.win.w / 2, L.winPoolY, L.win.w * 0.62, L.winPoolRY, 'url(#cz-winpool)')
  )
}

function build(L) {
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${L.W}" height="${L.H}" viewBox="0 0 ${L.W} ${L.H}" role="img" aria-label="A firelit living room at Christmas, with snow falling over the city outside">`,
    defs(L),
    wall(L),
    windowView(L),
    windowFrame(L),
    stringLights(L),
    curtains(L),
    frames(L),
    // The fireplace stands in front of the skirting board, so its logs can be seen.
    baseboard(L),
    fireplace(L),
    bookcase(L),
    floor(L),
    hearthSlab(L),
    lighting(L),
    hearthFire(L),
    rug(L),
    couch(L),
    armchair(L),
    table(L),
    rect(0, 0, L.W, L.topShade, 'url(#cz-top)'),
    '</svg>',
  ]
  return parts.join('')
}

// ---------------------------------------------------------------- the two rooms

const desktop = {
  W: 1200,
  H: 600,
  seed: 71,
  floorTop: 425,
  baseH: 12,
  plank: 13,
  stripe: 22,
  topShade: 150,
  win: { x: 385, y: 100, w: 430, h: 235, cols: 4, rows: 3 },
  city: [
    [0.34, 0.56],
    [0.2, 0.42],
    [0.1, 0.27],
  ],
  frameT: 8,
  mullion: 5,
  sill: { x: 368, y: 335, w: 464, h: 13 },
  lightSag: 7,
  lightSpans: 3,
  bulbsPerSpan: 5,
  tieAt: 0.68,
  curtain: { left: 358, right: 842, top: 92, bottom: 404, W: { top: 64, tie: 34, bot: 54 } },
  couch: { x: 430, w: 340, top: 352, seat: 394, base: 440 },
  table: { x0: 370, x1: 494, top: 455, feet: 488 },
  rug: { cx: 600, cy: 512, rx: 312, ry: 58 },
  fire: {
    cx: 936,
    breast: true,
    w: 172,
    mantel: 258,
    top: 270,
    base: 425,
    openW: 92,
    openTop: 318,
    hearthH: 13,
    // How far the fire's moving light reaches: across, above its base and below it.
    light: { down: 57, up: 173, w: 260 },
    courses: 6,
    stockings: [869, 1003],
    garlandDrop: 5,
    candles: [
      [871, 20],
      [886, 30],
      [1005, 24],
    ],
    plate: 968,
    photo: 932,
    wreath: { y: 172, r: 34 },
  },
  frames: null,
  bookcase: { x: 38, y: 168, w: 118 },
  armchair: { x: 1062, y: 352, w: 92 },
  glowR: 330,
  poolDY: 44,
  poolRX: 230,
  poolRY: 62,
  winPoolY: 506,
  winPoolRY: 64,
}

const mobile = {
  W: 430,
  H: 860,
  seed: 29,
  floorTop: 655,
  baseH: 12,
  plank: 15,
  stripe: 20,
  topShade: 190,
  // The top of this painting is kept plain on purpose. A phone that is short for its width
  // (Safari with its toolbars showing) cuts up to about 230 pixels off the top, so the header
  // can sit anywhere in the top 300, and a curtain rod, the top of a window frame or a
  // glazing bar there ends up drawn through the logo or the icons. So the window and the
  // curtains run off the top with no rod, the upper window is one big pane of night sky, and
  // the first line across it is a transom at 318 with the small panes and the string of
  // lights under it. tests/int/cozy-christmas-scenery.int.spec.ts holds this.
  win: { x: 75, y: -12, w: 280, h: 397, cols: 3, transom: 318, view: 235 },
  // The snowy roofs stay under 296, so they are clear of the header on a 600-tall phone too.
  // The far towers stand taller, and they are only soft shapes.
  city: [
    [0.4, 0.62],
    [0.2, 0.38],
    [0.1, 0.27],
  ],
  frameT: 8,
  mullion: 5,
  sill: { x: 58, y: 385, w: 314, h: 13 },
  lightsY: 320.5,
  lightSag: 6,
  lightSpans: 3,
  bulbsPerSpan: 4,
  // Where the tie-backs are: 332, as they were when the curtains started at a rod.
  tieAt: 0.7758,
  curtain: {
    left: 42,
    right: 388,
    top: -14,
    bottom: 432,
    rod: false,
    W: { top: 56, tie: 30, bot: 46 },
  },
  couch: null,
  table: { x0: 176, x1: 290, top: 676, feet: 712 },
  rug: { cx: 215, cy: 748, rx: 204, ry: 62 },
  fire: {
    cx: 350,
    breast: false,
    w: 126,
    mantel: 470,
    top: 482,
    base: 655,
    openW: 76,
    openTop: 536,
    hearthH: 13,
    light: { down: 53, up: 147, w: 200 },
    courses: 6,
    stockings: [298, 398],
    garlandDrop: 5,
    candles: [
      [299, 20],
      [313, 30],
      [402, 24],
    ],
    plate: 0,
    photo: 352,
    wreath: null,
  },
  frames: null,
  bookcase: null,
  armchair: null,
  glowR: 250,
  poolDY: 46,
  poolRX: 170,
  poolRY: 64,
  winPoolY: 742,
  winPoolRY: 60,
}

// ---------------------------------------------------------------- the moving parts

const overlay = (box, css, inner) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${n(box.w)}" height="${n(box.h)}" viewBox="${n(box.x)} ${n(box.y)} ${n(box.w)} ${n(box.h)}"><style>${css}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>${inner}</svg>`

/** What the stylesheet needs to put an overlay where its patch of the painting is. */
const placing = (name, L, box) =>
  `--cozy-${name}-left: ${n(box.x - L.W / 2)}; --cozy-${name}-bottom: ${n(L.H - box.y - box.h)}; --cozy-${name}-width: ${n(box.w)}; --cozy-${name}-height: ${n(box.h)};`

// The mantel candles. The painting keeps its still flames (the scenery picker and the cart
// banner show the painting alone), so each moving flame is a touch bigger than the painted one
// and hides it; the halo is laid over the painted halo and only ever adds light. The three
// burn out of step.
function candleFlames(L) {
  const f = L.fire
  const reach = 17
  const xs = f.candles.map(([x]) => x)
  const tall = Math.max(...f.candles.map(([, h]) => h))
  const short = Math.min(...f.candles.map(([, h]) => h))
  const box = {
    h: Math.ceil(tall - short + reach * 2),
    w: Math.ceil(Math.max(...xs) - Math.min(...xs) + reach * 2),
    x: Math.floor(Math.min(...xs) - reach),
    y: Math.floor(f.mantel - tall - 8 - reach),
  }
  const beats = [
    [0.83, 0],
    [1.07, -0.4],
    [0.94, -0.7],
  ]
  let css =
    '.f,.h{transform-box:fill-box}.f{transform-origin:50% 100%}.h{transform-origin:50% 50%}' +
    '@keyframes f{0%,100%{transform:scale(1,1) rotate(0)}19%{transform:scale(.93,1.12) rotate(-4deg)}37%{transform:scale(1.05,.95) rotate(3deg)}58%{transform:scale(.95,1.16) rotate(5deg)}79%{transform:scale(1.04,.98) rotate(-3deg)}}' +
    '@keyframes h{0%,100%{opacity:.18;transform:scale(.94)}30%{opacity:.6;transform:scale(1.08)}64%{opacity:.3;transform:scale(1)}}'
  let inner =
    '<defs><radialGradient id="h"><stop offset="0" stop-color="#fff0c0" stop-opacity=".95"/><stop offset=".3" stop-color="#ffd98a" stop-opacity=".45"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient></defs>'

  f.candles.forEach(([x, h], index) => {
    const [beat, delay] = beats[index % beats.length]
    const base = f.mantel - h - 2.6

    css += `.f${index}{animation:f ${beat}s ease-in-out ${delay}s infinite}.h${index}{animation:h ${n(beat * 2.2)}s ease-in-out ${delay}s infinite}`
    inner += circ(x, f.mantel - h - 8, 15, 'url(#h)', { class: `h h${index}`, opacity: '.3' })
    inner += g(flame(x, base, 5.6, 11.6, C.flameB) + flame(x, base, 3.1, 7.2, C.flameD), {
      class: `f f${index}`,
    })
  })

  return { box, svg: overlay(box, css, inner) }
}

// The fire. The overlay repaints the inside of the firebox exactly as the painting has it,
// with the still flames left out, and puts moving ones in their place: each tongue sways,
// stretches and changes height on its own beat (the outer ones slowly, the bright core fast),
// small licks of flame come off the top, and sparks drift up and fade. The fire's light on the
// hearth and the floor is in the same picture so that it keeps time with the flames: it
// brightens and dims with the tallest tongue and shimmers with the core.
function fireOverlay(L) {
  const f = L.fire
  const fire = fireParts(f)
  const r = rng(L.seed + 3)
  const between = (a, b) => a + (b - a) * r()
  const n2 = (v) => (Math.round(v * 100) / 100).toString()
  const box = {
    h: f.light.up + f.light.down,
    w: f.light.w,
    x: f.cx - f.light.w / 2,
    y: f.base - f.light.up,
  }
  const open = f.base - f.openTop
  const arch = hearthPath(f)
  // One row per tongue of `fireParts`: seconds for a round, how far it sways (degrees) and how
  // much it stretches. The third is the tallest tongue, which the light follows.
  const moves = [
    [2.3, 6, 0.15],
    [1.9, 6, 0.16],
    [1.6, 5, 0.14],
    [1.3, 7, 0.19],
    [1.1, 7, 0.19],
    [0.9, 6, 0.2],
    [0.55, 4, 0.2],
    [0.43, 3, 0.22],
  ]
  const lead = 2
  let css =
    '.t,.l,.g{transform-box:fill-box}.t,.l{transform-origin:50% 100%}.g{transform-origin:50% 76%}'
  let tongues = ''
  let glowSteps = ''
  let leadTiming = ''

  fire.tongues.forEach((tongue, index) => {
    const [seconds, sway, stretch] = moves[index]
    const delay = -between(0, seconds)
    // Five poses a round, alternately tall and short, a little different each time.
    const at = [0, 21, 42, 62, 81].map((p, k) => (k ? Math.round(p + between(-5, 5)) : 0))
    const poses = at.map((_, k) => {
      const tall = 1 + (k % 2 ? 1 : -1) * stretch * between(0.45, 1)
      return { lean: between(-sway, sway), tall, wide: 1 - (tall - 1) * 0.45 }
    })
    const steps = at
      .map((p, k) => {
        const pose = poses[k]
        return `${k ? `${p}%` : '0%,100%'}{transform:skewX(${n(pose.lean)}deg) scale(${n2(pose.wide)},${n2(pose.tall)})}`
      })
      .join('')

    css += `@keyframes t${index}{${steps}}.t${index}{animation:t${index} ${seconds}s ease-in-out ${n2(delay)}s infinite}`
    tongues += g(flame(...tongue), { class: `t t${index}` })

    if (index === lead) {
      // The light is brightest when this tongue is tallest.
      const lows = Math.min(...poses.map((pose) => pose.tall))
      const highs = Math.max(...poses.map((pose) => pose.tall))

      glowSteps = at
        .map((p, k) => {
          const share = (poses[k].tall - lows) / (highs - lows)
          return `${k ? `${p}%` : '0%,100%'}{opacity:${n2(0.42 + share * 0.58)};transform:scale(${n2(0.96 + share * 0.06)})}`
        })
        .join('')
      leadTiming = `${seconds}s ease-in-out ${n2(delay)}s infinite`
    }
  })

  const shimmer = moves[moves.length - 2][0]

  css += `@keyframes g{${glowSteps}}.g{animation:g ${leadTiming}}`
  css += `@keyframes q{0%,100%{opacity:1}50%{opacity:.84}}.q{animation:q ${shimmer}s ease-in-out infinite}`
  css += `@keyframes b{0%,100%{opacity:.15}50%{opacity:.8}}.b{animation:b ${shimmer}s ease-in-out infinite}`

  // Licks of flame that come away from the top and are gone.
  let licks = ''
  ;[
    [-0.13, 0.5, 1.3, -3],
    [0.12, 0.56, 1.7, 4],
    [0.01, 0.7, 1.1, 1],
  ].forEach(([across, up, seconds, drift], index) => {
    css += `@keyframes l${index}{0%{transform:translate(0,0) scale(1);opacity:0}18%{opacity:.9}100%{transform:translate(${n(drift)}px,${n(-fire.height * 0.34)}px) scale(.3);opacity:0}}.l${index}{animation:l${index} ${seconds}s ease-in ${n2(-between(0, seconds))}s infinite}`
    licks += g(
      flame(
        f.cx + fire.width * across,
        f.base - fire.height * up,
        fire.width * 0.11,
        fire.height * 0.17,
        index === 2 ? C.flameC : C.flameB,
      ),
      { class: `l l${index}` },
    )
  })

  // Sparks: up from the flames, sideways a little, and out before they reach the arch.
  let sparks = ''

  for (let index = 0; index < 7; index += 1) {
    const seconds = between(2, 3.6)
    const rise = open * between(0.34, 0.56)
    const drift = f.openW * between(-0.14, 0.14)

    css += `@keyframes e${index}{0%{transform:translate(0,0);opacity:0}12%{opacity:1}65%{opacity:.85}100%{transform:translate(${n(drift)}px,${n(-rise)}px);opacity:0}}.e${index}{animation:e${index} ${n2(seconds)}s ease-out ${n2(-between(0, seconds))}s infinite}`
    sparks += circ(
      f.cx + fire.width * between(-0.3, 0.3),
      f.base - fire.height * between(0.3, 0.62),
      between(0.9, 1.5),
      index % 3 ? C.flameC : C.flameD,
      { class: `e${index}` },
    )
  }

  const inner =
    `<defs>${fireLight}${emberBed}` +
    '<radialGradient id="w" fy="68%"><stop offset="0" stop-color="#ffe28c" stop-opacity=".52"/><stop offset=".42" stop-color="#ffa452" stop-opacity=".25"/><stop offset="1" stop-color="#ff8c46" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="p"><stop offset="0" stop-color="#ffd27a" stop-opacity=".6"/><stop offset=".6" stop-color="#ffa860" stop-opacity=".22"/><stop offset="1" stop-color="#ffa860" stop-opacity="0"/></radialGradient>' +
    `<clipPath id="a"><path d="${arch}"/></clipPath></defs>` +
    // The firebox as the painting has it, covering the painting's still flames.
    g(path(arch, C.firebox) + fire.bed + firelight(L), { 'clip-path': 'url(#a)' }) +
    // The light, under the fire so the flames stay the brightest thing in the room.
    g(
      g(
        ell(f.cx, box.y + box.h * 0.5, box.w * 0.5, box.h * 0.5, 'url(#w)') +
          ell(f.cx, box.y + box.h * 0.82, box.w * 0.425, box.h * 0.157, 'url(#p)'),
        { class: 'q' },
      ),
      { class: 'g' },
    ) +
    g(
      fire.logs +
        tongues +
        licks +
        fire.front +
        ell(f.cx, f.base - 5, fire.width * 0.36, 2.4, C.flameC, { class: 'b' }) +
        sparks,
      { 'clip-path': 'url(#a)' },
    )

  return { box, svg: overlay(box, css, inner) }
}

const out = nodePath.join(
  nodePath.dirname(fileURLToPath(import.meta.url)),
  '..',
  'public',
  'sceneries',
)

for (const [file, layout] of [
  ['cozy-christmas.svg', desktop],
  ['cozy-christmas-mobile.svg', mobile],
]) {
  const picture = build(layout)

  fs.writeFileSync(nodePath.join(out, file), picture)
  console.log(`wrote public/sceneries/${file} (${Math.round(picture.length / 1024)} KB)`)

  const candles = candleFlames(layout)
  const candlesFile = file.replace('cozy-christmas', 'cozy-christmas-candles')

  fs.writeFileSync(nodePath.join(out, candlesFile), candles.svg)
  console.log(`wrote public/sceneries/${candlesFile}\n  ${placing('candles', layout, candles.box)}`)

  const fire = fireOverlay(layout)
  const fireFile = file.replace('cozy-christmas', 'cozy-christmas-fire')

  fs.writeFileSync(nodePath.join(out, fireFile), fire.svg)
  console.log(`wrote public/sceneries/${fireFile}\n  ${placing('fire', layout, fire.box)}`)
}
