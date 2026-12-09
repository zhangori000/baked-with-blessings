// Draws Santa's Village frost dragon and its hatchling: a small, proper dragon (long neck, bat
// wings, gold horns, whip tail) in ice blue, dressed for Christmas with red wings, a holly sprig
// and a bell on a red ribbon.
//
//   node scripts/generate-frost-dragon.mjs            writes public/spawnables/santa-*.svg
//   node scripts/generate-frost-dragon.mjs <folder>   writes the same files into <folder>
//
// The drawings keep the old boxes (180x140 and 64x56) and put the mouth where the scene starts
// the frost beam (`mouthCharge`, `mouthFire`, `mouthSneeze` in santa-village.ts, and the
// hatchling's sneeze at 56,31), so nothing in the game code has to move.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const out = process.argv[2] ?? join(import.meta.dirname, '..', 'public', 'spawnables')

const c = {
  bell: '#f2c14e',
  bellDark: '#c99a2e',
  berry: '#dc3d33',
  blush: '#ffb1c1',
  body: '#6fa8d6',
  bodyDeep: '#3b6c9c',
  bodyFar: '#558fc2',
  bodyLight: '#9fcbec',
  frost: '#bfe7ff',
  frostLight: '#dff7ff',
  gold: '#f2c14e',
  goldDark: '#c99a2e',
  hollyDark: '#2f8456',
  hollyLight: '#47b16f',
  ink: '#16233b',
  mouth: '#b02a27',
  pale: '#cfe3f2',
  ribbon: '#dc3d33',
  shadow: '#1d3152',
  snow: '#f4fbff',
  tongue: '#ff8fa6',
  wing: '#dc3d33',
  wingFar: '#b02a27',
  wingLight: '#ec6a60',
}

// ---------------------------------------------------------------------------- geometry

const n2 = (value) => Number(value.toFixed(2))
const pt = (x, y) => ({ x, y })
const add = (a, b) => pt(a.x + b.x, a.y + b.y)
const scale = (a, k) => pt(a.x * k, a.y * k)
const rad = (deg) => (deg * Math.PI) / 180
const rotate = (p, deg) => {
  const r = rad(deg)

  return pt(p.x * Math.cos(r) - p.y * Math.sin(r), p.x * Math.sin(r) + p.y * Math.cos(r))
}
const xy = (p) => `${n2(p.x)},${n2(p.y)}`

const bez = (p0, p1, p2, p3, t) => {
  const u = 1 - t

  return pt(
    u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
    u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
  )
}

const bezTangent = (p0, p1, p2, p3, t) => {
  const u = 1 - t
  const d = pt(
    3 * u * u * (p1.x - p0.x) + 6 * u * t * (p2.x - p1.x) + 3 * t * t * (p3.x - p2.x),
    3 * u * u * (p1.y - p0.y) + 6 * u * t * (p2.y - p1.y) + 3 * t * t * (p3.y - p2.y),
  )
  const length = Math.hypot(d.x, d.y) || 1

  return pt(d.x / length, d.y / length)
}

// The normal on the "underside" of a curve drawn left to right.
const bezNormal = (curve, t) => {
  const d = bezTangent(...curve, t)

  return pt(-d.y, d.x)
}

/** A curve drawn as a filled band that narrows from w0 to w1, with round ends. */
function taper(curve, w0, w1, fill, steps = 28) {
  const left = []
  const right = []

  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps
    const p = bez(...curve, t)
    const normal = bezNormal(curve, t)
    const half = (w0 + (w1 - w0) * t) / 2

    left.push(add(p, scale(normal, -half)))
    right.push(add(p, scale(normal, half)))
  }

  const band = `M${left.map(xy).join(' L')} L${right.reverse().map(xy).join(' L')}Z`

  return (
    `<path d="${band}" fill="${fill}"/>` +
    `<circle cx="${n2(curve[0].x)}" cy="${n2(curve[0].y)}" r="${n2(w0 / 2)}" fill="${fill}"/>` +
    `<circle cx="${n2(curve[3].x)}" cy="${n2(curve[3].y)}" r="${n2(w1 / 2)}" fill="${fill}"/>`
  )
}

/** A line of small spikes along a curve, pointing off its back. */
function spikes(curve, from, to, count, size, offset, fill) {
  let paths = ''

  for (let i = 0; i < count; i += 1) {
    const t = from + ((to - from) * (i + 0.5)) / count
    const p = bez(...curve, t)
    const along = bezTangent(...curve, t)
    const up = scale(bezNormal(curve, t), -1)
    const base = add(p, scale(up, offset))
    const a = add(base, scale(along, -size * 0.55))
    const b = add(base, scale(along, size * 0.55))
    const tip = add(add(base, scale(up, size)), scale(along, -size * 0.35))

    paths += `<path d="M${xy(a)} L${xy(tip)} L${xy(b)}Z" fill="${fill}"/>`
  }

  return paths
}

