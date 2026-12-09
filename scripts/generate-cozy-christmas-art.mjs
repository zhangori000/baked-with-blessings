// Draws the Cozy Christmas cast and props into public/spawnables/cozy-*.svg: cats and
// kittens in seven coats and every pose, the tree and its ornaments, presents, the box,
// yarn, the toy mouse, mugs, the cat bed, and the sheet of flakes for the window.
//
// Every cat is the same rig (`poses`) painted in a coat (`coats`), so a pose is only drawn
// once. After changing a pose, a coat or a prop below, run:
//
//   node scripts/generate-cozy-christmas-art.mjs
//
// The coats, the poses each kind has, the picture sizes and `baubleSlots` here must match
// src/components/scenery/ecosystem/species/cozy-christmas.ts
// (tests/int/cozy-christmas-scenery.int.spec.ts checks the list of pictures).

import fs from 'node:fs'
import nodePath from 'node:path'
import { fileURLToPath } from 'node:url'

const n = (v) => (Math.round(v * 10) / 10).toString()
const attrs = (o = {}) =>
  Object.entries(o)
    .filter(([, v]) => v !== undefined && v !== null && v !== false)
    .map(([k, v]) => ` ${k}="${typeof v === 'number' ? n(v) : v}"`)
    .join('')
const rect = (x, y, w, h, fill, o = {}) =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}"${attrs(o)}/>`
const ell = (cx, cy, rx, ry, fill, o = {}) =>
  `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}" fill="${fill}"${attrs(o)}/>`
const circ = (cx, cy, r, fill, o = {}) =>
  `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" fill="${fill}"${attrs(o)}/>`
const path = (d, fill, o = {}) => `<path d="${d}" fill="${fill}"${attrs(o)}/>`
const line = (d, stroke, w, o = {}) =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${n(w)}" stroke-linecap="round" stroke-linejoin="round"${attrs(o)}/>`
const g = (inner, o = {}) => `<g${attrs(o)}>${inner}</g>`
const svg = (w, h, inner, css = '') =>
  `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">${
    css
      ? `<style>${css}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>`
      : ''
  }${inner}</svg>`

const out = nodePath.join(
  nodePath.dirname(fileURLToPath(import.meta.url)),
  '..',
  'public',
  'spawnables',
)
let written = 0
function save(name, w, h, inner, css) {
  fs.writeFileSync(nodePath.join(out, `${name}.svg`), svg(w, h, inner, css))
  written += 1
}

const INK = '#2a1930'
const SHADOW = '#2a1418'
const shadow = (cx, cy, rx, ry = 2.6, op = 0.24) => ell(cx, cy, rx, ry, SHADOW, { opacity: n(op) })

// ---------------------------------------------------------------- coats

// Body marks are drawn for a reference body (rx 23, ry 12.5, nose to the right) and head marks
// for a reference head (r 15); the pose scales, turns and clips them.
const tabbyBody = (c) =>
  [-13, -5, 3, 11].map((x) => line(`M${x} -13Q${x + 2.6} -6 ${x - 1} -0.5`, c, 2.8)).join('')
const tabbyHead = (c) =>
  line('M-3.4 -14.4L-2.4 -9.4M2 -15L2.4 -10M7.2 -14.4L6.4 -9.6', c, 2) +
  line('M-14.5 2.4L-9.6 3.4M-14 6.6L-9.8 6.6', c, 1.7)
const tabbyBack = (c) =>
  [-11, -3.5, 4].map((y) => line(`M-9 ${y}Q0 ${y + 3.6} 9 ${y}`, c, 2.6)).join('')

const coats = [
  {
    id: 'orange',
    base: '#ee8f3e',
    shade: '#cf6c26',
    light: '#fde6c6',
    ear: '#f7b9b0',
    nose: '#f08a8a',
    tail: '#ee8f3e',
    rings: '#cf6c26',
    paw: '#fde6c6',
    belly: '#fde6c6',
    body: (k) => tabbyBody(k.shade),
    head: (k) => tabbyHead(k.shade),
    back: (k) => tabbyBack(k.shade),
  },
  {
    id: 'black',
    base: '#352f42',
    shade: '#252030',
    light: '#463e56',
    ear: '#8a6a7c',
    nose: '#a8707c',
    tail: '#352f42',
    paw: '#352f42',
    iris: '#f0dd58',
    whisker: '#cfc7d8',
    rim: '#5a516c',
    body: () => '',
    head: () => '',
    back: () => '',
  },
  {
    id: 'white',
    base: '#fcf7ef',
    shade: '#e0d3c8',
    light: '#ffffff',
    ear: '#f7b9b0',
    nose: '#f08a8a',
    tail: '#fcf7ef',
    paw: '#fcf7ef',
    iris: '#57a9dc',
    whisker: '#b8a9a0',
    body: () => '',
    head: () => '',
    back: () => '',
  },
  {
    id: 'grey',
    base: '#9ca3b2',
    shade: '#6d7586',
    light: '#edf0f4',
    ear: '#f2b4b0',
    nose: '#e88a8f',
    tail: '#9ca3b2',
    rings: '#6d7586',
    paw: '#edf0f4',
    belly: '#edf0f4',
    iris: '#8fce6a',
    body: (k) => tabbyBody(k.shade),
    head: (k) => tabbyHead(k.shade),
    back: (k) => tabbyBack(k.shade),
  },
  {
    id: 'calico',
    base: '#fcf7ef',
    shade: '#e0d3c8',
    light: '#ffffff',
    ear: '#f7b9b0',
    earL: '#ee8f3e',
    earR: '#352f42',
    nose: '#f08a8a',
    tail: '#352f42',
    rings: '#ee8f3e',
    paw: '#fcf7ef',
    whisker: '#b8a9a0',
    body: () =>
      ell(-10, -6.5, 10.5, 7.5, '#ee8f3e') +
      ell(7, -9, 8, 6, '#352f42') +
      circ(17, 3, 4.6, '#ee8f3e'),
    head: () => ell(-7.5, -9, 9.5, 8, '#ee8f3e') + ell(12.5, -8.5, 7, 7.5, '#352f42'),
    back: () =>
      ell(-7, -8, 9, 8, '#ee8f3e') + ell(8, 3, 8, 7.5, '#352f42') + ell(-6, 12, 7, 5, '#352f42'),
  },
  {
    id: 'tuxedo',
    base: '#352f42',
    shade: '#252030',
    light: '#fcf7ef',
    ear: '#8a6a7c',
    nose: '#f08a8a',
    tail: '#352f42',
    tip: '#fcf7ef',
    paw: '#fcf7ef',
    iris: '#9fd66c',
    rim: '#5a516c',
    body: () => ell(14, 6, 12.5, 10, '#fcf7ef'),
    head: () => path('M7 -7.5Q9.6 -1 13.4 3.4L0.6 3.4Q4.6 -1 7 -7.5Z', '#fcf7ef'),
    back: () => '',
  },
  {
    id: 'siamese',
    base: '#f3e6d2',
    shade: '#5c4136',
    light: '#6b4c3f',
    ear: '#8a6558',
    earL: '#5c4136',
    earR: '#5c4136',
    nose: '#3a2924',
    tail: '#5c4136',
    paw: '#5c4136',
    iris: '#57a9dc',
    whisker: '#fff6ea',
    mouth: '#2a1b18',
    body: () => ell(-19, 2, 9, 9, '#e6d3ba'),
    head: () => ell(7, 4.5, 10.5, 9.5, '#6b4c3f', { opacity: '.92' }),
    back: () => '',
  },
]

// ---------------------------------------------------------------- the cat rig

