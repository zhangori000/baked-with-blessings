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

  it('is third in the picker and never snows indoors', () => {
    expect(menuSceneTones.slice(0, 3)).toEqual(['santa-village', 'snowy-park', scene])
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
    // Every cat on the floor took fright.
    expect(fall).toContain('house-cat:startle')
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
