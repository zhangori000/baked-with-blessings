import type {
  EcoControls,
  EcoEntity,
  EcoPlay,
  EcoPlayInput,
  EcoSpecies,
  EcoTag,
  EcoWorld,
} from './types'

// Every character in a scenery can be steered. The ones with abilities bring their own
// `controls`; everyone else gets the simple, move-only controls made here from what the
// species already says about itself (its tags, where it is anchored, how it looks).
// A species changes a detail with `play`, or stays out with `play: false`.

const aliveTags: readonly EcoTag[] = [
  'bat',
  'bear',
  'bee',
  'bird',
  'bunny',
  'butterfly',
  'cat',
  'caterpillar',
  'child',
  'dark-lord',
  'deer',
  'dragon',
  'elf',
  'firefly',
  'fish',
  'flyer',
  'fox',
  'frog',
  'goose',
  'grown-up',
  'hawk',
  'insect',
  'knight',
  'krill',
  'mammal',
  'monk',
  'mouse',
  'ninja',
  'oni',
  'owl',
  'penguin',
  'person',
  'prince',
  'princess',
  'reindeer',
  'samurai',
  'seal',
  'sheep',
  'snowman',
  'swan',
  'swimmer',
  'unicorn',
  'villager',
  'walker',
  'whale',
  'wizard',
  'wolf',
]
const seaTags: readonly EcoTag[] = ['fish', 'krill', 'penguin', 'seal', 'swimmer', 'whale']
const defaultSpeed = { fly: 7, ground: 4, swim: 6 } as const

const hasAny = (definition: EcoSpecies, tags: readonly EcoTag[]) =>
  definition.tags.some((tag) => tags.includes(tag))

const isCharacter = (definition: EcoSpecies) =>
  definition.play !== false && (Boolean(definition.play) || hasAny(definition, aliveTags))

const moveOf = (definition: EcoSpecies) => {
  if (definition.anchor === 'bottom') {
    return 'ground'
  }

  return !definition.tags.includes('flyer') && hasAny(definition, seaTags) ? 'swim' : 'fly'
}

const simpleControls = (definition: EcoSpecies): EcoControls | null => {
  if (!isCharacter(definition)) {
    return null
  }

  const play: EcoPlay = definition.play || {}
  const move = play.move ?? moveOf(definition)

  return { abilities: [], move, play, speed: play.speed ?? defaultSpeed[move] }
}

const made = new WeakMap<EcoSpecies, EcoControls | null>()

// The one place that answers "can this be steered, and how?".
export function controlsFor(definition: EcoSpecies | null | undefined): EcoControls | null {
  if (!definition) {
    return null
  }

  if (definition.controls) {
    return definition.controls
  }

  const known = made.get(definition)

  if (known !== undefined) {
    return known
  }

  const controls = simpleControls(definition)

  made.set(definition, controls)

  return controls
}

function applyLook(
  entity: EcoEntity,
  world: EcoWorld,
  definition: EcoSpecies,
  play: EcoPlay,
  moving: boolean,
) {
  const look = play.look?.(entity, world, moving)
  const usualAsset =
    typeof definition.asset === 'string' ? definition.asset : entity.controlResetAsset

  world.setAsset(entity, look?.asset ?? usualAsset)
  world.setState(entity, look?.state ?? definition.state ?? 'idle')
}

const calm = (entity: EcoEntity) => {
  entity.fx = ''
  entity.tilt = 0
  entity.vx = 0
  entity.vy = 0
  entity.data.burn = 0
  entity.data.hitStopUntil = 0
}

export function startPlay(
  entity: EcoEntity,
  world: EcoWorld,
  definition: EcoSpecies,
  play: EcoPlay,
) {
  const seenAt = entity.y - entity.lift

  calm(entity)
  play.take?.(entity, world)
  entity.data.playFrom = seenAt
  entity.data.playFall = -1
  entity.data.playHop = 0
  applyLook(entity, world, definition, play, false)
}