const adult = {
  who: 'cat',
  W: 100,
  H: 84,
  G: 80,
  hr: 15,
  brx: 23,
  bry: 12.5,
  leg: 16,
  lw: 6.6,
  tw: 6.4,
  eye: 1,
}
const kit = {
  who: 'kitten',
  W: 76,
  H: 66,
  G: 62,
  hr: 13.4,
  brx: 14.5,
  bry: 9.6,
  leg: 9,
  lw: 5.4,
  tw: 4.8,
  eye: 1.12,
}

let clipId = 0

function bodyMarks(coat, cx, cy, rx, ry, rot, which = 'body') {
  const marks = coat[which](coat)
  const belly = which === 'body' && coat.belly ? ell(3, 10.5, 17, 6.4, coat.belly) : ''
  const rim =
    which === 'body' && coat.rim
      ? line('M-19 -7.6Q-4 -15.4 14 -9.6', coat.rim, 1.6, { opacity: '.7' })
      : ''
  if (!marks && !belly && !rim) return ''
  const id = `c${(clipId += 1)}`
  return (
    `<clipPath id="${id}"><ellipse rx="23" ry="12.5"/></clipPath>` +
    g(belly + marks + rim, {
      transform:
        `translate(${n(cx)} ${n(cy)}) rotate(${n(rot)}) scale(${n(rx / 23)} ${n(ry / 12.5)})`.replace(
          /(\d)\.0\b/g,
          '$1',
        ),
      'clip-path': `url(#${id})`,
    })
  )
}

function body(coat, cx, cy, rx, ry, rot = 0, which = 'body') {
  return (
    ell(
      cx,
      cy,
      rx,
      ry,
      coat.base,
      rot ? { transform: `rotate(${n(rot)} ${n(cx)} ${n(cy)})` } : {},
    ) + bodyMarks(coat, cx, cy, rx, ry, rot, which)
  )
}

function ear(coat, side, back) {
  // Reference head r 15. `side` -1 is the far-left ear, 1 the right one.
  const col = (side < 0 ? coat.earL : coat.earR) ?? coat.base
  const outer = side < 0 ? 'M-13 -6.5L-11 -23.5L-1 -12.5Z' : 'M3 -13.5L12.6 -23L14 -6.5Z'
  const inner = side < 0 ? 'M-10.6 -9.4L-9.8 -18.6L-4.6 -12.6Z' : 'M6.6 -13.2L11.4 -18.4L12 -9.6Z'
  const pivot = side < 0 ? '-7 -10' : '9 -11'
  return g(
    path(outer, col, { stroke: col, 'stroke-width': 2, 'stroke-linejoin': 'round' }) +
      path(inner, coat.ear),
    back ? { transform: `rotate(${side < 0 ? -30 : 34} ${pivot})` } : {},
  )
}

function eyes(coat, K, kind) {
  const s = K.eye
  const at = [
    [1.4, -1.8, 2.5 * s, 3.1 * s],
    [12, -1.8, 2 * s, 2.9 * s],
  ]
  if (kind === 'closed') {
    return line(
      'M-1.4 -1.4Q1.4 1.6 4.2 -1.4M9.6 -1.4Q12 1.4 14.2 -1.4',
      coat.iris && coat.base === '#352f42' ? '#12101a' : INK,
      1.3,
    )
  }
  if (kind === 'happy') {
    return line(
      'M-1.4 -0.4Q1.4 -3.6 4.2 -0.4M9.6 -0.4Q12 -3.4 14.2 -0.4',
      coat.base === '#352f42' ? '#12101a' : INK,
      1.3,
    )
  }
  let s2 = ''
  for (const [x, y, rx, ry] of at) {
    if (kind === 'wide') {
      s2 +=
        ell(x, y - 0.4, rx * 1.45, ry * 1.3, '#ffffff') +
        ell(x + 0.3, y - 0.2, rx * 0.5, ry * 0.52, INK)
    } else if (coat.iris) {
      s2 +=
        ell(x, y, rx * 1.12, ry * 1.04, coat.iris) +
        ell(x + 0.2, y, rx * 0.56, ry * 0.86, '#17131f') +
        circ(x - rx * 0.4, y - ry * 0.42, 0.75, '#ffffff')
    } else {
      s2 += ell(x, y, rx, ry, INK) + circ(x - rx * 0.36, y - ry * 0.4, 0.85, '#ffffff')
    }
    if (kind === 'half') {
      s2 += path(
        `M${n(x - rx * 1.5)} ${n(y - ry * 1.3)}H${n(x + rx * 1.5)}V${n(y - ry * 0.1)}H${n(x - rx * 1.5)}Z`,
        coat.id === 'siamese' ? coat.light : coat.base,
      )
    }
  }
  if (kind === 'half')
    s2 += line('M-1.2 -1.6H4M9.8 -1.6H14', coat.base === '#352f42' ? '#12101a' : INK, 1)
  return s2
}

/** The head, face turned a little to the viewer, looking right. */
function head(coat, K, cx, cy, o = {}) {
  const k = K.hr / 15
  const muzzle = coat.id === 'black' ? coat.light : coat.id === 'siamese' ? coat.light : coat.light
  const id = `c${(clipId += 1)}`
  const marks = coat.head(coat)
  let s = ear(coat, -1, o.earsBack) + ear(coat, 1, o.earsBack)
  s += circ(0, 0, 15, coat.base)
  if (marks)
    s +=
      `<clipPath id="${id}"><circle r="15"/></clipPath>` + g(marks, { 'clip-path': `url(#${id})` })
  // Cheek fluff, muzzle, nose and mouth.
  s += ell(7, 6.4, 7.4, 5.2, muzzle, coat.id === 'black' ? { opacity: '.75' } : {})
  s += ell(-2.6, 5, 2.6, 1.6, '#f29a8e', {
    opacity: coat.id === 'black' || coat.id === 'tuxedo' ? '.35' : '.6',
  })
  s += path('M5.4 2.8H9.6L7.5 5.2Z', coat.nose, {
    stroke: coat.nose,
    'stroke-width': 0.8,
    'stroke-linejoin': 'round',
  })
  const mouthInk = coat.mouth ?? (coat.id === 'black' ? '#17131f' : '#6a4a4a')
  s +=
    o.mouth === 'open'
      ? path('M4.6 6.4Q7.5 12.4 10.4 6.4Z', '#b8505a') +
        line('M4.6 6.4Q7.5 7.6 10.4 6.4', mouthInk, 0.8)
      : line('M7.5 5.4V6.6M7.5 6.6Q5.8 8.6 4.2 7.2M7.5 6.6Q9.2 8.6 10.8 7.2', mouthInk, 0.85)
  s += eyes(coat, K, o.eyes ?? 'open')
  const w = coat.whisker ?? '#fffaf0'
  s += line('M0.6 6.2L-7.4 4.8M0.8 7.8L-7 9M13.6 6.2L20.4 4.8M13.6 7.8L20 9.2', w, 0.6, {
    opacity: '.75',
  })
  return g(s, {
    transform: `translate(${n(cx)} ${n(cy)}) rotate(${n(o.tilt ?? 0)}) scale(${n(k)})`,
  })
}

/** The back of the head, for a cat seen from behind. */
function headBack(coat, K, cx, cy) {
  const k = K.hr / 15
  const earL = coat.earL ?? coat.base
  const earR = coat.earR ?? coat.base
  let s = g(
    path('M-13.6 -6L-10 -23L-1.6 -12.4Z', earL, {
      stroke: earL,
      'stroke-width': 2,
      'stroke-linejoin': 'round',
    }),
    { class: 'e' },
  )
  s += path('M13.6 -6L10 -23L1.6 -12.4Z', earR, {
    stroke: earR,
    'stroke-width': 2,
    'stroke-linejoin': 'round',
  })
  s += circ(0, 0, 15, coat.base)
  const marks =
    coat.id === 'calico'
      ? ell(-8, -8, 9, 8, '#ee8f3e') + ell(11, -7, 7, 8, '#352f42')
      : coat.rings && coat.id !== 'calico'
        ? line('M-5 -14L-4.4 -8.6M0 -15V-9M5 -14L4.4 -8.6', coat.shade, 2)
        : ''
  if (marks) {
    const id = `c${(clipId += 1)}`
    s +=
      `<clipPath id="${id}"><circle r="15"/></clipPath>` + g(marks, { 'clip-path': `url(#${id})` })
  }
  return g(s, { transform: `translate(${n(cx)} ${n(cy)}) scale(${n(k)})` })
}