// ---------------------------------------------------------------------------- head

// The head is drawn facing right with the front of the closed mouth at 0,0. `mouthAt` says
// where in the picture the mouth should be (the gap between the jaws when it is open).
const hinge = pt(-32, 4)
const neckSocket = pt(-40, 3)

function jawFront(open) {
  return add(hinge, rotate(pt(-1 - hinge.x, 3 - hinge.y), open))
}

function mouthGap(open) {
  if (open <= 0) {
    return pt(1.5, 1.5)
  }

  const front = jawFront(open)

  return pt((1 + front.x) / 2, (2 + front.y) / 2)
}

function headPlacement(head) {
  const gap = mouthGap(head.open ?? 0)
  const size = head.size ?? 1

  return {
    toWorld: (local) =>
      add(
        pt(head.x, head.y),
        rotate(scale(pt(local.x - gap.x, local.y - gap.y), size), head.angle),
      ),
    transform: `translate(${n2(head.x)} ${n2(head.y)}) rotate(${n2(head.angle)}) scale(${size}) translate(${n2(-gap.x)} ${n2(-gap.y)})`,
  }
}

function eye(kind, eyeScale) {
  const at = pt(-29, -8)
  const wrap = (inner) =>
    `<g transform="translate(${at.x} ${at.y}) scale(${eyeScale}) translate(${-at.x} ${-at.y})">${inner}</g>`
  const brow = (d, width = 2.2) =>
    `<path d="${d}" fill="none" stroke="${c.bodyDeep}" stroke-width="${width}" stroke-linecap="round"/>`
  const ink = (d) =>
    `<path d="${d}" fill="none" stroke="${c.ink}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`
  const open = (pupilShift = 0) =>
    `<ellipse cx="-29" cy="-8" rx="4.6" ry="3.9" fill="#fff"/>` +
    `<circle cx="${-28 + pupilShift}" cy="-8" r="2.9" fill="${c.gold}"/>` +
    `<ellipse cx="${-27.6 + pupilShift}" cy="-8" rx="1.1" ry="2.4" fill="${c.ink}"/>` +
    `<circle cx="${-26.6 + pupilShift}" cy="-9.4" r="0.9" fill="#fff"/>`

  switch (kind) {
    case 'shut':
      return wrap(ink('M-33.5,-8.5 Q-29,-5.6 -24.5,-8.5'))
    case 'happy':
      return wrap(ink('M-33.5,-7.4 Q-29,-11.6 -24.5,-7.4') + brow('M-35,-13.5 Q-29,-16 -23,-13'))
    case 'squint':
      return wrap(ink('M-33,-11.4 L-27,-8.4 L-33,-5.6') + brow('M-35,-14 Q-29,-15.4 -23,-12.6'))
    case 'fierce':
      return wrap(open(0.6) + brow('M-35.5,-14.5 L-23,-10.2', 2.8))
    case 'tired':
      return wrap(
        open() +
          `<path d="M-34.2,-8 Q-29,-13.6 -23.8,-8 L-23.8,-12.6 L-34.2,-12.6Z" fill="${c.body}"/>` +
          brow('M-34.4,-8.2 Q-29,-10.6 -23.6,-8.2', 1.6),
      )
    default:
      return wrap(open() + brow('M-35,-12.6 Q-29,-15.4 -23,-11.8'))
  }
}

function holly(x, y, size = 1) {
  return (
    `<g transform="translate(${x} ${y}) scale(${size})">` +
    `<path d="M0,0 C-4,-5 -9,-6 -13,-3 C-9,-3 -6,0 -6,2 C-4,1 -2,1 0,0Z" fill="${c.hollyLight}"/>` +
    `<path d="M0,0 C1,-6 5,-10 10,-10 C7,-7 6,-4 7,-1 C4,-2 2,-1 0,0Z" fill="${c.hollyDark}"/>` +
    `<circle cx="-1" cy="-1.4" r="1.9" fill="${c.berry}"/>` +
    `<circle cx="2.2" cy="-0.4" r="1.7" fill="${c.berry}"/>` +
    `<circle cx="0.2" cy="1.6" r="1.7" fill="${c.berry}"/>` +
    `<circle cx="-1.6" cy="-2" r="0.6" fill="#fff" opacity=".7"/>` +
    `</g>`
  )
}

