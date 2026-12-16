import { ecoAsset, registerViewBoxes } from '../assets'
import { backdropFrame } from '../backdropLines'
import { ballistic, between, chance, clamp, faceTravel, steer, swimBy } from '../behaviors'
import type {
  EcoEntity,
  EcoPlayInput,
  EcoSeed,
  EcoSpecies,
  EcoSpeciesMap,
  EcoWorld,
} from '../types'
import { arcticTray } from './arctic.tray'
import { isSnowedOn, meltSnowed } from './winter'

/*
 * North Pole: the Arctic Ocean in the midnight sun, under one sheet of sea ice. The sheet is
 * a ceiling: everything that lives under it has to find a hole to breathe, and everything
 * that lives on top hunts at the holes. `world.waterY` is the top of the ice (where the bear,
 * the fox and resting walruses stand) and `world.groundY` the sea floor. The painted lead
 * (a river of open water) never closes; breathing holes are things in the scene (drawn on
 * the back layer, behind the animals, so a seal can be seen inside one): seals scratch them
 * open, walruses bash them through from below, and they freeze over when nobody uses them.
 *
 * The stories, roughly in the order a visitor finds them:
 * - The bear lies flat at a hole and waits. The seal comes up somewhere else and looks at
 *   her; her ear twitches, she sits up and sniffs, and goes to the wrong place. When she
 *   does guess right she rears up (wind-up), lunges head first into the hole (release) and
 *   hauls the seal out backwards (after-effect), drags it from the water and eats. The fox
 *   that trails her creeps in, gets growled off, comes back, and when she is done carries a
 *   bone away and caches it. Her cub copies everything and gets it wrong: it lies beside her
 *   at nothing, pounces on a drift and sticks in it head first, legs kicking. If a big male
 *   or a walrus gets near the cub, she charges. To cross the lead she swims, cub on her back.
 * - Walruses root on the floor for clams, slurp them and spit the shells; they haul out by
 *   the lead and squabble, and three on one edge break it and all slide in. With no opening
 *   near, one bashes a hole up through the ice. A calf rides on its mother's back.
 * - Narwhals travel as a pod and cram into the same small hole to breathe, tusks up. If the
 *   bear is waiting there, she strikes and gets a tusk on the nose. Two of them fence.
 * - Belugas sing and answer each other, blow bubble rings (a narwhal may spear one; one that
 *   finds a hole pops out of it as a puff) and nudge things about.
 * - The puffin dives through the lead for cod and stands on the ice, or on the waiting bear.
 * - The Greenland shark cruises the floor, slow and ancient; everything gets out of its way.
 *   It eats what sinks (the bear's leftovers), and the lump goes down its length.
 * Secrets: every third puffin brings a lost penguin from the wrong end of the world (any tap
 * has a small chance too), who asks everyone the way with its map upside down; the fifth
 * narwhal has two tusks and wins every duel; leave the scene alone for fifty seconds and the
 * pole drifts by on the ice. The milestone counts breaths: at forty, a submarine comes up
 * through the ice for air too, and gives the penguin a lift home.
 */

// ---------------------------------------------------------------------------------------
// Art
// ---------------------------------------------------------------------------------------

const bearBox = [200, 116] as const
const cubBox = [100, 72] as const
const sealBox = [120, 56] as const
const walrusBox = [170, 84] as const
const foxBox = [112, 60] as const
const puffinBox = [76, 40] as const
const penguinBox = [60, 60] as const
const subBox = [240, 150] as const

const boxes = (names: readonly string[], box: readonly [number, number]) =>
  Object.fromEntries(names.map((name) => [`arctic-${name}`, box] as const))

registerViewBoxes({
  ...boxes(
    [
      'polar-bear',
      'polar-bear-wait',
      'polar-bear-rear',
      'polar-bear-slam',
      'polar-bear-haul',
      'polar-bear-eat',
      'polar-bear-swim',
      'polar-bear-sniff',
      'polar-bear-charge',
      'polar-bear-flop',
    ],
    bearBox,
  ),
  ...boxes(
    [
      'polar-cub',
      'polar-cub-wait',
      'polar-cub-pounce',
      'polar-cub-stuck',
      'polar-cub-sit',
      'polar-cub-ride',
    ],
    cubBox,
  ),
  ...boxes(['seal', 'seal-breathe', 'seal-scared', 'seal-rest'], sealBox),
  ...boxes(['seal-pup', 'seal-pup-scared'], [64, 44]),
  ...boxes(['seal-lair', 'seal-lair-peek', 'seal-lair-broken'], [88, 44]),
  ...boxes(['walrus', 'walrus-roar', 'walrus-rest', 'walrus-root', 'walrus-clam'], walrusBox),
  'arctic-walrus-calf': [72, 48],
  ...boxes(['narwhal', 'narwhal-two'], [200, 60]),
  ...boxes(['beluga', 'beluga-sing', 'beluga-blow'], [160, 72]),
  ...boxes(
    ['fox', 'fox-sit', 'fox-sneak', 'fox-pounce', 'fox-dig', 'fox-carry', 'fox-yelp'],
    foxBox,
  ),
  ...boxes(['puffin', 'puffin-stand', 'puffin-fish', 'puffin-swim'], puffinBox),
  ...boxes(['penguin', 'penguin-map', 'penguin-flap', 'penguin-slide', 'penguin-swim'], penguinBox),
  ...boxes(['shark', 'shark-gulp', 'shark-full'], [280, 80]),
  ...boxes(['sub', 'sub-open', 'sub-penguin'], subBox),
  ...boxes(['hole', 'hole-frozen'], [150, 80]),
  'arctic-hole-wide': [200, 80],
  ...boxes(['carcass', 'bones'], [80, 30]),
  ...boxes(['clam', 'clam-open'], [28, 18]),
  'arctic-bubbles': [24, 40],
  'arctic-cache': [36, 18],
  'arctic-cod': [42, 18],
  'arctic-ice-chunk': [40, 28],
  'arctic-note': [28, 28],
  'arctic-pole': [40, 120],
  'arctic-puff': [40, 36],
  'arctic-ring': [48, 18],
  'arctic-splash': [80, 40],
})

const art = (name: string) => ecoAsset(`arctic-${name}`)

const breathTally = arcticTray.milestone?.tally ?? 'arctic-breath'
const subAt = arcticTray.milestone?.at ?? 30
const gravity = 30 // units per second squared, for things thrown through the air

// ---------------------------------------------------------------------------------------
// The ice and the sea
// ---------------------------------------------------------------------------------------

// Both paintings draw the sheet 26 backdrop units thick, and the water in the holes and the
// lead stands 3 units below its top. The lead is painted between these x positions.
const iceBand = 26
const waterDrop = 3.2
const leadSpan = { desktop: [768, 872], mobile: [298, 372] } as const

function frameOf(world: EcoWorld) {
  return backdropFrame('arctic', world)
}

function iceThickness(world: EcoWorld) {
  const frame = frameOf(world)

  return frame ? iceBand * frame.scale : world.unit * 2.2
}

const iceTop = (world: EcoWorld) => world.waterY
const iceBottom = (world: EcoWorld) => world.waterY + iceThickness(world)

function waterLine(world: EcoWorld) {
  const frame = frameOf(world)

  return world.waterY + (frame ? waterDrop * frame.scale : world.unit * 0.3)
}

/** The painted lead of open water, in screen pixels. */
function lead(world: EcoWorld) {
  const frame = frameOf(world)

  if (!frame) {
    return { left: world.width * 0.64, right: world.width * 0.73 }
  }

  const [left, right] = frame.mobile ? leadSpan.mobile : leadSpan.desktop

  return { left: frame.left + left * frame.scale, right: frame.left + right * frame.scale }
}

const inLead = (world: EcoWorld, x: number, margin = 0) => {
  const span = lead(world)

  return x > span.left - margin && x < span.right + margin
}

/** Where a thing standing on the ice puts its feet: its own lane, a little back from the edge. */
const iceLine = (entity: EcoEntity, world: EcoWorld) => world.waterY + (entity.data.lane ?? 0)

function setLane(entity: EcoEntity, world: EcoWorld, min = -0.7, max = 0.05) {
  entity.data.lane = between(min, max) * world.unit
}

const seaTop = (entity: EcoEntity, world: EcoWorld) =>
  iceBottom(world) + world.heightOf(entity) * 0.5 + world.unit * 0.5

const seaBottom = (entity: EcoEntity, world: EcoWorld) =>
  world.groundY - world.heightOf(entity) * 0.5 - world.unit * 0.2

/** Keeps a swimmer inside the sea and under the ice. */
function keepInSea(entity: EcoEntity, world: EcoWorld) {
  const margin = world.widthOf(entity) * 0.3
  // Under the lead there is no ceiling: a swimmer can come right up to the surface there.
  const top = inLead(world, entity.x, -world.widthOf(entity) * 0.3)
    ? waterLine(world) + world.heightOf(entity) * 0.3
    : seaTop(entity, world)
  const bottom = Math.max(top, seaBottom(entity, world))

  if (entity.x < margin) {
    entity.x = margin
    entity.vx = Math.abs(entity.vx)
  } else if (entity.x > world.width - margin) {
    entity.x = world.width - margin
    entity.vx = -Math.abs(entity.vx)
  }

  if (entity.y < top) {
    entity.y = top
    entity.vy = Math.max(0, entity.vy)
  } else if (entity.y > bottom) {
    entity.y = bottom
    entity.vy = Math.min(0, entity.vy)
  }
}

function swimTilt(entity: EcoEntity, limit = 22) {
  const angle = (Math.atan2(entity.vy, Math.abs(entity.vx) + 0.001) * 180) / Math.PI

  entity.tilt += (clamp(angle, -limit, limit) - entity.tilt) * 0.12
}

/** Wanders about the sea, keeping a goal for a few seconds at a time. */
function cruise(
  entity: EcoEntity,
  world: EcoWorld,
  dt: number,
  speed: number,
  top = seaTop(entity, world),
  bottom = seaBottom(entity, world),
) {
  if ((entity.data.goalAt ?? 0) < world.time || entity.data.goalX === undefined) {
    entity.data.goalX = between(world.width * 0.06, world.width * 0.94)
    entity.data.goalY = between(top, Math.max(top + 1, bottom))
    entity.data.goalAt = world.time + between(4, 9)
  }

  const gap = steer(
    entity,
    entity.data.goalX ?? entity.x,
    entity.data.goalY ?? entity.y,
    speed,
    dt,
    1.6,
  )

  if (gap < world.unit) {
    entity.data.goalAt = 0
  }

  entity.x += entity.vx * dt
  entity.y += entity.vy * dt
}

// ---------------------------------------------------------------------------------------
// Per-visit memory, for the secrets and the milestone
// ---------------------------------------------------------------------------------------

type ArcticScene = {
  clockAt: number
  lastBreathAt: number
  lastBreathHole: number
  lastTap: number
  narwhals: number
  poleAt: number
  puffins: number
  subComing: boolean
}

const scenes = new WeakMap<EcoWorld, ArcticScene>()

function sceneOf(world: EcoWorld) {
  let scene = scenes.get(world)

  if (!scene) {
    scene = {
      clockAt: -1,
      lastBreathAt: -100,
      lastBreathHole: -1,
      lastTap: 0,
      narwhals: 0,
      poleAt: -1000,
      puffins: 0,
      subComing: false,
    }
    scenes.set(world, scene)
  }

  return scene
}

/** Runs once per frame, whoever calls it first: the scene-wide clock for the patience secret. */
function sceneClock(world: EcoWorld) {
  const scene = sceneOf(world)

  if (scene.clockAt === world.time) {
    return
  }

  scene.clockAt = world.time

  // Patience: with nobody tapping for a while, the pole drifts by on the ice.
  if (world.time - scene.lastTap > 50 && world.time - scene.poleAt > 180 && !world.count(isPole)) {
    scene.poleAt = world.time
    const fromLeft = Math.random() < 0.5

    world.spawn('pole', {
      data: { drift: fromLeft ? 1 : -1 },
      x: fromLeft ? -world.unit : world.width + world.unit,
    })
  }
}

/**
 * The opening picture is laid out for a phone; on a wide screen a seed may name its own
 * place (`data.wideX`, a share of the width), clear of the menu page's copy on the left.
 */
function seedPlace(entity: EcoEntity, world: EcoWorld) {
  if (entity.data.wideX && world.width >= 700) {
    entity.x = world.width * entity.data.wideX
  }
}

/** Something the visitor spawned: resets the patience clock and may bring a lost penguin. */
function tapped(entity: EcoEntity, world: EcoWorld) {
  if (!entity.user) {
    return
  }

  sceneOf(world).lastTap = world.time

  if (Math.random() < 1 / 24) {
    bringPenguin(world)
  }
}

// ---------------------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------------------

/** Counts a timer in `data` down and says whether it has run out. */
function expired(entity: EcoEntity, key: string, dt: number) {
  const left = Math.max(0, (entity.data[key] ?? 0) - dt)

  entity.data[key] = left

  return left <= 0
}

function setFx(entity: EcoEntity, fx: string, seconds: number) {
  entity.fx = fx
  entity.data.fx = seconds
}

function tickFx(entity: EcoEntity, dt: number) {
  if ((entity.data.fx ?? 0) > 0) {
    entity.data.fx = (entity.data.fx ?? 0) - dt

    if ((entity.data.fx ?? 0) <= 0) {
      entity.fx = ''
    }
  }
}

/** Walks along the ice toward x; returns how far it still was. */
function stride(entity: EcoEntity, world: EcoWorld, targetX: number, speed: number, dt: number) {
  const dx = targetX - entity.x

  if (Math.abs(dx) > 0.5) {
    entity.facing = dx >= 0 ? 1 : -1
  }

  entity.x += Math.sign(dx) * Math.min(Math.abs(dx), speed * dt)
  entity.y = iceLine(entity, world)

  return Math.abs(dx)
}

/** A land animal that has strayed over the lead is put back on the nearer edge. */
function keepOffLead(entity: EcoEntity, world: EcoWorld) {
  const span = lead(world)
  const half = world.widthOf(entity) * 0.35

  if (entity.x > span.left - half && entity.x < span.right + half) {
    entity.x = entity.x - span.left < span.right - entity.x ? span.left - half : span.right + half
  }
}

/** Lift settles back to the ice. */
function land(entity: EcoEntity, world: EcoWorld, dt: number) {
  entity.lift = Math.max(0, entity.lift - world.unit * 10 * dt)
}

/** A short hop arc, driven by `data.vlift`. Returns true when it lands. */
function hopArc(entity: EcoEntity, world: EcoWorld, dt: number) {
  entity.data.vlift = (entity.data.vlift ?? 0) - gravity * world.unit * dt
  entity.lift = Math.max(0, entity.lift + (entity.data.vlift ?? 0) * dt)

  return entity.lift <= 0 && (entity.data.vlift ?? 0) < 0
}

function effect(world: EcoWorld, species: string, x: number, y: number, size?: number) {
  return world.spawn(species, { size, x, y })
}

function splash(world: EcoWorld, x: number, size = 3.4) {
  effect(world, 'splash', x, waterLine(world) - world.unit * 0.6, size)
}

// ---------------------------------------------------------------------------------------
// When a visitor steers one
// ---------------------------------------------------------------------------------------

/** How fast to go along the ice: a tap high above or far below still means the full pace. */
const alongIce = (entity: EcoEntity, input: EcoPlayInput, dt: number) =>
  input.go
    ? Math.sign(input.vx) *
      Math.min(Math.hypot(input.vx, input.vy), Math.abs(input.go.x - entity.x) / dt)
    : input.vx

/** Back to its lane on the ice, without a jump. */
function easeToIce(entity: EcoEntity, world: EcoWorld, dt: number) {
  const ease = Math.min(1, dt * 10)

  entity.y += (iceLine(entity, world) - entity.y) * ease
  entity.tilt -= entity.tilt * ease
}

function leapTo(entity: EcoEntity, world: EcoWorld, x: number) {
  entity.data.leapFromX = entity.x
  entity.data.leapFromY = entity.y
  entity.data.leapToX = x
  entity.data.leapFor = clamp(Math.abs(x - entity.x) / (world.unit * 13), 0.3, 0.7)
  entity.data.leapAt = 0.001
}

/** Carries a leap across the lead on. True while it is in the air. */
function leaping(entity: EcoEntity, world: EcoWorld, dt: number) {
  if (!entity.data.leapAt) {
    return false
  }

  const share = Math.min(1, entity.data.leapAt / (entity.data.leapFor || 0.5))
  const fromX = entity.data.leapFromX ?? entity.x
  const toX = entity.data.leapToX ?? entity.x
  const fromY = entity.data.leapFromY ?? entity.y

  entity.facing = toX >= fromX ? 1 : -1
  entity.x = fromX + (toX - fromX) * share
  entity.y = fromY + (iceLine(entity, world) - fromY) * share
  entity.lift = Math.sin(share * Math.PI) * world.unit * 2.2
  entity.tilt -= entity.tilt * Math.min(1, dt * 10)
  entity.data.leapAt = share < 1 ? entity.data.leapAt + dt : 0

  return true
}

/** The small ones on top of the ice: they walk, and leap clean over the lead. */
function steerOnIce(entity: EcoEntity, world: EcoWorld, input: EcoPlayInput, dt: number) {
  if (leaping(entity, world, dt)) {
    return
  }

  const span = lead(world)
  const half = world.widthOf(entity) * 0.35
  const margin = world.unit * 1.2
  const left = span.left - half
  const right = span.right + half
  const along = alongIce(entity, input, dt)
  const next = clamp(entity.x + along * dt, margin, world.width - margin)

  if (next <= left || next >= right) {
    entity.x = next
    easeToIce(entity, world, dt)
    return
  }

  // Over the water: on to the far side, unless there is no ice to land on over there.
  const inside = entity.x > left + 1 && entity.x < right - 1
  const wanted = Math.abs(along) > 1 ? Math.sign(along) : entity.x < (left + right) / 2 ? -1 : 1
  const landable = wanted > 0 ? right < world.width - margin : left > margin

  if (landable || inside) {
    leapTo(entity, world, (landable ? wanted > 0 : wanted < 0) ? right + 1 : left - 1)
  } else {
    entity.x = wanted > 0 ? left : right
    easeToIce(entity, world, dt)
  }
}

/** The bear walks, and swims across the lead with her head up. */
function steerBear(entity: EcoEntity, world: EcoWorld, input: EcoPlayInput, dt: number) {
  const unit = world.unit
  const wet = inLead(world, entity.x, -unit * 0.4)

  if (wet !== !!entity.data.playWet) {
    entity.data.playWet = wet ? 1 : 0

    if (!input.still) {
      splash(world, entity.x, 3)
    }
  }

  entity.x = clamp(
    entity.x + alongIce(entity, input, dt) * (wet ? 0.7 : 1) * dt,
    unit * 1.5,
    world.width - unit * 1.5,
  )

  if (wet) {
    const afloat = waterLine(world) + world.heightOf(entity) * 0.5

    entity.y += (afloat - entity.y) * Math.min(1, dt * 10)
  } else {
    easeToIce(entity, world, dt)
  }
}

/** Under the ice, and up to the surface where there is none. */
const seaLimits = (entity: EcoEntity, world: EcoWorld) => ({
  bottom: seaBottom(entity, world),
  margin: world.widthOf(entity) * 0.3,
  top: inLead(world, entity.x, -world.widthOf(entity) * 0.3)
    ? waterLine(world) + world.heightOf(entity) * 0.3
    : seaTop(entity, world),
})

const restStates = new Set(['bask', 'rest', 'roar', 'slide'])

function takeSwimmer(entity: EcoEntity, world: EcoWorld) {
  // Hauled out on top of the ice when it was taken over.
  entity.data.playIce = restStates.has(entity.state) && entity.y < iceTop(world) ? 1 : 0
}

