import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Ecosystem } from '@/components/scenery/ecosystem/engine'
import { controlsFor } from '@/components/scenery/ecosystem/play'
import { ecosystemSpecies } from '@/components/scenery/ecosystem/species'
import { EcosystemStore } from '@/components/scenery/ecosystem/store'
import type { EcoEntity } from '@/components/scenery/ecosystem/types'
import { sceneSpawnablesByScene } from '@/components/scenery/spawnables'

// Every character in every scenery can be taken over and moved. The scenes run here without a
// browser: the store is stepped by hand, with a fixed sequence of "random" numbers.

type Scene = keyof typeof sceneSpawnablesByScene

const frame = 1 / 30
const sizes = {
  desktop: { height: 800, unit: 16, width: 1280 },
  phone: { height: 664, unit: 12, width: 390 },
} as const
type Size = keyof typeof sizes

const scenes = (Object.keys(sceneSpawnablesByScene) as Scene[]).filter((scene) =>
  Boolean(ecosystemSpecies(scene)),
)

// Things that move or sound alive but are not somebody: they stay as they are.
const notCharacters: Partial<Record<Scene, readonly string[]>> = {
  antarctic: ['cloud', 'icebreaker'],
  arctic: ['cloud'],
  blossom: ['chochin', 'cloud', 'koi-pond', 'sakura', 'torii'],
  classic: ['beehive', 'cloud', 'flower'],
  'cozy-christmas': [
    'candle',
    'cardboard-box',
    'cat-bed',
    'cocoa-mug',
    'fir-tree',
    'gift-box',
    'toy-mouse',
    'yarn-ball',
  ],
  dawn: ['balloon', 'carrot', 'cloud', 'dandelion', 'flower', 'scarecrow'],
  'fairy-castle': ['ballista', 'cloud', 'cottage'],
  moonlit: ['boat', 'cloud', 'flower', 'lantern', 'shooting-star'],
  prehistoric: ['araucaria-tree', 'cloud', 'dino-nest', 'eruption', 'fern', 'shooting-star'],
  'santa-village': ['cloud', 'present', 'sleigh', 'yule-tree'],
  'snowy-park': ['bench', 'cloud', 'cocoa-cart', 'hedge', 'snow-fort'],
  'timber-forest': ['cloud', 'pine'],
  undersea: ['boat', 'kelp-coral'],
}