function headSvg(head) {
  const open = head.open ?? 0
  const { transform } = headPlacement(head)
  const front = jawFront(open)
  let jaw =
    `<path d="M-33,4 L-1,2.4 C0.6,4.6 -2,7.6 -7,8.4 L-25,10.6 C-31,11.2 -35,8.6 -33,4Z" fill="${c.body}"/>` +
    `<path d="M-27,10.3 L-8,8.2" stroke="${c.pale}" stroke-width="1.6" stroke-linecap="round"/>`

  if (open > 0) {
    jaw += `<path d="M-6.4,2.8 L-5,-0.6 L-3.6,2.8Z M-13,3.3 L-11.7,0.2 L-10.4,3.3Z" fill="#fff"/>`
  }

  if (head.tongue) {
    jaw += `<path d="M-20,5 C-12,4.2 -4,4 2,7.4 C5.4,9.6 4.6,14 0.4,13.4 C-3,13 -4,9.6 -9,8.2Z" fill="${c.tongue}"/><path d="M-6,7.2 C-3,8 0,9.6 1.4,12" fill="none" stroke="${c.mouth}" stroke-width=".8" stroke-linecap="round" opacity=".5"/>`
  }

  const inside =
    open > 0
      ? `<path d="M${xy(hinge)} L0,2 L${xy(front)}Z" fill="${c.mouth}"/>` +
        `<path d="M-5.4,2.2 L-4,5.4 L-2.6,2.1Z M-12,2.6 L-10.6,5.8 L-9.2,2.5Z" fill="#fff"/>`
      : ''

  const cheeks = head.cheeks
    ? `<ellipse cx="-19" cy="1.5" rx="6.5" ry="5" fill="${c.bodyLight}"/><circle cx="-19" cy="1.5" r="2.6" fill="${c.blush}" opacity=".7"/>`
    : `<circle cx="-20" cy="0.4" r="2.3" fill="${c.blush}" opacity="${head.blush ?? 0.45}"/>`

  return (
    `<g transform="${transform}">` +
    // Behind the skull: the far horn, the frill, the near horn.
    `<g transform="translate(-40 -12) scale(${head.horns ?? 1}) translate(40 12)">` +
    `<path d="M-37,-15 C-41,-25 -48,-32 -57,-35 C-52,-29 -47,-22 -43,-12Z" fill="${c.goldDark}"/>` +
    `<path d="M-41,-13 C-48,-19 -57,-22 -67,-20 C-59,-16 -52,-11 -46,-7Z" fill="${c.gold}"/>` +
    `<path d="M-49,-15.6 L-47.6,-12.6 M-55,-17.6 L-54,-15" stroke="${c.goldDark}" stroke-width="1" stroke-linecap="round"/>` +
    `</g>` +
    `<path d="M-46,-5 L-56,-3.4 L-47,0Z M-45,1.6 L-53,5.6 L-44,5.6Z" fill="${c.pale}"/>` +
    inside +
    `<g${open ? ` transform="rotate(${n2(open)} ${hinge.x} ${hinge.y})"` : ''}>${jaw}</g>` +
    `<path d="M2,-1 C2,-6 -5,-9 -13,-11 C-20,-13 -27,-18 -34,-18 C-42,-18 -48,-12 -48,-5 C-48,1 -44,5 -37,5 L-31,4.2 L-1,2.2 C1,1.8 2,0.8 2,-1Z" fill="${c.body}"/>` +
    `<path d="M-9,-8.4 Q-18,-12.6 -28,-15.6" fill="none" stroke="${c.bodyLight}" stroke-width="1.8" stroke-linecap="round"/>` +
    `<ellipse cx="-4.6" cy="-3.6" rx="1.5" ry=".95" transform="rotate(-18 -4.6 -3.6)" fill="${c.ink}"/>` +
    cheeks +
    eye(head.eye ?? 'open', head.eyeScale ?? 1) +
    holly(-41, -16, head.hollySize ?? 0.8) +
    `</g>`
  )
}

// ---------------------------------------------------------------------------- body parts