/** Swims free under the ice. One that was resting on top slides along to the lead first. */
function steerSwimmer(entity: EcoEntity, world: EcoWorld, input: EcoPlayInput, dt: number) {
  const unit = world.unit

  if (!entity.data.playIce) {
    swimBy(entity, world, input, dt, seaLimits(entity, world))
    return
  }

  const margin = world.widthOf(entity) * 0.4

  entity.x = clamp(entity.x + alongIce(entity, input, dt) * 0.5 * dt, margin, world.width - margin)
  entity.tilt -= entity.tilt * Math.min(1, dt * 6)

  const hole =
    input.vy > Math.abs(input.vx)
      ? world.nearest({ x: entity.x, y: iceTop(world) }, isHole, world.widthOf(entity) * 0.8)
      : null

  if (hole || inLead(world, entity.x, -unit * 0.3)) {
    entity.data.playIce = 0

    if (!input.still) {
      splash(world, hole?.x ?? entity.x, 3.4)
    }
  }
}

/** The lost penguin: walks the ice, drops into the lead, swims, and pops back out of it. */
function steerPenguin(entity: EcoEntity, world: EcoWorld, input: EcoPlayInput, dt: number) {
  const unit = world.unit

  if (leaping(entity, world, dt)) {
    return
  }

  const span = lead(world)

  if (!entity.data.playWet) {
    entity.x = clamp(
      entity.x + alongIce(entity, input, dt) * 0.5 * dt,
      unit * 1.2,
      world.width - unit * 1.2,
    )
    easeToIce(entity, world, dt)

    if (inLead(world, entity.x, -unit * 0.3)) {
      entity.data.playWet = 1

      if (!input.still) {
        splash(world, entity.x, 2)
      }
    }
    return
  }

  const limits = seaLimits(entity, world)
  const atSurface = inLead(world, entity.x) && entity.y < waterLine(world) + unit * 1.6
  const side = input.vx ? Math.sign(input.vx) : entity.x < (span.left + span.right) / 2 ? -1 : 1
  const edge = side > 0 ? span.right : span.left
  const landing = edge + side * unit * 1.2
  const out =
    atSurface &&
    landing > unit &&
    landing < world.width - unit &&
    (input.vy < -unit * 0.5 || (input.vy <= 0 && Math.abs(edge - entity.x) < unit && input.moving))

  if (out) {
    entity.data.playWet = 0
    leapTo(entity, world, landing)
    return
  }

  swimBy(entity, world, input, dt, limits)
}

/** The puffin flies over the ice, and dives in where there is none. */
function steerPuffin(entity: EcoEntity, world: EcoWorld, input: EcoPlayInput, dt: number) {
  const open = inLead(world, entity.x)
  const surface = waterLine(world)

  if (entity.data.playWet) {
    const limits = seaLimits(entity, world)

    if (open && input.vy < 0 && entity.y <= limits.top + 1) {
      entity.data.playWet = 0
    } else {
      swimBy(entity, world, input, dt, limits)
      return
    }
  } else if (open && input.vy > 0 && entity.y >= surface - 1) {
    entity.data.playWet = 1

    if (!input.still) {
      splash(world, entity.x, 1.8)
    }
    return
  }

  swimBy(entity, world, input, dt, {
    bottom: open ? surface : standingY(entity, world),
    margin: world.unit,
    top: world.skyTop + world.unit * 2,
  })
}

/** The height of a small bird standing on the ice. */
const standingY = (entity: EcoEntity, world: EcoWorld) =>
  iceTop(world) - world.heightOf(entity) * 0.5 + world.unit * 0.1

const alive = (other: EcoEntity) => !other.dying && !other.removed

// Who is who.
const isBear = (other: EcoEntity) => other.species === 'polar-bear'
const isCub = (other: EcoEntity) => other.species === 'polar-cub'
const isSeal = (other: EcoEntity) => other.species === 'seal'
const isPup = (other: EcoEntity) => other.species === 'seal-pup'
const isWalrus = (other: EcoEntity) => other.species === 'walrus'
const isNarwhal = (other: EcoEntity) => other.species === 'narwhal'
const isBeluga = (other: EcoEntity) => other.species === 'beluga'
const isFox = (other: EcoEntity) => other.species === 'arctic-fox'
const isPuffin = (other: EcoEntity) => other.species === 'puffin'
const isCod = (other: EcoEntity) => other.species === 'cod'
const isShark = (other: EcoEntity) => other.species === 'greenland-shark'
const isPenguin = (other: EcoEntity) => other.species === 'penguin'
const isHole = (other: EcoEntity) =>
  other.species === 'hole' && other.state !== 'frozen' && !other.removed && !other.dying
const isCarcass = (other: EcoEntity) => other.species === 'carcass'
const isLair = (other: EcoEntity) => other.species === 'seal-lair'
const isPole = (other: EcoEntity) => other.species === 'pole'
const isSub = (other: EcoEntity) => other.species === 'sub'

const breathStates = new Set(['rise', 'breathe'])

// ---------------------------------------------------------------------------------------
// Openings: the lead and the breathing holes
// ---------------------------------------------------------------------------------------

const holeCap = 5

type Opening = { holeId: number; x: number }

/** A place to come up for air. The lead is always there; holes come and go. */
function pickOpening(entity: EcoEntity, world: EcoWorld, wary: number, big = false): Opening {
  const span = lead(world)
  const margin = world.unit * 1.2
  const leadX = clamp(
    entity.x,
    span.left + margin,
    Math.max(span.left + margin, span.right - margin),
  )
  let best: Opening = { holeId: 0, x: leadX }
  let bestScore = Math.abs(leadX - entity.x) + (big ? 0 : world.unit * 4)

  for (const other of world.entities) {
    if (!isHole(other) || other.dying || (big && !other.data.wide)) {
      continue
    }

    let score = Math.abs(other.x - entity.x)
    const hunter = bearAt(world, other.x)

    if (hunter && wary > 0) {
      // A seal can smell the bear waiting at a hole, unless the bear has been very still.
      const still = clamp(hunter.t / 18, 0, 1)

      score += world.unit * 40 * wary * (1 - still * 0.75)
    }

    // Somebody already breathing there.
    if ((other.data.busyUntil ?? 0) > world.time && other.data.busyBy !== entity.id) {
      score += world.unit * 10
    }

    if (score < bestScore) {
      bestScore = score
      best = { holeId: other.id, x: other.x }
    }
  }

  return best
}

/** The bear waiting at a spot, if any. */
function bearAt(world: EcoWorld, x: number) {
  for (const other of world.entities) {
    if (
      isBear(other) &&
      alive(other) &&
      other.state === 'wait' &&
      Math.abs((other.data.spotX ?? -9999) - x) < world.unit * 1.5
    ) {
      return other
    }
  }

  return null
}

/** Distance from x to the nearest hole, the lead, or a walrus lying on the ice. */
function roomAt(world: EcoWorld, x: number) {
  const span = lead(world)
  let room = Math.min(Math.abs(x - span.left), Math.abs(x - span.right), x, world.width - x)

  if (inLead(world, x)) {
    return 0
  }

  for (const other of world.entities) {
    if (alive(other) && (other.species === 'hole' || (isWalrus(other) && other.state === 'rest'))) {
      room = Math.min(
        room,
        Math.abs(other.x - x) - (isWalrus(other) ? world.widthOf(other) * 0.5 : 0),
      )
    }
  }

  return room
}

/** The roomiest spot on the ice for a new hole, or null if the ice is too crowded. */
function freeSpot(world: EcoWorld, near: number) {
  let best = -1
  let bestRoom = world.unit * 5

  for (let tries = 0; tries < 8; tries += 1) {
    const x = clamp(
      near + between(-12, 12) * world.unit,
      world.unit * 3,
      world.width - world.unit * 3,
    )
    const room = roomAt(world, x)

    if (room > bestRoom) {
      best = x
      bestRoom = room
    }
  }

  return best < 0 ? null : best
}

function holeCount(world: EcoWorld) {
  return world.count((other) => other.species === 'hole')
}

function openHole(world: EcoWorld, x: number, wide = false) {
  // Never cut a hole into the lead or right beside another hole.
  if (inLead(world, x, world.unit * 2.5)) {
    return null
  }

  const near = world.nearest(
    { x, y: iceTop(world) },
    (other) => other.species === 'hole',
    world.unit * (wide ? 6 : 3.6),
  )

  if (near) {
    return wide ? null : near
  }

  if (!wide && holeCount(world) >= holeCap) {
    return null
  }

  return world.spawn('hole', { data: { wide: wide ? 1 : 0 }, x })
}

// ---------------------------------------------------------------------------------------
// Breathing: everything that lives under the ice runs this.
// ---------------------------------------------------------------------------------------

type BreathOptions = {
  /** How far the front of the picture pokes above the water when it breathes. */
  out: (entity: EcoEntity, world: EcoWorld) => number
  /** Pose while breathing (the picture is turned nose up by the engine's tilt). */
  pose: string
  /** How strongly it avoids a hole where a bear waits (0 = not at all). */
  wary: number
  speed: number
  big?: boolean
  /** Pose to swim in. */
  swim: string
  /** Called once as it finishes a breath (it may choose to do something other than dive). */
  after?: (entity: EcoEntity, world: EcoWorld) => void
}

/** Counts air down; returns true while the creature is on its way up, breathing or diving. */
function breathe(entity: EcoEntity, world: EcoWorld, dt: number, options: BreathOptions) {
  const unit = world.unit
  const length = world.widthOf(entity)

  if (!breathStates.has(entity.state) && entity.state !== 'to-air' && entity.state !== 'dive') {
    entity.data.air = (entity.data.air ?? 30) - dt

    if ((entity.data.air ?? 0) > 0) {
      return false
    }

    const spot = pickOpening(entity, world, options.wary, options.big)

    entity.data.spotX = spot.x
    entity.data.spotHole = spot.holeId
    world.setState(entity, 'to-air')
  }

  // The hole closed or vanished under it: find another.
  const hole = entity.data.spotHole ? world.byId(entity.data.spotHole) : null

  if (entity.data.spotHole && (!hole || hole.state === 'frozen')) {
    const spot = pickOpening(entity, world, options.wary, options.big)

    entity.data.spotX = spot.x
    entity.data.spotHole = spot.holeId

    if (entity.state !== 'to-air') {
      world.setState(entity, 'dive')
    }
  }

  const spotX = entity.data.spotX ?? entity.x
  const breathY = waterLine(world) - options.out(entity, world) + length * 0.46

  switch (entity.state) {
    case 'to-air': {
      world.setAsset(entity, options.swim)
      const underY = iceBottom(world) + world.heightOf(entity) * 0.5 + unit * 0.3
      const gap = steer(entity, spotX, underY, options.speed * unit, dt, 2.4)

      entity.x += entity.vx * dt
      entity.y += entity.vy * dt
      faceTravel(entity)
      swimTilt(entity)

      if (gap < unit * 1.2 || entity.t > 16) {
        world.setState(entity, 'rise')
        entity.vx = 0
        entity.vy = 0
      }
      return true
    }

    case 'rise': {
      // Turns nose up and slides up the shaft.
      entity.tilt += (-80 - entity.tilt) * Math.min(1, dt * 7)
      entity.x += (spotX - entity.x) * Math.min(1, dt * 8)
      entity.y += (breathY - entity.y) * Math.min(1, dt * 6)

      if (Math.abs(entity.y - breathY) < unit * 0.2 || entity.t > 1.4) {
        entity.y = breathY
        world.setState(entity, 'breathe')
        world.setAsset(entity, options.pose)
        entity.data.breathFor = between(1.6, 2.6)
        entity.data.air = entity.data.airMax ?? 30

        const scene = sceneOf(world)

        scene.lastBreathAt = world.time
        scene.lastBreathHole = entity.data.spotHole ?? 0

        if (hole) {
          hole.data.busyUntil = world.time + 3
          hole.data.busyBy = entity.id
          hole.data.usedAt = world.time
        }

        effect(world, 'puff', spotX, waterLine(world) - options.out(entity, world) - unit * 0.6)

        const breaths = world.tally(breathTally)

        if (breaths >= subAt && !scene.subComing) {
          scene.subComing = true
          world.spawn('sub', { x: subSpot(world) })
        }
      }
      return true
    }

    case 'breathe': {
      entity.tilt = -80
      entity.x = spotX + Math.sin(entity.t * 3) * unit * 0.05
      entity.y = breathY + Math.sin(entity.t * 4) * unit * 0.06

      if (expired(entity, 'breathFor', dt)) {
        world.setState(entity, 'dive')
        world.setAsset(entity, options.swim)
        options.after?.(entity, world)
      }
      return true
    }

    case 'dive': {
      // Back down the shaft, nose first, and off under the ice.
      entity.tilt += (60 - entity.tilt) * Math.min(1, dt * 5)
      entity.vy = options.speed * unit * 1.2
      entity.vx *= 0.9
      entity.y += entity.vy * dt

      if (entity.y > iceBottom(world) + world.heightOf(entity) * 0.9 || entity.t > 2.4) {
        world.setState(entity, 'swim')
        entity.vx = entity.facing * options.speed * unit * 0.6
      }
      return true
    }

    default:
      return false
  }
}

/** Anything breathing at this x right now (seal, walrus, narwhal, beluga, penguin). */
function breatherAt(world: EcoWorld, x: number, reach: number) {
  return world.nearest(
    { x, y: waterLine(world) },
    (other) => other.state === 'breathe' && Math.abs((other.data.spotX ?? other.x) - x) < reach,
    world.height,
  )
}

// ---------------------------------------------------------------------------------------
// Holes in the ice
// ---------------------------------------------------------------------------------------

const hole: EcoSpecies = {
  anchor: 'bottom',
  asset: art('hole'),
  countAs: null,
  init(entity, world) {
    entity.data.usedAt = world.time
    entity.facing = 1

    // The opening picture's second hole is for wide screens; on a phone the lead is enough.
    if (entity.data.wideOnly && world.width < 700) {
      world.remove(entity)
      return
    }

    seedPlace(entity, world)

    if (entity.data.wide) {
      world.setAsset(entity, art('hole-wide'))
    }

    sizeHole(entity, world)
  },
  layer: 'back',
  rest(entity, world) {
    sizeHole(entity, world)
  },
  size: [2.6, 2.6],
  state: 'open',
  tags: ['ice'],
  tick(entity, world, dt) {
    sizeHole(entity, world)

    // A hole nobody uses skins over, and then it is gone. Seals keep theirs open.
    const idle = world.time - (entity.data.usedAt ?? 0)
    const keep = entity.data.wide ? 50 : 75

    if (entity.state === 'open' && idle > keep && !bearAt(world, entity.x)) {
      world.setState(entity, 'frozen')
      world.setAsset(entity, art('hole-frozen'))
      entity.data.wide = 0
      sizeHole(entity, world)
    } else if (entity.state === 'frozen' && entity.t > 8) {
      world.remove(entity)
    }

    sceneClock(world)
    void dt
  },
}

function sizeHole(entity: EcoEntity, world: EcoWorld) {
  // The picture is the ice band plus a rim of snow above it (16 of its 80 units).
  const height = iceThickness(world) * 1.25
  const wide = entity.asset === art('hole-wide')

  entity.size = (height * (wide ? 200 : 150)) / 80 / world.unit
  entity.y = iceBottom(world)
}

// ---------------------------------------------------------------------------------------
// Polar bear
// ---------------------------------------------------------------------------------------

const bearArt = {
  charge: art('polar-bear-charge'),
  eat: art('polar-bear-eat'),
  flop: art('polar-bear-flop'),
  haul: art('polar-bear-haul'),
  rear: art('polar-bear-rear'),
  slam: art('polar-bear-slam'),
  sniff: art('polar-bear-sniff'),
  swim: art('polar-bear-swim'),
  wait: art('polar-bear-wait'),
  walk: art('polar-bear'),
}

/** Where the bear's nose is, for a bear facing its spot. */
const bearReach = (bear: EcoEntity, world: EcoWorld) => world.widthOf(bear) * 0.42

function bearThreatToCub(bear: EcoEntity, world: EcoWorld) {
  const cub = world.nearest(
    bear,
    (other) => isCub(other) && other.targetId === bear.id,
    world.unit * 20,
  )

  if (!cub) {
    return null
  }

  return world.nearest(
    cub,
    (other) =>
      alive(other) &&
      ((isBear(other) && other !== bear && !other.data.mother && other.state !== 'swim') ||
        (isWalrus(other) && other.state === 'rest')),
    world.unit * 5.5,
  )
}

function pickHuntSpot(bear: EcoEntity, world: EcoWorld) {
  const scene = sceneOf(world)
  const span = lead(world)
  const spots: { holeId: number; score: number; x: number; facing: 1 | -1 }[] = []

  for (const other of world.entities) {
    if (!isHole(other) || other.data.wide) {
      continue
    }

    if (bearAt(world, other.x)) {
      continue
    }

    // Her nose says a seal breathed here lately.
    const fresh = scene.lastBreathHole === other.id && world.time - scene.lastBreathAt < 20
    const facing: 1 | -1 = other.x >= bear.x ? 1 : -1

    spots.push({
      facing,
      holeId: other.id,
      score:
        Math.abs(other.x - bear.x) - (fresh ? world.unit * 30 : 0) + between(0, world.unit * 8),
      x: other.x,
    })
  }

  // The edges of the lead are always there to wait at, if a walrus is not lying on them and
  // there is room for her to lie down.
  const leadFresh = scene.lastBreathHole === 0 && world.time - scene.lastBreathAt < 20

  for (const [edge, facing] of [
    [span.left, 1],
    [span.right, -1],
  ] as const) {
    const spotX = edge + facing * world.unit * 1.6
    const stand = spotX - facing * bearReach(bear, world)
    const roomy =
      stand - world.widthOf(bear) * 0.4 > 0 && stand + world.widthOf(bear) * 0.4 < world.width
    const walrusThere = world.nearest(
      { x: stand, y: iceTop(world) },
      (other) => isWalrus(other) && (other.state === 'rest' || other.state === 'haul'),
      world.widthOf(bear) * 0.8,
    )

    if (roomy && !walrusThere && !bearAt(world, spotX)) {
      spots.push({
        facing,
        holeId: 0,
        score:
          Math.abs(edge - bear.x) +
          world.unit * 6 -
          (leadFresh ? world.unit * 30 : 0) +
          between(0, world.unit * 8),
        x: spotX,
      })
    }
  }

  spots.sort((a, b) => a.score - b.score)

  return spots[0] ?? null
}

/** Where to stand so the nose is over the spot. */
function standFor(bear: EcoEntity, world: EcoWorld, spotX: number, facing: 1 | -1) {
  return clamp(
    spotX - facing * bearReach(bear, world),
    world.unit * 2,
    world.width - world.unit * 2,
  )
}

