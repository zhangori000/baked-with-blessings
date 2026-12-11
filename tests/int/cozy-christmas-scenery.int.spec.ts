import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { sceneBackdropLines } from '@/components/scenery/ecosystem/backdropLines'
import { Ecosystem } from '@/components/scenery/ecosystem/engine'
import { ecosystemSeeds, ecosystemSpecies } from '@/components/scenery/ecosystem/species'
import { cozyChristmasViewBoxes } from '@/components/scenery/ecosystem/species/cozy-christmas'
import { cozyChristmasTray } from '@/components/scenery/ecosystem/species/cozy-christmas.tray'
import { isWinterScene, menuSceneTones } from '@/components/scenery/menuHeroScenery'
import { sceneSpawnablesByScene, spawnMilestonesByScene } from '@/components/scenery/spawnables'

// The living room, run without a browser: the engine is stepped by hand at 30 frames a
// second, with a fixed sequence of "random" numbers so every run plays out the same way.
const scene = 'cozy-christmas'
const frame = 1 / 30

function fixedRandom(seed: number) {
  let state = seed

  return () => {
    state = (state + 0x6d2b79f5) | 0

    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)

    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed

    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

function openRoom(width: number, height: number, unit: number) {
  const species = ecosystemSpecies(scene)
  const lines = sceneBackdropLines(scene, { height, width })

  if (!species || !lines) {
    throw new Error('Cozy Christmas has no species or no backdrop lines')
  }

  const room = new Ecosystem(species)

  room.resize(width, height, lines.groundY, lines.waterY, unit)

  for (const seed of ecosystemSeeds(scene)) {
    room.spawn(seed.species, {
      ...seed.options,
      x: seed.x === undefined ? undefined : seed.x * width,
    })
  }

  return room
}

/** Steps the room until `done` says so, and returns every `species:state` that was seen. */
function watch(room: Ecosystem, seconds: number, done?: (seen: Set<string>) => boolean) {
  const seen = new Set<string>()

  for (let step = 0; step < seconds / frame; step += 1) {
    room.step(frame)

    for (const entity of room.entities) {
      seen.add(`${entity.species}:${entity.state}`)
    }

    if (step % 30 === 0 && done?.(seen)) {
      break
    }
  }

  return seen
}

const hungOrnaments = (room: Ecosystem) =>
  room.count((entity) => entity.species === 'bauble' && entity.state === 'hang')

// What a candle stands on (`data.stand`), as in cozy-christmas.ts.
const Stand = { floor: 0, mantel: 1, sill: 2, table: 3 } as const

/**
 * Where the stylesheet puts a picture that is laid over the painting, against the patch of
 * the painting that picture was drawn for (its viewBox). Returns what should be equal.
 */
function overlayPlacing(name: string, file: string, painting: readonly [number, number]) {
  const css = readFileSync(
    path.resolve(process.cwd(), 'src/components/scenery/ecosystem/species/cozy-christmas.css'),
    'utf8',
  )
  const svg = readFileSync(path.resolve(process.cwd(), 'public/sceneries', file), 'utf8')
  const [x = 0, y = 0, width = 0, height = 0] = (svg.match(/viewBox="([^"]+)"/)?.[1] ?? '')
    .split(' ')
    .map(Number)
  // The phone painting's numbers are the second set in the stylesheet.
  const set = file.includes('-mobile') ? 1 : 0
  const number = (side: string) =>
    Number(
      [...css.matchAll(new RegExp(`--cozy-${name}-${side}: (-?[\\d.]+);`, 'g'))][set]?.[1] ??
        Number.NaN,
    )

  return {
    css: [number('left'), number('bottom'), number('width'), number('height')],
    linked: css.includes(`url('/sceneries/${file}')`),
    picture: [x - painting[0] / 2, painting[1] - y - height, width, height],
  }
}

/** Everybody sitting on the windowsill, left to right. */
const onTheSill = (room: Ecosystem) =>
  room.entities.filter((entity) => entity.state === 'watch').sort((a, b) => a.x - b.x)

describe('Cozy Christmas scenery', () => {
  beforeEach(() => {
    vi.spyOn(Math, 'random').mockImplementation(fixedRandom(20261209))
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('is first in the picker and never snows indoors', () => {
    expect(menuSceneTones.slice(0, 3)).toEqual([scene, 'santa-village', 'snowy-park'])
    // No falling snow, no cloud to spawn, and no Snow cloud tile.
    expect(isWinterScene(scene)).toBe(false)
    expect(ecosystemSpecies(scene)).not.toHaveProperty('cloud')
    expect(sceneSpawnablesByScene[scene].map((tile) => tile.id)).not.toContain('cloud')
    // The winter sceneries keep theirs.
    expect(sceneSpawnablesByScene['snowy-park'][0]?.id).toBe('cloud')
  })

  it('gives every tray tile a species to spawn', () => {
    const species = ecosystemSpecies(scene) ?? {}

    for (const tile of sceneSpawnablesByScene[scene]) {
      expect(species, `${tile.label} tile`).toHaveProperty(tile.species ?? '')
    }

    expect(sceneSpawnablesByScene[scene].map((tile) => tile.label)).toEqual([
      'Cat',
      'Kitten',
      'Christmas tree',
      'Present',
      'Box',
      'Yarn ball',
      'Toy mouse',
      'Cocoa mug',
      'Cat bed',
      'Candle',
    ])
  })

  // The pictures are written by scripts/generate-cozy-christmas-art.mjs, which keeps its own
  // list of coats and poses. A picture the room asks for and the script never drew shows up
  // as a broken image, so the two are checked against each other, sizes included.
  it('has a picture of the right size for everything the room shows, and no stray ones', () => {
    const folder = path.resolve(process.cwd(), 'public/spawnables')
    const drawn = readdirSync(folder)
      .filter((file) => file.startsWith('cozy-') && file.endsWith('.svg'))
      .map((file) => file.slice(0, -'.svg'.length))
      .sort()
    const asked = new Set([
      ...Object.keys(cozyChristmasViewBoxes),
      ...cozyChristmasTray.tiles.map((tile) => `cozy-${tile.icon ?? tile.id}`),
      // Tiled over the window by cozy-christmas.css.
      'cozy-window-snow',
      // Laid over every candle by the same stylesheet: its flame, and its smoke when it is out.
      'cozy-candle-flame',
      'cozy-candle-smoke',
    ])

    expect(drawn).toEqual([...asked].sort())

    for (const [name, [width, height]] of Object.entries(cozyChristmasViewBoxes)) {
      const svg = readFileSync(path.join(folder, `${name}.svg`), 'utf8')

      expect(svg, name).toContain(`viewBox="0 0 ${width} ${height}"`)
    }
  })

  it('plays out every cat antic in the room it opens with', () => {
    const room = openRoom(1280, 860, 16)

    // What a visitor would add: something to chase, and company.
    for (const id of ['yarn-ball', 'toy-mouse', 'house-cat', 'kitten']) {
      room.spawn(id, { user: true })
    }

    const antics = [
      // Climbs the tree and bats an ornament off.
      'house-cat:climb',
      'house-cat:swat',
      'bauble:fall',
      // Sits in a box and on a present.
      'house-cat:inBox',
      'house-cat:onGift',
      // Stalks, pounces on and chases the toys.
      'house-cat:stalk',
      'house-cat:pounce',
      'house-cat:chase',
      'yarn-ball:roll',
      'toy-mouse:scoot',
      // Pushes a mug off the coffee table.
      'house-cat:paw',
      'cocoa-mug:fall',
      'cocoa-mug:spilt',
      // Zoomies.
      'house-cat:zoom',
      'house-cat:skid',
      // Watches the snow from the windowsill.
      'house-cat:watch',
      // Kittens: follow, trip, slide down the tree, get in the box.
      'kitten:follow',
      'kitten:tumble',
      'kitten:slip',
      'kitten:inBox',
    ]
    let sleptByTheFire = false
    const seen = watch(room, 600, (states) => {
      sleptByTheFire ||= room.entities.some(
        (entity) =>
          entity.species === 'house-cat' && entity.state === 'curl' && entity.data.where === 1,
      )

      return antics.every((antic) => states.has(antic))
    })

    expect(antics.filter((antic) => !seen.has(antic))).toEqual([])
    // Curls up asleep in front of the fire.
    expect(sleptByTheFire).toBe(true)
  })

  it('tips the tree at eight ornaments, then stands it back up fully trimmed', () => {
    const room = openRoom(1280, 860, 16)
    const milestone = spawnMilestonesByScene[scene]?.[0]

    expect(milestone?.at).toBe(8)

    for (let cat = 0; cat < 4; cat += 1) {
      room.spawn('house-cat', { user: true })
    }

    let most = 0
    const fall = watch(room, 900, (states) => {
      most = Math.max(most, room.tallies[milestone?.tally ?? ''] ?? 0)

      return states.has('fir-tree:down')
    })

    expect(fall).toContain('fir-tree:wobble')
    expect(fall).toContain('fir-tree:down')
    // The count got near the top and was cleared when the tree went.
    expect(most).toBeGreaterThanOrEqual(6)
    expect(room.tallies[milestone?.tally ?? '']).toBeLessThan(8)
    // Whoever was on the floor took fright. (Which of them that is depends on the run: the
    // cats on the sill only flick an ear, and one in a box ducks.)
    expect([...fall].some((state) => state.endsWith(':startle'))).toBe(true)
    expect(hungOrnaments(room)).toBe(0)

    const after = watch(
      room,
      30,
      () =>
        room.entities.some((entity) => entity.species === 'fir-tree' && entity.state === 'stand') &&
        hungOrnaments(room) === 8,
    )

    expect(after).toContain('fir-tree:rise')
    expect(after).toContain('fir-tree:trim')
    expect(hungOrnaments(room)).toBe(8)
    // Upright again (a cat may already be on its way back up, which makes it shiver).
    expect(
      Math.abs(room.entities.find((entity) => entity.species === 'fir-tree')?.tilt ?? 90),
    ).toBeLessThan(2)
  })

  it('has a cat on the windowsill within half a minute of opening', () => {
    for (const [width, height, unit] of [
      [1440, 900, 16],
      [1280, 860, 16],
      [390, 844, 12.48],
    ] as const) {
      const room = openRoom(width, height, unit)

      watch(room, 30, () => onTheSill(room).length > 0)

      expect(room.time, `${width}x${height}`).toBeLessThan(30)

      // And it stays a good while: still there twenty seconds later.
      watch(room, 20)
      expect(onTheSill(room).length, `${width}x${height}`).toBeGreaterThan(0)
    }
  })

  it('jumps up to the windowsill with a crouch, a spring and a landing on all fours', () => {
    const room = openRoom(1280, 860, 16)
    const states: string[] = []
    let jumper: (typeof room.entities)[number] | undefined
    let highest = 0
    let steepest = 0
    let landedAt = 0

    for (let step = 0; step < 40 / frame && jumper?.state !== 'watch'; step += 1) {
      room.step(frame)
      jumper ??= room.entities.find(
        (entity) => entity.species === 'house-cat' && entity.state === 'toSill',
      )

      if (!jumper) {
        continue
      }

      if (states.at(-1) !== jumper.state) {
        states.push(jumper.state)
      }

      if (jumper.state === 'spring') {
        highest = Math.max(highest, jumper.lift)
        steepest = Math.min(steepest, jumper.tilt)
      }

      if (jumper.state === 'alight') {
        landedAt = jumper.lift
        expect(jumper.tilt).toBe(0)
      }
    }

    // Walks under the window, gathers itself, springs (twice where the couch is in the way,
    // with a moment on the seat between), lands low, and only then turns to the snow.
    expect(states.slice(0, 3)).toEqual(['toSill', 'coil', 'spring'])
    expect(states.slice(-3)).toEqual(['spring', 'alight', 'watch'])
    // It goes over the top of the sill and comes down onto it, nose up on the way.
    expect(landedAt).toBeGreaterThan(0)
    expect(highest).toBeGreaterThan(landedAt + 4)
    expect(steepest).toBeLessThan(-40)
  })

  it('fills the windowsill side by side when the room is full of cats', () => {
    for (const [width, height, unit, fewest] of [
      // The desktop sill holds 12 and the phone sill 7; a place or two is always changing hands.
      [1440, 900, 16, 8],
      [1280, 860, 16, 8],
      [390, 844, 12.48, 4],
    ] as const) {
      const room = openRoom(width, height, unit)

      for (let count = 0; count < 40; count += 1) {
        room.spawn('house-cat', { user: true })
      }

      for (let count = 0; count < 20; count += 1) {
        room.spawn('kitten', { user: true })
      }

      const seen = new Set<string>()

      for (const seconds of [30, 60, 120]) {
        for (const state of watch(room, seconds - room.time)) {
          seen.add(state)
        }

        const row = onTheSill(room)
        const label = `${width}x${height} at ${seconds}s`

        expect(row.length, label).toBeGreaterThanOrEqual(fewest)

        // Side by side, never two in one place.
        for (const [index, sitter] of row.entries()) {
          const next = row[index + 1]

          if (next) {
            expect((next.x - sitter.x) / unit, label).toBeGreaterThan(2.9)
          }
        }

        // Never more kittens up there than a third of the row.
        expect(
          row.filter((sitter) => sitter.species === 'kitten').length,
          label,
        ).toBeLessThanOrEqual(Math.ceil(row.length / 3) + 1)
      }

      // The window has not swallowed the cast: the rest of the room is still busy.
      for (const antic of [
        'house-cat:swat',
        'house-cat:curl',
        'house-cat:onGift',
        'house-cat:chase',
        'house-cat:zoom',
        'cocoa-mug:spilt',
        'kitten:tumble',
        // A kitten that could not get up there sits looking up at the cats who did.
        'kitten:gaze',
      ]) {
        expect(seen, `${width}x${height}`).toContain(antic)
      }

      expect(
        room.count((entity) => entity.species === 'house-cat' && entity.state !== 'watch'),
        `${width}x${height}`,
      ).toBeGreaterThan(25)
    }
  })

  it('takes the stretches of sill either side of the home page cookie first', () => {
    const room = openRoom(1280, 860, 16)

    // Six cats: enough to fill both ends of the sill, not enough to need the middle.
    for (let count = 0; count < 4; count += 1) {
      room.spawn('house-cat', { user: true })
    }

    let most = 0

    watch(room, 90, () => {
      const row = onTheSill(room)

      most = Math.max(most, row.length)

      // The cookie covers the middle 230px of a 1280px home page.
      for (const sitter of row) {
        expect(Math.abs(sitter.x - 640)).toBeGreaterThan(100)
      }

      return false
    })

    expect(most).toBeGreaterThanOrEqual(2)
  })

  it('lets a kitten sit on the sill between cats where there is a couch to climb', () => {
    const room = openRoom(1280, 860, 16)

    for (let count = 0; count < 30; count += 1) {
      room.spawn('house-cat', { user: true })
    }

    for (let count = 0; count < 12; count += 1) {
      room.spawn('kitten', { user: true })
    }

    let between = false

    watch(room, 180, () => {
      const row = onTheSill(room)

      between ||= row.some(
        (sitter, index) =>
          sitter.species === 'kitten' &&
          row[index - 1]?.species === 'house-cat' &&
          row[index + 1]?.species === 'house-cat',
      )

      return between
    })

    expect(between).toBe(true)
  })

  it('stands candles on the table, the mantel and the ends of the sill before the floor', () => {
    for (const [width, height, unit, stands] of [
      [
        1440,
        900,
        16,
        [Stand.table, Stand.mantel, Stand.mantel, Stand.sill, Stand.sill, Stand.floor],
      ],
      // The phone's sill is short, so the cats keep all but one end of it.
      [
        390,
        844,
        12.48,
        [Stand.table, Stand.mantel, Stand.mantel, Stand.sill, Stand.floor, Stand.floor],
      ],
    ] as const) {
      const room = openRoom(width, height, unit)
      const candles = stands.map(() => room.spawn('candle', { user: true }))

      room.step(frame)

      expect(
        candles.map((candle) => candle?.data.stand),
        `${width}x${height}`,
      ).toEqual(stands)

      // Higher up the wall in that order: floor, table, sill, mantel (the phone's mantel is
      // below its sill).
      const lift = (stand: number) =>
        candles.find((candle) => candle?.data.stand === stand)?.lift ?? Number.NaN

      expect(lift(Stand.floor)).toBe(0)
      expect(lift(Stand.table)).toBeGreaterThan(unit)
      expect(lift(Stand.sill)).toBeGreaterThan(lift(Stand.table))
      expect(lift(Stand.mantel)).toBeGreaterThan(lift(Stand.table))

      // No two in one place, and every one on the screen.
      const spots = candles.map((candle) => `${Math.round(candle?.x ?? 0)},${candle?.data.stand}`)

      expect(new Set(spots).size).toBe(spots.length)

      for (const candle of candles) {
        expect(candle?.x).toBeGreaterThan(0)
        expect(candle?.x).toBeLessThan(width)
      }

      // The mug that was already on the table still has its place, and a new one finds
      // another.
      const mug = room.spawn('cocoa-mug', { user: true })
      const table = candles[0]

      expect(mug?.data.slot).toBeGreaterThan(0)
      expect(mug?.data.slot).not.toBe(table?.data.slot)
    }
  })

  it('lets a cat bat a candle out, and the candle lights itself again', () => {
    const room = openRoom(1280, 860, 16)

    for (let count = 0; count < 4; count += 1) {
      room.spawn('house-cat', { user: true })
    }

    room.spawn('kitten', { user: true })

    const candles = Array.from({ length: 6 }, () => room.spawn('candle', { user: true }))
    const reactions = [
      // Sits and stares at the flame; sniffs it and flinches back; bats it out.
      'house-cat:stare',
      'house-cat:sniff',
      'house-cat:flinch',
      'house-cat:snuff',
      'candle:out',
      // A kitten gets its nose too close as well.
      'kitten:stare',
      'kitten:flinch',
    ]
    const seen = new Set<string>()
    const wentOut = new Map<number, number>()
    const darkFor: number[] = []
    let onTheTable = false

    for (let step = 0; step < 900 / frame; step += 1) {
      room.step(frame)

      for (const entity of room.entities) {
        seen.add(`${entity.species}:${entity.state}`)
      }

      // How long each candle stays out.
      for (const candle of candles) {
        if (!candle) {
          continue
        }

        const since = wentOut.get(candle.id)

        if (candle.state === 'out' && since === undefined) {
          wentOut.set(candle.id, room.time)
        } else if (candle.state === 'lit' && since !== undefined) {
          darkFor.push(room.time - since)
          wentOut.delete(candle.id)
        }

        // It rocks when it is batted. It never goes over.
        expect(Math.abs(candle.tilt)).toBeLessThan(20)
      }

      onTheTable ||= room.entities.some(
        (entity) => entity.species === 'house-cat' && entity.state === 'stare' && entity.lift > 16,
      )

      if (onTheTable && darkFor.length >= 3 && reactions.every((state) => seen.has(state))) {
        break
      }
    }

    expect(reactions.filter((state) => !seen.has(state))).toEqual([])
    expect(darkFor.length).toBeGreaterThan(0)
    // Alight again a few seconds later, every time.
    expect(Math.min(...darkFor)).toBeGreaterThan(3.9)
    expect(Math.max(...darkFor)).toBeLessThan(7.2)
    // A cat got up on the coffee table to look at the one there.
    expect(onTheTable).toBe(true)
    // Nothing was knocked over or carried off: all six are where they were stood.
    expect(room.count((entity) => entity.species === 'candle')).toBe(6)
    expect(candles.map((candle) => candle?.data.stand)).toEqual([
      Stand.table,
      Stand.mantel,
      Stand.mantel,
      Stand.sill,
      Stand.sill,
      Stand.floor,
    ])
  })

  it('lays a moving flame over each candle painted on the mantel, on both paintings', () => {
    for (const [file, painting] of [
      ['cozy-christmas-candles.svg', [1200, 600]],
      ['cozy-christmas-candles-mobile.svg', [430, 860]],
    ] as const) {
      const placing = overlayPlacing('candles', file, painting)

      expect(placing.linked, file).toBe(true)
      expect(placing.css, file).toEqual(placing.picture)
    }
  })

  it('lays the burning fire over the painted fireplace, on both paintings', () => {
    const opening = (file: string, id: string) =>
      readFileSync(path.resolve(process.cwd(), 'public/sceneries', file), 'utf8').match(
        new RegExp(`<clipPath id="${id}"><path d="([^"]+)"`),
      )?.[1]

    for (const [file, backdrop, painting] of [
      ['cozy-christmas-fire.svg', 'cozy-christmas.svg', [1200, 600]],
      ['cozy-christmas-fire-mobile.svg', 'cozy-christmas-mobile.svg', [430, 860]],
    ] as const) {
      const placing = overlayPlacing('fire', file, painting)

      expect(placing.linked, file).toBe(true)
      expect(placing.css, file).toEqual(placing.picture)
      // It hides the painting's still flames, so it is cut to the very same opening.
      expect(opening(file, 'a'), file).toBeTruthy()
      expect(opening(file, 'a'), file).toBe(opening(backdrop, 'cz-hearth'))
    }
  })

  // The phone painting keeps its bottom edge, so a short phone (Safari with its toolbars
  // showing) cuts the top off it, and the site's header can land anywhere in its top 280
  // pixels. A curtain rod up there was once drawn straight through the logo.
  it('keeps the top of the phone painting clear of anything that would cross the header', () => {
    const svg = readFileSync(
      path.resolve(process.cwd(), 'public/sceneries/cozy-christmas-mobile.svg'),
      'utf8',
    )
    const shapes = [...svg.matchAll(/<(rect|circle|ellipse|path)\b([^>]*)>/g)].map((match) => {
      const read = (name: string) => match[2]?.match(new RegExp(`(?:^| )${name}="([^"]*)"`))?.[1]
      const number = (name: string) => Number(read(name) ?? Number.NaN)
      const ys = [...(read('d') ?? '').matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((point) =>
        Number(point[2]),
      )

      return {
        fill: read('fill') === 'none' ? read('stroke') : read('fill'),
        // The top edge of the shape.
        top:
          match[1] === 'rect'
            ? number('y')
            : match[1] === 'path'
              ? Math.min(...ys)
              : number('cy') - number(match[1] === 'circle' ? 'r' : 'ry'),
      }
    })
    const hardLines = {
      // Brass: a curtain rod and its finials. (The tie-backs and the candle dishes are lower.)
      '#d1a04a': 'brass',
      '#f0cf86': 'brass highlight',
      // The window's bars and their shaded edges.
      '#c9ad9b': 'window bar shade',
      '#ecd9c6': 'window bar',
      // Snow lying along the rooftops, and the lit windows under it.
      '#e9c3d6': 'far rooftop snow',
      '#fbe6ee': 'rooftop snow',
      '#ffd27a': 'lit windows',
      // The wire the string of lights hangs from.
      '#3a2233': 'light wire',
    }

    for (const [fill, name] of Object.entries(hardLines)) {
      const tops = shapes
        .filter((shape) => shape.fill === fill && shape.top > 0)
        .map((shape) => shape.top)

      expect(tops.length, name).toBeGreaterThan(0)
      expect(Math.min(...tops), name).toBeGreaterThan(280)
    }

    // The window's frame and the curtains start above the picture: they run off the top.
    for (const fill of ['#ecd9c6', '#8f2f3b']) {
      expect(
        Math.min(...shapes.filter((shape) => shape.fill === fill).map((shape) => shape.top)),
        fill,
      ).toBeLessThan(0)
    }
  })

  it('still reaches the windowsill and the fire in the phone room, which has no couch', () => {
    // 0.78rem a unit on a phone (see cozy-christmas.css).
    const room = openRoom(390, 780, 12.48)
    let sleptByTheFire = false
    const seen = watch(room, 600, (states) => {
      sleptByTheFire ||= room.entities.some(
        (entity) =>
          entity.species === 'house-cat' && entity.state === 'curl' && entity.data.where === 1,
      )

      return (
        sleptByTheFire &&
        ['house-cat:watch', 'house-cat:paw', 'house-cat:swat'].every((state) => states.has(state))
      )
    })

    expect(seen).toContain('house-cat:watch')
    expect(seen).toContain('house-cat:paw')
    expect(seen).toContain('house-cat:swat')
    expect(sleptByTheFire).toBe(true)
  })
})