function leg({ hip, knee, foot, fill, thigh = 0, width = 9 }) {
  const curve = [hip, add(hip, scale(pt(knee.x - hip.x, knee.y - hip.y), 0.9)), knee, foot]
  const claws = [0, 2.6, 5.2]
    .map(
      (dx) =>
        `<path d="M${n2(foot.x + 3 + dx)},${n2(foot.y + 1.6)} l2.6,0.4 l-2.2,-2.2z" fill="${c.gold}"/>`,
    )
    .join('')

  return (
    (thigh
      ? `<ellipse cx="${hip.x}" cy="${hip.y}" rx="${thigh}" ry="${thigh * 1.08}" fill="${fill}"/>`
      : '') +
    taper(curve, width, width * 0.72, fill) +
    `<ellipse cx="${n2(foot.x + 2.4)}" cy="${n2(foot.y + 0.6)}" rx="${n2(width * 0.8)}" ry="${n2(width * 0.36)}" fill="${fill}"/>` +
    claws
  )
}

function wing({
  shoulder,
  elbow,
  wrist,
  tips,
  attach,
  fill,
  bone,
  light,
  boneWidth = 1,
  scallop = 0.34,
}) {
  // Membrane: up the arm to the wrist, out to each fingertip, then back to the body, the edges
  // scalloped toward the wrist.
  const points = [...tips, attach]
  const arm = elbow ? `L${xy(elbow)} ` : ''
  let d = `M${xy(shoulder)} ${arm}L${xy(wrist)} L${xy(tips[0])}`

  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1]
    const b = points[i]
    const middle = pt((a.x + b.x) / 2, (a.y + b.y) / 2)
    const pull = add(middle, scale(pt(wrist.x - middle.x, wrist.y - middle.y), scallop))

    d += ` Q${xy(pull)} ${xy(b)}`
  }

  d += 'Z'

  const shine = light
    ? `<path d="M${xy(wrist)} L${xy(tips[0])} Q${xy(add(scale(add(tips[0], tips[1]), 0.5), scale(pt(wrist.x - (tips[0].x + tips[1].x) / 2, wrist.y - (tips[0].y + tips[1].y) / 2), scallop)))} ${xy(tips[1])}Z" fill="${light}" opacity=".5"/>`
    : ''
  const fingers = tips
    .map(
      (tip) =>
        `<path d="M${xy(wrist)} L${xy(tip)}" stroke="${bone}" stroke-width="${n2(1.6 * boneWidth)}" stroke-linecap="round"/>`,
    )
    .join('')

  return (
    `<path d="${d}" fill="${fill}"/>` +
    shine +
    fingers +
    `<path d="M${xy(shoulder)} ${arm}L${xy(wrist)}" fill="none" stroke="${bone}" stroke-width="${n2(4.2 * boneWidth)}" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path transform="translate(${xy(wrist)}) scale(${boneWidth})" d="M0,0 l-1.4,-4.2 l3.6,2.4z" fill="${c.gold}"/>`
  )
}

function tail(curve, width, tipSize) {
  const end = curve[3]
  const along = bezTangent(...curve, 1)
  const angle = (Math.atan2(along.y, along.x) * 180) / Math.PI

  return (
    taper(curve, width, width * 0.25, c.body) +
    spikes(curve, 0.08, 0.7, 4, width * 0.42, width * 0.32, c.snow) +
    `<path transform="translate(${xy(end)}) rotate(${n2(angle)}) scale(${tipSize})" d="M-2,0 C0,-4 3,-6.4 9,-6.4 C7.4,-3 7.4,3 9,6.4 C3,6.4 0,4 -2,0Z" fill="${c.bodyDeep}"/>`
  )
}

function collar(neck, t, reach, bellSize) {
  const p = bez(...neck, t)
  const throat = bezNormal(neck, t)
  const along = bezTangent(...neck, t)
  const a = add(p, scale(throat, -reach))
  const b = add(p, scale(throat, reach))
  const bell = add(b, scale(throat, bellSize * 0.8))
  const loop = (side) =>
    `<path d="M${xy(a)} Q${xy(add(add(a, scale(along, side * 5)), scale(throat, -5)))} ${xy(add(a, scale(along, side * 4.6)))}Z" fill="${c.mouth}"/>`

  return (
    loop(1) +
    loop(-1) +
    `<path d="M${xy(a)} L${xy(b)}" stroke="${c.ribbon}" stroke-width="${n2(bellSize * 1.15)}" stroke-linecap="butt"/>` +
    `<circle cx="${n2(bell.x)}" cy="${n2(bell.y)}" r="${bellSize}" fill="${c.bell}"/>` +
    `<path d="M${n2(bell.x - bellSize * 0.55)},${n2(bell.y + bellSize * 0.25)} L${n2(bell.x + bellSize * 0.55)},${n2(bell.y + bellSize * 0.25)}" stroke="${c.bellDark}" stroke-width="${n2(bellSize * 0.35)}" stroke-linecap="round"/>` +
    `<circle cx="${n2(bell.x - bellSize * 0.35)}" cy="${n2(bell.y - bellSize * 0.4)}" r="${n2(bellSize * 0.28)}" fill="#fff" opacity=".8"/>`
  )
}