const polarBear: EcoSpecies = {
  anchor: 'bottom',
  asset: bearArt.walk,
  init(entity, world) {
    tapped(entity, world)
    seedPlace(entity, world)
    setLane(entity, world, -0.45, 0)
    entity.y = iceLine(entity, world)
    entity.data.decideIn = between(0.5, 1.5)

    if (inLead(world, entity.x, world.unit * 3)) {
      const span = lead(world)

      entity.x =
        entity.x < (span.left + span.right) / 2
          ? span.left - world.unit * 4
          : span.right + world.unit * 4
    }

    // The first bear on the ice is a mother; a later one may be a big male on his own.
    const mothers = world.count((other) => isBear(other) && other !== entity && !!other.data.mother)
    const mother = entity.data.male ? false : mothers === 0 || Math.random() < 0.5

    if (mother) {
      entity.data.mother = 1
      const cubs = entity.data.cubs ?? (Math.random() < 0.6 ? 1 : 2)

      for (let index = 0; index < cubs; index += 1) {
        const cub = world.spawn('polar-cub', {
          facing: entity.facing,
          x: clamp(
            entity.x - entity.facing * world.unit * (3 + index * 2.4),
            world.unit,
            world.width - world.unit,
          ),
        })

        if (cub) {
          cub.targetId = entity.id
          cub.data.order = index
        }
      }
    } else {
      entity.size *= 1.12
    }

    if (entity.data.fox) {
      world.spawn('arctic-fox', {
        facing: -1,
        x: clamp(entity.x + world.unit * 7, world.unit * 2, world.width - world.unit * 2),
      })
    }

    if (entity.data.seed) {
      // The opening picture: she is already waiting at the nearest hole.
      const spot = world.nearest(entity, isHole)

      if (spot) {
        startWait(entity, world, spot.x, spot.x >= entity.x ? 1 : -1, spot.id)
      }
    }
  },
  layer: 'front',
  play: {
    look: (entity, world, moving) =>
      entity.data.playWet
        ? { asset: bearArt.swim, state: 'swim' }
        : { asset: moving ? bearArt.walk : bearArt.sniff, state: moving ? 'walk' : 'sniff' },
    release(entity, world) {
      entity.targetId = null
      entity.data.hunting = 0

      if (entity.data.playWet) {
        // Let go in the water, she paddles on to the side she was heading for.
        entity.data.goalX = entity.facing > 0 ? world.width : 0
        world.setState(entity, 'swim')
      } else {
        world.setState(entity, 'sniff')
      }
    },
    speed: 3.8,
    steer: steerBear,
    take(entity, world) {
      entity.targetId = null
      entity.data.playWet = inLead(world, entity.x, -world.unit * 0.4) ? 1 : 0
    },
  },
  rest(entity, world) {
    entity.lift = 0
    entity.y = iceLine(entity, world)
    world.setAsset(entity, bearArt.wait)
    world.setState(entity, 'wait')

    // Her cubs sit beside her.
    for (const other of world.entities) {
      if (isCub(other) && other.targetId === entity.id) {
        polarCub.rest?.(other, world)
      }
    }
  },
  size: [6, 6.6],
  state: 'walk',
  strongVs: ['seal', 'arctic-fox', 'fish'],
  tags: ['bear', 'predator', 'mammal'],
  weakTo: ['walrus'],
  tick(entity, world, dt) {
    const unit = world.unit

    sceneClock(world)
    tickFx(entity, dt)
    meltSnowed(entity, dt)

    if (entity.state !== 'swim' && entity.state !== 'climb') {
      entity.y = iceLine(entity, world)
    }

    if (!['rear', 'slam', 'climb'].includes(entity.state)) {
      land(entity, world, dt)
    }

    // A mother's cub threatened: the most dangerous thing on the ice.
    if (
      entity.data.mother &&
      entity.state !== 'charge' &&
      entity.state !== 'swim' &&
      entity.state !== 'climb'
    ) {
      const threat = bearThreatToCub(entity, world)

      if (threat && (entity.data.chargeIn ?? 0) <= world.time) {
        entity.targetId = threat.id
        entity.data.chargeIn = world.time + 6
        world.setState(entity, 'charge')
        setFx(entity, 'roar', 0.8)
        world.shake(0.5)
      }
    }

    switch (entity.state) {
      case 'walk': {
        world.setAsset(entity, bearArt.walk)
        const goal = entity.data.goalX ?? entity.x

        // Crossing the lead means swimming it; and she never walks on water.
        const span = lead(world)

        if (inLead(world, entity.x, -unit * 0.6)) {
          world.setState(entity, 'swim')
          splash(world, entity.x, 3)
          return
        }

        const crossing =
          (entity.x < span.left && goal > span.right) || (entity.x > span.right && goal < span.left)

        if (crossing) {
          const edge = entity.x < span.left ? span.left + unit * 0.4 : span.right - unit * 0.4

          if (stride(entity, world, edge, unit * 2.2, dt) < unit * 0.3) {
            world.setState(entity, 'swim')
            splash(world, entity.x + entity.facing * world.widthOf(entity) * 0.3)
          }
          return
        }

        if (stride(entity, world, goal, unit * 2.2, dt) < unit * 0.4 || entity.t > 14) {
          arrive(entity, world)
        }
        return
      }

      case 'sniff': {
        // Sits up, nose in the air: where did that seal breathe?
        world.setAsset(entity, bearArt.sniff)

        if (entity.t > (entity.data.sniffFor ?? 2)) {
          entity.data.sniffFor = between(1.6, 2.8)
          decideBear(entity, world)
        }
        return
      }

      case 'wait': {
        // Still-hunting: flat by the hole, utterly still, for as long as it takes.
        world.setAsset(entity, bearArt.wait)
        entity.facing = (entity.data.spotFacing ?? 1) >= 0 ? 1 : -1

        const spotX = entity.data.spotX ?? entity.x
        const prey = breatherAt(world, spotX, unit * (entity.data.spotHole ? 1.4 : 2.4))

        if (prey) {
          entity.targetId = prey.id
          entity.data.strikeIn = between(0.15, 0.4)
          // It has not seen her: it stays for the strike (a seal may still dodge).
          prey.data.breathFor = Math.max(prey.data.breathFor ?? 0, 1.8)
          world.setState(entity, 'ready')
          return
        }

        // Somebody came up somewhere else. Her ear twitches; sometimes she goes to look.
        const scene = sceneOf(world)

        if (
          scene.lastBreathAt > world.time - 0.1 &&
          scene.lastBreathHole !== (entity.data.spotHole ?? -2) &&
          entity.t > 2
        ) {
          setFx(entity, 'ear', 0.6)

          if (Math.random() < 0.45) {
            entity.data.changeIn = between(0.8, 1.4)
          }
        }

        if ((entity.data.changeIn ?? 0) > 0 && expired(entity, 'changeIn', dt)) {
          entity.data.hunting = 0
          world.setState(entity, 'sniff')
          return
        }

        // A puffin may stand on her back while she waits; she does not move a muscle.
        if (entity.t > (entity.data.patience ?? 26)) {
          entity.data.hunting = 0
          world.setState(entity, 'sniff')
        }
        return
      }

      case 'ready': {
        world.setAsset(entity, bearArt.wait)

        if (expired(entity, 'strikeIn', dt)) {
          world.setState(entity, 'rear')
          world.setAsset(entity, bearArt.rear)
          entity.data.vlift = unit * 6
        }
        return
      }

      case 'rear': {
        // Wind-up: up on her hind legs over the hole.
        world.setAsset(entity, bearArt.rear)
        hopArc(entity, world, dt * 0.5)

        // A seal sometimes sees her coming and is gone.
        const prey = world.byId(entity.targetId)

        if (
          prey &&
          isSeal(prey) &&
          prey.state === 'breathe' &&
          entity.t > 0.15 &&
          !prey.data.dodgeRolled
        ) {
          prey.data.dodgeRolled = 1

          if (Math.random() < 0.38) {
            world.setState(prey, 'dive')
            setFx(prey, 'flee', 1.2)
          }
        }

        if (entity.t > 0.5) {
          world.setState(entity, 'slam')
          world.setAsset(entity, bearArt.slam)
          entity.lift = 0
          world.shake(0.7)
          splash(world, entity.data.spotX ?? entity.x, 4)
        }
        return
      }

      case 'slam': {
        // Release: a lunge, and down through the hole, head and forepaws, with everything
        // she has. Her head ends up in the splash over the hole.
        world.setAsset(entity, bearArt.slam)
        entity.lift = -unit * 0.4

        const spotX = entity.data.spotX ?? entity.x
        const plunge = spotX - entity.facing * world.widthOf(entity) * 0.3

        entity.x += (plunge - entity.x) * Math.min(1, dt * 14)

        // The moment of impact: a seal still in the hole is in her jaws.
        const prey = world.byId(entity.targetId)

        if (entity.t > 0.12 && prey && isSeal(prey) && prey.state === 'breathe') {
          world.remove(prey)
          entity.data.caught = 1
          entity.targetId = null
        }

        if (entity.t > 0.7) {
          entity.lift = 0
          resolveStrike(entity, world)
        }
        return
      }

      case 'haul': {
        // After-effect: hauling the seal out backwards.
        world.setAsset(entity, bearArt.haul)
        entity.x -= entity.facing * unit * 0.8 * dt

        if (entity.t > 1.4) {
          // She drags it back from the water's edge, turns round to it and eats.
          const carcass = world.spawn('carcass', {
            facing: entity.facing,
            x: clamp(
              entity.x - entity.facing * world.widthOf(entity) * 0.5,
              unit * 2,
              world.width - unit * 2,
            ),
          })

          entity.facing = -entity.facing as 1 | -1

          if (carcass) {
            carcass.data.lane = entity.data.lane ?? 0
            carcass.targetId = entity.id
            entity.targetId = carcass.id
          }

          world.setState(entity, 'eat')
        }
        return
      }

      case 'eat': {
        world.setAsset(entity, bearArt.eat)
        const meal = world.byId(entity.targetId)

        if (!meal || !isCarcass(meal)) {
          world.setState(entity, 'sniff')
          return
        }

        entity.facing = meal.x >= entity.x ? 1 : -1
        meal.data.left = (meal.data.left ?? 12) - dt

        // A fox creeping too close to her meal gets a growl and a lunge.
        const fox = world.nearest(
          meal,
          (other) => isFox(other) && other.state === 'sneak',
          unit * 2.6,
        )

        if (fox && (entity.data.growlAt ?? 0) < world.time) {
          entity.data.growlAt = world.time + 4
          setFx(entity, 'roar', 0.8)
          fox.targetId = entity.id
          world.setState(fox, 'yelp')
          fox.data.vlift = unit * 9
        }

        if ((meal.data.left ?? 0) <= 0) {
          finishMeal(entity, meal, world)
          entity.data.full = world.time + 40
          entity.data.hunting = 0
          entity.data.goalX = clamp(
            entity.x - entity.facing * unit * between(6, 12),
            unit * 3,
            world.width - unit * 3,
          )
          world.setState(entity, 'walk')
        }
        return
      }

      case 'flop': {
        // A narwhal's tusk on the nose. Sits there seeing stars.
        world.setAsset(entity, bearArt.flop)

        if (entity.t > 2.2) {
          entity.data.hunting = 0
          entity.data.goalX = clamp(
            entity.x - entity.facing * unit * 8,
            unit * 3,
            world.width - unit * 3,
          )
          world.setState(entity, 'walk')
        }
        return
      }

      case 'charge': {
        world.setAsset(entity, bearArt.charge)
        const threat = world.byId(entity.targetId)

        if (!threat || entity.t > 3.5) {
          entity.targetId = null
          world.setState(entity, 'sniff')
          return
        }

        const gap = stride(entity, world, threat.x, unit * 6.4, dt)

        if (gap < world.widthOf(entity) * 0.6) {
          scare(threat, entity, world)
          entity.targetId = null
          world.setState(entity, 'sniff')
        }
        return
      }

      case 'swim': {
        // Paddling across the lead, head up, cubs riding on her back.
        world.setAsset(entity, bearArt.swim)
        const height = world.heightOf(entity)
        entity.y = waterLine(world) + height * 0.5
        const span = lead(world)
        const goalSide = (entity.data.goalX ?? entity.x) > (span.left + span.right) / 2 ? 1 : -1
        const target = goalSide > 0 ? span.right : span.left

        entity.facing = goalSide > 0 ? 1 : -1
        entity.x += entity.facing * unit * 1.6 * dt

        if (
          (goalSide > 0 && entity.x > target) ||
          (goalSide < 0 && entity.x < target) ||
          entity.t > 12
        ) {
          world.setState(entity, 'climb')
          entity.data.vlift = unit * 7
          entity.y = iceLine(entity, world)
          entity.lift = 0
          splash(world, entity.x, 3)
        }
        return
      }

      case 'climb': {
        world.setAsset(entity, bearArt.walk)
        entity.x += entity.facing * unit * 2.4 * dt
        entity.y = iceLine(entity, world)

        if (hopArc(entity, world, dt) || entity.t > 1) {
          entity.lift = 0
          world.setState(entity, 'walk')
        }
        return
      }

      default:
        world.setState(entity, 'sniff')
    }
  },
}

/** At the end of a walk: eat what she walked to, break into the lair, or settle in to wait. */
function arrive(bear: EcoEntity, world: EcoWorld) {
  const meal = bear.data.mealId ? world.byId(bear.data.mealId) : null

  bear.data.mealId = 0

  if (meal && isCarcass(meal) && meal.state === 'fresh') {
    bear.targetId = meal.id
    meal.targetId = bear.id
    world.setState(bear, 'eat')
    return
  }

  const lair = bear.data.lair ? world.byId(bear.data.lair) : null

  if (lair && isLair(lair) && lair.state === 'closed') {
    bear.facing = lair.x >= bear.x ? 1 : -1
    bear.targetId = null
    bear.data.vlift = world.unit * 6
    world.setState(bear, 'rear')
    return
  }

  bear.data.lair = 0

  if (bear.data.spotX !== undefined && bear.data.hunting) {
    startWait(
      bear,
      world,
      bear.data.spotX,
      (bear.data.spotFacing ?? 1) >= 0 ? 1 : -1,
      bear.data.spotHole ?? 0,
    )
    return
  }

  world.setState(bear, 'sniff')
}

function startWait(
  bear: EcoEntity,
  world: EcoWorld,
  spotX: number,
  facing: 1 | -1,
  holeId: number,
) {
  bear.data.spotX = spotX
  bear.data.spotFacing = facing
  bear.data.spotHole = holeId
  bear.data.patience = between(20, 32)
  bear.data.changeIn = 0
  bear.data.hunting = 1
  bear.facing = facing
  bear.x = standFor(bear, world, spotX, facing)
  bear.y = iceLine(bear, world)
  world.setAsset(bear, bearArt.wait)
  world.setState(bear, 'wait')
}

function decideBear(bear: EcoEntity, world: EcoWorld) {
  const unit = world.unit

  // Leftovers first.
  const meal = world.nearest(
    bear,
    (other) => isCarcass(other) && other.state === 'fresh',
    unit * 14,
  )

  if (meal && (bear.data.full ?? 0) < world.time) {
    bear.data.mealId = meal.id
    bear.data.goalX = meal.x - (meal.x >= bear.x ? 1 : -1) * world.widthOf(bear) * 0.45
    bear.data.hunting = 0
    world.setState(bear, 'walk')
    return
  }

  // A seal pup's lair: she can smell it, and she tries to break in.
  const lair = world.nearest(bear, (other) => isLair(other) && other.state === 'closed', unit * 12)

  if (lair && Math.random() < 0.5) {
    const facing: 1 | -1 = lair.x >= bear.x ? 1 : -1

    bear.data.spotX = lair.x
    bear.data.spotFacing = facing
    bear.data.spotHole = -lair.id
    bear.data.hunting = 0
    bear.data.goalX = standFor(bear, world, lair.x, facing)
    bear.data.lair = lair.id
    world.setState(bear, 'walk')
    return
  }

  const spot = (bear.data.full ?? 0) > world.time ? null : pickHuntSpot(bear, world)

  if (spot) {
    bear.data.spotX = spot.x
    bear.data.spotFacing = spot.facing
    bear.data.spotHole = spot.holeId
    bear.data.hunting = 1
    bear.data.goalX = standFor(bear, world, spot.x, spot.facing)
    world.setState(bear, 'walk')
    return
  }

  bear.data.hunting = 0
  bear.data.goalX = clamp(bear.x + between(-10, 10) * unit, unit * 3, world.width - unit * 3)
  world.setState(bear, 'walk')
}

function resolveStrike(bear: EcoEntity, world: EcoWorld) {
  const prey = world.byId(bear.targetId)
  const unit = world.unit

  bear.targetId = null

  if (bear.data.caught) {
    bear.data.caught = 0
    bear.data.hunting = 0
    sceneOf(world).lastBreathHole = -1
    world.setState(bear, 'haul')
    return
  }

  if (
    prey &&
    prey.state === 'breathe' &&
    Math.abs((prey.data.spotX ?? prey.x) - (bear.data.spotX ?? bear.x)) < unit * 2.6
  ) {
    if (isSeal(prey) || isPup(prey) || isPenguin(prey)) {
      if (isPenguin(prey)) {
        // Too quick: it squirts out of her paws and toboggans away.
        world.setState(prey, 'dive')
        world.setState(bear, 'flop')
        return
      }

      world.remove(prey)
      world.setState(bear, 'haul')
      bear.data.hunting = 0
      sceneOf(world).lastBreathHole = -1
      return
    }

    // Narwhal or walrus: a tusk on the nose.
    world.setState(prey, 'dive')
    setFx(prey, 'smug', 1.5)
    world.setState(bear, 'flop')
    world.shake(0.6)
    return
  }

  // Lair: smash through the roof.
  const lair = bear.data.lair ? world.byId(bear.data.lair) : null

  if (lair && isLair(lair) && Math.abs(lair.x - (bear.data.spotX ?? 0)) < unit * 2) {
    breakLair(lair, world)
  }

  bear.data.lair = 0
  bear.data.hunting = 0
  // Missed. A huff, and she sits up to think again.
  bear.data.sniffFor = between(1.6, 2.4)
  setFx(bear, 'huff', 1)
  world.setState(bear, 'sniff')
}

function finishMeal(bear: EcoEntity, meal: EcoEntity, world: EcoWorld) {
  meal.data.left = 0
  world.setState(meal, 'bones')
  world.setAsset(meal, art('bones'))
  meal.targetId = null

  // With a hole close by, she shoves the remains into it and they sink (for the shark).
  const near = world.nearest(meal, isHole, world.unit * 5)

  if (near && Math.random() < 0.55) {
    meal.data.sinkX = near.x
    world.setState(meal, 'shove')
  }

  setFx(bear, 'lick', 1.4)
}

/** Something frightened by a charging mother bear. */
function scare(threat: EcoEntity, bear: EcoEntity, world: EcoWorld) {
  const away = threat.x >= bear.x ? 1 : -1

  if (isBear(threat)) {
    threat.data.goalX = clamp(
      threat.x + away * world.unit * 14,
      world.unit * 3,
      world.width - world.unit * 3,
    )
    threat.data.hunting = 0
    threat.data.full = world.time + 20
    world.setState(threat, 'walk')
    setFx(threat, 'cowed', 1.5)
  } else if (isWalrus(threat)) {
    world.setState(threat, 'roar')
    threat.data.slideIn = 1
  }
}

// ---------------------------------------------------------------------------------------
// Polar bear cub
// ---------------------------------------------------------------------------------------

const cubArt = {
  pounce: art('polar-cub-pounce'),
  ride: art('polar-cub-ride'),
  sit: art('polar-cub-sit'),
  stuck: art('polar-cub-stuck'),
  wait: art('polar-cub-wait'),
  walk: art('polar-cub'),
}