function tail(coat, d, w, o = {}) {
  let s = line(d, coat.tail, w)
  if (coat.rings)
    s += `<path d="${d}" fill="none" stroke="${coat.rings}" stroke-width="${n(w)}" stroke-dasharray="${n(w * 0.42)} ${n(w * 1.05)}" stroke-dashoffset="${n(-w * 0.9)}"/>`
  if (coat.tip)
    s += `<path d="${d}" fill="none" stroke="${coat.tip}" stroke-width="${n(w)}" stroke-linecap="round" pathLength="100" stroke-dasharray="0 82 18 100"/>`
  return g(s, o)
}

const legCol = (coat, far) => (coat.id === 'siamese' ? coat.shade : far ? coat.shade : coat.base)
function leg(coat, x1, y1, x2, y2, w, far, o = {}) {
  let s = line(`M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}`, legCol(coat, far), w)
  // The paw: socks on a tuxedo, cream toes on a tabby.
  s += ell(
    x2 + 0.8,
    y2 + 0.2,
    w * 0.62,
    w * 0.44,
    far && coat.paw === coat.base ? coat.shade : coat.paw,
  )
  return g(s, o)
}

// ---------------------------------------------------------------- poses

const css = {
  walk: '.a,.b{transform-box:fill-box;transform-origin:50% 0}.a{animation:s .44s ease-in-out infinite alternate}.b{animation:s .44s ease-in-out infinite alternate-reverse}.t{transform-box:fill-box;transform-origin:100% 100%;animation:t 1.6s ease-in-out infinite alternate}@keyframes s{from{transform:rotate(-17deg)}to{transform:rotate(17deg)}}@keyframes t{from{transform:rotate(-5deg)}to{transform:rotate(7deg)}}',
  run: '.a,.b{transform-box:fill-box}.a{transform-origin:0 0;animation:f .16s ease-in-out infinite alternate}.b{transform-origin:100% 0;animation:h .16s ease-in-out infinite alternate}@keyframes f{from{transform:rotate(6deg)}to{transform:rotate(58deg)}}@keyframes h{from{transform:rotate(-6deg)}to{transform:rotate(-56deg)}}',
  sit: '.t{transform-box:fill-box;transform-origin:100% 100%;animation:t 2.4s ease-in-out infinite alternate}@keyframes t{0%,70%{transform:rotate(0)}100%{transform:rotate(9deg)}}',
  sleep:
    '.br{transform-box:fill-box;transform-origin:50% 100%;animation:br 3s ease-in-out infinite}.z{animation:z 3s ease-out infinite}.z2{animation-delay:-1.5s}@keyframes br{50%{transform:scaleY(1.05)}}@keyframes z{0%{opacity:0;transform:translate(0,3px)}30%{opacity:.9}100%{opacity:0;transform:translate(4px,-9px)}}',
  swat: '.p{animation:p .2s ease-in-out infinite alternate}@keyframes p{from{transform:rotate(-26deg)}to{transform:rotate(22deg)}}.t{transform-box:fill-box;transform-origin:50% 0;animation:t .7s ease-in-out infinite alternate}@keyframes t{from{transform:rotate(-12deg)}to{transform:rotate(12deg)}}',
  climb:
    '.t{transform-box:fill-box;transform-origin:50% 0;animation:t 1.1s ease-in-out infinite alternate}@keyframes t{from{transform:rotate(-12deg)}to{transform:rotate(12deg)}}',
  bat: '.p{animation:p .22s ease-in-out infinite alternate}@keyframes p{from{transform:rotate(-20deg)}to{transform:rotate(26deg)}}',
  crouch:
    '.w{transform-box:fill-box;transform-origin:50% 100%;animation:w .13s ease-in-out infinite alternate}.t{transform-box:fill-box;transform-origin:100% 50%;animation:t .3s ease-in-out infinite alternate}@keyframes w{from{transform:rotate(-6deg)}to{transform:rotate(6deg)}}@keyframes t{from{transform:rotate(-8deg)}to{transform:rotate(10deg)}}',
  back: '.t{transform-box:fill-box;transform-origin:0 0;animation:t 1.7s ease-in-out infinite alternate}.e{transform-box:fill-box;transform-origin:60% 100%;animation:e 4.6s ease-in-out infinite}@keyframes t{from{transform:rotate(-12deg)}to{transform:rotate(14deg)}}@keyframes e{0%,86%,100%{transform:rotate(0)}90%,96%{transform:rotate(-16deg)}93%{transform:rotate(4deg)}}',
  tumble:
    '.a,.b{transform-box:fill-box;transform-origin:50% 100%}.a{animation:k .3s ease-in-out infinite alternate}.b{animation:k .3s ease-in-out infinite alternate-reverse}@keyframes k{from{transform:rotate(-14deg)}to{transform:rotate(14deg)}}',
  peek: '.e{transform-box:fill-box;transform-origin:50% 100%;animation:e 3.8s ease-in-out infinite}@keyframes e{0%,84%,100%{transform:rotate(0)}88%,94%{transform:rotate(-14deg)}91%{transform:rotate(4deg)}}',
}

