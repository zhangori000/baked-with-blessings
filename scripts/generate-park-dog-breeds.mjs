// Redraws the Snow Day dog and puppy in every breed from the golden retriever's art.
//
// The golden's files (public/spawnables/park-dog*.svg and park-puppy*.svg) are the
// hand-drawn source. Each breed is that same drawing with its own coat, ears, tail and
// markings, so a pose only ever has to be drawn once. After changing a golden pose, or a
// breed below, run:
//
//   node scripts/generate-park-dog-breeds.mjs
//
// The breed list here must match `dogBreeds` in
// src/components/scenery/ecosystem/species/snowy-park.ts.

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'spawnables')

// The golden's own colors. Only the dog (or the puppy) is painted in them, which is what
// lets a breed be made by swapping them: the hat, stick and snow are left alone.
const DOG = { coat: '#e6a550', light: '#fae3b4', shade: '#b9742f' }
const PUP = { coat: '#f2c27a', light: '#fff1d6', shade: '#c98a43' }
const COLLAR = '#35b384'
const INK = '#2a2440'
const SNOW = ['#f6f8ff', '#b3bfeb']

const dogPoses = [
  '',
  '-bark',
  '-carrot',
  '-dig',
  '-flop',
  '-hat-b',
  '-hat-r',
  '-jump',
  '-mitten-b',
  '-mitten-r',
  '-run',
  '-shake',
  '-sit',
  '-stick',
]
const pupPoses = ['', '-flop', '-push', '-run', '-sit', '-sleep', '-stuck']

/**
 * ears: 'flop' keeps the golden's hanging ear, 'point' and 'bat' stand up, 'fold' is a small
 *       button ear.
 * tail: 'curl' sits over the back, 'stub' is nearly nothing, 'thin' is a whip, 'knot' is a
 *       tight pug curl; left out, the golden's plume is kept.
 * face: a patch of the light color on the head: 'mask' covers the face, 'cheeks' the lower
 *       half, 'blaze' is a stripe up the forehead.
 * legs: how long the legs are next to the golden's (1 = the same).
 */
const breeds = {
  collie: {
    collar: '#4f8fe6',
    dog: { coat: '#35333f', light: '#ffffff', shade: '#22202a' },
    ears: 'flop',
    eye: '#d1903f',
    face: 'blaze',
    lid: '#9d99ae',
    pup: { coat: '#3d3b48', light: '#ffffff', shade: '#272530' },
  },
  corgi: {
    collar: '#3f8fd9',
    dog: { coat: '#ec9a44', light: '#fff6e4', shade: '#c4752f' },
    ears: 'bat',
    face: 'blaze',
    legs: 0.58,
    pup: { coat: '#f3ae60', light: '#fff8ea', shade: '#cf8843' },
    tail: 'stub',
  },
  dalmatian: {
    collar: '#e2504c',
    dog: { coat: '#f4f4f0', light: '#ffffff', shade: '#c7cad7' },
    earColor: '#2c2b36',
    ears: 'flop',
    pup: { coat: '#f7f7f3', light: '#ffffff', shade: '#d2d5e0' },
    spots: '#2c2b36',
    tail: 'thin',
  },
  husky: {
    collar: '#e2504c',
    dog: { coat: '#8f99b3', light: '#f7f9fe', shade: '#626b88' },
    ears: 'point',
    eye: '#3f8fd6',
    face: 'mask',
    pup: { coat: '#a2abc3', light: '#ffffff', shade: '#6f7896' },
    tail: 'curl',
  },
  lab: {
    collar: '#f0b93f',
    dog: { coat: '#3b3947', light: '#575465', shade: '#27252f' },
    ears: 'flop',
    eye: '#d79a45',
    lid: '#9d99ae',
    plainTail: true,
    pup: { coat: '#444150', light: '#615e70', shade: '#2d2b36' },
  },
  pug: {
    collar: '#ff8fb1',
    dog: { coat: '#e9cd9b', light: '#f6e6c2', shade: '#c7a472' },
    earColor: '#322c3b',
    ears: 'fold',
    legs: 0.82,
    muzzle: '#463d50',
    pup: { coat: '#efd7ac', light: '#f8ebcd', shade: '#cdab7b' },
    tail: 'knot',
  },
  shiba: {
    collar: '#e2504c',
    dog: { coat: '#e08b3a', light: '#fff4e0', shade: '#b96a29' },
    ears: 'point',
    face: 'cheeks',
    pup: { coat: '#eaa055', light: '#fff7e8', shade: '#c27a37' },
    tail: 'curl',
  },
}