const polarCub: EcoSpecies = {
  anchor: 'bottom',
  asset: cubArt.walk,
  countAs: null,
  init(entity, world) {
    setLane(entity, world, -0.2, 0.15)
    entity.y = iceLine(entity, world)
    entity.data.boredIn = between(3, 6)
  },
  layer: 'front',
  play: {
    look: (entity, world, moving) => ({
      asset: entity.data.leapAt ? cubArt.pounce : moving ? cubArt.walk : cubArt.sit,
    }),
    // It remembers who its mother is.
    release: (entity, world) => world.setState(entity, 'follow'),
    speed: 3.8,
    steer: steerOnIce,
    take(entity) {
      entity.data.leapAt = 0
      entity.data.vlift = 0
      entity.data.zBoost = 0
    },
  },
  rest(entity, world) {
    entity.lift = 0
    entity.y = iceLine(entity, world)
    world.setAsset(entity, cubArt.sit)
    world.setState(entity, 'sit')
  },
  size: [2.9, 3.2],
  state: 'follow',
  tags: ['bear', 'child', 'mammal'],
  tick(entity, world, dt) {
    const unit = world.unit
    const mother = world.byId(entity.targetId)

    tickFx(entity, dt)
    meltSnowed(entity, dt)

    if (!mother || !isBear(mother)) {
      // Orphaned (cleared): find another mother, or wander off the edge.
      const other = world.nearest(
        entity,
        (candidate) => isBear(candidate) && !!candidate.data.mother,
      )

      if (other) {
        entity.targetId = other.id
      } else {
        world.setAsset(entity, cubArt.walk)
        entity.y = iceLine(entity, world)
        entity.x += entity.facing * unit * 2.4 * dt

        if (entity.x < -unit * 3 || entity.x > world.width + unit * 3) {
          world.remove(entity)
        }
      }
      return
    }

    // Riding on her back across the lead.
    if (mother.state === 'swim' || mother.state === 'climb') {
      world.setState(entity, 'ride')
      world.setAsset(entity, cubArt.ride)
      entity.facing = mother.facing
      entity.x =
        mother.x - mother.facing * world.widthOf(mother) * (0.05 + 0.12 * (entity.data.order ?? 0))
      entity.y = mother.y - world.heightOf(mother) * 0.44 - mother.lift
      entity.lift = 0
      entity.data.zBoost = 2
      return
    }

    entity.data.zBoost = 0
    keepOffLead(entity, world)

    if (entity.state === 'ride') {
      world.setState(entity, 'follow')
      entity.y = iceLine(entity, world)
    }

    // A pounce in progress: up, over, and head first into the snow.
    if (entity.state === 'pounce') {
      world.setAsset(entity, cubArt.pounce)
      entity.x += entity.facing * unit * 3.2 * dt
      entity.y = iceLine(entity, world)

      if (hopArc(entity, world, dt)) {
        world.setState(entity, 'stuck')
        effect(world, 'puff', entity.x + entity.facing * unit, iceTop(world) - unit * 0.6, 2.4)
      }
      return
    }

    entity.y = iceLine(entity, world)
    land(entity, world, dt)

    if (entity.state === 'stuck') {
      world.setAsset(entity, cubArt.stuck)

      if (entity.t > 1.8) {
        world.setState(entity, 'shake')
        setFx(entity, 'shake', 0.6)
      }
      return
    }

    if (entity.state === 'shake') {
      world.setAsset(entity, cubArt.sit)

      if (entity.t > 0.8) {
        world.setState(entity, 'follow')
      }
      return
    }

    if (entity.state === 'startle') {
      world.setAsset(entity, cubArt.sit)
      hopArc(entity, world, dt)

      if (entity.t > 1.2) {
        world.setState(entity, 'follow')
      }
      return
    }

    // Snow! It tries to catch the flakes.
    if (isSnowedOn(entity) && entity.state === 'follow' && Math.random() < dt * 0.4) {
      entity.data.vlift = unit * 7
      world.setState(entity, 'pounce')
      return
    }

    const order = entity.data.order ?? 0
    const reach = world.widthOf(mother) * 0.5 + unit * (1 + order * 2.2)
    const margin = world.widthOf(entity) * 0.5
    // Behind her, unless that is off the edge of the scene, then beside her nose.
    let behind = mother.x - mother.facing * reach

    if (behind < margin || behind > world.width - margin) {
      behind = mother.x + mother.facing * (reach + unit * 0.6)
    }

    switch (mother.state) {
      case 'wait':
      case 'ready': {
        // Copies her still-hunt, beside her, at nothing in particular.
        if (stride(entity, world, behind, unit * 3, dt) > unit * 0.4) {
          world.setAsset(entity, cubArt.walk)
          world.setState(entity, 'follow')
          return
        }

        world.setAsset(entity, cubArt.wait)
        world.setState(entity, 'copy')
        entity.facing = mother.facing

        // A toddler's patience: then it pounces on a drift.
        if (expired(entity, 'boredIn', dt)) {
          entity.data.boredIn = between(5, 9)
          entity.data.vlift = unit * 8
          world.setState(entity, 'pounce')
        }

        // Something pops up right in front of it: both get a fright.
        const popped = world.nearest(entity, (other) => other.state === 'breathe', unit * 2.4)

        if (popped && entity.state === 'copy') {
          entity.data.vlift = unit * 6
          setFx(entity, 'startle', 1)
          world.setState(entity, 'startle')
        }
        return
      }

      case 'rear':
      case 'slam': {
        // Copies the strike, too late and at nothing.
        if (entity.state !== 'pounce') {
          entity.data.vlift = unit * 7
          world.setState(entity, 'pounce')
        }
        return
      }

      case 'eat':
      case 'haul': {
        // Sits on the far side of the meal from her, where it can be seen, waiting its turn.
        const meal = world.byId(mother.targetId)
        const spot = meal ? meal.x + (meal.x >= mother.x ? 1 : -1) * unit * 1.6 : behind

        if (stride(entity, world, spot, unit * 3, dt) > unit * 0.4) {
          world.setAsset(entity, cubArt.walk)
        } else {
          world.setAsset(entity, cubArt.sit)
          entity.facing = meal && meal.x >= entity.x ? 1 : -1
        }
        world.setState(entity, 'follow')
        return
      }

      case 'charge': {
        // Stays well back.
        world.setAsset(entity, cubArt.sit)
        world.setState(entity, 'follow')
        return
      }

      default: {
        // The pole! It goes to have a look and sits beside it, gazing up.
        const pole = world.nearest(entity, isPole, unit * 10)

        if (pole && mother.state !== 'walk') {
          const spot = pole.x - unit * 0.9

          if (stride(entity, world, spot, unit * 3, dt) > unit * 0.4) {
            world.setAsset(entity, cubArt.walk)
          } else {
            world.setAsset(entity, cubArt.sit)
            entity.facing = 1
          }
          world.setState(entity, 'follow')
          return
        }

        const gap = Math.abs(behind - entity.x)

        if (gap > unit * 0.8) {
          world.setAsset(entity, cubArt.walk)
          stride(entity, world, behind, unit * (gap > unit * 6 ? 3.8 : 2.6), dt)
        } else {
          world.setAsset(entity, cubArt.sit)
          entity.facing = mother.facing
        }
        world.setState(entity, 'follow')
      }
    }
  },
}

// ---------------------------------------------------------------------------------------
// Ringed seal, its pup and the pup's snow lair
// ---------------------------------------------------------------------------------------

const sealArt = {
  breathe: art('seal-breathe'),
  rest: art('seal-rest'),
  scared: art('seal-scared'),
  swim: art('seal'),
}

const sealBreath: BreathOptions = {
  // Now and then, instead of diving, it hauls out beside the hole to bask.
  after(entity, world) {
    if (!entity.data.wantBask || !entity.data.spotHole) {
      return
    }

    entity.data.wantBask = 0
    const side = Math.random() < 0.5 ? -1 : 1

    entity.x = clamp(
      (entity.data.spotX ?? entity.x) + side * world.widthOf(entity) * 0.62,
      world.unit * 2,
      world.width - world.unit * 2,
    )
    entity.facing = -side as 1 | -1
    entity.data.baskFor = between(9, 15)
    world.setState(entity, 'bask')
    splash(world, entity.data.spotX ?? entity.x, 2)
  },
  out: (_entity, world) => world.unit * 1.15,
  pose: sealArt.breathe,
  speed: 3.2,
  swim: sealArt.swim,
  wary: 1,
}

const seal: EcoSpecies = {
  anchor: 'center',
  asset: sealArt.swim,
  init(entity, world) {
    tapped(entity, world)
    entity.data.airMax = between(26, 34)
    entity.data.air = entity.data.seed ? 2 : between(8, 18)
    entity.y = between(seaTop(entity, world), seaBottom(entity, world))
    entity.data.huntIn = between(2, 5)

    // Ringed seals keep their own holes open; with too few about, this one scratches one.
    if (world.count((other) => other.species === 'hole') < 2) {
      entity.data.scratchIn = between(1, 3)
    }

    // The first seal, and some later ones, has a pup in a snow lair over a hole.
    const pups = world.count((other) => isLair(other) || isPup(other))

    if (!entity.data.seed && pups < 2 && (pups === 0 || Math.random() < 0.35)) {
      entity.data.lairIn = between(4, 8)
    }
  },
  layer: 'front',
  play: {
    look: (entity) =>
      entity.data.playIce
        ? { asset: sealArt.rest, state: 'bask' }
        : { asset: sealArt.swim, state: 'swim' },
    release(entity, world) {
      entity.targetId = null
      entity.data.air = Math.max(entity.data.air ?? 0, 5)
      entity.data.baskFor = 6
      world.setState(entity, entity.data.playIce ? 'bask' : 'swim')
    },
    speed: 6,
    steer: steerSwimmer,
    take: takeSwimmer,
  },
  rest(entity, world) {
    entity.tilt = 0
    entity.y = clamp(entity.y, seaTop(entity, world), seaBottom(entity, world))
    world.setAsset(entity, sealArt.swim)
    world.setState(entity, 'swim')
  },
  size: [3.8, 4.2],
  state: 'swim',
  strongVs: ['fish'],
  tags: ['seal', 'swimmer', 'mammal', 'prey'],
  weakTo: ['polar-bear', 'greenland-shark'],
  tick(entity, world, dt) {
    const unit = world.unit

    tickFx(entity, dt)

    if (entity.state === 'haul' || entity.state === 'bask') {
      tickBask(entity, world, dt)
      return
    }

    if (breathe(entity, world, dt, sealBreath)) {
      return
    }

    // The shark: everything gets out of its way.
    const shark = world.nearest(entity, isShark, unit * 9)

    if (shark || entity.fx === 'flee') {
      world.setAsset(entity, sealArt.scared)
      const from = shark ?? { x: entity.x - entity.facing * unit, y: entity.y }
      const dx = entity.x - from.x
      const dy = entity.y - from.y
      const gap = Math.hypot(dx, dy) || 1

      steer(
        entity,
        entity.x + (dx / gap) * unit * 10,
        entity.y + (dy / gap) * unit * 4,
        unit * 5.6,
        dt,
        4,
      )
      entity.x += entity.vx * dt
      entity.y += entity.vy * dt
      faceTravel(entity)
      swimTilt(entity)
      keepInSea(entity, world)
      return
    }

    world.setAsset(entity, sealArt.swim)

    // Scratching a hole open from underneath with its claws.
    if (entity.data.scratchIn !== undefined && entity.data.scratchIn > 0) {
      if (expired(entity, 'scratchIn', dt)) {
        const spot = freeSpot(world, entity.x)

        // No room on the ice for another hole: it makes do with the ones there are.
        if (spot !== null) {
          entity.data.scratchX = spot
          world.setState(entity, 'scratch')
        }
      }
    }

    if (entity.state === 'scratch') {
      tickScratch(entity, world, dt)
      return
    }

    // Building a lair for its pup over a hole.
    if (
      entity.data.lairIn !== undefined &&
      entity.data.lairIn > 0 &&
      expired(entity, 'lairIn', dt)
    ) {
      makeLair(entity, world)
    }

    // Hunting Arctic cod.
    const cod = world.nearest(entity, isCod, unit * 9)

    if (cod) {
      const gap = steer(entity, cod.x, cod.y, unit * 4.6, dt, 3)

      entity.x += entity.vx * dt
      entity.y += entity.vy * dt

      if (gap < world.widthOf(entity) * 0.45) {
        eatCod(entity, cod, world)
      }
    } else {
      cruise(entity, world, dt, unit * 2.4)
    }

    faceTravel(entity)
    swimTilt(entity)
    keepInSea(entity, world)

    // Now and then it hauls out onto the ice beside a hole to bask.
    if (
      entity.state === 'swim' &&
      (entity.data.baskAt ?? 0) < world.time &&
      chance(1 / 50, dt) &&
      !world.nearest(entity, (other) => isBear(other) || isFox(other), unit * 10)
    ) {
      entity.data.baskAt = world.time + 40
      entity.data.air = 0
      entity.data.wantBask = 1
    }
  },
}

function eatCod(hunter: EcoEntity, cod: EcoEntity, world: EcoWorld) {
  world.remove(cod)
  setFx(hunter, 'gulp', 0.5)
  hunter.data.fed = (hunter.data.fed ?? 0) + 1
}

function tickScratch(entity: EcoEntity, world: EcoWorld, dt: number) {
  const unit = world.unit
  const x = entity.data.scratchX ?? entity.x
  const underY = iceBottom(world) + world.heightOf(entity) * 0.4

  if (entity.t < 6 && Math.hypot(entity.x - x, entity.y - underY) > unit * 0.8) {
    steer(entity, x, underY, unit * 3.4, dt, 3)
    entity.x += entity.vx * dt
    entity.y += entity.vy * dt
    faceTravel(entity)
    swimTilt(entity)
    entity.data.scratchStart = entity.t
    return
  }

  // Nose up against the ice, scratching: the ice chips and shakes.
  entity.tilt += (-55 - entity.tilt) * Math.min(1, dt * 6)
  entity.vx = 0
  entity.vy = 0
  entity.x = x + Math.sin(entity.t * 30) * unit * 0.05

  if (Math.random() < dt * 5) {
    setFx(entity, 'scratch', 0.2)
  }

  if (entity.t - (entity.data.scratchStart ?? entity.t) > 2.4) {
    entity.data.scratchIn = 0
    const made = openHole(world, x)

    if (made) {
      effect(world, 'chunk', x, iceTop(world) - unit * 0.6, 1.4)
      entity.data.air = 0.01
    }

    world.setState(entity, 'swim')
  }
}

function makeLair(seal: EcoEntity, world: EcoWorld) {
  const spot = world.nearest(
    seal,
    (other) =>
      isHole(other) &&
      !other.data.wide &&
      !bearAt(world, other.x) &&
      !world.nearest(other, isLair, world.unit * 3),
  )

  if (!spot) {
    return
  }

  const lair = world.spawn('seal-lair', { x: spot.x + world.unit * 0.4 })

  if (lair) {
    lair.targetId = spot.id
    lair.data.mother = seal.id
  }
}

function tickBask(entity: EcoEntity, world: EcoWorld, dt: number) {
  const unit = world.unit

  world.setAsset(entity, sealArt.rest)
  entity.tilt = 0
  entity.y = iceTop(world) - world.heightOf(entity) * 0.5 + unit * 0.1

  const danger = world.nearest(
    entity,
    (other) => (isBear(other) || isFox(other)) && alive(other),
    unit * 7,
  )

  if (danger || entity.t > (entity.data.baskFor ?? 12)) {
    // Flops back into its hole.
    const spot = world.byId(entity.data.spotHole ?? 0)
    entity.x = spot ? spot.x : entity.x
    entity.data.air = entity.data.airMax ?? 30
    entity.data.spotX = entity.x
    world.setState(entity, 'dive')
    setFx(entity, danger ? 'flee' : '', danger ? 1.2 : 0)
    splash(world, entity.x, 2.6)
  }

  void dt
}

function breakLair(lair: EcoEntity, world: EcoWorld) {
  if (lair.state !== 'closed') {
    return
  }

  world.setState(lair, 'broken')
  world.setAsset(lair, art('seal-lair-broken'))
  world.shake(0.4)
  effect(world, 'puff', lair.x, iceTop(world) - world.unit, 3)

  // The pup always gets away down the hole, and swims after its mother.
  const pup = world.spawn('seal-pup', { x: lair.x, y: iceBottom(world) + world.unit * 1.2 })

  if (pup) {
    pup.targetId = lair.data.mother ?? null
    setFx(pup, 'flee', 2)
  }
}

const sealLair: EcoSpecies = {
  anchor: 'bottom',
  asset: art('seal-lair'),
  countAs: null,
  init(entity, world) {
    entity.data.lane = -world.unit * 0.25
    entity.y = iceLine(entity, world)
    entity.facing = 1
    entity.data.peekIn = between(2, 4)
  },
  layer: 'front',
  // A heap of snow, not somebody.
  play: false,
  rest(entity, world) {
    entity.y = iceLine(entity, world)
  },
  size: [3.4, 3.6],
  state: 'closed',
  tags: ['snow', 'seal'],
  tick(entity, world, dt) {
    entity.y = iceLine(entity, world)

    if (entity.state === 'broken') {
      if (entity.t > 14) {
        world.kill(entity)
      }
      return
    }

    // The pup peeks out now and then.
    if (expired(entity, 'peekIn', dt)) {
      const peeking = entity.asset === art('seal-lair-peek')

      world.setAsset(entity, peeking ? art('seal-lair') : art('seal-lair-peek'))
      entity.data.peekIn = peeking ? between(3, 6) : between(1.2, 2.4)
    }

    // Its hole froze or went: the lair goes with it, pup into the water.
    const holeUnder = world.byId(entity.targetId)

    if (!holeUnder || holeUnder.state === 'frozen') {
      breakLair(entity, world)
    }
  },
}

const sealPup: EcoSpecies = {
  anchor: 'center',
  asset: art('seal-pup'),
  countAs: null,
  init(entity, world) {
    entity.data.airMax = 16
    entity.data.air = 14
    entity.data.growAt = between(110, 140)
    entity.y = clamp(entity.y, seaTop(entity, world), seaBottom(entity, world))
  },
  layer: 'front',
  play: {
    release(entity, world) {
      entity.data.air = Math.max(entity.data.air ?? 0, 5)
      world.setState(entity, 'swim')
    },
    speed: 4.6,
    steer: steerSwimmer,
  },
  rest(entity) {
    entity.tilt = 0
  },
  size: [2.3, 2.5],
  state: 'swim',
  tags: ['seal', 'swimmer', 'child', 'prey'],
  tick(entity, world, dt) {
    const unit = world.unit

    tickFx(entity, dt)

    if (
      breathe(entity, world, dt, {
        out: () => unit * 0.9,
        pose: art('seal-pup'),
        speed: 3,
        swim: art('seal-pup'),
        wary: 1,
      })
    ) {
      return
    }

    if (entity.age > (entity.data.growAt ?? 120)) {
      world.spawn('seal', { facing: entity.facing, x: entity.x, y: entity.y })
      world.remove(entity)
      return
    }

    world.setAsset(entity, entity.fx === 'flee' ? art('seal-pup-scared') : art('seal-pup'))

    // Swims close behind its mother.
    const mother = world.byId(entity.targetId) ?? world.nearest(entity, isSeal)

    if (mother && mother.state === 'swim') {
      entity.targetId = mother.id
      steer(
        entity,
        mother.x - mother.facing * world.widthOf(mother) * 0.7,
        mother.y + unit * 0.6,
        unit * 3.6,
        dt,
        2.6,
      )
      entity.x += entity.vx * dt
      entity.y += entity.vy * dt
    } else {
      cruise(entity, world, dt, unit * 2)
    }

    faceTravel(entity)
    swimTilt(entity)
    keepInSea(entity, world)
  },
}

// ---------------------------------------------------------------------------------------
// Walrus and calf
// ---------------------------------------------------------------------------------------

const walrusArt = {
  clam: art('walrus-clam'),
  rest: art('walrus-rest'),
  roar: art('walrus-roar'),
  root: art('walrus-root'),
  swim: art('walrus'),
}

const walrusBreath: BreathOptions = {
  // After a breath at the lead it often heaves itself out onto the edge for a doze.
  after(entity, world) {
    if (entity.data.spotHole === 0 && Math.random() < 0.45) {
      const span = lead(world)

      haulOut(entity, world, entity.x < (span.left + span.right) / 2 ? -1 : 1)
    }
  },
  out: (_entity, world) => world.unit * 1.7,
  pose: walrusArt.roar,
  speed: 2.4,
  swim: walrusArt.swim,
  wary: 0,
}