const poses = {
  sit(coat, K) {
    const { G, brx, bry, hr, lw, tw } = K
    const cx = K.W * 0.46
    const hx = cx - brx * 0.28
    let s = shadow(cx - 2, G + 0.6, brx * 1.1)
    s += tail(
      coat,
      `M${n(hx - brx * 0.5)} ${n(G - 4)}Q${n(hx - brx * 1.0)} ${n(G - 0.5)} ${n(hx - brx * 1.04)} ${n(G - bry * 0.9)}`,
      tw,
      { class: 't' },
    )
    s += leg(
      coat,
      cx + brx * 0.36 + lw * 0.6,
      G - bry * 1.5,
      cx + brx * 0.36 + lw * 0.6,
      G - 2.4,
      lw * 0.92,
      true,
    )
    s += ell(hx, G - bry * 0.84, brx * 0.63, bry * 0.9, coat.base)
    s += body(coat, cx + brx * 0.06, G - bry * 1.42, brx * 0.52, bry * 1.46, -9)
    s += ell(hx + brx * 0.3, G - 2.6, lw * 0.95, 2.9, coat.paw)
    s += leg(coat, cx + brx * 0.3, G - bry * 1.6, cx + brx * 0.3, G - 2.4, lw, false)
    s += head(coat, K, cx + brx * 0.3, G - bry * 2.5 - hr * 0.72)
    return s
  },
  walk(coat, K) {
    const { G, brx, bry, hr, lw, tw } = K
    const cx = K.W * 0.43
    const cy = G - K.leg - bry * 0.5
    const top = cy + bry * 0.25
    let s = shadow(cx + 3, G + 0.6, brx * 1.3)
    s += tail(
      coat,
      `M${n(cx - brx * 0.9)} ${n(cy - bry * 0.2)}Q${n(cx - brx - tw * 1.7)} ${n(cy - bry * 0.3)} ${n(cx - brx - tw * 1.1)} ${n(cy - bry - hr * 0.8)}`,
      tw,
      { class: 't' },
    )
    s += leg(coat, cx - brx * 0.5, top, cx - brx * 0.5, G - 2.2, lw * 0.94, true, { class: 'b' })
    s += leg(coat, cx + brx * 0.7, top, cx + brx * 0.7, G - 2.2, lw * 0.94, true, { class: 'a' })
    s += body(coat, cx, cy, brx, bry)
    s += leg(coat, cx - brx * 0.68, top, cx - brx * 0.68, G - 2.2, lw, false, { class: 'a' })
    s += leg(coat, cx + brx * 0.52, top, cx + brx * 0.52, G - 2.2, lw, false, { class: 'b' })
    s += head(coat, K, cx + brx * 0.84 + hr * 0.26, cy - bry * 0.52 - hr * 0.4)
    return s
  },
  run(coat, K) {
    const { G, brx, bry, hr, lw, tw, leg: L } = K
    const cx = K.W * 0.46
    const cy = G - L * 0.9 - bry * 0.35
    let s = shadow(cx + 2, G + 0.6, brx * 1.25, 2.2, 0.16)
    s += tail(
      coat,
      `M${n(cx - brx * 0.95)} ${n(cy - 1)}Q${n(cx - brx - tw * 1.8)} ${n(cy - bry * 0.9)} ${n(cx - brx - tw * 3.1)} ${n(cy - bry * 0.3)}`,
      tw,
    )
    s += leg(coat, cx - brx * 0.62, cy + 2, cx - brx * 0.62 - L * 0.86, G - 6.5, lw * 0.94, true, {
      class: 'b',
    })
    s += leg(coat, cx + brx * 0.74, cy + 2, cx + brx * 0.74 + L * 0.9, G - 7, lw * 0.94, true, {
      class: 'a',
    })
    s += body(coat, cx, cy, brx * 1.08, bry * 0.9, -5)
    s += leg(coat, cx - brx * 0.78, cy + 2.4, cx - brx * 0.78 - L * 0.9, G - 3.2, lw, false, {
      class: 'b',
    })
    s += leg(coat, cx + brx * 0.6, cy + 2.4, cx + brx * 0.6 + L * 0.94, G - 3.6, lw, false, {
      class: 'a',
    })
    s += head(coat, K, cx + brx * 0.98 + hr * 0.2, cy - bry * 0.42 - hr * 0.22, {
      earsBack: true,
      tilt: -4,
    })
    return s
  },
  sleep(coat, K) {
    const { G, brx, bry, hr, tw } = K
    const cx = K.W * 0.48
    let s = shadow(cx + 1, G + 0.6, brx * 1.24)
    s += g(body(coat, cx - 2, G - bry * 0.96, brx * 1.02, bry * 0.98), { class: 'br' })
    s += head(coat, K, cx + brx * 0.52, G - hr * 0.8, { eyes: 'closed', tilt: 13 })
    s += tail(
      coat,
      `M${n(cx - brx * 0.98)} ${n(G - 5)}Q${n(cx - brx * 0.2)} ${n(G + 2)} ${n(cx + brx * 0.2)} ${n(G - 3)}`,
      tw * 1.05,
    )
    s += ell(cx + brx * 0.9, G - 2.6, 4.2, 2.6, coat.paw)
    const zx = cx + brx * 0.8
    const zy = G - hr * 1.9
    const z = (x, y, k) =>
      line(`M${n(x)} ${n(y)}h${n(4 * k)}l${n(-4 * k)} ${n(4.6 * k)}h${n(4 * k)}`, '#fff1d6', 1.2)
    s += g(z(zx, zy, 1), { class: 'z' }) + g(z(zx + 6, zy - 7, 0.8), { class: 'z z2' })
    return s
  },
  loaf(coat, K) {
    const { G, brx, bry, hr, tw } = K
    const cx = K.W * 0.45
    let s = shadow(cx + 2, G + 0.6, brx * 1.2)
    s += tail(
      coat,
      `M${n(cx - brx * 0.92)} ${n(G - 5)}Q${n(cx - brx * 0.5)} ${n(G + 1.6)} ${n(cx - brx * 0.02)} ${n(G - 2.6)}`,
      tw,
    )
    s += body(coat, cx, G - bry * 0.98, brx * 0.98, bry)
    s += ell(cx + brx * 0.56, G - bry * 1.06, brx * 0.44, bry * 1.04, coat.base)
    s +=
      ell(cx + brx * 0.5, G - 2.5, 4.3, 2.7, coat.paw) +
      ell(cx + brx * 0.84, G - 2.5, 4.3, 2.7, coat.paw)
    s += head(coat, K, cx + brx * 0.62, G - bry * 1.5 - hr * 0.6, { eyes: 'closed' })
    return s
  },
  // Only what shows above the rim of a box: the rim sits 8 below the paws' tops.
  peek(coat, K) {
    const { G, hr } = K
    const cx = K.W * 0.5
    const rim = G - 8
    let s = path(
      `M${n(cx - hr * 0.98)} ${n(rim + 1)}A${n(hr * 0.98)} 7 0 0 1 ${n(cx + hr * 0.98)} ${n(rim + 1)}Z`,
      coat.base,
    )
    s += head(coat, K, cx - 3.2 * (hr / 15), rim - hr * 0.7)
    for (const px of [cx - hr * 0.66, cx + hr * 0.5])
      s += rect(px - 3.6, rim - 4.2, 7.2, 9.4, coat.paw, { rx: 3.4 })
    return s
  },
  climb(coat, K, swat) {
    const { H, brx, bry, hr, lw, tw } = K
    const cx = K.W * 0.5
    const cy = H * 0.61
    const ry = brx * 0.84
    const rx = bry * 1.02
    const sh = cy - ry * 0.62
    const hip = cy + ry * 0.62
    let s = tail(
      coat,
      `M${n(cx)} ${n(cy + ry - 3)}Q${n(cx - 7)} ${n(cy + ry + 6)} ${n(cx - 2)} ${n(H - 2.6)}`,
      tw,
      { class: 't' },
    )
    s += leg(coat, cx - rx * 0.6, hip, cx - rx * 1.36, hip + 6.5, lw, false)
    s += leg(coat, cx + rx * 0.6, hip, cx + rx * 1.36, hip + 6.5, lw, false)
    s += leg(coat, cx - rx * 0.6, sh, cx - rx * 1.4, sh - 8.4, lw, false)
    const arm = swat
      ? leg(coat, cx + rx * 0.6, sh, cx + rx * 1.9, sh - 5, lw, false, {
          class: 'p',
          style: `transform-origin:${n(cx + rx * 0.6)}px ${n(sh)}px`,
        })
      : leg(coat, cx + rx * 0.6, sh, cx + rx * 1.4, sh - 8.4, lw, false)
    s += arm
    s += body(coat, cx, cy, rx, ry, 0, 'back')
    s += head(coat, K, cx - 3 * (hr / 15), cy - ry - hr * 0.36, swat ? { eyes: 'wide' } : {})
    return s
  },
  swat(coat, K) {
    return poses.climb(coat, K, true)
  },
  bat(coat, K) {
    const { G, brx, bry, hr, lw, tw, leg: L } = K
    const cx = K.W * 0.44
    const hx = cx - brx * 0.28
    const sx = cx + brx * 0.34
    const sy = G - bry * 1.86
    let s = shadow(cx - 2, G + 0.6, brx * 1.1)
    s += tail(
      coat,
      `M${n(hx - brx * 0.5)} ${n(G - 4)}Q${n(hx - brx * 1.0)} ${n(G - 0.5)} ${n(hx - brx * 1.04)} ${n(G - bry * 0.9)}`,
      tw,
    )
    s += leg(
      coat,
      cx + brx * 0.36 + lw * 0.6,
      G - bry * 1.5,
      cx + brx * 0.36 + lw * 0.6,
      G - 2.4,
      lw * 0.92,
      true,
    )
    s += ell(hx, G - bry * 0.84, brx * 0.63, bry * 0.9, coat.base)
    s += body(coat, cx + brx * 0.06, G - bry * 1.42, brx * 0.52, bry * 1.46, -9)
    s += ell(hx + brx * 0.3, G - 2.6, lw * 0.95, 2.9, coat.paw)
    s += head(coat, K, cx + brx * 0.28, G - bry * 2.5 - hr * 0.72, { tilt: 5 })
    s += leg(coat, sx, sy, sx + L * 1.06, sy - L * 0.16, lw, false, {
      class: 'p',
      style: `transform-origin:${n(sx)}px ${n(sy)}px`,
    })
    return s
  },
  crouch(coat, K) {
    const { G, brx, bry, hr, tw } = K
    const cx = K.W * 0.42
    let s = shadow(cx + 4, G + 0.6, brx * 1.5)
    s += tail(
      coat,
      `M${n(cx - brx * 0.95)} ${n(G - bry * 1.25)}Q${n(cx - brx * 1.42)} ${n(G - bry * 1.5)} ${n(cx - brx * 1.72)} ${n(G - bry * 0.9)}`,
      tw,
      { class: 't' },
    )
    s += body(coat, cx, G - bry * 0.82, brx * 1.04, bry * 0.8, 7)
    s += g(
      ell(cx - brx * 0.6, G - bry * 1.02, brx * 0.5, bry * 0.96, coat.base) +
        ell(cx - brx * 0.5, G - 2.6, 5.2, 2.8, coat.paw),
      { class: 'w' },
    )
    s +=
      ell(cx + brx * 1.26, G - 2.4, 5, 2.6, coat.paw === coat.base ? coat.shade : coat.paw) +
      ell(cx + brx * 1.02, G - 2.4, 5, 2.6, coat.paw)
    s += head(coat, K, cx + brx * 0.94, G - hr * 0.92, { eyes: 'wide', tilt: 4 })
    return s
  },
  // Arched, on tiptoe, tail like a bottle brush.
  puff(coat, K) {
    const { G, brx, bry, lw, tw, leg: L } = K
    const cx = K.W * 0.46
    const base = G - L * 0.86
    let s = shadow(cx, G + 0.6, brx * 1.1, 2.2, 0.16)
    const tx = cx - brx * 0.98
    let spikes = ''
    for (let i = 0; i < 6; i += 1) {
      const y = base - bry * 0.3 - i * (bry * 0.52)
      spikes += path(
        `M${n(tx - tw)} ${n(y)}l${n(-tw * 0.8)} ${n(-bry * 0.2)}l${n(tw * 0.8)} ${n(-bry * 0.3)}Z M${n(tx + tw * 0.9)} ${n(y)}l${n(tw * 0.8)} ${n(-bry * 0.2)}l${n(-tw * 0.8)} ${n(-bry * 0.3)}Z`,
        coat.tail,
      )
    }
    s +=
      ell(tx + tw * 0.5, base - bry * 1.8, tw * 1.12, bry * 1.9, coat.tail) +
      g(spikes, { transform: `translate(${n(tw * 0.5)} ${n(-bry * 0.1)})` })
    for (const [x, far] of [
      [cx - brx * 0.52, true],
      [cx + brx * 0.74, true],
      [cx - brx * 0.74, false],
      [cx + brx * 0.52, false],
    ]) {
      s += leg(coat, x, base - 3, x + (x < cx ? -1.5 : 1.5), G - 2.2, lw * 0.9, far)
    }
    s += body(coat, cx, base - bry * 0.72, brx * 0.98, bry * 1.02)
    s += ell(cx - brx * 0.12, base - bry * 1.5, brx * 0.66, bry * 0.86, coat.base)
    let fur = ''
    for (let i = 0; i < 5; i += 1) {
      const x = cx - brx * 0.62 + i * brx * 0.25
      const y =
        base -
        bry * 1.5 -
        Math.sqrt(Math.max(0, 1 - ((x - (cx - brx * 0.12)) / (brx * 0.66)) ** 2)) * bry * 0.86
      fur += path(
        `M${n(x - 3.2)} ${n(y + 2.4)}L${n(x - 0.6)} ${n(y - 4.4)}L${n(x + 3.2)} ${n(y + 2.4)}Z`,
        coat.base,
      )
    }
    s += fur
    s += head(coat, K, cx + brx * 0.96, base - bry * 0.5, {
      earsBack: true,
      eyes: 'wide',
      mouth: 'open',
    })
    return s
  },
  // Seen from behind, sitting on a ledge: the tail hangs below the seat line, which is 14
  // above G for a cat and 8 for a kitten (`backSeat` in the species file).
  back(coat, K) {
    const { G, brx, bry, hr, tw } = K
    const cx = K.W * 0.5
    const hang = K.who === 'kitten' ? 8 : 14
    const S = G - hang
    let s = tail(
      coat,
      `M${n(cx + brx * 0.36)} ${n(S - 3)}Q${n(cx + brx * 0.8)} ${n(S + hang * 0.43)} ${n(cx + brx * 0.5)} ${n(S + hang + 1)}`,
      tw,
      { class: 't' },
    )
    s += ell(cx, S - bry * 0.62, brx * 0.78, bry * 0.82, coat.base)
    s += body(coat, cx, S - bry * 1.5, brx * 0.58, bry * 1.5, 0, 'back')
    s += headBack(coat, K, cx, S - bry * 2.6 - hr * 0.52)
    return s
  },
  // Belly up, paws in the air.
  tumble(coat, K) {
    const { G, brx, bry, hr, lw, tw, leg: L } = K
    const cx = K.W * 0.44
    let s = shadow(cx + 2, G + 0.6, brx * 1.3)
    s += tail(
      coat,
      `M${n(cx - brx * 0.92)} ${n(G - 5)}Q${n(cx - brx * 1.4)} ${n(G - 1)} ${n(cx - brx * 1.6)} ${n(G - 9)}`,
      tw,
    )
    const up = G - bry * 1.5
    s += leg(coat, cx - brx * 0.5, up + 3, cx - brx * 0.62, up - L * 0.8, lw, true, { class: 'a' })
    s += leg(coat, cx + brx * 0.34, up + 3, cx + brx * 0.4, up - L * 0.8, lw, true, { class: 'b' })
    s += body(coat, cx, G - bry * 0.94, brx, bry * 0.94, 180)
    s += ell(cx + 1, G - bry * 1.2, brx * 0.68, bry * 0.5, coat.belly ?? coat.light, {
      opacity: coat.id === 'black' ? '.5' : '.9',
    })
    s += leg(coat, cx - brx * 0.2, up + 3, cx - brx * 0.3, up - L * 0.9, lw, false, { class: 'b' })
    s += leg(coat, cx + brx * 0.62, up + 3, cx + brx * 0.74, up - L * 0.9, lw, false, {
      class: 'a',
    })
    s += head(coat, K, cx + brx * 0.98, G - hr * 0.86, { eyes: 'happy', mouth: 'open', tilt: 24 })
    return s
  },
}