function fixedRandom(seed: number) {
  let state = seed

  return () => {
    state = (state + 0x6d2b79f5) | 0

    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)

    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed

    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

const rect = (left: number, top: number, width: number, height: number) =>
  ({
    bottom: top + height,
    height,
    left,
    right: left + width,
    top,
    width,
    x: left,
    y: top,
  }) as DOMRect

/** A scenery on a screen of this size, as the page sets it up. */
function open(scene: Scene, size: Size) {
  const { height, unit, width } = sizes[size]

  window.matchMedia = ((query: string) => ({
    matches: query.includes('pointer') ? width < 768 : width < 768 && query.includes('max-width'),
  })) as never

  const front = document.createElement('div')
  const probe = (name: string, place: DOMRect) => {
    const element = document.createElement('div')

    element.dataset.ecoProbe = name
    element.getBoundingClientRect = () => place
    front.append(element)
  }

  front.getBoundingClientRect = () => rect(0, 0, width, height)
  probe('ground', rect(0, height * 0.88, width, 1))
  probe('water', rect(0, height * (scene === 'undersea' ? 0.24 : 0.88), width, 1))
  probe('unit', rect(0, 0, unit, unit))

  const store = new EcosystemStore(scene)

  store.attachLayer('front', front)
  store.frame(frame)

  // The store keeps its engine to itself; the positions in it are what is tested here.
  return { engine: (store as unknown as { engine: Ecosystem }).engine, store }
}

type Stage = ReturnType<typeof open>

const run = (stage: Stage, seconds: number, each?: () => void) => {
  for (let step = 0; step < seconds / frame; step += 1) {
    stage.store.frame(frame)
    each?.()
  }
}

// Little ones never come without a parent.
const parentOf: Record<string, string> = { cub: 'grizzly', fawn: 'deer', kit: 'red-fox' }

/** Spawns one and takes it over as soon as it can be (not while it is off-screen or inside). */
function takeOver(stage: Stage, species: string) {
  const { engine, store } = stage
  const parent = parentOf[species]

  if (parent) {
    engine.spawn(parent, { x: engine.width * 0.3 })
  }

  const options = { user: true, x: engine.width * 0.45 }

  engine.spawn(species, options)

  for (let step = 0; step < 60 / frame; step += 1) {
    store.frame(frame)

    const found = engine.entities.filter(
      (entity) => entity.species === species && !entity.dying && !entity.removed,
    )
    const mine = found.findLast((entity) => entity.user) ?? found.at(-1)

    if (!mine && step > 2 / frame) {
      engine.spawn(species, options)
    }

    if (mine && step > 0.5 / frame) {
      store.takeControl(mine.id)

      if (engine.controlledId === mine.id) {
        return mine
      }
    }
  }

  throw new Error(`${species} could never be taken over`)
}

const steerable = (scene: Scene) =>
  Object.entries(ecosystemSpecies(scene) ?? {})
    .filter(([, definition]) => controlsFor(definition))
    .map(([species]) => species)
    // These turn into one of the coloured dragons or wizards the moment they appear.
    .filter((species) => species !== 'dragon' && species !== 'wizard')

// On a phone the open water of the Arctic can reach the edge of the scene, with no ice past it.
const acrossTheLead = (scene: Scene, species: string) =>
  scene === 'arctic' && ['arctic-fox', 'polar-cub'].includes(species)

const seenY = (entity: EcoEntity) => entity.y - entity.lift

beforeEach(() => {
  let now = 0

  vi.spyOn(Math, 'random').mockImplementation(fixedRandom(Number(process.env.SEED ?? 7)))
  vi.spyOn(performance, 'now').mockImplementation(() => (now += 16))
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe.each(scenes)('playing a character in %s', (scene) => {
  it('offers every character in the tray, and nothing else', () => {
    const species = ecosystemSpecies(scene)!
    const left = sceneSpawnablesByScene[scene]
      .map((item) => item.species ?? item.id)
      .filter((id) => species[id] && !controlsFor(species[id]))

    expect(left.sort()).toEqual([...(notCharacters[scene] ?? [])].sort())
  })

  describe.each(Object.keys(sizes) as Size[])('on a %s', (size) => {
    it.each(steerable(scene))('%s goes where the visitor taps', (species) => {
      const stage = open(scene, size)
      const { engine, store } = stage
      const entity = takeOver(stage, species)
      const controls = controlsFor(engine.species[species])!
      const unit = engine.unit

      if (!controls.play) {
        for (const other of engine.entities) {
          if (other !== entity) {
            engine.remove(other)
          }
        }
      }

      for (const side of entity.x < engine.width / 2 ? [0.75, 0.25] : [0.25, 0.75]) {
        // The middle of the sea for a swimmer, of the sky for a flyer, the ground for the rest.
        const middle = {
          fly: (engine.skyTop + engine.groundY) / 2,
          ground: engine.groundY,
          swim: engine.waterY + (engine.groundY - engine.waterY) * 0.5,
        }[controls.move]
        const start = entity.x
        let backwards = 0
        let last = entity.x

        store.goToClient(engine.width * side, middle)

        // The slow ones take a good while to cross a wide screen.
        for (let second = 0; second < 45 && engine.controlInput.go; second += 1) {
          run(stage, 1, () => {
            const moved = entity.x - last

            last = entity.x
            backwards += Math.abs(moved) > unit * 2 * frame && moved * entity.facing < 0 ? 1 : 0
          })
        }

        const left = Math.abs(entity.x - engine.width * side)

        expect(engine.controlledId, 'still steered').toBe(entity.id)
        expect(engine.controlInput.go, 'it stops when it is there').toBeNull()
        expect(left, `from ${start.toFixed(0)}, short by`).toBeLessThan(
          acrossTheLead(scene, species) ? engine.width * 0.5 : unit * 3,
        )

        if (controls.play) {
          expect(backwards, 'frames going backwards').toBeLessThan(4)
        }
      }
    })

    it.each(steerable(scene))('%s goes where it is told and goes back to normal', (species) => {
      const stage = open(scene, size)
      const { engine, store } = stage
      const entity = takeOver(stage, species)
      const controls = controlsFor(engine.species[species])!
      const unit = engine.unit
      const problems = new Set<string>()
      let arrived = false

      // The ones with abilities can be beaten in a fight, so they get the scene to themselves.
      if (!controls.play) {
        for (const other of engine.entities) {
          if (other !== entity) {
            engine.remove(other)
          }
        }
      }

      const watch = () => {
        // Some come in from outside the scene.
        arrived ||= entity.x >= 0 && entity.x <= engine.width

        if (entity.removed || entity.dying || engine.controlledId !== entity.id) {
          problems.add('lost')
        }

        if (arrived && (entity.x < -1 || entity.x > engine.width + 1)) {
          problems.add(`x out of the scene: ${entity.x.toFixed(0)}`)
        }

        if (seenY(entity) < engine.skyTop - unit * 2 || seenY(entity) > engine.height + unit * 2) {
          problems.add(`y out of the scene: ${seenY(entity).toFixed(0)}`)
        }
      }
      const press = (x: number, y: number, seconds: number) => {
        const from = { x: entity.x, y: seenY(entity) }

        store.setControlInput({ x, y })
        run(stage, seconds, watch)

        const facing = entity.facing

        store.setControlInput({ x: 0, y: 0 })

        return { facing, x: entity.x - from.x, y: seenY(entity) - from.y }
      }
      const first = entity.x < engine.width / 2 ? 1 : -1
      const there = press(first, 0, 2)
      const back = press(-first, 0, 2)

      expect([...problems], 'while steered').toEqual([])
      expect(there.x * first, 'the way it was told').toBeGreaterThan(unit)
      expect(there.facing).toBe(first)
      expect(back.x * -first, 'and back').toBeGreaterThan(unit)
      expect(back.facing).toBe(-first)

      if (controls.move !== 'ground' && !(scene === 'arctic' && species === 'penguin')) {
        const down = press(0, 1, 2)
        const up = press(0, -1, 2)

        expect(down.y, 'down').toBeGreaterThanOrEqual(0)
        expect(up.y, 'up').toBeLessThan(-unit * 0.5)
      }

      expect([...problems], 'while steered').toEqual([])

      // Standing still it stays where it is put.
      run(stage, 1, watch)

      const x = entity.x

      run(stage, 2, watch)
      expect([...problems], 'left standing').toEqual([])

      if (controls.play) {
        expect(Math.abs(entity.x - x), 'standing still').toBeLessThan(unit * 2)
      }

      // Let go: no jump, and before long it is busy with its own life again.
      const before = { x: entity.x, y: seenY(entity) }

      store.releaseControl()
      expect(engine.controlledId).toBeNull()
      store.frame(frame)

      if (controls.play && !entity.removed) {
        expect(Math.abs(entity.x - before.x), 'no jump sideways').toBeLessThan(unit * 1.5)
        expect(Math.abs(seenY(entity) - before.y), 'no jump up or down').toBeLessThan(unit * 1.5)
      }

      const seen = new Set<string>()
      let travelled = 0
      let last = { x: entity.x, y: seenY(entity) }

      run(stage, 30, () => {
        seen.add(`${entity.state} ${entity.asset}`)
        travelled += Math.abs(entity.x - last.x) + Math.abs(seenY(entity) - last.y)
        last = { x: entity.x, y: seenY(entity) }
      })

      expect(
        // (A snowman with nobody about stands still. That is its own life.)
        entity.removed ||
          entity.dying ||
          seen.size > 1 ||
          travelled > unit ||
          species === 'snowman',
        `busy again (${[...seen].join(', ')})`,
      ).toBe(true)
    })
  })
})

describe('while one is steered', () => {
  it('nobody can hurt it, move it or take it away, and all of that is over once it is let go', () => {
    const stage = open('timber-forest', 'desktop')
    const { engine, store } = stage
    const hare = takeOver(stage, 'hare')

    for (let wolves = 0; wolves < 4; wolves += 1) {
      engine.spawn('wolf', { user: true, x: hare.x + wolves * 10 })
    }

    const x = hare.x

    run(stage, 30)
    engine.damage(engine.entities.find((entity) => entity.species === 'wolf')!, hare, 99)
    engine.kill(hare)
    engine.remove(hare)
    run(stage, 1)

    expect(engine.byId(hare.id)).toBe(hare)
    expect(hare.hp).toBe(hare.maxHp)
    expect(Math.abs(hare.x - x)).toBeLessThan(1)

    store.releaseControl()
    engine.remove(hare)
    run(stage, 1)
    expect(engine.byId(hare.id)).toBeNull()
  })

  it('has nothing to press, and the ones that fight keep all of theirs', () => {
    const stage = open('snowy-park', 'phone')

    takeOver(stage, 'dog')
    run(stage, 0.5)
    expect(stage.store.getSnapshot().controlled).toMatchObject({ abilities: [], move: 'ground' })
    expect(stage.store.getSnapshot().entities.find((view) => view.controlled)?.fights).toBe(false)

    takeOver(stage, 'kid')
    run(stage, 0.5)
    expect(stage.store.getSnapshot().controlled?.abilities.length).toBeGreaterThan(0)
    expect(stage.store.getSnapshot().entities.filter((view) => view.controlled)).toHaveLength(1)
  })

  it('a penguin walks off its floe, swims, and climbs out again', () => {
    const stage = open('antarctic', 'desktop')
    const { store } = stage
    const penguin = takeOver(stage, 'penguin')
    const onIce = () => (penguin.data.floe ?? 0) !== 0
    const until = (done: () => boolean) => {
      for (let step = 0; step < 20 / frame && !done(); step += 1) {
        store.frame(frame)
      }

      return done()
    }

    store.setControlInput({ x: 1, y: 0 })
    expect(
      until(() => !onIce() && !penguin.data.playAir),
      'in the water',
    ).toBe(true)

    store.setControlInput({ x: 0, y: 1 })
    run(stage, 1)
    store.setControlInput({ x: -1, y: -1 })
    expect(until(onIce), 'back on the ice').toBe(true)
  })

  it('moves only when told to when the visitor asked for less motion', () => {
    const stage = open('snowy-park', 'phone')
    const { engine, store } = stage
    const dog = takeOver(stage, 'dog')
    const others = () =>
      engine.entities.filter((entity) => entity !== dog).map((entity) => [entity.x, entity.y])

    store.setFrozen(true)

    const still = others()
    const { x } = dog

    run(stage, 1)
    expect(dog.x).toBe(x)
    store.setControlInput({ x: 1, y: 0 })
    run(stage, 1)
    expect(dog.x).toBeGreaterThan(x + engine.unit)
    expect(others()).toEqual(still)
  })
})