const walrus: EcoSpecies = {
  anchor: 'center',
  asset: walrusArt.swim,
  init(entity, world) {
    tapped(entity, world)
    entity.data.airMax = between(34, 44)
    entity.data.air = between(14, 24)
    entity.data.diveIn = between(2, 5)
    entity.y = between(seaTop(entity, world), seaBottom(entity, world))

    if (entity.data.seed) {
      // In the opening picture it is hauled out by the lead, asleep.
      haulOut(entity, world, -1)
      entity.data.restFor = between(30, 50)
    } else if (Math.random() < 0.55) {
      const calf = world.spawn('walrus-calf', { x: entity.x, y: entity.y })

      if (calf) {
        calf.targetId = entity.id
      }
    }
  },
  layer: 'front',
  play: {
    look: (entity) =>
      entity.data.playIce
        ? { asset: walrusArt.rest, state: 'rest' }
        : { asset: walrusArt.swim, state: 'swim' },
    release(entity, world) {
      entity.targetId = null
      entity.data.air = Math.max(entity.data.air ?? 0, 5)
      entity.data.restFor = Math.max(entity.data.restFor ?? 0, 6)
      entity.data.slideIn = 0
      world.setState(entity, entity.data.playIce ? 'rest' : 'swim')
    },
    speed: 4.6,
    steer: steerSwimmer,
    take: takeSwimmer,
  },
  rest(entity, world) {
    if (entity.state !== 'rest') {
      entity.tilt = 0
      entity.y = clamp(entity.y, seaTop(entity, world), seaBottom(entity, world))
      world.setAsset(entity, walrusArt.swim)
      world.setState(entity, 'swim')
    }
  },
  size: [6, 6.6],
  state: 'swim',
  strongVs: ['polar-bear'],
  tags: ['seal', 'swimmer', 'mammal'],
  weakTo: [],
  tick(entity, world, dt) {
    const unit = world.unit

    tickFx(entity, dt)
    meltSnowed(entity, dt)

    switch (entity.state) {
      case 'rest':
        tickWalrusRest(entity, world, dt)
        return
      case 'roar': {
        world.setAsset(entity, walrusArt.roar)
        entity.tilt = 0

        if (entity.t > 1.1) {
          if (entity.data.slideIn) {
            entity.data.slideIn = 0
            slideIn(entity, world)
          } else {
            world.setState(entity, 'rest')
          }
        }
        return
      }
      case 'slide': {
        // Tobogganing along the ice on its belly to the edge, then over it into the lead.
        world.setAsset(entity, walrusArt.swim)
        entity.x += entity.facing * unit * 4.4 * dt

        if (!inLead(world, entity.x, -world.widthOf(entity) * 0.15)) {
          entity.y = iceTop(world) - world.heightOf(entity) * 0.44
          entity.tilt += (0 - entity.tilt) * Math.min(1, dt * 6)
          return
        }

        entity.tilt += (45 - entity.tilt) * Math.min(1, dt * 5)
        entity.y += unit * 5 * dt

        if (entity.y > waterLine(world) + world.heightOf(entity) * 0.6 || entity.t > 5) {
          splash(world, entity.x, 4.4)
          entity.vx = entity.facing * unit * 2
          entity.vy = unit * 2
          world.setState(entity, 'swim')
          entity.y = Math.max(entity.y, seaTop(entity, world))
        }
        return
      }
      case 'haul': {
        // Hooking its tusks over the edge and heaving itself up.
        world.setAsset(entity, walrusArt.roar)
        const goal = entity.data.restX ?? entity.x
        const restY = iceTop(world) - world.heightOf(entity) * 0.44
        entity.x += (goal - entity.x) * Math.min(1, dt * 2.2)
        entity.y += (restY - entity.y) * Math.min(1, dt * 2.6)
        entity.tilt += (0 - entity.tilt) * Math.min(1, dt * 4)

        if (entity.t > 1.5) {
          world.setState(entity, 'rest')
          entity.data.restFor = between(14, 22)
          tooManyWalruses(entity, world)
        }
        return
      }
      case 'bash': {
        tickBash(entity, world, dt)
        return
      }
      case 'to-floor':
      case 'root':
      case 'clam':
        tickRoot(entity, world, dt)
        return
    }

    if (breathe(entity, world, dt, walrusBreath)) {
      // A walrus with no opening near comes up under the ice and bashes one through.
      if (entity.state === 'to-air' && entity.t < 0.05) {
        const gap = Math.abs((entity.data.spotX ?? entity.x) - entity.x)

        if (gap > unit * 12 && !inLead(world, entity.x, unit * 4)) {
          entity.data.bashX = entity.x
          world.setState(entity, 'bash')
        }
      }

      return
    }

    // Down to the floor for clams every so often.
    if (expired(entity, 'diveIn', dt)) {
      entity.data.diveIn = between(10, 16)
      entity.data.floorX = clamp(entity.x + between(-8, 8) * unit, unit * 4, world.width - unit * 4)
      world.setState(entity, 'to-floor')
      return
    }

    world.setAsset(entity, walrusArt.swim)
    cruise(entity, world, dt, unit * 1.8)
    faceTravel(entity)
    swimTilt(entity)
    keepInSea(entity, world)
  },
}

function haulOut(entity: EcoEntity, world: EcoWorld, side: number) {
  const span = lead(world)
  const unit = world.unit
  const length = world.widthOf(entity)
  const room = (edgeX: number, dir: number) =>
    dir < 0 ? edgeX - length * 1.1 > unit : edgeX + length * 1.1 < world.width - unit

  // A narrow scene may have no room on one side of the lead: use the other.
  if (!room(side < 0 ? span.left : span.right, side)) {
    side = -side
  }

  const edge = side < 0 ? span.left : span.right
  let restX = edge + side * (length * 0.55 + unit * 0.4)

  // Shuffle along so it does not lie on top of another one.
  for (let tries = 0; tries < 4; tries += 1) {
    const other = world.nearest(
      { x: restX, y: iceTop(world) },
      (candidate) =>
        isWalrus(candidate) &&
        candidate !== entity &&
        (candidate.state === 'rest' || candidate.state === 'haul'),
      length * 0.7,
    )

    if (!other) {
      break
    }

    restX += side * length * 0.75
  }

  entity.data.restX = clamp(restX, length * 0.5, world.width - length * 0.5)
  entity.facing = side < 0 ? 1 : -1

  if (entity.data.seed) {
    entity.x = entity.data.restX
    entity.y = iceTop(world) - world.heightOf(entity) * 0.44
    entity.tilt = 0
    world.setState(entity, 'rest')
    world.setAsset(entity, walrusArt.rest)
  } else {
    entity.x = edge + side * unit
    world.setState(entity, 'haul')
  }
}

function tickWalrusRest(entity: EcoEntity, world: EcoWorld, dt: number) {
  const unit = world.unit

  world.setAsset(entity, walrusArt.rest)
  entity.tilt = 0
  entity.y = iceTop(world) - world.heightOf(entity) * 0.44
  entity.data.air = entity.data.airMax ?? 40

  // Snow wakes it with a grumble.
  if (isSnowedOn(entity) && (entity.data.grumbleAt ?? 0) < world.time) {
    entity.data.grumbleAt = world.time + 8
    world.setState(entity, 'roar')
    return
  }

  // A neighbour too close: tusks.
  const rival = world.nearest(
    entity,
    (other) => isWalrus(other) && other.state === 'rest',
    world.widthOf(entity) * 0.9,
  )

  if (rival && (entity.data.squabbleAt ?? 0) < world.time && chance(1 / 5, dt)) {
    entity.data.squabbleAt = world.time + between(8, 14)
    entity.facing = rival.x >= entity.x ? 1 : -1
    world.setState(entity, 'roar')

    // The loser is jabbed off the edge.
    if (Math.random() < 0.5) {
      rival.facing = rival.x >= entity.x ? 1 : -1
      rival.data.slideIn = 1
      world.setState(rival, 'roar')
    }
    return
  }

  if (expired(entity, 'restFor', dt)) {
    slideIn(entity, world)
  }

  void unit
}

function slideIn(entity: EcoEntity, world: EcoWorld) {
  const span = lead(world)

  entity.facing = entity.x < (span.left + span.right) / 2 ? 1 : -1

  // It shuffles to the edge first if it is lying back from it.
  const edge = entity.facing > 0 ? span.left : span.right
  entity.x = clamp(entity.x, Math.min(edge, entity.x), Math.max(edge, entity.x))
  world.setState(entity, 'slide')
}

/** Three walruses on one edge is too many: the edge breaks and they all go in. */
function tooManyWalruses(entity: EcoEntity, world: EcoWorld) {
  const side = entity.x < (lead(world).left + lead(world).right) / 2 ? -1 : 1
  const crowd = world.entities.filter(
    (other) =>
      isWalrus(other) &&
      alive(other) &&
      (other.state === 'rest' || other.state === 'haul') &&
      (other.x < (lead(world).left + lead(world).right) / 2 ? -1 : 1) === side,
  )

  if (crowd.length < 3) {
    return
  }

  world.shake(1)

  for (let index = 0; index < 4; index += 1) {
    const chunk = effect(
      world,
      'chunk',
      entity.x + between(-3, 3) * world.unit,
      iceTop(world) - world.unit,
      between(1.2, 2),
    )

    if (chunk) {
      const throwV = ballistic(
        0,
        0,
        between(-4, 4) * world.unit,
        -world.unit * between(2, 4),
        0.7,
        gravity * world.unit,
      )
      chunk.vx = throwV.vx
      chunk.vy = throwV.vy
    }
  }

  for (const other of crowd) {
    other.data.slideIn = 0
    slideIn(other, world)
  }
}

function tickBash(entity: EcoEntity, world: EcoWorld, dt: number) {
  const unit = world.unit
  const x = entity.data.bashX ?? entity.x
  const underY = iceBottom(world) + world.heightOf(entity) * 0.5

  world.setAsset(entity, walrusArt.swim)

  if (entity.t < 4 && Math.abs(entity.y - underY) > unit * 0.3) {
    steer(entity, x, underY, unit * 2.6, dt, 3)
    entity.x += entity.vx * dt
    entity.y += entity.vy * dt
    entity.tilt += (-40 - entity.tilt) * Math.min(1, dt * 3)
    entity.data.bashStart = entity.t
    return
  }

  // Head-butts: one, two, and on the third the ice gives.
  const since = entity.t - (entity.data.bashStart ?? entity.t)
  const butt = Math.floor(since / 0.7)

  entity.y = underY + Math.abs(Math.sin((since / 0.7) * Math.PI)) * unit * 0.8
  entity.tilt = -40

  if (butt > (entity.data.butts ?? 0)) {
    entity.data.butts = butt
    world.shake(0.45)
    effect(world, 'chunk', x + between(-1, 1) * unit, iceTop(world) - unit * 0.5, 1.2)
  }

  if (butt >= 3) {
    entity.data.butts = 0
    const made = openHole(world, x)

    world.shake(0.8)
    splash(world, x, 3.6)

    if (made) {
      entity.data.spotHole = made.id
      entity.data.spotX = made.x
      world.setState(entity, 'rise')
    } else {
      entity.data.air = 0
      world.setState(entity, 'swim')
    }
  }
}

function tickRoot(entity: EcoEntity, world: EcoWorld, dt: number) {
  const unit = world.unit

  if (entity.state === 'to-floor') {
    world.setAsset(entity, walrusArt.swim)
    const floorY = seaBottom(entity, world)
    const gap = steer(entity, entity.data.floorX ?? entity.x, floorY, unit * 2.4, dt, 2)

    entity.x += entity.vx * dt
    entity.y += entity.vy * dt
    faceTravel(entity)
    swimTilt(entity, 35)

    if (gap < unit * 0.8 || entity.t > 7) {
      world.setState(entity, 'root')
      entity.vx = 0
      entity.vy = 0
      entity.data.rootFor = between(3, 4.5)
    }
    return
  }

  if (entity.state === 'root') {
    // Nose in the mud, blowing a jet of water to dig.
    world.setAsset(entity, walrusArt.root)
    entity.tilt = 0
    entity.y = seaBottom(entity, world)
    entity.x += entity.facing * unit * 0.3 * dt

    if (Math.random() < dt * 1.4) {
      effect(
        world,
        'bubbles',
        entity.x + entity.facing * world.widthOf(entity) * 0.4,
        entity.y - unit * 0.6,
        1.2,
      )
    }

    if (expired(entity, 'rootFor', dt)) {
      world.setState(entity, 'clam')
      world.tally('arctic-clam')
      effect(
        world,
        'clam-pop',
        entity.x + entity.facing * world.widthOf(entity) * 0.45,
        world.groundY - unit * 0.4,
        1.4,
      )
    }
    return
  }

  // Slurping the clam on the way back up, then spitting out the shell.
  world.setAsset(entity, walrusArt.clam)
  entity.vy = -unit * 0.8
  entity.y = Math.max(seaTop(entity, world), entity.y + entity.vy * dt)
  entity.tilt += (-10 - entity.tilt) * Math.min(1, dt * 3)

  if (entity.t > 2.4) {
    const shell = effect(
      world,
      'shell',
      entity.x + entity.facing * world.widthOf(entity) * 0.5,
      entity.y,
      1,
    )

    if (shell) {
      shell.vx = entity.facing * unit * 2
      shell.vy = -unit
    }
    world.setState(entity, 'swim')
  }
}

const walrusCalf: EcoSpecies = {
  anchor: 'center',
  asset: art('walrus-calf'),
  countAs: null,
  init(entity) {
    entity.data.growAt = between(150, 190)
  },
  layer: 'front',
  play: {
    look: (entity) => ({ state: entity.data.playIce ? 'rest' : 'wait' }),
    release(entity) {
      entity.data.strayed = 1
    },
    speed: 4.4,
    steer: steerSwimmer,
    take: takeSwimmer,
  },
  rest(entity) {
    entity.tilt = 0
  },
  size: [2.8, 3],
  state: 'ride',
  tags: ['swimmer', 'child', 'mammal'],
  tick(entity, world, dt) {
    const unit = world.unit
    const mother = world.byId(entity.targetId)

    if (!mother || !isWalrus(mother)) {
      entity.x += entity.facing * unit * 2 * dt
      entity.y = Math.max(seaTop(entity, world), entity.y)

      if (entity.x < -unit * 3 || entity.x > world.width + unit * 3) {
        world.remove(entity)
      }
      return
    }

    if (entity.age > (entity.data.growAt ?? 170) && world.canBreed()) {
      world.spawn('walrus', { countAs: 'walrus', facing: entity.facing, x: entity.x, y: entity.y })
      world.remove(entity)
      return
    }

    if (entity.data.strayed) {
      // A visitor took it somewhere else and let it go: it swims back to her first.
      const gap = steer(entity, mother.x, mother.y - unit, unit * 4.4, dt, 3)

      world.setState(entity, 'wait')
      entity.x += entity.vx * dt
      entity.y += entity.vy * dt
      faceTravel(entity)
      swimTilt(entity)

      if (gap > unit * 1.4) {
        return
      }

      entity.data.strayed = 0
    }

    entity.facing = mother.facing

    // Lies beside her on the ice; rides on her back in the water; waits above while she
    // roots on the floor.
    if (mother.state === 'rest' || mother.state === 'roar' || mother.state === 'haul') {
      world.setState(entity, 'rest')
      entity.tilt = 0
      entity.x = mother.x - mother.facing * world.widthOf(mother) * 0.55
      entity.y = iceTop(world) - world.heightOf(entity) * 0.42
      return
    }

    if (mother.state === 'root' || mother.state === 'to-floor') {
      world.setState(entity, 'wait')
      steer(entity, mother.x, mother.y - unit * 3.4, unit * 2, dt, 2)
      entity.x += entity.vx * dt
      entity.y += entity.vy * dt
      swimTilt(entity)
      keepInSea(entity, world)
      return
    }

    world.setState(entity, 'ride')
    const angle = (mother.tilt * Math.PI) / 180
    const back = world.heightOf(mother) * 0.5

    entity.x = mother.x + Math.sin(angle) * back * mother.facing - mother.facing * unit * 0.4
    entity.y = mother.y - Math.cos(angle) * back
    entity.tilt = mother.tilt
  },
}

// ---------------------------------------------------------------------------------------
// Narwhal pod
// ---------------------------------------------------------------------------------------

const narwhalBreath = (asset: string): BreathOptions => ({
  // The tusk and the head come out of the water; the tusk is a third of the picture.
  out: (entity, world) => world.widthOf(entity) * 0.32 + world.unit * 0.5,
  pose: asset,
  speed: 3,
  swim: asset,
  wary: 0,
})

const narwhalBreaths = {
  one: narwhalBreath(art('narwhal')),
  two: narwhalBreath(art('narwhal-two')),
}

const narwhal: EcoSpecies = {
  anchor: 'center',
  asset: art('narwhal'),
  init(entity, world) {
    tapped(entity, world)
    entity.data.airMax = between(30, 40)
    entity.data.air = between(10, 20)
    entity.y = between(seaTop(entity, world), seaBottom(entity, world))

    const scene = sceneOf(world)

    // Every fifth narwhal the visitor brings has two tusks. It happens.
    if (entity.user) {
      scene.narwhals += 1
    }

    if (entity.user && scene.narwhals % 5 === 0) {
      world.setAsset(entity, art('narwhal-two'))
      entity.data.two = 1
    }

    // A tile brings a pod: this one leads, one or two more follow.
    if (!entity.data.member) {
      const extra = Math.random() < 0.5 ? 1 : 2

      for (let index = 0; index < extra && world.canBreed(); index += 1) {
        const member = world.spawn('narwhal', {
          countAs: 'narwhal',
          data: { member: 1, slot: index + 1 },
          facing: entity.facing,
          x: clamp(
            entity.x - entity.facing * world.unit * (5 + index * 4),
            world.unit * 3,
            world.width - world.unit * 3,
          ),
          y: entity.y + (index % 2 ? 1 : -1) * world.unit * 2,
        })

        if (member) {
          member.targetId = entity.id
          member.data.air = entity.data.air ?? 15
        }
      }
    }
  },
  layer: 'front',
  play: {
    look: (entity) => ({ asset: art(entity.data.two ? 'narwhal-two' : 'narwhal'), state: 'swim' }),
    release(entity, world) {
      // One of the pod goes back to following its leader.
      entity.data.air = Math.max(entity.data.air ?? 0, 5)
      world.setState(entity, 'swim')
    },
    speed: 5.4,
    steer: steerSwimmer,
  },
  rest(entity, world) {
    entity.tilt = 0
    entity.y = clamp(entity.y, seaTop(entity, world), seaBottom(entity, world))
    world.setState(entity, 'swim')
  },
  size: [7.4, 8.2],
  state: 'swim',
  strongVs: ['fish', 'polar-bear'],
  tags: ['whale', 'swimmer', 'mammal'],
  weakTo: ['greenland-shark'],
  tick(entity, world, dt) {
    const unit = world.unit
    const leader = entity.data.member ? world.byId(entity.targetId) : null

    tickFx(entity, dt)

    if (entity.state === 'fence') {
      tickFence(entity, world, dt)
      return
    }

    // The pod breathes together, all at the same little hole.
    if (leader && leader.state === 'to-air' && entity.state === 'swim') {
      entity.data.air = 0
    }

    const options = entity.data.two ? narwhalBreaths.two : narwhalBreaths.one

    if (entity.state === 'to-air' && leader && entity.t < 0.05 && leader.data.spotX !== undefined) {
      const span = lead(world)

      entity.data.spotHole = leader.data.spotHole ?? 0
      // In the lead there is room to spread out; at a hole they all cram in together.
      entity.data.spotX = entity.data.spotHole
        ? leader.data.spotX
        : clamp(
            leader.data.spotX +
              ((entity.data.slot ?? 1) % 2 ? -1 : 1) * unit * 1.6 * (entity.data.slot ?? 1),
            span.left + unit * 0.6,
            span.right - unit * 0.6,
          )
    }

    if (breathe(entity, world, dt, options)) {
      // Crowded in the hole: each one shoved a little to the side.
      if (entity.state === 'breathe' && entity.data.spotHole) {
        const slot = entity.data.slot ?? 0
        entity.x += (slot === 1 ? -1 : slot === 2 ? 1 : 0) * unit * 0.55
        entity.tilt = -80 + (slot === 1 ? -8 : slot === 2 ? 8 : 0)
      }
      return
    }

    // Two males meet and cross tusks.
    if (!entity.data.member && (entity.data.fenceAt ?? 0) < world.time && chance(1 / 18, dt)) {
      const rival = world.nearest(
        entity,
        (other) => isNarwhal(other) && other.state === 'swim',
        unit * 14,
      )

      if (rival) {
        entity.data.fenceAt = world.time + 20
        entity.targetId = null
        entity.data.rival = rival.id
        rival.data.rival = entity.id
        world.setState(entity, 'fence')
        world.setState(rival, 'fence')
        return
      }
    }

    // Threads its tusk through a beluga's bubble ring.
    const ring = world.nearest(
      entity,
      (other) => other.species === 'ring' && other.state === 'rise',
      unit * 5,
    )

    if (ring) {
      steer(
        entity,
        ring.x - entity.facing * world.widthOf(entity) * 0.42,
        ring.y,
        unit * 3.6,
        dt,
        3,
      )
      entity.x += entity.vx * dt
      entity.y += entity.vy * dt

      if (
        Math.abs(ring.x - (entity.x + entity.facing * world.widthOf(entity) * 0.4)) < unit * 0.8 &&
        Math.abs(ring.y - entity.y) < unit
      ) {
        ring.targetId = entity.id
        world.setState(ring, 'caught')
      }
    } else if (leader) {
      const slot = entity.data.slot ?? 1
      steer(
        entity,
        leader.x - leader.facing * unit * (4.5 * slot),
        leader.y + (slot % 2 ? 1.6 : -1.6) * unit,
        unit * 3.2,
        dt,
        2,
      )
      entity.x += entity.vx * dt
      entity.y += entity.vy * dt
    } else {
      const cod = world.nearest(entity, isCod, unit * 7)

      if (cod) {
        const gap = steer(
          entity,
          cod.x - entity.facing * world.widthOf(entity) * 0.2,
          cod.y,
          unit * 3.8,
          dt,
          2.4,
        )

        entity.x += entity.vx * dt
        entity.y += entity.vy * dt

        if (gap < world.widthOf(entity) * 0.3) {
          eatCod(entity, cod, world)
        }
      } else {
        cruise(entity, world, dt, unit * 2.2)
      }
    }

    // Everything gives the shark a wide berth.
    const shark = world.nearest(entity, isShark, unit * 9)

    if (shark) {
      entity.vy += (entity.y < shark.y ? -1 : 1) * unit * 4 * dt
    }

    faceTravel(entity)
    swimTilt(entity, 16)
    keepInSea(entity, world)
  },
}