export function endPlay(
  entity: EcoEntity,
  world: EcoWorld,
  definition: EcoSpecies,
  play: EcoPlay,
  still: boolean,
) {
  const standing = entity.asset

  calm(entity)
  entity.t = 0

  if (entity.anchor === 'bottom') {
    entity.lift = 0
  }

  if (play.release) {
    play.release(entity, world)
  } else {
    entity.targetId = null
    applyLook(entity, world, definition, {}, false)
  }

  // With motion turned off its own tick never comes to change the picture, so it keeps the
  // calm one it had.
  if (still) {
    world.setAsset(entity, standing)
  }
}

function bounce(
  entity: EcoEntity,
  world: EcoWorld,
  hop: NonNullable<EcoPlay['hop']>,
  moving: boolean,
  dt: number,
) {
  const before = entity.data.playHop ?? 0
  const after = before + dt * hop.rate
  // A step that has started is finished, so nobody stops in mid-air.
  const landing = before % 1 > 0 && Math.floor(after) === Math.floor(before)

  entity.data.playHop = moving || landing ? after : 0
  entity.lift =
    Math.sin((entity.data.playHop % 1) * Math.PI) * hop.height * world.unit * entity.scale
}

// Whoever is taken over in mid-air (a dropped bunny, a leaping cat) drops to where they stand
// instead of jumping there.
function fall(entity: EcoEntity, world: EcoWorld, dt: number) {
  const left = entity.data.playFall ?? -1

  if (left < 0) {
    entity.data.playFall = Math.max(0, entity.y - entity.lift - (entity.data.playFrom ?? entity.y))
    entity.data.playFallSpeed = 0
  } else if (left > 0) {
    entity.data.playFallSpeed = (entity.data.playFallSpeed ?? 0) + world.unit * 44 * dt
    entity.data.playFall = Math.max(0, left - entity.data.playFallSpeed * dt)
  }

  entity.lift += entity.data.playFall ?? 0
}

// One frame of a steered character that can only move. `move` is the engine's shared ground,
// sky and water move.
export function stepPlay(
  entity: EcoEntity,
  world: EcoWorld,
  definition: EcoSpecies,
  play: EcoPlay,
  input: EcoPlayInput,
  move: () => void,
  dt: number,
) {
  const tilt = entity.tilt
  const fromX = entity.x

  if (entity.anchor === 'bottom') {
    // Worked out afresh each frame from the hop, the fall, and whatever the species adds.
    entity.lift = 0
  }

  if (play.steer) {
    play.steer(entity, world, input, dt)
  } else {
    move()
    // The shared move snaps to the new angle. Characters lean into a turn instead.
    entity.tilt = tilt + (entity.tilt - tilt) * Math.min(1, dt * 9)
  }

  if (play.hop && !input.still) {
    bounce(entity, world, play.hop, input.moving, dt)
  }

  if (Math.abs(input.vx) > world.unit * 0.1) {
    const moved = entity.x - fromX

    // A leap or a dive can carry it the other way for a moment. It faces the way it goes.
    entity.facing = (Math.abs(moved) > world.unit * 1.5 * dt ? moved : input.vx) > 0 ? 1 : -1
  }

  play.keep?.(entity, world, dt)
  applyLook(entity, world, definition, play, input.moving)

  if (entity.anchor === 'bottom') {
    fall(entity, world, dt)
  }
}

// While a visitor steers a character nobody else may move, catch or hurt it. The engine keeps
// this copy and puts it back after the rest of the scene has had its turn.
export type PlayCopy = Omit<EcoEntity, 'id' | 'species' | 't'>

export const copyForPlay = (entity: EcoEntity): PlayCopy => {
  const { id: _id, species: _species, t: _t, ...copy } = entity

  return { ...copy, data: { ...copy.data } }
}

export const restoreForPlay = (entity: EcoEntity, copy: PlayCopy) => {
  Object.assign(entity, copy, { data: { ...copy.data } })
}