const poseCss = { swat: css.swat }
const adultPoses = [
  'sit',
  'walk',
  'run',
  'sleep',
  'loaf',
  'peek',
  'climb',
  'swat',
  'bat',
  'crouch',
  'puff',
  'back',
]
const kittenPoses = [
  'sit',
  'walk',
  'run',
  'sleep',
  'peek',
  'climb',
  'bat',
  'crouch',
  'puff',
  'tumble',
  'back',
]

for (const coat of coats) {
  for (const [K, list] of [
    [adult, adultPoses],
    [kit, kittenPoses],
  ]) {
    for (const pose of list) {
      clipId = 0
      save(
        `cozy-${K.who}-${coat.id}-${pose}`,
        K.W,
        K.H,
        poses[pose](coat, K),
        poseCss[pose] ?? css[pose] ?? '',
      )
    }
  }
}

// Tray tiles.
clipId = 0
save('cozy-cat', adult.W, adult.H, poses.sit(coats[0], adult), css.sit)
clipId = 0
save('cozy-kitten', kit.W, kit.H, poses.sit(coats[3], kit), css.sit)

// ---------------------------------------------------------------- props

const P = {
  green: '#2f6b4a',
  greenLight: '#44905f',
  greenDark: '#22513a',
  greenDeep: '#1a4030',
  gold: '#f2c14e',
  goldDark: '#d19a2e',
  red: '#d9433c',
  redDark: '#a8302f',
  cream: '#fbf0dc',
  wood: '#8a5334',
  woodDeep: '#6e3f2a',
  light: '#ffe9b0',
}