function tickFence(entity: EcoEntity, world: EcoWorld, dt: number) {
  const unit = world.unit
  const rival = world.byId(entity.data.rival ?? null)

  if (!rival || rival.state !== 'fence' || entity.t > 5) {
    world.setState(entity, 'swim')
    entity.tilt = 0

    if (entity.data.member) {
      // Back to its pod.
    }
    return
  }

  // Face to face, tusks crossed, tilting this way and that: clack, clack.
  const mid = (entity.x + rival.x) / 2
  const side = entity.id < rival.id ? -1 : 1
  const length = world.widthOf(entity)

  entity.facing = side < 0 ? 1 : -1
  steer(entity, mid + side * length * 0.42, rival.y, unit * 2.6, dt, 3)
  entity.x += entity.vx * dt
  entity.y += (rival.y - entity.y) * Math.min(1, dt * 2)
  entity.tilt = Math.sin(entity.t * 5 + side) * 12

  if (Math.sin(entity.t * 5) > 0.97 && entity.fx !== 'clack') {
    setFx(entity, 'clack', 0.25)
  }

  // The one with two tusks always wins.
  if (entity.t > 4 && side < 0) {
    const winner = rival.data.two
      ? rival
      : entity.data.two
        ? entity
        : Math.random() < 0.5
          ? entity
          : rival
    const loser = winner === entity ? rival : entity

    setFx(winner, 'smug', 1.6)
    world.setState(loser, 'swim')
    loser.vx = (loser.x >= winner.x ? 1 : -1) * unit * 5
    world.setState(winner, 'swim')
  }

  keepInSea(entity, world)
}

// ---------------------------------------------------------------------------------------
// Beluga
// ---------------------------------------------------------------------------------------

const belugaArt = {
  blow: art('beluga-blow'),
  sing: art('beluga-sing'),
  swim: art('beluga'),
}

const belugaBreath: BreathOptions = {
  out: (_entity, world) => world.unit * 1.2,
  pose: belugaArt.sing,
  speed: 3,
  swim: belugaArt.swim,
  wary: 0.3,
}

const beluga: EcoSpecies = {
  anchor: 'center',
  asset: belugaArt.swim,
  init(entity, world) {
    tapped(entity, world)
    entity.data.airMax = between(28, 36)
    entity.data.air = between(10, 22)
    entity.data.playIn = between(2, 5)
    entity.y = between(seaTop(entity, world), seaBottom(entity, world))
  },
  layer: 'front',
  play: {
    release(entity, world) {
      entity.targetId = null
      entity.data.air = Math.max(entity.data.air ?? 0, 5)
      entity.data.blown = 0
      world.setState(entity, 'swim')
    },
    speed: 5.4,
    steer: steerSwimmer,
  },
  rest(entity, world) {
    entity.tilt = 0
    entity.y = clamp(entity.y, seaTop(entity, world), seaBottom(entity, world))
    world.setAsset(entity, belugaArt.swim)
    world.setState(entity, 'swim')
  },
  size: [6, 6.6],
  state: 'swim',
  strongVs: ['fish'],
  tags: ['whale', 'swimmer', 'mammal'],
  weakTo: ['polar-bear'],
  tick(entity, world, dt) {
    const unit = world.unit

    tickFx(entity, dt)

    if (breathe(entity, world, dt, belugaBreath)) {
      return
    }

    switch (entity.state) {
      case 'sing': {
        world.setAsset(entity, belugaArt.sing)
        entity.vx *= 0.95
        entity.vy *= 0.95
        entity.x += entity.vx * dt
        entity.y += entity.vy * dt

        if (entity.t > 1.4) {
          world.setState(entity, 'swim')
        }
        return
      }

      case 'blow': {
        world.setAsset(entity, belugaArt.blow)
        entity.vx *= 0.9
        entity.vy *= 0.9
        entity.tilt += (-18 - entity.tilt) * Math.min(1, dt * 4)

        if (entity.t > 0.5 && !entity.data.blown) {
          entity.data.blown = 1
          const length = world.widthOf(entity)
          effect(world, 'ring', entity.x + entity.facing * length * 0.5, entity.y - unit * 0.9, 2.4)
        }

        if (entity.t > 1.1) {
          entity.data.blown = 0
          world.setState(entity, 'swim')
        }
        return
      }

      case 'nudge': {
        // Pushing something about with its melon, for fun.
        world.setAsset(entity, belugaArt.swim)
        const toy = world.byId(entity.targetId)

        if (!toy || entity.t > 6) {
          entity.targetId = null
          world.setState(entity, 'swim')
          return
        }

        const gap = steer(
          entity,
          toy.x - entity.facing * world.widthOf(entity) * 0.5,
          toy.y + unit * 0.4,
          unit * 3.6,
          dt,
          3,
        )

        entity.x += entity.vx * dt
        entity.y += entity.vy * dt
        faceTravel(entity)
        swimTilt(entity)

        if (gap < unit * 1) {
          toy.vx += entity.facing * unit * 5
          toy.vy -= unit * 3
          setFx(toy, 'nudged', 0.8)

          if (isBear(toy) || isPenguin(toy)) {
            setFx(toy, 'startle', 1)
          }

          entity.targetId = null
          world.setState(entity, 'sing')
          setFx(entity, 'giggle', 1)
        }
        return
      }
    }

    world.setAsset(entity, belugaArt.swim)

    if (expired(entity, 'playIn', dt)) {
      entity.data.playIn = between(4, 8)
      const toy = world.nearest(
        entity,
        (other) =>
          (isPenguin(other) && other.state === 'swim') ||
          (isBear(other) && other.state === 'swim') ||
          isPup(other) ||
          other.species === 'shell' ||
          (isSeal(other) && other.state === 'swim'),
        unit * 14,
      )

      if (toy && Math.random() < 0.6) {
        entity.targetId = toy.id
        world.setState(entity, 'nudge')
        return
      }

      if (Math.random() < 0.5) {
        world.setState(entity, 'blow')
        return
      }

      world.setState(entity, 'sing')
      effect(
        world,
        'note',
        entity.x + entity.facing * world.widthOf(entity) * 0.4,
        entity.y - unit * 1.6,
        1.4,
      )

      // Belugas answer each other.
      for (const other of world.entities) {
        if (
          isBeluga(other) &&
          other !== entity &&
          other.state === 'swim' &&
          Math.abs(other.x - entity.x) < unit * 30
        ) {
          other.data.playIn = Math.min(other.data.playIn ?? 9, between(0.6, 1.2))
        }
      }
      return
    }

    const shark = world.nearest(entity, isShark, unit * 10)

    if (shark) {
      steer(
        entity,
        entity.x + (entity.x - shark.x),
        entity.y + (entity.y - shark.y),
        unit * 3.6,
        dt,
        2,
      )
      entity.x += entity.vx * dt
      entity.y += entity.vy * dt
      entity.data.playIn = 4
    } else {
      // Belugas keep company.
      const friend = world.nearest(
        entity,
        (other) => isBeluga(other) && other.state === 'swim',
        unit * 30,
      )

      if (friend && Math.abs(friend.x - entity.x) > unit * 8) {
        steer(
          entity,
          friend.x - friend.facing * unit * 5,
          friend.y + unit * 1.4,
          unit * 2.6,
          dt,
          1.4,
        )
        entity.x += entity.vx * dt
        entity.y += entity.vy * dt
      } else {
        cruise(entity, world, dt, unit * 2)
      }
    }

    faceTravel(entity)
    swimTilt(entity, 16)
    keepInSea(entity, world)
  },
}

/** A bubble ring: rises, wobbling, and pops out of a hole as a smoke ring if it finds one. */
const ring: EcoSpecies = {
  anchor: 'center',
  asset: art('ring'),
  countAs: null,
  layer: 'front',
  size: [2.2, 2.6],
  state: 'rise',
  tags: [],
  tick(entity, world, dt) {
    const unit = world.unit

    if (entity.state === 'caught') {
      // Hooked on a narwhal's tusk, carried along like a prize.
      const narw = world.byId(entity.targetId)

      if (!narw || entity.t > 3) {
        world.kill(entity)
        return
      }

      const angle = (narw.tilt * Math.PI) / 180
      const reach = world.widthOf(narw) * 0.38

      entity.x = narw.x + Math.cos(angle) * reach * narw.facing
      entity.y = narw.y + Math.sin(angle) * reach
      return
    }

    entity.y -= unit * 1.1 * dt
    entity.x += Math.sin(entity.t * 2) * unit * 0.3 * dt
    entity.size = Math.min(3.6, entity.size + dt * 0.3)

    if (entity.y < iceBottom(world) + unit * 0.4) {
      const opening = inLead(world, entity.x) || world.nearest(entity, isHole, unit * 1.4)

      if (opening) {
        effect(world, 'puff', entity.x, waterLine(world) - unit * 1.2, 2)
      }

      world.remove(entity)
    }
  },
}

// ---------------------------------------------------------------------------------------
// Arctic fox
// ---------------------------------------------------------------------------------------

const foxArt = {
  carry: art('fox-carry'),
  dig: art('fox-dig'),
  pounce: art('fox-pounce'),
  sit: art('fox-sit'),
  sneak: art('fox-sneak'),
  trot: art('fox'),
  yelp: art('fox-yelp'),
}

const arcticFox: EcoSpecies = {
  anchor: 'bottom',
  asset: foxArt.trot,
  init(entity, world) {
    tapped(entity, world)
    setLane(entity, world, -0.55, 0.05)
    entity.y = iceLine(entity, world)

    if (inLead(world, entity.x, world.unit * 2)) {
      entity.x = lead(world).left - world.unit * 4
    }
  },
  layer: 'front',
  play: {
    look: (entity, world, moving) =>
      entity.data.leapAt
        ? { asset: foxArt.pounce, state: 'trot' }
        : { asset: moving ? foxArt.trot : foxArt.sit, state: moving ? 'trot' : 'sit' },
    release(entity, world) {
      entity.targetId = null
      entity.data.sitFor = 1
      world.setAsset(entity, foxArt.sit)
      world.setState(entity, 'sit')
    },
    speed: 5,
    steer: steerOnIce,
    take(entity) {
      entity.data.leapAt = 0
      entity.data.vlift = 0
    },
  },
  rest(entity, world) {
    entity.lift = 0
    entity.y = iceLine(entity, world)
    world.setAsset(entity, foxArt.sit)
    world.setState(entity, 'sit')
  },
  size: [3.2, 3.5],
  state: 'trot',
  strongVs: ['seal'],
  tags: ['fox', 'scavenger', 'predator', 'mammal'],
  weakTo: ['polar-bear'],
  tick(entity, world, dt) {
    const unit = world.unit

    tickFx(entity, dt)
    entity.y = iceLine(entity, world)
    keepOffLead(entity, world)

    if (entity.state !== 'yelp' && entity.state !== 'pounce') {
      land(entity, world, dt)
    }

    // A bear too close is a bear too close.
    if (!['yelp', 'pounce', 'carry'].includes(entity.state)) {
      const bear = world.nearest(
        entity,
        (other) => isBear(other) && other.state !== 'swim',
        unit * 3.2,
      )

      if (bear && bear.state !== 'eat') {
        entity.targetId = bear.id
        entity.data.vlift = unit * 8
        world.setState(entity, 'yelp')
        return
      }
    }

    switch (entity.state) {
      case 'yelp': {
        world.setAsset(entity, foxArt.yelp)
        const from = world.byId(entity.targetId)
        const away = from ? (entity.x >= from.x ? 1 : -1) : -entity.facing

        entity.x = clamp(entity.x + away * unit * 4 * dt, unit * 2, world.width - unit * 2)

        if (hopArc(entity, world, dt) || entity.t > 1.2) {
          entity.lift = 0
          entity.facing = -away as 1 | -1
          world.setState(entity, 'sit')
          entity.data.sitFor = between(1.5, 3)
        }
        return
      }

      case 'pounce': {
        world.setAsset(entity, foxArt.pounce)
        const toward = entity.data.pounceX ?? entity.x
        entity.x += (toward - entity.x) * Math.min(1, dt * 3)

        if (hopArc(entity, world, dt)) {
          entity.lift = 0
          const lair = world.nearest(
            entity,
            (other) => isLair(other) && other.state === 'closed',
            unit * 2,
          )

          if (lair) {
            breakLair(lair, world)
          }

          effect(world, 'puff', entity.x + entity.facing * unit, iceTop(world) - unit * 0.6, 2)
          // A snoot full of snow, and nothing else.
          world.setState(entity, 'sit')
          setFx(entity, 'sneeze', 1.2)
          entity.data.sitFor = 2
        }
        return
      }

      case 'listen': {
        // Head cocked at the lair: there is something in there.
        world.setAsset(entity, foxArt.sit)
        const lair = world.byId(entity.targetId)

        if (!lair || lair.state !== 'closed') {
          world.setState(entity, 'trot')
          return
        }

        entity.facing = lair.x >= entity.x ? 1 : -1

        if (entity.t > 2) {
          entity.data.pounceX = lair.x
          entity.data.vlift = unit * 10
          world.setState(entity, 'pounce')
        }
        return
      }

      case 'sneak': {
        // Creeping in on the bear's meal.
        world.setAsset(entity, foxArt.sneak)
        const meal = world.byId(entity.targetId)

        if (
          !meal ||
          !isCarcass(meal) ||
          meal.data.picked ||
          (meal.state !== 'fresh' && meal.state !== 'bones')
        ) {
          world.setState(entity, 'trot')
          return
        }

        const eater = world.nearest(
          meal,
          (other) => isBear(other) && other.state === 'eat',
          unit * 6,
        )
        const spot = meal.x + (entity.x >= meal.x ? 1 : -1) * unit * (eater ? 2 : 1)

        if (stride(entity, world, spot, unit * (eater ? 0.9 : 2.4), dt) < unit * 0.5 && !eater) {
          // Grabbed a scrap.
          meal.data.left = (meal.data.left ?? 0) - 1
          meal.data.picked = 1
          entity.data.scraps = 1
          entity.data.cacheX = clamp(
            entity.x + (entity.x >= meal.x ? 1 : -1) * unit * between(8, 14),
            unit * 3,
            world.width - unit * 3,
          )

          if (inLead(world, entity.data.cacheX, unit * 2)) {
            entity.data.cacheX = clamp(
              meal.x - (entity.x >= meal.x ? 1 : -1) * unit * 10,
              unit * 3,
              world.width - unit * 3,
            )
          }

          world.setState(entity, 'carry')
        }
        return
      }

      case 'carry': {
        world.setAsset(entity, foxArt.carry)

        if (stride(entity, world, entity.data.cacheX ?? entity.x, unit * 5, dt) < unit * 0.4) {
          world.setState(entity, 'dig')
        }
        return
      }

      case 'dig': {
        // Digs, drops the scrap in, pats the snow down over it.
        world.setAsset(entity, foxArt.dig)

        if (entity.t > 2.2) {
          const cache = world.spawn('cache', {
            facing: entity.facing,
            x: entity.x + entity.facing * unit * 1.2,
          })

          if (cache) {
            cache.data.lane = entity.data.lane ?? 0
            cache.data.owner = entity.id
          }

          entity.data.scraps = 0
          world.setState(entity, 'sit')
          entity.data.sitFor = 2
          setFx(entity, 'proud', 1.2)
        }
        return
      }

      case 'sit': {
        world.setAsset(entity, foxArt.sit)

        if (expired(entity, 'sitFor', dt)) {
          world.setState(entity, 'trot')
        }
        return
      }

      case 'stalk': {
        // Creeping up on a puffin standing on the ice.
        world.setAsset(entity, foxArt.sneak)
        const bird = world.byId(entity.targetId)

        if (!bird || bird.state !== 'stand') {
          world.setState(entity, 'trot')
          return
        }

        if (
          stride(entity, world, bird.x - (bird.x >= entity.x ? 1 : -1) * unit * 2, unit * 1.2, dt) <
          unit * 0.4
        ) {
          entity.data.pounceX = bird.x
          entity.data.vlift = unit * 9
          world.setState(entity, 'pounce')
          takeOff(bird, world)
        }
        return
      }

      default: {
        // Trotting: shadows the bear at a careful distance, for her leftovers.
        world.setAsset(entity, foxArt.trot)

        const meal = world.nearest(
          entity,
          (other) =>
            isCarcass(other) &&
            (other.state === 'fresh' || other.state === 'bones') &&
            !other.data.picked,
          unit * 16,
        )

        if (meal) {
          entity.targetId = meal.id
          world.setState(entity, 'sneak')
          return
        }

        const lair = world.nearest(
          entity,
          (other) => isLair(other) && other.state === 'closed',
          unit * 4,
        )

        if (lair && (entity.data.lairAt ?? 0) < world.time) {
          entity.data.lairAt = world.time + 20
          entity.targetId = lair.id
          world.setState(entity, 'listen')
          return
        }

        const puffin = world.nearest(
          entity,
          (other) => isPuffin(other) && other.state === 'stand' && !other.data.onBear,
          unit * 9,
        )

        if (puffin && (entity.data.stalkAt ?? 0) < world.time) {
          entity.data.stalkAt = world.time + 15
          entity.targetId = puffin.id
          world.setState(entity, 'stalk')
          return
        }

        const bear = world.nearest(entity, (other) => isBear(other) && !!alive(other), unit * 40)

        if (bear && bear.state !== 'swim') {
          const keep = unit * between(5.5, 6.5)
          const side = entity.x >= bear.x ? 1 : -1
          const spot = clamp(bear.x + side * keep, unit * 2, world.width - unit * 2)

          if (inLead(world, spot, unit * 1.5)) {
            world.setAsset(entity, foxArt.sit)
            entity.facing = bear.x >= entity.x ? 1 : -1
            return
          }

          if (stride(entity, world, spot, unit * 3.2, dt) < unit * 0.6) {
            world.setAsset(entity, foxArt.sit)
            entity.facing = bear.x >= entity.x ? 1 : -1
          }
          return
        }

        // Nothing to follow: trots about, turning at the lead's edge.
        const span = lead(world)
        const next = entity.x + entity.facing * unit * 3.4 * dt

        if (inLead(world, next, unit * 1.4) || next < unit * 2 || next > world.width - unit * 2) {
          entity.facing = (
            entity.x < span.left ? -1 : entity.x > span.right ? 1 : -entity.facing
          ) as 1 | -1

          if (next < unit * 2) entity.facing = 1
          if (next > world.width - unit * 2) entity.facing = -1
        } else {
          entity.x = next
        }

        if (chance(1 / 9, dt)) {
          world.setState(entity, 'sit')
          entity.data.sitFor = between(1.5, 3)
        }
      }
    }
  },
}