function sparkles(list) {
  return list
    .map(
      ([x, y, r, o = 1]) =>
        `<circle cx="${x}" cy="${y}" r="${r}" fill="${c.frost}" opacity="${o}"/><circle cx="${x}" cy="${y}" r="${n2(r * 0.45)}" fill="#fff" opacity="${o}"/>`,
    )
    .join('')
}

// ---------------------------------------------------------------------------- the grown dragon

// The body, drawn once and moved for each pose.
const torsoPath =
  'M108,84 C104,71 90,69 76,71 C60,73 44,78 40,92 C37,104 50,112 68,112 C86,113 100,110 108,102 C113,96 112,90 108,84Z'
const torsoCentre = pt(74, 92)

function adult(pose) {
  const shift = pose.torso ?? {}
  const torsoTransform = `translate(${shift.dx ?? 0} ${shift.dy ?? 0}) rotate(${shift.rot ?? 0} ${torsoCentre.x} ${torsoCentre.y})`
  const onBody = (p) =>
    add(
      add(torsoCentre, rotate(pt(p.x - torsoCentre.x, p.y - torsoCentre.y), shift.rot ?? 0)),
      pt(shift.dx ?? 0, shift.dy ?? 0),
    )

  const head = { size: 0.88, ...pose.head }
  const socket = headPlacement(head).toWorld(neckSocket)
  const shoulder = onBody(pt(104, 82))
  const neck = [
    shoulder,
    add(shoulder, pose.neckBend?.[0] ?? pt(2, -14)),
    add(socket, pose.neckBend?.[1] ?? pt(-10, 8)),
    socket,
  ]
  const legs = pose.legs
  const hips = {
    farFore: onBody(pt(94, 96)),
    farHind: onBody(pt(50, 98)),
    nearFore: onBody(pt(100, 98)),
    nearHind: onBody(pt(57, 100)),
  }
  const tailCurve = [onBody(pt(44, 94)), ...pose.tail]
  const wingShoulder = onBody(pt(88, 76))
  const wingAttach = onBody(pt(56, 80))
  const farWing = pose.farWing
  const wings = pose.wing
  const elbow = wings.elbow ?? pt(98, 50)

  const backCurve = [
    onBody(pt(46, 82)),
    onBody(pt(60, 72)),
    onBody(pt(86, 68)),
    onBody(pt(104, 78)),
  ]
  const neckThroat = (() => {
    let d = ''

    for (let i = 0; i <= 20; i += 1) {
      const t = 0.05 + (i / 20) * 0.9
      const p = add(bez(...neck, t), scale(bezNormal(neck, t), 3.6))

      d += `${i ? ' L' : 'M'}${xy(p)}`
    }

    return `<path d="${d}" fill="none" stroke="${c.snow}" stroke-width="4" stroke-linecap="round"/>`
  })()

  const parts = [
    `<ellipse cx="${pose.shadow?.x ?? 90}" cy="136" rx="${pose.shadow?.rx ?? 54}" ry="3.6" fill="${c.shadow}" opacity=".2"/>`,
    farWing
      ? `<g class="wf">${wing({ attach: add(wingAttach, farWing), bone: c.bodyFar, elbow: add(elbow, farWing), fill: c.wingFar, shoulder: add(wingShoulder, farWing), tips: wings.tips.map((tip) => add(tip, farWing)), wrist: add(wings.wrist, farWing) })}</g>`
      : '',
    leg({ ...legs.farHind, fill: c.bodyFar, hip: hips.farHind, thigh: 12, width: 11 }),
    leg({ ...legs.farFore, fill: c.bodyFar, hip: hips.farFore, thigh: 7, width: 10 }),
    `<g class="tl">${tail(tailCurve, 14, 1.1)}</g>`,
    `<g transform="${torsoTransform}">` +
      `<clipPath id="belly"><path d="${torsoPath}"/></clipPath>` +
      `<path d="${torsoPath}" fill="${c.body}"/>` +
      `<g clip-path="url(#belly)"><ellipse cx="76" cy="114" rx="40" ry="12.5" fill="${c.snow}"/>` +
      `<path d="M52,104 Q54,110 54,116 M64,103 Q65,109 65,116 M76,103 Q77,109 77,116 M88,103 Q88,109 88,116 M99,102 Q99,108 98,114" fill="none" stroke="${c.pale}" stroke-width="1.4"/>` +
      `<path d="M50,82 Q70,72 98,76" fill="none" stroke="${c.bodyLight}" stroke-width="3" stroke-linecap="round" opacity=".8"/></g>` +
      `</g>`,
    spikes(backCurve, 0.04, 0.96, 6, 6.4, 0.5, c.snow),
    leg({ ...legs.nearHind, fill: c.body, hip: hips.nearHind, thigh: 15, width: 12.5 }),
    `<g class="wn">${wing({ attach: wingAttach, bone: c.bodyDeep, elbow, fill: c.wing, light: c.wingLight, shoulder: wingShoulder, tips: wings.tips, wrist: wings.wrist })}</g>`,
    `<g class="nk">` +
      taper(neck, 16, 12, c.body) +
      spikes(neck, 0.15, 0.85, 4, 5, 5.6, c.snow) +
      neckThroat +
      collar(neck, pose.collarAt ?? 0.3, 7.2, 3.2) +
      `<g class="hd">${headSvg(head)}</g>` +
      `</g>`,
    leg({ ...legs.nearFore, fill: c.body, hip: hips.nearFore, thigh: 8, width: 11 }),
    pose.extra ?? '',
  ]

  return svg(180, 140, parts.join(''), pose.style ?? '')
}