function tier(cx, top, bottom, half, scallops, fill) {
  // One layer of boughs: a triangle with a drooping, scalloped hem.
  let d = `M${n(cx)} ${n(top)}L${n(cx + half)} ${n(bottom)}`
  const step = (half * 2) / scallops
  for (let i = 0; i < scallops; i += 1) {
    const x1 = cx + half - step * (i + 1)
    d += `Q${n(x1 + step / 2)} ${n(bottom + 7)} ${n(x1)} ${n(bottom - (i === scallops - 1 ? 0 : 1.5))}`
  }
  return path(`${d}Z`, fill)
}

// Where ornaments hang, as shares of the tree picture (x from the left edge, y from the top).
// The species file keeps the same list.
const baubleSlots = [
  [0.5, 0.25],
  [0.36, 0.4],
  [0.64, 0.42],
  [0.5, 0.56],
  [0.27, 0.62],
  [0.73, 0.64],
  [0.4, 0.78],
  [0.62, 0.8],
]
const baubleColours = [
  ['red', '#d9433c', '#a8302f'],
  ['gold', '#f2c14e', '#d19a2e'],
  ['blue', '#5aa7d6', '#3a7fb0'],
  ['pink', '#f29ab0', '#d46f8c'],
]

function fir(withBaubles) {
  const W = 120
  const H = 192
  const cx = 60
  let s = shadow(cx, 189, 40, 3, 0.26)
  // Trunk in a red bucket.
  s += rect(cx - 5.5, 150, 11, 26, P.woodDeep)
  s += path(`M${cx - 15} 168H${cx + 15}L${cx + 11.5} 188.5H${cx - 11.5}Z`, P.red)
  s += path(`M${cx + 6} 168H${cx + 15}L${cx + 11.5} 188.5H${cx + 4}Z`, P.redDark, { opacity: '.6' })
  s += rect(cx - 17, 165, 34, 5.4, P.gold, { rx: 2.6 })
  // Boughs, darkest at the bottom.
  s += tier(cx, 96, 160, 52, 6, P.greenDark)
  s += tier(cx, 66, 128, 43, 5, P.green)
  s += tier(cx, 40, 97, 34, 4, P.greenLight)
  s += tier(cx, 15, 67, 25, 3, '#56a26c')
  // Shade down the right-hand side.
  s += path(
    `M${cx} 15L${cx + 25} 67L${cx + 12} 64L${cx + 34} 97L${cx + 18} 94L${cx + 43} 128L${cx + 24} 125L${cx + 52} 160L${cx + 30} 162L${cx + 8} 122L${cx + 14} 96L${cx + 4} 66Z`,
    P.greenDeep,
    { opacity: '.26' },
  )
  // Tinsel swags.
  for (const [y, half, dip] of [
    [58, 17, 8],
    [88, 26, 10],
    [119, 34, 11],
    [150, 43, 12],
  ]) {
    s += line(
      `M${n(cx - half)} ${y}Q${cx} ${y + dip * 2} ${n(cx + half)} ${n(y - 3)}`,
      P.gold,
      2.2,
      { opacity: '.9', 'stroke-dasharray': '1.4 3.2' },
    )
  }
  // Lights: two strings that take turns.
  const lights = [
    [52, 46],
    [66, 56],
    [44, 74],
    [60, 82],
    [74, 76],
    [38, 104],
    [54, 110],
    [70, 106],
    [84, 112],
    [30, 136],
    [46, 142],
    [62, 138],
    [78, 144],
    [94, 140],
  ]
  let a = ''
  let b = ''
  lights.forEach(([x, y], i) => {
    const dot =
      circ(x, y, 4.6, '#fff0c0', { opacity: '.3' }) +
      circ(x, y, 1.9, i % 3 === 0 ? '#ffb3a0' : P.light)
    if (i % 2) a += dot
    else b += dot
  })
  s += g(a, { class: 'l' }) + g(b, { class: 'l m' })
  if (withBaubles) {
    baubleSlots.forEach(([fx, fy], i) => {
      const [, col, dark] = baubleColours[i % baubleColours.length]
      s +=
        circ(fx * W, fy * H + 3, 5.4, col) +
        path(`M${n(fx * W + 1.5)} ${n(fy * H - 2)}a5.4 5.4 0 0 1 0 10.4a8 8 0 0 0 0 -10.4Z`, dark, {
          opacity: '.5',
        }) +
        circ(fx * W - 1.8, fy * H + 1.2, 1.3, '#ffffff', { opacity: '.8' })
    })
  }
  // Star.
  const sy = 13
  s +=
    circ(cx, sy, 15, '#fff0c0', { opacity: '.14' }) + circ(cx, sy, 10, '#fff0c0', { opacity: '.2' })
  let star = ''
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 ? 4.4 : 10.4
    const ang = (Math.PI / 5) * i - Math.PI / 2
    star += `${i ? 'L' : 'M'}${n(cx + Math.cos(ang) * r)} ${n(sy + Math.sin(ang) * r)}`
  }
  s += path(`${star}Z`, P.gold, { stroke: P.gold, 'stroke-width': 1.6, 'stroke-linejoin': 'round' })
  s += path(`M${cx} ${sy - 10.4}L${n(cx + 2.6)} ${sy - 3.4}L${cx} ${sy}Z`, '#fff3c4', {
    opacity: '.8',
  })
  return [W, H, s]
}

const firCss =
  '.l{animation:l 1.5s ease-in-out infinite alternate}.m{animation-delay:-1.5s}@keyframes l{from{opacity:1}to{opacity:.3}}'
{
  const [W, H, s] = fir(false)
  save('cozy-fir', W, H, s, firCss)
  const [, , t] = fir(true)
  save('cozy-tree', W, H, t, firCss)
}

for (const [id, col, dark] of baubleColours) {
  let s =
    rect(8.2, 1.6, 3.6, 4.4, P.goldDark, { rx: 1 }) +
    path('M10 0.6a1.6 1.6 0 0 1 0 3', 'none', { stroke: P.goldDark, 'stroke-width': 0.9 })
  s += circ(10, 14, 8.6, col)
  s += path('M12.6 5.8a8.6 8.6 0 0 1 0 16.4a12 12 0 0 0 0 -16.4Z', dark, { opacity: '.5' })
  s += ell(6.8, 10.6, 2, 2.8, '#ffffff', { opacity: '.75', transform: 'rotate(-24 6.8 10.6)' })
  save(`cozy-bauble-${id}`, 20, 24, s)
}