const cache: EcoSpecies = {
  anchor: 'bottom',
  asset: art('cache'),
  countAs: null,
  init(entity, world) {
    entity.y = iceLine(entity, world)
  },
  layer: 'front',
  size: [1.6, 1.6],
  state: 'idle',
  tags: ['snow'],
  tick(entity, world) {
    entity.y = iceLine(entity, world)

    if (entity.t > 60) {
      world.kill(entity)
    }
  },
}

// ---------------------------------------------------------------------------------------
// Puffin
// ---------------------------------------------------------------------------------------

const puffinArt = {
  fish: art('puffin-fish'),
  fly: art('puffin'),
  stand: art('puffin-stand'),
  swim: art('puffin-swim'),
}

function takeOff(bird: EcoEntity, world: EcoWorld) {
  bird.data.onBear = 0
  bird.vy = -world.unit * 6
  bird.vx = bird.facing * world.unit * 4
  world.setState(bird, 'fly')
}

const puffin: EcoSpecies = {
  anchor: 'center',
  asset: puffinArt.fly,
  init(entity, world) {
    tapped(entity, world)
    entity.y = between(world.skyTop + world.unit * 2, iceTop(world) - world.unit * 4)
    entity.data.diveIn = between(2, 5)

    // Every third puffin is followed in by someone who thinks it has found its family.
    if (entity.user) {
      const scene = sceneOf(world)

      scene.puffins += 1

      if (scene.puffins % 3 === 0) {
        bringPenguin(world)
      }
    }
  },
  layer: 'front',
  play: {
    look(entity, world, moving) {
      if (entity.data.playWet) {
        return { asset: puffinArt.swim, state: 'swim' }
      }

      const landed =
        !moving &&
        !inLead(world, entity.x) &&
        entity.y > standingY(entity, world) - world.unit * 0.3

      return landed
        ? { asset: puffinArt.stand, state: 'stand' }
        : { asset: puffinArt.fly, state: 'fly' }
    },
    release(entity, world) {
      entity.targetId = null
      entity.data.air = Math.max(entity.data.air ?? 0, 5)
      entity.data.diveIn = between(3, 6)
      entity.data.landX = entity.x
      entity.data.onBear = 0
      entity.data.standFor = 2

      if (entity.state === 'fly' && entity.y > iceTop(world) - world.unit * 3) {
        // Too low to be flying about: it comes down for a moment, or shoots up from the lead.
        if (inLead(world, entity.x)) {
          entity.data.landX = lead(world).left - world.unit * 3
        }

        world.setState(entity, 'land')
      }
    },
    speed: 7,
    steer: steerPuffin,
    take(entity, world) {
      entity.data.onBear = 0
      entity.data.playWet = entity.y > waterLine(world) ? 1 : 0
    },
  },
  rest(entity, world) {
    entity.tilt = 0
    entity.y = clamp(entity.y, world.skyTop + world.unit, iceTop(world) - world.unit * 3)
    world.setState(entity, 'fly')
  },
  size: [1.9, 2.1],
  state: 'fly',
  strongVs: ['fish'],
  tags: ['bird', 'flyer', 'swimmer'],
  weakTo: ['arctic-fox'],
  tick(entity, world, dt) {
    const unit = world.unit
    const span = lead(world)

    tickFx(entity, dt)

    switch (entity.state) {
      case 'fly': {
        world.setAsset(entity, puffinArt.fly)

        // Little wings, flapping like mad.
        const top = world.skyTop + unit * 2
        const bottom = iceTop(world) - unit * 3
        cruise(entity, world, dt, unit * 4.4, top, bottom)
        faceTravel(entity)
        entity.tilt = clamp(entity.vy * 0.6, -18, 18)
        entity.x = clamp(entity.x, unit, world.width - unit)
        entity.y = clamp(entity.y, top, bottom)

        if (expired(entity, 'diveIn', dt)) {
          entity.data.diveIn = between(6, 10)

          // With fish already, it lands to show them off (on the waiting bear, if there is one).
          if ((entity.data.fish ?? 0) >= 2 || Math.random() < 0.25) {
            const bear = world.nearest(entity, (other) => isBear(other) && other.state === 'wait')
            entity.data.landX = bear
              ? bear.x - bear.facing * world.widthOf(bear) * 0.18
              : clamp(entity.x + between(-8, 8) * unit, unit * 3, world.width - unit * 3)
            entity.data.onBear = bear ? bear.id : 0

            if (!bear && inLead(world, entity.data.landX, unit * 2)) {
              entity.data.landX = span.left - unit * 3
            }

            world.setState(entity, 'land')
          } else {
            entity.data.diveX = between(span.left + unit, span.right - unit)
            world.setState(entity, 'plunge')
          }
        }
        return
      }

      case 'plunge': {
        // Folds its wings and drops into the lead.
        world.setAsset(entity, puffinArt.swim)
        const x = entity.data.diveX ?? entity.x
        steer(entity, x, waterLine(world) + unit, unit * 9, dt, 4)
        entity.x += entity.vx * dt
        entity.y += entity.vy * dt
        faceTravel(entity)
        entity.tilt = 60

        if (entity.y > waterLine(world)) {
          splash(world, entity.x, 1.8)
          world.setState(entity, 'swim')
          entity.data.air = between(9, 13)
        }
        return
      }

      case 'swim': {
        // Flying under water after cod.
        world.setAsset(entity, puffinArt.swim)
        entity.data.air = (entity.data.air ?? 10) - dt
        const cod = (entity.data.fish ?? 0) < 3 ? world.nearest(entity, isCod, unit * 12) : null

        if (cod && (entity.data.air ?? 0) > 0) {
          const gap = steer(entity, cod.x, cod.y, unit * 5.4, dt, 4)
          entity.x += entity.vx * dt
          entity.y += entity.vy * dt

          if (gap < unit * 0.8) {
            world.remove(cod)
            entity.data.fish = (entity.data.fish ?? 0) + 1
            setFx(entity, 'gulp', 0.4)
          }
        } else if ((entity.data.air ?? 0) > 0 && (entity.data.fish ?? 0) < 1) {
          cruise(entity, world, dt, unit * 3.6)
        } else {
          // Back up to the lead and out.
          const x = clamp(entity.x, span.left + unit * 0.6, span.right - unit * 0.6)
          steer(entity, x, waterLine(world) - unit, unit * 5, dt, 4)
          entity.x += entity.vx * dt
          entity.y += entity.vy * dt

          if (entity.y < waterLine(world) + unit * 0.3 && inLead(world, entity.x)) {
            splash(world, entity.x, 1.6)
            takeOff(entity, world)
            entity.data.diveIn = between(1, 2)
            return
          }
        }

        faceTravel(entity)
        swimTilt(entity, 30)
        keepInSea(entity, world)
        return
      }

      case 'land': {
        world.setAsset(entity, puffinArt.fly)
        const bear = entity.data.onBear ? world.byId(entity.data.onBear) : null
        const x = bear
          ? bear.x - bear.facing * world.widthOf(bear) * 0.2
          : (entity.data.landX ?? entity.x)
        const y = bear
          ? bear.y - world.heightOf(bear) * 0.47 - world.heightOf(entity) * 0.42
          : iceTop(world) - world.heightOf(entity) * 0.5 + unit * 0.1
        const gap = steer(entity, x, y, unit * 4.4, dt, 3)

        entity.x += entity.vx * dt
        entity.y += entity.vy * dt
        faceTravel(entity)

        if (gap < unit * 0.4 || entity.t > 6) {
          world.setState(entity, 'stand')
          entity.data.standFor = between(5, 9)
          entity.tilt = 0
        }
        return
      }

      case 'stand': {
        world.setAsset(entity, (entity.data.fish ?? 0) > 0 ? puffinArt.fish : puffinArt.stand)
        const bear = entity.data.onBear ? world.byId(entity.data.onBear) : null

        if (entity.data.onBear && (!bear || bear.state !== 'wait')) {
          // The bear moved: off it goes.
          takeOff(entity, world)
          return
        }

        if (bear) {
          entity.x = bear.x - bear.facing * world.widthOf(bear) * 0.2
          entity.y = bear.y - world.heightOf(bear) * 0.47 - world.heightOf(entity) * 0.42
        } else {
          entity.y = iceTop(world) - world.heightOf(entity) * 0.5 + unit * 0.1
        }

        entity.vx = 0
        entity.vy = 0

        if (expired(entity, 'standFor', dt)) {
          entity.data.fish = 0
          takeOff(entity, world)
        }
        return
      }

      default:
        world.setState(entity, 'fly')
    }
  },
}

// ---------------------------------------------------------------------------------------
// Arctic cod
// ---------------------------------------------------------------------------------------

const codCap = 26

const cod: EcoSpecies = {
  anchor: 'center',
  asset: art('cod'),
  init(entity, world) {
    // Cod hang about under the ice, sheltering in the keels of the ridges.
    entity.y = iceBottom(world) + between(1, 6) * world.unit

    // A tile (or the opening picture) brings a whole little school.
    if (entity.user || entity.data.school) {
      tapped(entity, world)

      for (let index = 0; index < 4 && world.count(isCod) < codCap; index += 1) {
        const mate = world.spawn('cod', {
          countAs: 'cod',
          facing: entity.facing,
          x: entity.x + between(-2.4, 2.4) * world.unit,
          y: entity.y + between(-1.4, 1.4) * world.unit,
        })

        if (mate) {
          mate.targetId = entity.id
        }
      }
    }
  },
  layer: 'front',
  play: {
    // Back to the school it came with.
    release: (entity, world) => world.setState(entity, 'school'),
    speed: 6,
    steer: steerSwimmer,
  },
  rest(entity) {
    entity.tilt = 0
  },
  size: [1.4, 1.7],
  state: 'school',
  tags: ['fish', 'swimmer', 'prey'],
  weakTo: ['seal', 'narwhal', 'beluga', 'puffin', 'penguin'],
  tick(entity, world, dt) {
    const unit = world.unit

    const threat = world.nearest(
      entity,
      (other) =>
        (isSeal(other) ||
          isNarwhal(other) ||
          isBeluga(other) ||
          isPuffin(other) ||
          isPenguin(other) ||
          isShark(other)) &&
        other.y > iceBottom(world),
      unit * 4.5,
    )

    if (threat) {
      world.setState(entity, 'flee')
      const dx = entity.x - threat.x
      const dy = entity.y - threat.y
      const gap = Math.hypot(dx, dy) || 1

      steer(
        entity,
        entity.x + (dx / gap) * unit * 6,
        entity.y + (dy / gap) * unit * 3,
        unit * 6,
        dt,
        6,
      )
    } else {
      world.setState(entity, 'school')

      // Stays with the school: drift toward the nearest few, a lazy wander.
      const leader = world.byId(entity.targetId) ?? world.nearest(entity, isCod, unit * 10)

      if (
        leader &&
        leader !== entity &&
        Math.hypot(leader.x - entity.x, leader.y - entity.y) > unit * 1.6
      ) {
        steer(
          entity,
          leader.x - leader.facing * unit,
          leader.y + Math.sin(entity.id) * unit,
          unit * 2.6,
          dt,
          2,
        )
      } else {
        cruise(
          entity,
          world,
          dt,
          unit * 1.6,
          iceBottom(world) + unit * 0.8,
          iceBottom(world) + unit * 8,
        )
        return finishCod(entity, world)
      }
    }

    entity.x += entity.vx * dt
    entity.y += entity.vy * dt
    finishCod(entity, world)
  },
}

function finishCod(entity: EcoEntity, world: EcoWorld) {
  faceTravel(entity, 2)
  swimTilt(entity, 25)
  keepInSea(entity, world)
}

// ---------------------------------------------------------------------------------------
// Greenland shark
// ---------------------------------------------------------------------------------------

const sharkArt = {
  full: art('shark-full'),
  gulp: art('shark-gulp'),
  swim: art('shark'),
}

const greenlandShark: EcoSpecies = {
  anchor: 'center',
  asset: sharkArt.swim,
  init(entity, world) {
    tapped(entity, world)
    // It comes in from the side, from the deep.
    const fromLeft = Math.random() < 0.5

    entity.facing = fromLeft ? 1 : -1
    entity.x = fromLeft ? -world.widthOf(entity) * 0.3 : world.width + world.widthOf(entity) * 0.3
    entity.y = seaBottom(entity, world) - world.unit * between(0, 2)
  },
  layer: 'front',
  play: { speed: 3.8, steer: steerSwimmer },
  rest(entity, world) {
    entity.tilt = 0
    entity.x = clamp(
      entity.x,
      world.widthOf(entity) * 0.5,
      world.width - world.widthOf(entity) * 0.5,
    )
    world.setState(entity, 'cruise')
  },
  size: [11, 12],
  state: 'cruise',
  strongVs: ['seal', 'carcass', 'fish'],
  tags: ['fish', 'predator', 'scavenger', 'swimmer'],
  weakTo: [],
  tick(entity, world, dt) {
    const unit = world.unit
    const length = world.widthOf(entity)

    tickFx(entity, dt)

    switch (entity.state) {
      case 'gulp': {
        world.setAsset(entity, sharkArt.gulp)
        entity.vx *= 0.9

        if (entity.t > 0.7) {
          const food = world.byId(entity.targetId)

          if (food) {
            world.remove(food)
          }

          entity.targetId = null
          // The lump goes down. Slowly.
          world.setState(entity, 'full')
          world.setAsset(entity, sharkArt.full)
        }
        return
      }

      case 'full': {
        world.setAsset(entity, sharkArt.full)
        entity.x += entity.facing * unit * 0.5 * dt

        if (entity.t > 3.4) {
          world.setState(entity, 'cruise')
        }
        return
      }
    }

    world.setAsset(entity, sharkArt.swim)

    // Anything sinking toward the floor is its dinner.
    const food = world.nearest(
      entity,
      (other) => other.species === 'carcass' && other.state === 'sink',
      unit * 40,
    )

    if (food) {
      const mouthX = entity.x + entity.facing * length * 0.42
      const gap = Math.hypot(food.x - mouthX, food.y - entity.y)

      steer(entity, food.x - entity.facing * length * 0.4, food.y, unit * 1.6, dt, 1)
      entity.x += entity.vx * dt
      entity.y += entity.vy * dt
      faceTravel(entity, 2, 0.8)

      if (gap < unit * 1.6) {
        entity.targetId = food.id
        food.data.held = 1
        world.setState(entity, 'gulp')
      }
    } else {
      // Slow, slow, along the bottom, turning at the edges.
      const top = Math.max(
        seaTop(entity, world),
        world.groundY - (world.groundY - iceBottom(world)) * 0.45,
      )

      if (entity.x < length * 0.1 && entity.facing < 0) {
        entity.facing = 1
      } else if (entity.x > world.width - length * 0.1 && entity.facing > 0) {
        entity.facing = -1
      }

      entity.vx += (entity.facing * unit * 0.9 - entity.vx) * Math.min(1, dt)
      entity.vy = Math.sin(entity.age * 0.3) * unit * 0.3
      entity.x += entity.vx * dt
      entity.y = clamp(entity.y + entity.vy * dt, top, seaBottom(entity, world))
    }

    entity.tilt = clamp(entity.vy * 0.4, -8, 8)

    // A slow lunge at a cod that strays too close. It usually misses.
    const cod = world.nearest(
      { x: entity.x + entity.facing * length * 0.45, y: entity.y },
      isCod,
      unit * 1.4,
    )

    if (cod && Math.random() < dt * 0.6) {
      world.remove(cod)
      setFx(entity, 'gulp', 0.5)
    }
  },
}

// ---------------------------------------------------------------------------------------
// The carcass: the bear's meal, bones, and what sinks for the shark
// ---------------------------------------------------------------------------------------

const carcass: EcoSpecies = {
  anchor: 'bottom',
  asset: art('carcass'),
  countAs: null,
  init(entity, world) {
    entity.data.left = 12
    entity.y = iceLine(entity, world)
  },
  layer: 'front',
  size: [3.2, 3.4],
  state: 'fresh',
  tags: ['carcass'],
  tick(entity, world, dt) {
    const unit = world.unit

    switch (entity.state) {
      case 'fresh': {
        entity.y = iceLine(entity, world)

        // Picked to the bones when nobody is eating and the fox has had its share.
        if ((entity.data.left ?? 0) <= 0 || entity.t > 50) {
          world.setState(entity, 'bones')
          world.setAsset(entity, art('bones'))
        }
        return
      }

      case 'bones': {
        entity.y = iceLine(entity, world)

        if (entity.t > 30) {
          world.kill(entity)
        }
        return
      }

      case 'shove': {
        // Shoved along the ice to the hole, and in.
        const x = entity.data.sinkX ?? entity.x

        entity.x += (x - entity.x) * Math.min(1, dt * 1.6)
        entity.y = iceLine(entity, world)

        if (Math.abs(x - entity.x) < unit * 0.3 || entity.t > 3) {
          entity.x = x
          splash(world, x, 2.4)
          world.setState(entity, 'sink')
        }
        return
      }

      case 'sink': {
        if (entity.data.held) {
          return
        }

        // Sinking slowly, turning over, down to the floor, where it lies a while.
        entity.y = Math.min(world.groundY, entity.y + unit * 1.4 * dt)
        entity.tilt = Math.min(160, entity.tilt + dt * 30)

        if (entity.t > 50) {
          world.kill(entity)
        }
        return
      }
    }
  },
}

// ---------------------------------------------------------------------------------------
// The lost penguin (a secret)
// ---------------------------------------------------------------------------------------

function bringPenguin(world: EcoWorld) {
  if (world.count(isPenguin) > 0) {
    return
  }

  const fromLeft = Math.random() < 0.5

  world.spawn('penguin', {
    facing: fromLeft ? 1 : -1,
    x: fromLeft ? world.unit * 1.2 : world.width - world.unit * 1.2,
  })
}