function svg(width, height, body, style) {
  const motion = style
    ? `<style>${style}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>`
    : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${motion}${body}</svg>\n`
}

const standing = {
  farFore: { foot: pt(96, 131), knee: pt(92, 114) },
  farHind: { foot: pt(46, 131), knee: pt(58, 114) },
  nearFore: { foot: pt(104, 131), knee: pt(100, 116) },
  nearHind: { foot: pt(52, 131), knee: pt(66, 116) },
}

const foldedWing = {
  elbow: pt(100, 52),
  tips: [pt(48, 38), pt(42, 54), pt(50, 70)],
  wrist: pt(72, 22),
}

const idleStyle =
  '.tl{transform-origin:44px 94px;animation:tl 1.6s ease-in-out infinite alternate}@keyframes tl{from{transform:rotate(-4deg)}to{transform:rotate(5deg)}}' +
  '.hd{transform-origin:126px 66px;animation:hd 2.2s ease-in-out infinite alternate}@keyframes hd{from{transform:rotate(-2deg)}to{transform:rotate(2deg)}}' +
  '.wn,.wf{transform-origin:88px 76px;animation:wb 2.6s ease-in-out infinite alternate}@keyframes wb{from{transform:rotate(0)}to{transform:rotate(-4deg)}}'

const adultPoses = {
  '': {
    head: { angle: -10, x: 166, y: 56 },
    legs: standing,
    style: idleStyle,
    tail: [pt(24, 104), pt(4, 104), pt(10, 80)],
    wing: foldedWing,
  },
  '-walk': {
    head: { angle: -2, x: 169, y: 60 },
    legs: {
      farFore: { foot: pt(88, 131), knee: pt(90, 116) },
      farHind: { foot: pt(60, 131), knee: pt(62, 114) },
      nearFore: { foot: pt(114, 131), knee: pt(108, 114) },
      nearHind: { foot: pt(40, 131), knee: pt(60, 118) },
    },
    tail: [pt(24, 100), pt(6, 98), pt(6, 84)],
    torso: { dy: 1 },
    wing: foldedWing,
  },
  '-charge': {
    // Breathing in: chest puffed, cheeks full, wings half up, snow drawn in to the mouth.
    extra:
      `<circle cx="168" cy="62" r="6" fill="${c.frostLight}" opacity=".85"/>` +
      sparkles([
        [176, 50, 1.8],
        [178, 70, 1.5, 0.9],
        [156, 44, 1.4, 0.8],
        [170, 80, 1.2, 0.7],
      ]),
    head: { angle: -14, cheeks: true, eye: 'squint', x: 166, y: 62 },
    legs: {
      ...standing,
      farHind: { foot: pt(42, 131), knee: pt(54, 114) },
      nearFore: { foot: pt(110, 131), knee: pt(104, 116) },
    },
    neckBend: [pt(-2, -16), pt(-12, 6)],
    tail: [pt(22, 108), pt(4, 108), pt(4, 88)],
    torso: { dy: -2, rot: -5 },
    farWing: pt(8, -6),
    wing: { elbow: pt(102, 44), tips: [pt(40, 20), pt(30, 40), pt(40, 62)], wrist: pt(74, 10) },
  },
  '-fire': {
    // Lunging forward, jaws wide: the frost beam leaves from the mouth.
    extra: sparkles([
      [170, 74, 1.6],
      [172, 92, 1.4, 0.8],
    ]),
    head: { angle: 16, eye: 'fierce', open: 30, x: 163, y: 83 },
    legs: {
      farFore: { foot: pt(108, 131), knee: pt(102, 116) },
      farHind: { foot: pt(40, 131), knee: pt(52, 116) },
      nearFore: { foot: pt(118, 131), knee: pt(110, 116) },
      nearHind: { foot: pt(46, 131), knee: pt(62, 118) },
    },
    neckBend: [pt(6, -16), pt(-14, -2)],
    tail: [pt(22, 98), pt(4, 92), pt(4, 76)],
    torso: { dx: 4, rot: 4 },
    farWing: pt(8, -6),
    wing: { elbow: pt(98, 46), tips: [pt(34, 26), pt(26, 44), pt(38, 64)], wrist: pt(66, 14) },
  },
  '-pant': {
    head: { angle: 8, eye: 'tired', open: 22, tongue: true, x: 166, y: 70 },
    legs: standing,
    neckBend: [pt(4, -12), pt(-12, 2)],
    tail: [pt(24, 106), pt(4, 108), pt(6, 92)],
    torso: { dy: 2 },
    wing: { elbow: pt(98, 58), tips: [pt(48, 46), pt(44, 60), pt(52, 72)], wrist: pt(72, 30) },
  },
  '-smug': {
    head: { angle: -22, eye: 'happy', x: 164, y: 48 },
    legs: standing,
    neckBend: [pt(0, -16), pt(-8, 10)],
    style: idleStyle,
    tail: [pt(24, 102), pt(4, 100), pt(12, 78)],
    torso: { rot: -3 },
    wing: foldedWing,
  },
  '-sleep': {
    // Curled up on the snow, head down on its paws, tail wrapped round.
    head: { angle: 4, blush: 0.6, eye: 'shut', x: 168, y: 122 },
    legs: {
      farFore: { foot: pt(118, 132), knee: pt(108, 128) },
      farHind: { foot: pt(60, 132), knee: pt(62, 126) },
      nearFore: { foot: pt(128, 132), knee: pt(114, 130) },
      nearHind: { foot: pt(68, 132), knee: pt(66, 128) },
    },
    neckBend: [pt(10, -8), pt(-12, -6)],
    shadow: { rx: 62, x: 96 },
    style:
      '.wn,.wf{transform-origin:88px 92px;animation:br 2.4s ease-in-out infinite alternate}@keyframes br{from{transform:scale(1)}to{transform:scale(1.03,1.05)}}',
    tail: [pt(22, 122), pt(4, 132), pt(28, 133)],
    torso: { dy: 18 },
    wing: { elbow: pt(98, 80), tips: [pt(50, 82), pt(48, 94), pt(56, 104)], wrist: pt(74, 70) },
  },
  '-fly': {
    // Wings up, legs tucked, tail streaming behind.
    farWing: pt(14, -3),
    head: { angle: -4, x: 172, y: 58 },
    legs: {
      farFore: { foot: pt(112, 110), knee: pt(104, 112) },
      farHind: { foot: pt(36, 116), knee: pt(54, 114) },
      nearFore: { foot: pt(118, 112), knee: pt(108, 116) },
      nearHind: { foot: pt(40, 120), knee: pt(58, 118) },
    },
    neckBend: [pt(6, -12), pt(-12, 4)],
    shadow: { rx: 40, x: 92 },
    style:
      '.wn,.wf{transform-origin:88px 70px;animation:fl .42s ease-in-out infinite alternate}@keyframes fl{from{transform:rotate(-8deg)}to{transform:scaleY(.72) rotate(6deg)}}' +
      '.tl{transform-origin:44px 90px;animation:tl 0.9s ease-in-out infinite alternate}@keyframes tl{from{transform:rotate(-3deg)}to{transform:rotate(4deg)}}',
    tail: [pt(26, 96), pt(12, 98), pt(2, 90)],
    torso: { dy: -6, rot: -6 },
    wing: { elbow: pt(108, 36), tips: [pt(60, 2), pt(38, 12), pt(30, 34)], wrist: pt(92, 4) },
  },
  '-sneeze': {
    // Head thrown back, eyes screwed shut: a sneeze of frost (the scene adds the blast).
    extra: sparkles([
      [166, 40, 2],
      [168, 52, 1.4, 0.8],
    ]),
    head: { angle: -28, eye: 'squint', open: 14, x: 160, y: 46 },
    legs: standing,
    neckBend: [pt(-2, -16), pt(-6, 10)],
    tail: [pt(22, 104), pt(4, 106), pt(8, 84)],
    torso: { rot: -4 },
    wing: { elbow: pt(100, 48), tips: [pt(44, 32), pt(36, 48), pt(44, 66)], wrist: pt(72, 16) },
  },
}

// ---------------------------------------------------------------------------- the hatchling

function baby(pose) {
  const lift = pose.lift ?? 0
  const head = { blush: 0.7, eyeScale: 1.55, hollySize: 0.75, horns: 0.5, size: 0.6, ...pose.head }
  const socket = headPlacement(head).toWorld(neckSocket)
  const shoulder = pt(36, 36 - lift)
  const neck = [shoulder, add(shoulder, pt(2, -4)), add(socket, pt(-3, 3)), socket]
  const legs = pose.legs ?? {}
  const step = (foot, fallback) => foot ?? fallback

  const parts = [
    `<ellipse cx="30" cy="54" rx="20" ry="1.8" fill="${c.shadow}" opacity=".2"/>`,
    leg({
      fill: c.bodyFar,
      foot: step(legs.farHind, pt(16, 51)),
      hip: pt(20, 42 - lift),
      knee: pt(20, 47),
      width: 5,
    }),
    leg({
      fill: c.bodyFar,
      foot: step(legs.farFore, pt(31, 51)),
      hip: pt(32, 42 - lift),
      knee: pt(31, 47),
      width: 4.6,
    }),
    tail([pt(16, 41 - lift), pt(8, 46), pt(2, 42), pt(4, 34)], 5.4, 0.45),
    `<ellipse cx="26" cy="${41 - lift}" rx="12.5" ry="9" fill="${c.body}"/>`,
    `<ellipse cx="27" cy="${46 - lift}" rx="9" ry="4.6" fill="${c.snow}"/>`,
    leg({
      fill: c.body,
      foot: step(legs.nearHind, pt(20, 51)),
      hip: pt(21, 43 - lift),
      knee: pt(23, 48),
      thigh: 5,
      width: 5.4,
    }),
    wing({
      attach: pt(17, 36 - lift),
      bone: c.bodyDeep,
      boneWidth: 0.45,
      fill: c.wing,
      light: c.wingLight,
      shoulder: pt(25, 34 - lift),
      tips: pose.wingTips ?? [pt(13, 28 - lift), pt(11, 33 - lift), pt(14, 37 - lift)],
      wrist: pose.wingWrist ?? pt(19, 24 - lift),
    }),
    taper(neck, 8, 7.4, c.body),
    headSvg(head),
    leg({
      fill: c.body,
      foot: step(legs.nearFore, pt(36, 51)),
      hip: pt(35, 44 - lift),
      knee: pt(35, 48),
      width: 4.8,
    }),
    pose.extra ?? '',
  ]

  return svg(64, 56, parts.join(''), '')
}

const babyPoses = {
  '': { head: { angle: -8, x: 57, y: 27 } },
  '-walk': {
    head: { angle: -2, x: 58, y: 29 },
    legs: { farFore: pt(27, 51), farHind: pt(20, 51), nearFore: pt(40, 51), nearHind: pt(14, 51) },
  },
  '-charge': {
    // Copying the big one: puffed up, eyes screwed shut.
    head: { angle: -12, cheeks: true, eye: 'squint', x: 57, y: 28 },
    wingTips: [pt(11, 22), pt(8, 28), pt(11, 33)],
    wingWrist: pt(19, 18),
  },
  '-sneeze': {
    // Out it comes. The scene starts the sneeze at 56,31.
    extra: sparkles([
      [60, 26, 1.1],
      [61, 34, 0.9, 0.8],
    ]),
    head: { angle: -6, eye: 'squint', open: 22, x: 56, y: 31 },
  },
  '-proud': {
    head: { angle: -20, eye: 'happy', x: 56, y: 24 },
    lift: 1,
    wingTips: [pt(11, 24), pt(8, 29), pt(11, 34)],
    wingWrist: pt(19, 19),
  },
}

// ---------------------------------------------------------------------------- write

mkdirSync(out, { recursive: true })

for (const [pose, spec] of Object.entries(adultPoses)) {
  writeFileSync(join(out, `santa-frost-dragon${pose}.svg`), adult(spec))
}

for (const [pose, spec] of Object.entries(babyPoses)) {
  writeFileSync(join(out, `santa-hatchling${pose}.svg`), baby(spec))
}

console.log(
  `Wrote ${Object.keys(adultPoses).length} dragon and ${Object.keys(babyPoses).length} hatchling poses to ${out}`,
)