const num = (value) => String(Math.round(value * 10) / 10)

// Colors written by this script start with "~" until the very end, so that a breed's own
// color is never mistaken for one of the golden's and swapped a second time.
const hold = (color) => color.replace('#', '~')

const swapPalette = (svg, from, to) =>
  svg
    .replaceAll(from.coat, hold(to.coat))
    .replaceAll(from.shade, hold(to.shade))
    .replaceAll(from.light, hold(to.light))

const finish = (svg) => svg.replaceAll('~', '#')

const triangle = (points, color) =>
  `<path d="M${points.map(([x, y]) => `${num(x)} ${num(y)}`).join('L')}Z" fill="${hold(color)}" stroke="${hold(color)}" stroke-width="2.2" stroke-linejoin="round"/>`

const ellipse = (cx, cy, rx, ry, color, extra = '') =>
  `<ellipse cx="${num(cx)}" cy="${num(cy)}" rx="${num(rx)}" ry="${num(ry)}" fill="${hold(color)}"${extra}/>`

const dot = (cx, cy, r, color) =>
  `<circle cx="${num(cx)}" cy="${num(cy)}" r="${num(r)}" fill="${hold(color)}"/>`

// The pieces of the file that sit directly inside <svg>: single tags, and whole groups.
function topLevel(body) {
  const nodes = []
  const tag = /<(\/?)([a-z]+)[^>]*?(\/?)>/g
  let depth = 0
  let start = 0
  let match

  while ((match = tag.exec(body))) {
    const [text, closing, name, selfClosing] = match

    if (depth === 0 && !closing) {
      start = match.index
    }

    if (name === 'g' || name === 'style') {
      depth += closing ? -1 : selfClosing ? 0 : 1
    }

    if (depth === 0) {
      nodes.push(body.slice(start, match.index + text.length))
    }
  }

  return nodes
}

// Shorter legs: pull each foot in toward the body, then set the whole dog down by as much
// as the feet came up. The shadow, and any snow on the ground, stays where it was.
function shortenLegs(svg, scale) {
  const leg =
    /<path d="M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)"( stroke="[^"]+" stroke-width="6\.4" stroke-linecap="round"\/>)<ellipse cx="([\d.]+)" cy="([\d.]+)"( rx="4\.2" ry="2\.8"[^>]*\/>)/g

  if ((svg.match(leg) ?? []).length < 4) {
    return svg
  }

  let drop = 0
  const shortened = svg.replace(leg, (_, x1, y1, x2, y2, stroke, px, py, paw) => {
    const dx = (Number(x2) - Number(x1)) * (1 - scale)
    const dy = (Number(y2) - Number(y1)) * (1 - scale)

    drop = Math.max(drop, dy)

    return `<path d="M${x1} ${y1}L${num(Number(x2) - dx)} ${num(Number(y2) - dy)}"${stroke}<ellipse cx="${num(Number(px) - dx)}" cy="${num(Number(py) - dy)}"${paw}`
  })
  const open = shortened.indexOf('>') + 1
  const close = shortened.lastIndexOf('</svg>')
  const nodes = topLevel(shortened.slice(open, close))
  const isGround = (node) =>
    node.startsWith('<style') ||
    node.includes('fill="#141a44"') ||
    (!node.startsWith('<g') && SNOW.some((color) => node.includes(`fill="${color}"`)))
  const first = nodes.findIndex((node) => !isGround(node))
  const last = nodes.findLastIndex((node) => !isGround(node))

  return (
    shortened.slice(0, open) +
    nodes.slice(0, first).join('') +
    `<g transform="translate(0 ${num(drop)})">` +
    nodes.slice(first, last + 1).join('') +
    '</g>' +
    nodes.slice(last + 1).join('') +
    '</svg>'
  )
}