const penguinArt = {
  flap: art('penguin-flap'),
  map: art('penguin-map'),
  slide: art('penguin-slide'),
  swim: art('penguin-swim'),
  walk: art('penguin'),
}

const penguin: EcoSpecies = {
  anchor: 'bottom',
  asset: penguinArt.walk,
  countAs: null,
  init(entity, world) {
    setLane(entity, world, -0.3, 0.05)
    entity.y = iceLine(entity, world)
    entity.data.mapIn = between(2, 4)

    if (inLead(world, entity.x, world.unit * 2)) {
      entity.x = lead(world).left - world.unit * 2
    }
  },
  layer: 'front',
  play: {
    look(entity, world, moving) {
      if (entity.data.playWet) {
        return { asset: penguinArt.swim, state: 'swim' }
      }

      if (entity.data.leapAt) {
        return { asset: penguinArt.flap, state: 'hop' }
      }

      return moving
        ? { asset: penguinArt.walk, state: 'waddle' }
        : { asset: penguinArt.map, state: 'map' }
    },
    move: 'swim',
    release(entity, world) {
      entity.targetId = null
      entity.data.air = between(6, 10)
      entity.data.vlift = 0

      if (!entity.data.playWet) {
        world.setState(entity, 'map')
      }
    },
    speed: 6,
    steer: steerPenguin,
    take(entity) {
      entity.data.leapAt = 0
      entity.data.playWet = entity.state === 'swim' || entity.state === 'dive' ? 1 : 0
    },
  },
  rest(entity, world) {
    entity.lift = 0
    entity.y = iceLine(entity, world)
    world.setAsset(entity, penguinArt.map)
    world.setState(entity, 'map')
  },
  size: [2.1, 2.3],
  state: 'waddle',
  tags: ['penguin', 'bird', 'walker'],
  weakTo: ['polar-bear'],
  tick(entity, world, dt) {
    const unit = world.unit
    const span = lead(world)

    tickFx(entity, dt)

    // The submarine: a lift home. It swims or waddles straight to it.
    const sub = world.nearest(
      entity,
      (other) => isSub(other) && other.state === 'open',
      world.width,
    )

    if (sub && (entity.state === 'swim' || entity.state === 'dive')) {
      world.setAsset(entity, penguinArt.swim)
      const gap = steer(entity, sub.x, waterLine(world) + unit, unit * 7, dt, 5)

      entity.x += entity.vx * dt
      entity.y += entity.vy * dt
      faceTravel(entity)

      if (gap < unit * 1.6) {
        sub.data.penguin = 1
        splash(world, entity.x, 1.6)
        world.remove(entity)
      }
      return
    }

    if (sub && entity.state !== 'board') {
      world.setState(entity, 'board')
      entity.targetId = sub.id
    }

    if (entity.state === 'swim' || entity.state === 'dive') {
      // Under water a penguin is the fastest thing in the scene.
      world.setAsset(entity, penguinArt.swim)
      entity.data.air = (entity.data.air ?? 12) - dt

      if (entity.state === 'dive') {
        entity.vy = unit * 6
        entity.y += entity.vy * dt
        entity.tilt = 40

        if (entity.y > iceBottom(world) + unit * 2) {
          world.setState(entity, 'swim')
        }
        return
      }

      const cod = world.nearest(entity, isCod, unit * 10)

      if (cod && (entity.data.air ?? 0) > 0) {
        const gap = steer(entity, cod.x, cod.y, unit * 7, dt, 5)

        if (gap < unit) {
          world.remove(cod)
        }
      } else if ((entity.data.air ?? 0) > 0) {
        steer(
          entity,
          entity.x + entity.facing * unit * 6,
          iceBottom(world) + unit * between(2, 6),
          unit * 6,
          dt,
          2,
        )
      } else {
        // Out through the lead, shooting up onto the ice.
        const x = clamp(entity.x, span.left + unit, span.right - unit)
        const gap = steer(entity, x, waterLine(world), unit * 7, dt, 5)

        if (gap < unit * 0.8) {
          splash(world, x, 2)
          entity.x = entity.facing > 0 ? span.right + unit * 1.4 : span.left - unit * 1.4
          entity.y = iceLine(entity, world)
          entity.vx = 0
          entity.vy = 0
          entity.tilt = 0
          entity.data.vlift = unit * 8
          world.setState(entity, 'hop')
          return
        }
      }

      entity.x += entity.vx * dt
      entity.y += entity.vy * dt
      faceTravel(entity)
      swimTilt(entity, 30)
      keepInSea(entity, world)
      return
    }

    entity.y = iceLine(entity, world)

    switch (entity.state) {
      case 'hop': {
        world.setAsset(entity, penguinArt.flap)

        if (hopArc(entity, world, dt)) {
          world.setState(entity, 'map')
        }
        return
      }

      case 'map': {
        // It reads the map. It is upside down.
        world.setAsset(entity, penguinArt.map)
        land(entity, world, dt)

        if (entity.t > 2.4) {
          world.setState(entity, 'waddle')
          entity.data.mapIn = between(5, 9)
          entity.facing = Math.random() < 0.5 ? 1 : -1
        }
        return
      }

      case 'flap': {
        // Off go the puffins. It flaps, hops, and does not take off.
        world.setAsset(entity, penguinArt.flap)

        if (hopArc(entity, world, dt)) {
          if ((entity.data.flaps ?? 0) < 2) {
            entity.data.flaps = (entity.data.flaps ?? 0) + 1
            entity.data.vlift = world.unit * 6
          } else {
            entity.data.flaps = 0
            world.setState(entity, 'flop')
          }
        }
        return
      }

      case 'flop': {
        world.setAsset(entity, penguinArt.slide)
        land(entity, world, dt)

        if (entity.t > 1.4) {
          world.setState(entity, 'map')
        }
        return
      }

      case 'slide': {
        // Belly down, away it goes, and into the lead.
        world.setAsset(entity, penguinArt.slide)
        land(entity, world, dt)
        entity.x += entity.facing * unit * 7 * dt

        if (inLead(world, entity.x)) {
          splash(world, entity.x, 2)
          entity.data.air = between(8, 12)
          world.setState(entity, 'dive')
          return
        }

        if (entity.x < unit || entity.x > world.width - unit) {
          entity.facing = (entity.x < unit ? 1 : -1) as 1 | -1
          world.setState(entity, 'map')
        }
        return
      }

      case 'ask': {
        // Holds the map up to someone: excuse me, which way is south?
        world.setAsset(entity, penguinArt.map)
        const other = world.byId(entity.targetId)

        if (!other || entity.t > 2.6) {
          if (other && isBear(other) && other.state !== 'swim') {
            // A double take from the bear, and the penguin is off on its belly.
            world.setState(other, 'sniff')
            entity.facing = (other.x >= entity.x ? -1 : 1) as 1 | -1
            world.setState(entity, 'slide')
            return
          }

          if (other && isPuffin(other) && other.state === 'stand') {
            world.setState(entity, 'follow')
            return
          }

          world.setState(entity, 'waddle')
          return
        }

        entity.facing = other.x >= entity.x ? 1 : -1
        return
      }

      case 'follow': {
        // It has found its family. They are puffins.
        world.setAsset(entity, penguinArt.walk)
        const bird = world.nearest(entity, isPuffin, unit * 20)

        if (!bird || bird.state === 'fly' || bird.state === 'plunge') {
          entity.data.vlift = unit * 6
          world.setState(entity, 'flap')
          return
        }

        if (
          stride(
            entity,
            world,
            bird.x - (bird.x >= entity.x ? 1 : -1) * unit * 1.6,
            unit * 2.2,
            dt,
          ) <
          unit * 0.3
        ) {
          entity.facing = bird.x >= entity.x ? 1 : -1
          world.setAsset(entity, penguinArt.map)
        }
        return
      }

      case 'board': {
        world.setAsset(entity, penguinArt.walk)
        const ride = world.byId(entity.targetId)

        if (!ride || ride.state !== 'open') {
          world.setState(entity, 'waddle')
          return
        }

        if (stride(entity, world, ride.x, unit * 3, dt) < unit * 0.8) {
          ride.data.penguin = 1
          world.remove(entity)
        }
        return
      }

      default: {
        world.setAsset(entity, penguinArt.walk)
        const next = entity.x + entity.facing * unit * 1.8 * dt

        if (inLead(world, next, unit * 0.6)) {
          entity.facing = -entity.facing as 1 | -1
        } else if (next < unit || next > world.width - unit) {
          entity.facing = (next < unit ? 1 : -1) as 1 | -1
        } else {
          entity.x = next
        }

        if (expired(entity, 'mapIn', dt)) {
          entity.data.mapIn = between(5, 9)

          // Asks whoever is nearest.
          const other = world.nearest(
            entity,
            (candidate) =>
              (isBear(candidate) ||
                isFox(candidate) ||
                isPuffin(candidate) ||
                (isWalrus(candidate) && candidate.state === 'rest')) &&
              onIceLike(candidate, world),
            unit * 12,
          )

          if (other) {
            entity.targetId = other.id
            world.setState(entity, 'ask')
          } else {
            world.setState(entity, 'map')
          }
        }
      }
    }
  },
}

function onIceLike(other: EcoEntity, world: EcoWorld) {
  return other.anchor === 'bottom' ? other.y < iceBottom(world) : other.y < iceTop(world)
}

// ---------------------------------------------------------------------------------------
// The milestone: a submarine comes up through the ice for air
// ---------------------------------------------------------------------------------------

function subSpot(world: EcoWorld) {
  // It comes up through the widest stretch of ice, so there is ice to break.
  const span = lead(world)
  const leftSide = span.left
  const rightSide = world.width - span.right

  return leftSide >= rightSide ? leftSide * 0.5 : span.right + rightSide * 0.5
}

const subArt = {
  closed: art('sub'),
  open: art('sub-open'),
  penguin: art('sub-penguin'),
}

const sub: EcoSpecies = {
  anchor: 'center',
  asset: subArt.closed,
  countAs: null,
  init(entity, world) {
    entity.facing = 1
    // Smaller on a phone, so it does not fill the whole width.
    entity.size = clamp((world.width / world.unit) * 0.36, 8, 12)
    entity.y = world.groundY - world.heightOf(entity) * 0.3
    entity.data.x = entity.x
  },
  layer: 'front',
  // A machine with somebody in it, on its way up and down again.
  play: false,
  rest(entity, world) {
    entity.y = surfacedY(entity, world)
    world.setState(entity, 'surfaced')
  },
  size: [11, 12],
  state: 'rise',
  tags: ['person'],
  tick(entity, world, dt) {
    const unit = world.unit

    switch (entity.state) {
      case 'rise': {
        // A dark shape coming up out of the deep; the ice starts to tremble.
        entity.y -= unit * 3 * dt

        if (Math.random() < dt * 3) {
          world.shake(0.25 + entity.t * 0.05)
        }

        // Everything near scatters.
        for (const other of world.entities) {
          if (Math.abs(other.x - entity.x) < unit * 12 && other !== entity) {
            if (isFox(other) && other.state !== 'yelp') {
              other.targetId = entity.id
              other.data.vlift = unit * 8
              world.setState(other, 'yelp')
            } else if (isCod(other) || isSeal(other)) {
              setFx(other, 'flee', 1)
            }
          }
        }

        if (entity.y <= iceBottom(world) + world.heightOf(entity) * 0.1) {
          breakThrough(entity, world)
        }
        return
      }

      case 'surfaced': {
        entity.y = surfacedY(entity, world)
        world.setAsset(entity, subArt.closed)

        if (entity.t > 1.6) {
          world.setState(entity, 'open')
        }
        return
      }

      case 'open': {
        // The hatch opens; someone in a parka looks about and waves.
        entity.y = surfacedY(entity, world)
        world.setAsset(entity, entity.data.penguin ? subArt.penguin : subArt.open)

        if (
          entity.t > (entity.data.penguin ? 4 : 7) &&
          (!world.nearest(
            entity,
            (other) => isPenguin(other) && other.state === 'board',
            world.width,
          ) ||
            entity.t > 14)
        ) {
          world.setState(entity, 'close')
        }
        return
      }

      case 'close': {
        entity.y = surfacedY(entity, world)
        world.setAsset(entity, subArt.closed)

        if (entity.t > 1.2) {
          world.setState(entity, 'sink')
        }
        return
      }

      case 'sink': {
        entity.y += unit * 2 * dt

        if (entity.y > world.groundY + world.heightOf(entity)) {
          sceneOf(world).subComing = false
          world.resetTally(breathTally)
          world.remove(entity)
        }
        return
      }
    }
  },
}

function surfacedY(entity: EcoEntity, world: EcoWorld) {
  // The hull's waterline is 128 of the picture's 150.
  return waterLine(world) - world.heightOf(entity) * (128 / 150 - 0.5)
}

function breakThrough(entity: EcoEntity, world: EcoWorld) {
  const unit = world.unit

  world.setState(entity, 'surfaced')
  entity.y = surfacedY(entity, world)
  world.shake(1.4)

  const big = world.spawn('hole', { data: { wide: 1 }, x: entity.x })

  if (big) {
    big.data.usedAt = world.time + 20
  }

  // Slabs of ice thrown into the air.
  for (let index = 0; index < 7; index += 1) {
    const chunk = effect(
      world,
      'chunk',
      entity.x + between(-3, 3) * unit,
      iceTop(world) - unit,
      between(1.3, 2.4),
    )

    if (chunk) {
      chunk.vx = between(-7, 7) * unit
      chunk.vy = -between(8, 13) * unit
    }
  }

  splash(world, entity.x - unit * 3, 5)
  splash(world, entity.x + unit * 3, 5)

  // The bear rears in surprise; walruses grumble; everyone else bolts. Anything standing
  // where it came up is shoved aside.
  const half = world.widthOf(entity) * 0.5

  for (const other of world.entities) {
    const near = Math.abs(other.x - entity.x) < unit * 16

    if (!near || other === entity) {
      continue
    }

    if (
      other.anchor === 'bottom' &&
      other.y < iceBottom(world) &&
      Math.abs(other.x - entity.x) < half + unit
    ) {
      const side = other.x >= entity.x ? 1 : -1

      other.x = clamp(entity.x + side * (half + unit * 1.2), unit, world.width - unit)
      setFx(other, 'startle', 1)
    }

    if (isBear(other) && ['wait', 'walk', 'sniff', 'eat'].includes(other.state)) {
      world.setState(other, 'sniff')
      setFx(other, 'startle', 1.2)
    } else if (isWalrus(other) && other.state === 'rest') {
      world.setState(other, 'roar')
    } else if (isPuffin(other) && other.state === 'stand') {
      takeOff(other, world)
    }
  }
}

// ---------------------------------------------------------------------------------------
// The pole (a patience secret)
// ---------------------------------------------------------------------------------------

const pole: EcoSpecies = {
  anchor: 'bottom',
  asset: art('pole'),
  countAs: null,
  init(entity, world) {
    entity.data.lane = -world.unit * 0.5
    entity.y = iceLine(entity, world)
    entity.facing = 1
  },
  layer: 'front',
  size: [1.2, 1.2],
  state: 'drift',
  tags: ['ice'],
  tick(entity, world, dt) {
    // The ice drifts, and the pole on it: it never stays at the North Pole for long.
    const span = lead(world)

    entity.x += (entity.data.drift ?? 1) * world.unit * 0.3 * dt
    entity.y = iceLine(entity, world)

    if (inLead(world, entity.x, world.unit * 0.8)) {
      entity.x =
        (entity.data.drift ?? 1) > 0 ? span.right + world.unit * 0.9 : span.left - world.unit * 0.9
    }

    if (entity.x < -world.unit * 2 || entity.x > world.width + world.unit * 2) {
      world.remove(entity)
    }
  },
}

// ---------------------------------------------------------------------------------------
// Little effects
// ---------------------------------------------------------------------------------------

/** A short-lived picture: a breath of vapour, a splash, a note, a bubble trail. */
const fleeting = (
  asset: string,
  size: [number, number],
  seconds: number,
  drift = 0,
): EcoSpecies => ({
  anchor: 'center',
  asset,
  countAs: null,
  layer: 'front',
  size,
  state: 'idle',
  tags: [],
  tick(entity, world, dt) {
    entity.y -= drift * world.unit * dt

    if (entity.t > seconds) {
      world.remove(entity)
    }
  },
})

/** Something thrown: an ice chunk, a clam shell. Falls on an arc, lands, fades. */
const thrown = (asset: string, size: [number, number], underwater: boolean): EcoSpecies => ({
  anchor: 'center',
  asset,
  countAs: null,
  layer: 'front',
  size,
  state: 'fly',
  tags: [],
  tick(entity, world, dt) {
    if (entity.state === 'landed') {
      if (entity.t > (underwater ? 6 : 1.4)) {
        world.kill(entity)
      }
      return
    }

    const pull = underwater ? world.unit * 2 : gravity * world.unit

    entity.vy += pull * dt
    entity.vx *= underwater ? 0.98 : 1
    entity.x += entity.vx * dt
    entity.y += entity.vy * dt
    entity.tilt += entity.vx * dt * 2

    const floor = underwater
      ? world.groundY - world.unit * 0.3
      : iceTop(world) - world.heightOf(entity) * 0.3

    if (entity.vy > 0 && entity.y >= floor) {
      entity.y = floor
      world.setState(entity, 'landed')
    }

    if (entity.t > 8) {
      world.remove(entity)
    }
  },
})

/** The clam a walrus finds: pops out of the mud, and the walrus has it. */
const clamPop: EcoSpecies = {
  anchor: 'center',
  asset: art('clam'),
  countAs: null,
  layer: 'front',
  size: [1.2, 1.4],
  state: 'idle',
  tags: [],
  tick(entity, world, dt) {
    entity.y -= world.unit * 0.8 * dt

    if (entity.t > 0.6) {
      world.remove(entity)
    }
  },
}

// ---------------------------------------------------------------------------------------
// The cast
// ---------------------------------------------------------------------------------------

export const arcticSpecies: EcoSpeciesMap = {
  'arctic-fox': arcticFox,
  beluga,
  bubbles: fleeting(art('bubbles'), [1, 1.2], 1.6, 0.6),
  cache,
  carcass,
  chunk: thrown(art('ice-chunk'), [1.4, 2.2], false),
  'clam-pop': clamPop,
  cod,
  'greenland-shark': greenlandShark,
  hole,
  narwhal,
  note: fleeting(art('note'), [1.3, 1.5], 1.4, 1.4),
  penguin,
  pole,
  'polar-bear': polarBear,
  'polar-cub': polarCub,
  puff: fleeting(art('puff'), [2, 2.4], 1.4, 0.4),
  puffin,
  ring,
  seal,
  'seal-lair': sealLair,
  'seal-pup': sealPup,
  shell: thrown(art('clam-open'), [1, 1.2], true),
  splash: fleeting(art('splash'), [3, 3.6], 0.7),
  sub,
  walrus,
  'walrus-calf': walrusCalf,
}

// The opening picture, before any tap: a mother bear already still-hunting at a hole with her
// cub beside her and the fox that trails them, a seal about to come up for air somewhere she
// is not, cod under the ice, and a walrus asleep by the lead. Wide screens get a second hole.
export const arcticSeeds: readonly EcoSeed[] = [
  { options: { data: { wideX: 0.47 } }, species: 'hole', x: 0.31 },
  { options: { data: { wideOnly: 1 } }, species: 'hole', x: 0.22 },
  // The bear brings her cub and the fox that trails her.
  {
    options: { data: { cubs: 1, fox: 1, seed: 1, wideX: 0.38 }, facing: 1 },
    species: 'polar-bear',
    x: 0.12,
  },
  { options: { data: { seed: 1 } }, species: 'seal', x: 0.45 },
  { options: { data: { school: 1 } }, species: 'cod', x: 0.2 },
  { options: { data: { seed: 1 } }, species: 'walrus', x: 0.6 },
]