// Presents: a flat lid to sit on.
for (const [id, boxCol, lid, ribbon] of [
  ['', '#d9433c', '#ee6152', '#f2c14e'],
  ['-green', '#2f7a55', '#44905f', '#fbf0dc'],
  ['-cream', '#f4e3c8', '#fff6e4', '#d9433c'],
]) {
  let s = shadow(30, 51.6, 24, 2.6, 0.24)
  s +=
    rect(8, 20, 44, 31, boxCol, { rx: 2 }) + rect(38, 20, 14, 31, '#000', { rx: 2, opacity: '.13' })
  s += rect(26, 20, 8, 31, ribbon) + rect(8, 32, 44, 6, ribbon, { opacity: '.92' })
  s +=
    rect(5, 13, 50, 10, lid, { rx: 2 }) +
    rect(40, 13, 15, 10, '#000', { rx: 2, opacity: '.1' }) +
    rect(26, 13, 8, 10, ribbon)
  s += path(
    'M30 13C22 1 10 4 14 11.6C16.4 15.4 25 15 30 13ZM30 13C38 1 50 4 46 11.6C43.6 15.4 35 15 30 13Z',
    ribbon,
  )
  s += path(
    'M30 13C24 6.6 18 6.6 18 10.4C19.2 12.6 25 13 30 13ZM30 13C36 6.6 42 6.6 42 10.4C40.8 12.6 35 13 30 13Z',
    '#000',
    { opacity: '.12' },
  )
  s += circ(30, 13, 3.4, ribbon) + circ(30, 13, 1.7, '#000', { opacity: '.14' })
  save(`cozy-present${id}`, 60, 54, s)
}

// The cardboard box: open, with its back wall showing above the rim (20 down from the top).
{
  const kraft = '#cf9f6a'
  const kraftDark = '#a97a48'
  const kraftLight = '#e2b783'
  let s = shadow(34, 49.4, 28, 2.6, 0.24)
  s += rect(11, 10, 46, 14, '#7a5230') // inside, back wall
  s += rect(11, 10, 46, 4, kraftDark)
  s +=
    path('M11 21L2 12.6L5.6 9L15 15.4Z', kraftLight) + path('M57 21L66 12.6L62.4 9L53 15.4Z', kraft)
  s +=
    rect(9, 20, 50, 28.6, kraft, { rx: 1.4 }) +
    rect(47, 20, 12, 28.6, kraftDark, { rx: 1.4, opacity: '.5' })
  s += rect(9, 20, 50, 2.6, kraftLight)
  s += rect(30.6, 20, 6.8, 28.6, '#e9d2a4', { opacity: '.7' })
  s += path(
    'M17 43V32.4M17 32.4L14 35.8M17 32.4L20 35.8M24 43V32.4M24 32.4L21 35.8M24 32.4L27 35.8',
    'none',
    { stroke: kraftDark, 'stroke-width': 1.5, 'stroke-linecap': 'round' },
  )
  save('cozy-box', 68, 52, s)
}

for (const [id, col, dark, light] of [
  ['', '#d9433c', '#a8302f', '#f0776b'],
  ['-teal', '#3d8076', '#2a5f59', '#62a79b'],
  ['-mustard', '#e3a93f', '#bd8427', '#f4cd7c'],
]) {
  let s = shadow(20, 37.4, 14, 2.2, 0.24)
  s += line('M30 30Q38 35.6 33 37.2Q28 38.4 30 34', col, 1.6)
  s += circ(19, 21, 15, col)
  s += path('M24 6.8a15 15 0 0 1 0 28.4a22 22 0 0 0 0 -28.4Z', dark, { opacity: '.45' })
  s += line('M6.4 14Q19 12 32 17M5 22Q18 18 33.6 24M7.6 30Q20 25 31.6 31', dark, 1.4, {
    opacity: '.6',
  })
  s += line('M13 7.4Q10 20 15 35M22 6.2Q17 20 23 35.6', light, 1.3, { opacity: '.7' })
  save(`cozy-yarn${id}`, 40, 40, s)
}

{
  // A felt mouse on wheels, nose to the right.
  let s = shadow(22, 26.6, 16, 2, 0.22)
  s += line('M7 20Q0 20 2.6 12.4Q4.4 8 8 10', '#f29ab0', 1.6)
  s += path('M6 22Q6 8.6 22 8.6Q34 9 41 18.4Q42 22 38 22.6Z', '#b9bcc8')
  s += path('M6 22Q10 16 24 16Q36 17 41 19.4Q41.6 22 38 22.6Z', '#9296a6', { opacity: '.6' })
  s += circ(27, 8.6, 5.4, '#9296a6') + circ(27.4, 9, 3.2, '#f29ab0')
  s += circ(34.6, 15.2, 1.4, INK) + circ(41, 19, 1.6, '#f29ab0')
  s += line('M37.6 18.4L43.4 16M37.8 19.8L43.6 20.6', '#fffaf0', 0.6, { opacity: '.8' })
  s +=
    circ(13, 23.4, 3, INK) +
    circ(31, 23.4, 3, INK) +
    circ(13, 23.4, 1.1, '#b9bcc8') +
    circ(31, 23.4, 1.1, '#b9bcc8')
  s += path('M14.6 9.4L12.6 3.6M12.6 3.6a2.4 2.4 0 1 0 0.2 0', 'none', {
    stroke: P.goldDark,
    'stroke-width': 1.5,
    'stroke-linecap': 'round',
  })
  save('cozy-toy-mouse', 46, 28, s)
}

{
  const mugCss =
    '.s{animation:s 2.6s ease-in-out infinite}.s2{animation-delay:-1.3s}@keyframes s{0%{opacity:0;transform:translateY(3px)}40%{opacity:.75}100%{opacity:0;transform:translateY(-6px)}}'
  let s = shadow(17, 41.4, 12, 2, 0.24)
  s += g(line('M12 13Q9 9.6 12 6.4Q15 3.2 12 0.6', '#fff6ea', 1.5), { class: 's' })
  s += g(line('M20 13Q17 9.6 20 6.4Q23 3.2 20 0.6', '#fff6ea', 1.5), { class: 's s2' })
  s += path('M26 22.6h3.4a5 5 0 0 1 0 10H26', 'none', { stroke: '#d9433c', 'stroke-width': 3.2 })
  s +=
    rect(5, 16, 22, 24, '#d9433c', { rx: 3.4 }) +
    rect(20, 16, 7, 24, '#a8302f', { rx: 3.4, opacity: '.5' })
  s += ell(16, 16.6, 11, 3.2, '#fbf0dc') + ell(16, 16.8, 9.4, 2.4, '#7a4630')
  s +=
    rect(10.6, 14.2, 4.6, 3.6, '#fffaf0', { rx: 1.4 }) +
    rect(16.4, 15, 4.2, 3.2, '#fffaf0', { rx: 1.3 })
  s += path(
    'M16 24.6L17.3 27.4L20.4 27.6L18 29.6L18.8 32.6L16 31L13.2 32.6L14 29.6L11.6 27.6L14.7 27.4Z',
    '#fbf0dc',
  )
  save('cozy-mug', 36, 44, s, mugCss)

  // Knocked over: on its side in a puddle, marshmallows adrift.
  let t =
    ell(31, 32.4, 26, 4.6, '#7a4630') +
    ell(46, 33, 9, 2.6, '#7a4630') +
    ell(24, 31.8, 12, 2.2, '#9a6040', { opacity: '.7' })
  t += g(
    path('M26 22.6h3.4a5 5 0 0 1 0 10H26', 'none', { stroke: '#d9433c', 'stroke-width': 3.2 }) +
      rect(5, 16, 22, 24, '#d9433c', { rx: 3.4 }) +
      rect(5, 16, 7, 24, '#a8302f', { rx: 3.4, opacity: '.5' }) +
      ell(16, 16.6, 11, 3.2, '#fbf0dc') +
      ell(16, 16.8, 9.4, 2.4, '#5a3324'),
    { transform: 'translate(46 38) rotate(90) scale(-1 1)' },
  )
  t += rect(40, 29, 4.6, 3.4, '#fffaf0', { rx: 1.4 }) + rect(48, 31, 4, 3, '#fffaf0', { rx: 1.3 })
  save('cozy-mug-spilt', 60, 40, t)
}