function drawDog(source, breed) {
  let svg = source
  const { dog } = breed
  const head = svg.match(/<circle cx="([\d.]+)" cy="([\d.]+)" r="12\.6" fill="#e6a550"\/>/)
  const [hx, hy] = [Number(head[1]), Number(head[2])]

  // Markings on the body go straight after it, so the belly and the far legs lie over them.
  if (breed.spots) {
    svg = svg.replace(
      /<ellipse cx="([\d.]+)" cy="([\d.]+)" rx="([\d.]+)" ry="([\d.]+)" fill="#e6a550"( transform="[^"]+")?\/>/,
      (body, cx, cy, rx, ry, turn = '') =>
        body +
        `<g${turn}>` +
        [
          [-0.62, -0.1, 2.6],
          [-0.3, -0.5, 2.1],
          [0.05, -0.15, 2.9],
          [0.38, -0.55, 1.9],
          [-0.42, 0.38, 2],
          [0.62, -0.2, 2.2],
          [-0.8, 0.3, 1.6],
          [0.15, 0.45, 1.8],
        ]
          .map(([u, v, r]) =>
            dot(Number(cx) + u * Number(rx), Number(cy) + v * Number(ry), r, breed.spots),
          )
          .join('') +
        '</g>',
    )
  }

  // The far ear and any face marking sit either side of the head circle.
  const upright = breed.ears === 'point' || breed.ears === 'bat'
  const reach = breed.ears === 'bat' ? 23 : 20.5
  const farEar = upright
    ? triangle(
        [
          [hx + 0.5, hy - 9.5],
          [hx + 8.5, hy - 8],
          [hx + 6, hy - reach + 2],
        ],
        dog.shade,
      )
    : ''
  const face =
    breed.face === 'mask'
      ? ellipse(hx + 3.5, hy + 2.5, 9.6, 8.2, dog.light)
      : breed.face === 'cheeks'
        ? ellipse(hx + 3, hy + 4.5, 9, 6.2, dog.light)
        : breed.face === 'blaze'
          ? ellipse(
              hx + 6.5,
              hy - 4.5,
              3,
              7.6,
              dog.light,
              ` transform="rotate(-28 ${num(hx + 6.5)} ${num(hy - 4.5)})"`,
            )
          : ''
  const headSpots = breed.spots
    ? dot(hx - 5, hy - 6, 2.2, breed.spots) + dot(hx + 1, hy + 7, 1.5, breed.spots)
    : ''

  svg = svg.replace(head[0], farEar + head[0] + face + headSpots)

  svg = svg.replace(
    /<ellipse cx="([\d.]+)" cy="([\d.]+)" rx="5\.2" ry="10" fill="#b9742f" transform="(rotate\([^)]+\))"\/>/,
    (ear, cx, cy, turn) => {
      if (upright) {
        const wide = breed.ears === 'bat' ? 1.5 : 0

        return (
          triangle(
            [
              [hx - 9.5 - wide, hy - 6.5],
              [hx + 1.5, hy - 11],
              [hx - 5.5 - wide, hy - reach],
            ],
            dog.coat,
          ) +
          triangle(
            [
              [hx - 7.4 - wide, hy - 9.4],
              [hx - 1.4, hy - 11.6],
              [hx - 5.4 - wide, hy - reach + 4.6],
            ],
            '#f6c3c9',
          )
        )
      }

      if (breed.ears === 'fold') {
        return ellipse(
          Number(cx) + 1,
          Number(cy) - 3,
          4.4,
          6.6,
          breed.earColor,
          ` transform="${turn}"`,
        )
      }

      return breed.earColor ? ear.replace(DOG.shade, hold(breed.earColor)) : ear
    },
  )

  svg = svg.replace(
    /<path d="M([\d.]+) ([\d.]+)(Q[^"]+)" stroke="#e6a550" stroke-width="6\.6" stroke-linecap="round" fill="none"\/>(<circle cx="[\d.]+" cy="[\d.]+" r="3\.4" fill="#fae3b4"\/>)?/,
    (tail, x, y, curve, tip = '') => {
      const [sx, sy] = [Number(x), Number(y)]
      const stroke = (d, width) =>
        `<path d="${d}" stroke="${hold(dog.coat)}" stroke-width="${width}" stroke-linecap="round" fill="none"/>`

      switch (breed.tail) {
        case 'curl':
          return (
            stroke(`M${x} ${y}q-6.5 -2.5 -7.5 -9.5q-.5 -7.5 6.5 -8.5q5.5 0 5 5`, 6.6) +
            dot(sx + 4, sy - 13, 3.4, dog.light)
          )
        case 'knot':
          return stroke(`M${x} ${y}q-4 -1 -4.5 -6q0 -4.5 4 -4.5q3 .5 2.5 3.5`, 4.6)
        case 'stub':
          return stroke(`M${x} ${y}q-3 -1.5 -4.5 -4`, 6.6)
        case 'thin':
          return stroke(`M${x} ${y}${curve}`, 4.4) + tip.replace('r="3.4"', 'r="2.3"')
        default:
          return breed.plainTail ? tail.replace(tip, tip.replace(DOG.light, hold(dog.coat))) : tail
      }
    },
  )

  if (breed.muzzle) {
    svg = svg.replace(
      /(<ellipse cx="[\d.]+" cy="[\d.]+" rx="8\.6" ry="6\.4" fill=")#fae3b4/,
      `$1${hold(breed.muzzle)}`,
    )
    // The mouth line has to show against the dark muzzle.
    svg = svg.replace(/stroke="#2a2440" stroke-width="1\.3"/, 'stroke="~8f8799" stroke-width="1.3"')
  }

  // A colored eye keeps a dark pupil, so it still reads as an eye at this size.
  if (breed.eye) {
    svg = svg.replace(
      /<circle cx="([\d.]+)" cy="([\d.]+)" r="1\.9" fill="#2a2440"\/>/,
      (_, cx, cy) =>
        dot(Number(cx), Number(cy), 2.1, breed.eye) + dot(Number(cx), Number(cy), 1.1, INK),
    )
  }

  // Closed eyes are drawn as a line in ink, which a black head swallows.
  if (breed.lid) {
    svg = svg.replace(
      /stroke="#2a2440" stroke-width="1\.4"/g,
      `stroke="${hold(breed.lid)}" stroke-width="1.4"`,
    )
  }

  svg = swapPalette(svg, DOG, dog).replaceAll(COLLAR, hold(breed.collar))

  return breed.legs ? shortenLegs(svg, breed.legs) : svg
}