{
  // A cushion bed: a bolster round the back, a soft pad in front.
  let s = shadow(46, 40.4, 40, 2.8, 0.24)
  s += path('M6 28Q6 6 46 6Q86 6 86 28Q86 36 78 36H14Q6 36 6 28Z', '#3d8076')
  s += path('M12 26Q14 11 46 11Q78 11 80 26Z', '#2a5f59', { opacity: '.55' })
  s += ell(46, 28.6, 34, 8.6, '#fbf0dc') + ell(46, 30.4, 34, 6.8, '#ecdcc0', { opacity: '.8' })
  s += path('M6 28Q6 40 20 40H72Q86 40 86 28Q86 34 72 34H20Q6 34 6 28Z', '#62a79b')
  s += line('M22 37.4h6M43 38h6M64 37.4h6', '#fbf0dc', 1.3, { opacity: '.7' })
  save('cozy-cat-bed', 92, 44, s)
}

{
  // A puff of dust for a skid or a landing.
  let s = ''
  for (const [x, y, r, op] of [
    [20, 30, 13, 0.85],
    [34, 22, 15, 0.9],
    [48, 30, 12, 0.8],
    [30, 34, 11, 0.7],
    [42, 36, 9, 0.6],
  ]) {
    s += circ(x, y, r, '#f6e3cf', { opacity: n(op) })
  }
  save('cozy-puff', 64, 48, s)
}

// Candles. Each look is drawn unlit, with its wick: the flame, its glow and the wisp of smoke
// are laid over it by cozy-christmas.css, so they stand still for visitors who ask for less
// motion. `wick` is how far up the picture the flame sits; the species file keeps the same
// numbers (`candleWick`).
const candleBox = [36, 60]
const candleLooks = [
  // A fat cream pillar on a brass dish.
  { id: 'cream', wax: '#fbf0dc', shade: '#e2cdb0', top: 30, half: 6.5, dish: true },
  // A tall red taper in a brass stick.
  { id: 'red', wax: '#d9433c', shade: '#a8302f', top: 16, half: 3.6, stick: true },
  // A short green one in a glass.
  { id: 'green', wax: '#2f7a55', shade: '#22513a', top: 40, half: 7.5, glass: true },
]

function candleBody(look) {
  const cx = candleBox[0] / 2
  const floor = 57
  let s = shadow(cx, floor + 0.6, look.half + 6, 2, 0.24)

  if (look.stick) {
    // Foot, stem and cup.
    s += ell(cx, floor - 1.6, 9, 2.6, P.goldDark) + ell(cx, floor - 2.4, 9, 2.4, P.gold)
    s += rect(cx - 1.7, floor - 15, 3.4, 13, P.goldDark, { rx: 1.2 })
    s += ell(cx, floor - 15, 5.6, 2.2, P.gold)
  } else if (look.dish) {
    s +=
      ell(cx, floor - 1.4, look.half + 5, 2.6, P.goldDark) +
      ell(cx, floor - 2.2, look.half + 5, 2.4, P.gold)
  }

  const base = look.stick ? floor - 15 : look.dish ? floor - 2.6 : floor - 1
  s += rect(cx - look.half, look.top, look.half * 2, base - look.top, look.wax, {
    rx: look.half * 0.36,
  })
  s += rect(cx + look.half * 0.3, look.top, look.half * 0.7, base - look.top, look.shade, {
    rx: look.half * 0.3,
    opacity: '.55',
  })
  // A drip of wax down one side, and the pool round the wick.
  s += rect(cx - look.half + 1, look.top + 1, 2.4, (base - look.top) * 0.36, '#ffffff', {
    rx: 1.2,
    opacity: '.35',
  })
  s += ell(cx, look.top + 0.6, look.half * 0.82, 1.5, '#ffffff', { opacity: '.3' })
  s += line(`M${n(cx)} ${n(look.top + 0.6)}v-3.6`, INK, 1.1)

  if (look.glass) {
    // The glass it sits in: a pale rim, a shine, a thick foot.
    s += rect(
      cx - look.half - 2,
      look.top - 5,
      look.half * 2 + 4,
      floor - look.top + 5,
      '#ffffff',
      { rx: 3, opacity: '.2' },
    )
    s += rect(cx - look.half - 2, look.top - 5, look.half * 2 + 4, 2, '#ffffff', {
      rx: 1,
      opacity: '.5',
    })
    s += rect(cx - look.half - 0.4, look.top - 2, 1.8, floor - look.top - 4, '#ffffff', {
      rx: 0.9,
      opacity: '.45',
    })
    s += rect(cx - look.half - 2, floor - 3, look.half * 2 + 4, 3, '#ffffff', {
      rx: 1.5,
      opacity: '.3',
    })
  }

  return s
}

// A candle flame, standing on the bottom edge of its picture.
const flameShape = (w, h, fill) =>
  path(
    `M${n(8 - w / 2)} 20C${n(8 - w * 0.62)} ${n(20 - h * 0.42)} ${n(8 - w * 0.1)} ${n(20 - h * 0.62)} 8 ${n(20 - h)}C${n(8 + w * 0.16)} ${n(20 - h * 0.62)} ${n(8 + w * 0.62)} ${n(20 - h * 0.4)} ${n(8 + w / 2)} 20Z`,
    fill,
  )

for (const look of candleLooks) {
  save(`cozy-candle-${look.id}`, candleBox[0], candleBox[1], candleBody(look))
}

save('cozy-candle-flame', 16, 20, flameShape(9, 18, '#ff9a3c') + flameShape(5, 11, '#fff3c4'))
save(
  'cozy-candle-smoke',
  16,
  28,
  line('M8 27Q4 22 8 17Q12 12 8 7Q6 4 8 1', '#f6ece6', 2, { opacity: '.75' }) +
    line('M8 27Q11 23 8 19', '#ffffff', 1.1, { opacity: '.5' }),
)

{
  // The tray tile: the cream pillar, lit. (A still picture: the tray does not flicker.)
  const look = candleLooks[0]
  const cx = candleBox[0] / 2
  let s =
    circ(cx, look.top - 10, 14, '#fff0c0', { opacity: '.22' }) +
    circ(cx, look.top - 10, 9, '#ffd98a', { opacity: '.3' })
  s += candleBody(look)
  s += g(flameShape(9, 18, '#ff9a3c') + flameShape(5, 11, '#fff3c4'), {
    transform: `translate(${n(cx - 8)} ${n(look.top - 22.4)})`,
  })
  save('cozy-candle', candleBox[0], candleBox[1], s)
}

{
  // One sheet of flakes for the window. The cozy stylesheet tiles two of these at different
  // sizes over the glass and slides them, so it has to repeat cleanly: nothing near an edge.
  let s = ''
  for (const [x, y, r, op] of [
    [14, 12, 1.5, 0.9],
    [52, 8, 1, 0.7],
    [92, 20, 1.9, 0.85],
    [32, 38, 1.1, 0.75],
    [72, 44, 1.5, 0.9],
    [106, 58, 1, 0.65],
    [18, 66, 1.8, 0.8],
    [56, 74, 1.1, 0.8],
    [88, 88, 1.5, 0.9],
    [38, 96, 1, 0.7],
  ]) {
    s += circ(x, y, r, '#ffffff', { opacity: n(op) })
  }
  save('cozy-window-snow', 120, 110, s)
}

console.log(`wrote ${written} pictures to public/spawnables`)