function drawPup(source, breed) {
  let svg = source
  const { pup } = breed
  const head = svg.match(/<circle cx="([\d.]+)" cy="([\d.]+)" r="12\.4" fill="#f2c27a"\/>/)
  const [hx, hy] = [Number(head[1]), Number(head[2])]
  const upright = breed.ears === 'point' || breed.ears === 'bat'

  if (breed.spots) {
    svg = svg.replace(
      /<ellipse cx="([\d.]+)" cy="([\d.]+)" rx="([\d.]+)" ry="([\d.]+)" fill="#f2c27a"( transform="[^"]+")?\/>/,
      (body, cx, cy, rx, ry, turn = '') =>
        body +
        `<g${turn}>` +
        [
          [-0.55, -0.2, 2],
          [-0.1, -0.5, 1.6],
          [0.3, 0.1, 1.9],
          [-0.3, 0.4, 1.5],
        ]
          .map(([u, v, r]) =>
            dot(Number(cx) + u * Number(rx), Number(cy) + v * Number(ry), r, breed.spots),
          )
          .join('') +
        '</g>',
    )
  }

  // The puppy's eye patch becomes the breed's face marking.
  svg = svg.replace(
    /<ellipse cx="[\d.]+" cy="[\d.]+" rx="5\.6" ry="5" fill="#c98a43" opacity="\.55"\/>/,
    (patch) => {
      // Kept clear of the eyes, which are the same dark color.
      if (breed.spots) {
        return dot(hx - 1.5, hy - 8.6, 1.9, breed.spots) + dot(hx - 0.5, hy + 7.6, 1.5, breed.spots)
      }

      switch (breed.face) {
        case 'blaze':
          return ellipse(
            hx + 6.4,
            hy - 3,
            2.6,
            7.4,
            pup.light,
            ` transform="rotate(-20 ${num(hx + 6.4)} ${num(hy - 3)})"`,
          )
        case 'cheeks':
          return ellipse(hx + 4, hy + 3.6, 8.6, 6, pup.light)
        case 'mask':
          return ellipse(hx + 5, hy + 1.6, 8.4, 7.6, pup.light)
        default:
          return breed.muzzle || breed.lid ? '' : patch
      }
    },
  )

  const farEar = upright
    ? triangle(
        [
          [hx + 1, hy - 9],
          [hx + 8.5, hy - 7.5],
          [hx + 6, hy - 14.5],
        ],
        pup.shade,
      )
    : ''

  svg = svg.replace(head[0], farEar + head[0])

  svg = svg.replace(
    /<g class="ear"><ellipse cx="([\d.]+)" cy="([\d.]+)" rx="4\.6" ry="9\.6" fill="#c98a43" transform="(rotate\([^)]+\))"\/><\/g>/,
    (ear, cx, cy, turn) => {
      if (upright) {
        const wide = breed.ears === 'bat' ? 1.5 : 0

        // No flapping: these ears stand up.
        return (
          triangle(
            [
              [hx - 9 - wide, hy - 6],
              [hx + 1, hy - 10.5],
              [hx - 5.5 - wide, hy - 15.5 - wide],
            ],
            pup.coat,
          ) +
          triangle(
            [
              [hx - 7 - wide, hy - 8.6],
              [hx - 1.6, hy - 10.8],
              [hx - 5.4 - wide, hy - 12.6 - wide],
            ],
            '#f6c3c9',
          )
        )
      }

      if (breed.ears === 'fold') {
        return `<g class="ear">${ellipse(Number(cx) + 1, Number(cy) - 3, 4.2, 6.4, breed.earColor, ` transform="${turn}"`)}</g>`
      }

      return breed.earColor ? ear.replace(PUP.shade, hold(breed.earColor)) : ear
    },
  )

  if (breed.muzzle) {
    svg = svg.replace(
      /(<ellipse cx="[\d.]+" cy="[\d.]+" rx="6\.4" ry="4\.6" fill=")#fff1d6/,
      `$1${hold(breed.muzzle)}`,
    )
    svg = svg.replace(/stroke="#2a2440" stroke-width="1\.2"/, 'stroke="~8f8799" stroke-width="1.2"')
  }

  if (breed.eye) {
    svg = svg.replace(
      /<circle cx="([\d.]+)" cy="([\d.]+)" r="2\.6" fill="#2a2440"\/>/g,
      (_, cx, cy) =>
        dot(Number(cx), Number(cy), 2.7, breed.eye) + dot(Number(cx), Number(cy), 1.6, INK),
    )
  }

  if (breed.lid) {
    svg = svg.replace(/stroke="#2a2440" stroke-width="1\.[14]"/g, (line) =>
      line.replace(INK, hold(breed.lid)),
    )
  }

  if (breed.tail === 'stub') {
    svg = svg.replace(
      /(<path d="M[\d.]+ [\d.]+l)(-?[\d.]+) (-?[\d.]+)(" stroke="#f2c27a" stroke-width="5")/,
      (_, start, dx, dy, end) => `${start}${num(Number(dx) * 0.4)} ${num(Number(dy) * 0.4)}${end}`,
    )
  }

  return swapPalette(svg, PUP, pup)
}

// The puppy a dog carries is drawn inside the dog's own picture, facing the viewer.
function drawCarriedPup(group, breed) {
  let svg = group
  const { pup } = breed
  const upright = breed.ears === 'point' || breed.ears === 'bat'
  const headCircle = '<circle cx="30" cy="12" r="11" fill="#f2c27a"/>'
  const face =
    (breed.face === 'mask' || breed.face === 'cheeks' ? ellipse(30, 15.5, 7.6, 6, pup.light) : '') +
    (breed.face === 'blaze'
      ? ellipse(30, 9, 2.2, 6.4, pup.light) + ellipse(30, 16.5, 5, 3.8, pup.light)
      : '') +
    (breed.muzzle ? ellipse(30, 16.6, 5.2, 4, breed.muzzle) : '') +
    (breed.spots ? dot(35.5, 7.5, 2.2, breed.spots) : '')

  svg = svg.replace(headCircle, headCircle + face)

  if (breed.spots) {
    svg = svg.replace(
      /(<ellipse cx="30" cy="30" rx="10" ry="14" fill="#f2c27a"\/>)/,
      `$1${dot(25.5, 25, 2.2, breed.spots)}${dot(34, 37, 1.7, breed.spots)}`,
    )
  }

  svg = svg.replace(/<ellipse cx="(22|38)" cy="15" rx="4" ry="8" fill="#c98a43"\/>/g, (ear, cx) => {
    const side = cx === '22' ? -1 : 1

    if (upright) {
      return triangle(
        [
          [30 + side * 9.5, 9],
          [30 + side * 2.5, 3],
          [30 + side * 9, -4],
        ],
        pup.coat,
      )
    }

    if (breed.ears === 'fold') {
      return ellipse(Number(cx), 12, 3.6, 5.4, breed.earColor)
    }

    return breed.earColor ? ear.replace(PUP.shade, hold(breed.earColor)) : ear
  })

  if (breed.lid) {
    svg = svg.replaceAll(`stroke="${INK}"`, `stroke="${hold(breed.lid)}"`)
  }

  return swapPalette(svg, PUP, pup)
}

const read = (name) => fs.readFileSync(path.join(dir, `${name}.svg`), 'utf8').trim()
let written = 0
const write = (name, svg) => {
  fs.writeFileSync(path.join(dir, `${name}.svg`), `${finish(svg)}\n`)
  written += 1
}

for (const [key, breed] of Object.entries(breeds)) {
  for (const pose of dogPoses) {
    write(`park-dog-${key}${pose}`, drawDog(read(`park-dog${pose}`), breed))
  }

  for (const pose of pupPoses) {
    write(`park-puppy-${key}${pose}`, drawPup(read(`park-puppy${pose}`), breed))
  }
}

// Carrying: one picture for every dog and puppy pair. A golden on either side has no name
// in the file (park-dog-carry.svg is the hand-drawn golden carrying a golden).
const carry = read('park-dog-carry')
const pupStart = carry.lastIndexOf('<g transform="translate(80 34)')
const dogPart = carry.slice(0, pupStart)
const pupPart = carry.slice(pupStart, carry.lastIndexOf('</svg>'))
const everyBreed = [['', null], ...Object.entries(breeds)]

for (const [dogKey, dogBreed] of everyBreed) {
  for (const [pupKey, pupBreed] of everyBreed) {
    if (!dogBreed && !pupBreed) {
      continue
    }

    // The dog's half ends inside <svg>, so it is closed, drawn, and opened again.
    const dogSvg = dogBreed
      ? drawDog(`${dogPart}</svg>`, dogBreed).replace(/<\/svg>$/, '')
      : dogPart
    const carried = pupBreed ? drawCarriedPup(pupPart, pupBreed) : pupPart
    // A short-legged dog was set down, so the puppy in its mouth comes down with it, but
    // only as far as keeps the puppy's feet inside the picture.
    const set = dogSvg.match(/<g transform="translate\(0 ([\d.]+)\)">/)
    const lowered = dogBreed?.legs && set ? Math.min(Number(set[1]), 3) : 0

    write(
      `park-dog${dogKey && `-${dogKey}`}-carry${pupKey && `-${pupKey}`}`,
      lowered
        ? `${dogSvg}<g transform="translate(0 ${num(lowered)})">${carried}</g></svg>`
        : `${dogSvg}${carried}</svg>`,
    )
  }
}

console.log(`Wrote ${written} files to public/spawnables.`)
