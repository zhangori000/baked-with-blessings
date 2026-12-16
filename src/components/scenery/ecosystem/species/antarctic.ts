import { ecoAsset, registerViewBoxes } from '../assets'
import { backdropFrame } from '../backdropLines'
import {
  between,
  chance,
  clamp,
  faceTravel,
  flee,
  integrate,
  steer,
  swimBy,
  wander,
} from '../behaviors'
import type {
  EcoEntity,
  EcoPlay,
  EcoPlayInput,
  EcoSeed,
  EcoSpecies,
  EcoSpeciesMap,
  EcoWorld,
} from '../types'
import { antarcticTray } from './antarctic.tray'
import { isSnowedOn, meltSnowed } from './winter'

/*
 * Antarctica: the Southern Ocean at the ice edge, seen above and below the water at once.
 * `world.waterY` is the surface and `world.groundY` the sea floor. Ice floes float on the
 * surface and are platforms: penguins, seals, eggs, chicks and pups ride them (`data.floe` is
 * the floe's id and `data.off` the rider's place on its deck, in units from the middle).
 *
 * The stories, roughly in the order a visitor finds them:
 * - Penguins queue at the edge of the ice because nobody wants to go first; the one at the
 *   back pushes the front one in. If it survives, the rest follow it in.
 * - Underwater they chase single fish, catch one in the beak and swallow it head first, or
 *   carry it home to a chick. They rocket back onto the ice and skid on their bellies, and a
 *   fast one bowls the others over or shoots straight off the far side.
 * - The leopard seal waits under the edge of the ice where the penguins queue. It peeks, and
 *   the queue backs off; or it bursts out of the water at the front one.
 * - The orca pod spy-hops, lines up and charges a floe so the wave tips a seal off, then
 *   tosses it about. The seal can land on another floe and live, or shelter on a humpback.
 * - The humpback bubble-nets krill and sometimes gulps a penguin by mistake and spits it out.
 * - Skuas steal eggs; two working together get one. The colony mobs them and they can drop it.
 * - Too much weight on a floe makes it creak and crack. Cracks count toward the calving.
 * Secrets: the third icebreaker is crushed by the ice and sinks to the sea floor; every fourth
 * whale brings a lost narwhal; leave the scene alone for a while and something looks up from
 * the deep; enough cracks in the ice and the big iceberg calves.
 */

registerViewBoxes({
  'polar-bones': [96, 40],
  'polar-bubble-net': [160, 110],
  'polar-calve': [100, 100],
  'polar-calve-tall': [60, 130],
  'polar-feather': [20, 34],
  'polar-fish': [44, 22],
  'polar-horn': [60, 60],
  'polar-humpback': [280, 120],
  'polar-humpback-breach': [280, 120],
  'polar-humpback-lunge': [280, 120],
  'polar-ice-bit': [44, 30],
  'polar-ice-floe': [220, 84],
  'polar-ice-floe-creak': [220, 84],
  'polar-ice-floe-left': [124, 84],
  'polar-ice-floe-right': [124, 84],
  'polar-icebreaker': [250, 132],
  'polar-krill': [120, 84],
  'polar-leopard-seal': [200, 72],
  'polar-leopard-seal-catch': [200, 72],
  'polar-leopard-seal-lunge': [200, 72],
  'polar-leopard-seal-swallow': [200, 72],
  'polar-narwhal': [220, 72],
  'polar-orca': [190, 96],
  'polar-penguin': [88, 88],
  'polar-penguin-brood': [88, 88],
  'polar-penguin-chick': [56, 56],
  'polar-penguin-chick-beg': [56, 56],
  'polar-penguin-chick-run': [56, 56],
  'polar-penguin-egg': [32, 38],
  'polar-penguin-flail': [88, 88],
  'polar-penguin-full': [88, 88],
  'polar-penguin-gulp': [88, 88],
  'polar-penguin-huddle': [88, 88],
  'polar-penguin-leap': [88, 88],
  'polar-penguin-peer': [88, 88],
  'polar-penguin-squawk': [88, 88],
  'polar-penguin-swim': [88, 88],
  'polar-penguin-swim-fish': [88, 88],
  'polar-penguin-toboggan': [88, 88],
  'polar-penguin-waddle': [88, 88],
  'polar-question': [40, 48],
  'polar-seal': [160, 72],
  'polar-seal-pup': [80, 48],
  'polar-seal-pup-call': [80, 48],
  'polar-seal-swim': [160, 72],
  'polar-skua': [130, 70],
  'polar-skua-carry': [130, 70],
  'polar-splash': [150, 90],
  'polar-spout': [60, 70],
  'polar-squid-arm': [60, 220],
  'polar-squid-eye': [120, 80],
  'polar-wake': [180, 26],
  'polar-wave': [200, 60],
  'polar-wreck': [250, 100],
})

const art = (name: string) => ecoAsset(`polar-${name}`)

const penguinArt = {
  brood: art('penguin-brood'),
  flail: art('penguin-flail'),
  full: art('penguin-full'),
  gulp: art('penguin-gulp'),
  huddle: art('penguin-huddle'),
  leap: art('penguin-leap'),
  peer: art('penguin-peer'),
  slide: art('penguin-toboggan'),
  squawk: art('penguin-squawk'),
  stand: art('penguin'),
  swim: art('penguin-swim'),
  swimFish: art('penguin-swim-fish'),
  waddle: art('penguin-waddle'),
}

type PenguinPose = keyof typeof penguinArt

const floeArt = art('ice-floe')
const floeCreakArt = art('ice-floe-creak')
const chickArt = art('penguin-chick')
const chickBegArt = art('penguin-chick-beg')
const chickRunArt = art('penguin-chick-run')
const sealArt = art('seal')
const sealSwimArt = art('seal-swim')
const pupArt = art('seal-pup')
const pupCallArt = art('seal-pup-call')
const leopardArt = art('leopard-seal')
const leopardLungeArt = art('leopard-seal-lunge')
const leopardCatchArt = art('leopard-seal-catch')
const leopardSwallowArt = art('leopard-seal-swallow')
const humpbackArt = art('humpback')
const humpbackLungeArt = art('humpback-lunge')
const humpbackBreachArt = art('humpback-breach')
const skuaArt = art('skua')
const skuaCarryArt = art('skua-carry')

// Where things sit in the floe and ship drawings, as shares of the image height.
const floeDeck = 71 / 84 // the deck the animals stand on, measured up from the bottom edge
const floeDraft = 44 / 84 // the part of a floe below the waterline
const shipDraft = 28 / 132
const gravity = 34 // units per second squared, for everything thrown through the air

const calveAt = antarcticTray.milestone?.at ?? 12
const crackTally = antarcticTray.milestone?.tally ?? 'polar-crack'

// ---------------------------------------------------------------------------------------
// Per-visit memory: what the visitor has done, for the secrets.
// ---------------------------------------------------------------------------------------

type PolarScene = {
  calving: boolean
  fishAt?: number
  lastTap: number
  passAt: number
  seals: number
  ships: number
  squidAt: number
  whales: number
}

const scenes = new WeakMap<EcoWorld, PolarScene>()

function sceneOf(world: EcoWorld) {
  let scene = scenes.get(world)

  if (!scene) {
    scene = { calving: false, lastTap: 0, passAt: 16, seals: 0, ships: 0, squidAt: -200, whales: 0 }
    scenes.set(world, scene)
  }

  return scene
}

function tapped(entity: EcoEntity, world: EcoWorld) {
  if (entity.user) {
    sceneOf(world).lastTap = world.time
  }
}

// ---------------------------------------------------------------------------------------
// Who is who
// ---------------------------------------------------------------------------------------

const isFloe = (other: EcoEntity) => other.species === 'ice-floe' && other.state !== 'melt'
const isKrill = (other: EcoEntity) => other.species === 'krill'
const isFish = (other: EcoEntity) => other.species === 'silverfish'
const isPenguin = (other: EcoEntity) => other.species === 'penguin'
const isChick = (other: EcoEntity) => other.species === 'penguin-chick'
const isEgg = (other: EcoEntity) => other.species === 'penguin-egg'
const isSeal = (other: EcoEntity) => other.species === 'seal'
const isPup = (other: EcoEntity) => other.species === 'seal-pup'
const isLeopard = (other: EcoEntity) => other.species === 'leopard-seal'
const isOrca = (other: EcoEntity) => other.species === 'orca'
const isOrcaCalf = (other: EcoEntity) => other.species === 'orca-calf'
const isHumpback = (other: EcoEntity) => other.species === 'humpback'
const isWhaleCalf = (other: EcoEntity) => other.species === 'whale-calf'
const isSkua = (other: EcoEntity) => other.species === 'skua'
const isShip = (other: EcoEntity) => other.species === 'icebreaker' && other.state !== 'wreck'

const airStates = new Set(['dive', 'fall', 'flung', 'fly', 'leap', 'shoved'])
const inAir = (other: EcoEntity) => airStates.has(other.state)
const aboard = (other: EcoEntity) => (other.data.floe ?? 0) > 0
const penguinAtSea = (other: EcoEntity) => isPenguin(other) && !aboard(other) && !inAir(other)
const penguinOnIce = (other: EcoEntity) => isPenguin(other) && aboard(other)
const sealAtSea = (other: EcoEntity) =>
  isSeal(other) && !aboard(other) && !inAir(other) && other.state !== 'sheltered'
const isLeopardAttacking = (other: EcoEntity) =>
  isLeopard(other) && (other.state === 'lunge' || other.state === 'chase')
const isLeopardAbout = (other: EcoEntity) =>
  isLeopard(other) && other.state !== 'flee' && other.state !== 'swallow'
const isOrcaHunting = (other: EcoEntity) =>
  isOrca(other) && (other.state === 'hunt' || other.state === 'charge' || other.state === 'toss')

const degrees = (radians: number) => (radians * 180) / Math.PI

/** The body's middle, whatever the anchor. Aim at this, not at `entity.y`. */
function midY(entity: EcoEntity, world: EcoWorld) {
  return entity.anchor === 'bottom'
    ? entity.y - entity.lift - world.heightOf(entity) * 0.5
    : entity.y - entity.lift
}

/**
 * The stretch of open water between the painted icebergs, in screen pixels. The icebergs are
 * part of the backdrop, so the span comes from where the backdrop sits on this screen.
 */
function openWater(world: EcoWorld) {
  const frame = backdropFrame('antarctic', world)
  const edge = world.unit * 1.5

  if (!frame) {
    return { left: world.width * 0.16, right: world.width * 0.84 }
  }

  const left = frame.left + (frame.mobile ? 58 : 352) * frame.scale
  const right = frame.left + (frame.mobile ? 326 : 856) * frame.scale

  if (!(right - left > world.unit * 9)) {
    return { left: world.width * 0.16, right: world.width * 0.84 }
  }

  return { left: Math.max(left, edge), right: Math.min(right, world.width - edge) }
}

function spanUnits(world: EcoWorld) {
  const span = openWater(world)

  return (span.right - span.left) / Math.max(1, world.unit)
}

/** Shrinks the big animals on a narrow (phone) scene so they still have room to move. */
const roomy = (world: EcoWorld) => clamp(spanUnits(world) / 32, 0.7, 1)
const floeSizeCap = (world: EcoWorld) => clamp(spanUnits(world) * 0.34, 4.4, 11.4)

const seaTop = (world: EcoWorld) => world.waterY + world.unit * 1.4
const seaBottom = (world: EcoWorld) => world.groundY - world.unit * 1.8

function keepInSea(
  entity: EcoEntity,
  world: EcoWorld,
  top = seaTop(world),
  bottom = seaBottom(world),
  margin = world.unit * 1.5,
) {
  if (entity.x < margin) {
    entity.x = margin
    entity.vx = Math.abs(entity.vx) * 0.5
  } else if (entity.x > world.width - margin) {
    entity.x = world.width - margin
    entity.vx = -Math.abs(entity.vx) * 0.5
  }

  const floor = Math.max(top + world.unit, bottom)

  if (entity.y < top) {
    entity.y = top
    entity.vy = Math.max(entity.vy, 0)
  } else if (entity.y > floor) {
    entity.y = floor
    entity.vy = Math.min(entity.vy, 0)
  }
}

/**
 * Swims away from a hunter without getting pinned against the side of the scene: with its
 * back to the edge it doubles back instead, over or under whatever is chasing it.
 */
function evade(entity: EcoEntity, hunter: EcoEntity, world: EcoWorld, speed: number, dt: number) {
  const unit = world.unit
  const hunterY = midY(hunter, world)

  if (countDown(entity, 'dodgeFor', dt) <= 0) {
    const away = entity.x >= hunter.x ? 1 : -1
    const room = away > 0 ? world.width - entity.x : entity.x
    const cornered = room < unit * 9

    entity.data.dodge = cornered ? -away : away
    entity.data.dodgeY = cornered
      ? hunterY > (seaTop(world) + seaBottom(world)) / 2
        ? seaTop(world) + unit
        : seaBottom(world) - unit * 2
      : entity.y + (entity.y >= hunterY ? 1 : -1) * unit * 3
    entity.data.dodgeFor = cornered ? 1.8 : 0.5
  }

  steer(
    entity,
    entity.x + (entity.data.dodge ?? 1) * unit * 10,
    clamp(entity.data.dodgeY ?? entity.y, seaTop(world), seaBottom(world)),
    speed,
    dt,
    4,
  )
}

function easeTilt(entity: EcoEntity, dt: number, limit = 32, rate = 7) {
  const angle = clamp(degrees(Math.atan2(entity.vy, Math.abs(entity.vx) + 0.001)), -limit, limit)

  entity.tilt += (angle - entity.tilt) * Math.min(1, dt * rate)
}

function countDown(entity: EcoEntity, key: string, dt: number) {
  const left = Math.max(0, (entity.data[key] ?? 0) - dt)

  entity.data[key] = left

  return left
}

function splashAt(world: EcoWorld, x: number, size = 3.2) {
  if (world.count((other) => other.species === 'sea-splash') >= 12) {
    return
  }

  world.spawn('sea-splash', { countAs: null, size, x, y: world.waterY + world.unit * 0.2 })
}

/** Tells everything near a point to get out of the way for a few seconds. */
function scareAround(world: EcoWorld, x: number, reach: number, seconds = 3) {
  for (const other of world.entities) {
    if (!other.dying && Math.abs(other.x - x) < reach) {
      other.data.scare = Math.max(other.data.scare ?? 0, seconds)
      other.data.scareX = x
    }
  }
}

/** A few feathers puffed out of a struggle. */
function feathers(world: EcoWorld, x: number, y: number, count = 3) {
  for (let index = 0; index < count; index += 1) {
    if (world.count((other) => other.species === 'loose-feather') >= 10) {
      return
    }

    world.spawn('loose-feather', {
      countAs: null,
      vx: between(-1, 1) * world.unit * 2.4,
      vy: -world.unit * between(1.5, 3.5),
      x: x + between(-0.6, 0.6) * world.unit,
      y,
    })
  }
}

/** What is left after a kill drifts down to the sea floor. */
function dropBones(world: EcoWorld, x: number, y: number, size = 3.2) {
  if (world.count((other) => other.species === 'bones') >= 3) {
    return
  }

  world.spawn('bones', { countAs: null, size, x, y })
}

/** Where a passer-by swims, deep enough to stay clear of the product cookie mid-screen. */
const passDepth = (world: EcoWorld, share = 0.7) =>
  world.waterY + (world.groundY - world.waterY) * share

/**
 * Something just passing through, on its way somewhere else: straight across the deep and
 * off the far side. Returns true when it has handled the tick.
 */
function passBy(entity: EcoEntity, world: EcoWorld, dt: number, speed: number, depth: number) {
  if ((entity.data.pass ?? 0) <= 0) {
    return false
  }

  const unit = world.unit
  const exit = (entity.data.exit ?? 1) >= 0 ? 1 : -1
  const reach = world.widthOf(entity) * 0.6 + unit * 2

  steer(entity, exit > 0 ? world.width + reach * 2 : -reach * 2, depth, speed, dt, 1.4)
  integrate(entity, dt)
  faceTravel(entity, 3, 0.3)
  easeTilt(entity, dt, 12, 2)

  if (entity.x < -reach || entity.x > world.width + reach) {
    world.remove(entity)
  }

  return true
}

/** Now and then, with nobody asking, something big goes by in the deep. */
function sighting(world: EcoWorld) {
  const unit = world.unit
  const exit = Math.random() < 0.5 ? 1 : -1
  const startX = exit > 0 ? -unit * 9 : world.width + unit * 9
  const roll = Math.random()

  if (roll < 0.45 && world.count(isHumpback) === 0) {
    // A mother humpback and her calf, unhurried.
    const mother = world.spawn('humpback', {
      countAs: null,
      data: { exit, pass: 1 },
      facing: exit as 1 | -1,
      x: startX,
      y: passDepth(world),
    })

    if (mother) {
      world.spawn('whale-calf', {
        countAs: null,
        data: { exit, mother: mother.id, pass: 1 },
        facing: exit as 1 | -1,
        x: startX - exit * unit * 3,
        y: passDepth(world) - unit * 2,
      })
    }
  } else if (roll < 0.75 && world.count(isOrca) === 0) {
    // An orca pod on its way somewhere else, with a calf tucked in.
    for (let index = 0; index < 3; index += 1) {
      world.spawn(index === 2 ? 'orca-calf' : 'orca', {
        countAs: null,
        data: { exit, pass: 1 },
        facing: exit as 1 | -1,
        x: startX - exit * unit * index * 5,
        y: passDepth(world, 0.62 + index * 0.06),
      })
    }
  } else if (world.count(isFish) < fishCap(world) - 6) {
    // A big school of fish, flashing as it turns.
    world.spawn('silverfish', {
      countAs: null,
      data: { exit, flock: 7, pass: 1 },
      facing: exit as 1 | -1,
      x: startX,
      y: passDepth(world, 0.6),
    })
  }
}

// ---------------------------------------------------------------------------------------
// Ice floes
// ---------------------------------------------------------------------------------------

/** How far from its middle a floe's flat deck reaches, in pixels. */
function deckHalf(floe: EcoEntity, world: EcoWorld) {
  return world.widthOf(floe) * ((floe.data.piece ?? 0) > 0 ? 0.34 : 0.39)
}

const deckUnits = (floe: EcoEntity, world: EcoWorld) => deckHalf(floe, world) / world.unit

/** A point on the deck `dx` pixels from the floe's middle, following its bob and tilt. */
function deckPoint(floe: EcoEntity, world: EcoWorld, dx: number) {
  const rise = world.heightOf(floe) * floeDeck
  const angle = (floe.tilt * Math.PI) / 180

  return {
    x: floe.x + dx * Math.cos(angle) + rise * Math.sin(angle),
    y: floe.y - floe.lift + dx * Math.sin(angle) - rise * Math.cos(angle),
  }
}

function settleFloe(floe: EcoEntity, world: EcoWorld) {
  floe.y = world.waterY + world.heightOf(floe) * floeDraft
}

/** Deck width a rider takes up, in units. */
function footprint(rider: EcoEntity, world: EcoWorld) {
  if (isSeal(rider) || isLeopard(rider)) {
    return (world.widthOf(rider) / world.unit) * 0.8
  }

  return isPenguin(rider) ? 1.25 : isChick(rider) ? 0.7 : isPup(rider) ? 1.4 : 0.5
}

/** How heavy a rider is, in penguins. */
function weightOf(rider: EcoEntity) {
  return isSeal(rider)
    ? 2.6
    : isLeopard(rider)
      ? 3
      : isPenguin(rider)
        ? 1
        : isPup(rider)
          ? 0.8
          : isChick(rider)
            ? 0.4
            : 0
}

function deckRoom(floe: EcoEntity, world: EcoWorld) {
  let used = 0

  for (const other of world.entities) {
    if (!other.dying && !other.removed && (other.data.floe ?? 0) === floe.id) {
      used += footprint(other, world)
    }
  }

  return deckUnits(floe, world) * 2 - used
}

function ridersOn(floe: EcoEntity, world: EcoWorld) {
  return world.count((other) => (other.data.floe ?? 0) === floe.id)
}

/** The nearest floe with `need` units of free deck. */
function floeFor(world: EcoWorld, x: number, need: number, reach = Number.POSITIVE_INFINITY) {
  let best: EcoEntity | null = null
  let bestGap = reach

  for (const other of world.entities) {
    if (other.dying || other.removed || !isFloe(other)) {
      continue
    }

    const gap = Math.abs(other.x - x)

    if (gap < bestGap && deckRoom(other, world) >= need) {
      best = other
      bestGap = gap
    }
  }

  return best
}

const nearestFloe = (world: EcoWorld, x: number) =>
  world.nearest({ x, y: world.waterY }, isFloe, Number.POSITIVE_INFINITY)

/** How much ice is afloat, as a width in units. */
function iceAfloat(world: EcoWorld, except: EcoEntity | null = null) {
  let total = 0

  for (const other of world.entities) {
    if (other !== except && !other.dying && !other.removed && isFloe(other)) {
      total += world.widthOf(other) / world.unit
    }
  }

  return total
}

/** The open water carries only so much ice before the floes jam together. */
const iceRoom = (world: EcoWorld, except: EcoEntity | null = null) =>
  spanUnits(world) * 0.86 - iceAfloat(world, except)

/** The middle of the widest stretch of open water between the floes. */
function widestGap(world: EcoWorld, except: EcoEntity) {
  const span = openWater(world)
  const edges: number[] = []

  for (const other of world.entities) {
    if (other !== except && !other.dying && !other.removed && isFloe(other)) {
      edges.push(other.x)
    }
  }

  edges.sort((a, b) => a - b)

  let best = (span.left + span.right) / 2
  let bestGap = 0
  let from = span.left

  for (let index = 0; index <= edges.length; index += 1) {
    const to = index < edges.length ? edges[index] : span.right

    if (to - from > bestGap) {
      bestGap = to - from
      best = (from + to) / 2
    }

    from = to
  }

  return best
}

/** The floe that has been afloat longest keeps the scene's clock. */
function oldestFloe(world: EcoWorld) {
  let oldest: EcoEntity | null = null

  for (const other of world.entities) {
    if (!other.dying && !other.removed && isFloe(other) && (!oldest || other.id < oldest.id)) {
      oldest = other
    }
  }

  return oldest
}

/** An animal that needs ice and finds none calls a floe in for itself. */
function summonFloe(world: EcoWorld, x: number) {
  if (iceRoom(world) < 4 || !world.canBreed()) {
    return null
  }

  return world.spawn('ice-floe', { countAs: null, x })
}

/** Somewhere to stand: a floe with room, a new floe, or failing both the nearest floe. */
function homeFloe(world: EcoWorld, x: number, need: number) {
  return floeFor(world, x, need) ?? summonFloe(world, x) ?? nearestFloe(world, x)
}

/** A free-looking place on the deck, in pixels from the middle. */
function pickSpot(floe: EcoEntity, world: EcoWorld, self: EcoEntity) {
  const half = Math.max(0, deckHalf(floe, world) - world.unit * 0.5)
  let best = 0
  let bestGap = -1

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const dx = between(-half, half)
    let gap = world.unit * 9

    for (const other of world.entities) {
      if (other !== self && !other.dying && (other.data.floe ?? 0) === floe.id) {
        gap = Math.min(gap, Math.abs((other.data.off ?? 0) * world.unit - dx))
      }
    }

    if (gap > bestGap) {
      best = dx
      bestGap = gap
    }
  }

  return best
}

function board(rider: EcoEntity, floe: EcoEntity, world: EcoWorld, dx: number) {
  rider.data.floe = floe.id
  rider.data.off = dx / world.unit
  rider.data.spill = 0
}

/** The floe a rider is standing on, if it is still there. */
function ridden(rider: EcoEntity, world: EcoWorld) {
  const floe = aboard(rider) ? world.byId(rider.data.floe ?? null) : null

  return floe && isFloe(floe) ? floe : null
}

/** Puts the bottom edge of a rider's picture on the deck and keeps it there as the floe moves. */
function rideAlong(rider: EcoEntity, floe: EcoEntity, world: EcoWorld) {
  const half = deckHalf(floe, world)
  const dx = clamp((rider.data.off ?? 0) * world.unit, -half, half)
  const point = deckPoint(floe, world, dx)
  const angle = (floe.tilt * Math.PI) / 180
  const up = rider.anchor === 'bottom' ? 0 : world.heightOf(rider) * 0.5

  rider.data.off = dx / world.unit
  rider.x = point.x + up * Math.sin(angle)
  rider.y = point.y - up * Math.cos(angle)
  // The engine mirrors the picture before turning it, so a rider facing left leans the other way.
  rider.tilt = floe.tilt * rider.facing
  rider.vx = 0
  rider.vy = 0
}

/** The deck a body falling through the air lands on, if it crossed one this frame. */
function landingFloe(world: EcoWorld, x: number, before: number, after: number) {
  for (const floe of world.entities) {
    if (floe.dying || !isFloe(floe)) {
      continue
    }

    const half = deckHalf(floe, world)
    const dx = x - floe.x

    if (Math.abs(dx) > half + world.unit * 0.25) {
      continue
    }

    const deckY = deckPoint(floe, world, clamp(dx, -half, half)).y

    if (before <= deckY + world.unit * 0.3 && after >= deckY - world.unit * 0.1) {
      return floe
    }
  }

  return null
}

/** True when nothing blocks the water next to this side of the floe. */
function sideClear(floe: EcoEntity, world: EcoWorld, side: number) {
  const span = openWater(world)
  const edge = floe.x + side * world.widthOf(floe) * 0.5
  const reach = world.unit * 3

  if (edge + side * reach < span.left - world.unit * 4 || edge + side * reach > world.width) {
    return false
  }

  for (const other of world.entities) {
    if (other === floe || other.dying || !isFloe(other)) {
      continue
    }

    const gap = (other.x - edge) * side - world.widthOf(other) * 0.5

    if (gap < reach && gap > -world.widthOf(other)) {
      return false
    }
  }

  return true
}

function clearSide(floe: EcoEntity, world: EcoWorld, wanted: number) {
  const side = wanted >= 0 ? 1 : -1

  return sideClear(floe, world, side) || !sideClear(floe, world, -side) ? side : -side
}

function rockFloe(floe: EcoEntity, amount: number) {
  floe.data.rock = Math.max(floe.data.rock ?? 0, amount)
}

function rockFloes(world: EcoWorld, x: number, reach: number, amount: number) {
  for (const other of world.entities) {
    if (isFloe(other) && Math.abs(other.x - x) < reach) {
      rockFloe(other, amount * (1 - (Math.abs(other.x - x) / reach) * 0.6))
    }

    if (isShip(other) && Math.abs(other.x - x) < reach) {
      other.data.rock = Math.max(other.data.rock ?? 0, amount * 0.5)
    }
  }
}

/** Tips everything riding a floe into the water on the `direction` side. */
function spillRiders(floe: EcoEntity, world: EcoWorld, direction: number, share = 1) {
  for (const other of world.entities) {
    if ((other.data.floe ?? 0) === floe.id && !other.dying && Math.random() < share) {
      other.data.spill =
        direction !== 0 ? Math.sign(direction) : (other.data.off ?? 0) >= 0 ? 1 : -1
    }
  }
}

/** A wave sent over the floe: it heels over and whatever was resting on it slides off. */
function tipFloe(floe: EcoEntity, world: EcoWorld, direction: number, power: number) {
  floe.data.tipTo = direction * clamp(11 + power * 5, 12, 28)
  floe.data.tipFor = 1.5
  floe.vx += direction * world.unit * 1.6
  rockFloe(floe, 8)
  spillRiders(floe, world, direction, clamp(0.55 + power * 0.2, 0, 1))
  splashAt(world, floe.x - direction * world.widthOf(floe) * 0.45, 4.2)
}

/**
 * Something heavy lands on one end of a floe: the floe dips there and whoever stands on the
 * other end is thrown up into the air.
 */
function seesaw(floe: EcoEntity, world: EcoWorld, side: number, power: number) {
  const half = deckUnits(floe, world)

  floe.data.tipTo = side * clamp(power * 1.4, 6, 18)
  floe.data.tipFor = 0.35
  rockFloe(floe, 6)

  for (const other of world.entities) {
    if (
      !isPenguin(other) ||
      other.dying ||
      (other.data.floe ?? 0) !== floe.id ||
      other.state === 'brood' ||
      (other.data.off ?? 0) * side > -half * 0.15
    ) {
      continue
    }

    launch(other, world, -side * between(0.6, 2), power * between(0.9, 1.15))
  }
}

/** Throws a penguin off the ice into the air, flapping. */
function launch(entity: EcoEntity, world: EcoWorld, vxUnits: number, vyUnits: number) {
  entity.data.floe = 0
  entity.data.fishSide = 0
  entity.data.goEdge = 0
  entity.data.spin = (vxUnits >= 0 ? 1 : -1) * between(300, 520)
  entity.vx = vxUnits * world.unit
  entity.vy = -vyUnits * world.unit
  entity.lift = 0
  entity.facing = vxUnits >= 0 ? 1 : -1
  world.setAsset(entity, penguinArt.flail)
  world.setState(entity, 'fly')
}

// ---------------------------------------------------------------------------------------
// When a visitor steers one
// ---------------------------------------------------------------------------------------

/** How an ice animal gets about. `ice` is its pace on a floe, as a share of its swimming pace. */
type RiderStyle = {
  bob: number
  // Dives and swims freely. The little ones only paddle about at the surface.
  dives: boolean
  ice: number
}

/** From `entity.y` down to its feet. */
const toFeet = (rider: EcoEntity, world: EcoWorld) =>
  rider.anchor === 'bottom' ? 0 : world.heightOf(rider) * 0.45

const floatLine = (rider: EcoEntity, world: EcoWorld, style: RiderStyle) =>
  world.waterY +
  (style.dives ? world.unit : world.heightOf(rider) * (rider.anchor === 'bottom' ? 0.42 : 0.25))

/** Sorts out where it is when it is taken over: on a floe, in the water, or in the air. */
const takeRider = (style: RiderStyle) => (rider: EcoEntity, world: EcoWorld) => {
  rider.data.goEdge = 0
  rider.data.fishSide = 0
  rider.data.spill = 0
  rider.data.spin = 0
  rider.data.zBoost = 0
  rider.lift = 0
  rider.targetId = null
  rider.data.playBrood = rider.state === 'brood' ? 1 : 0
  rider.data.playLeap = 0
  rider.data.playDrop = 0

  if (ridden(rider, world)) {
    rider.data.playAir = 0
  } else {
    rider.data.floe = 0
    rider.data.playAir = rider.y < floatLine(rider, world, style) - world.unit * 0.5 ? 1 : 0
  }
}

/** Out of the water in an arc that ends on the floe. */
function climbOut(rider: EcoEntity, floe: EcoEntity, world: EcoWorld) {
  const g = world.unit * gravity
  const half = deckHalf(floe, world)
  const dx = clamp(rider.x - floe.x, -half * 0.75, half * 0.75)
  const land = deckPoint(floe, world, dx)
  const spare = world.unit * 0.8
  const rise = Math.max(world.unit, rider.y + toFeet(rider, world) - land.y) + spare
  const seconds = Math.sqrt((2 * rise) / g) + Math.sqrt((2 * spare) / g)

  rider.vx = (land.x - rider.x) / seconds
  rider.vy = -Math.sqrt(2 * g * rise)
  rider.data.playAir = 1
  rider.data.playLeap = 1
}

/** The floe it is asking to get onto, if one is within reach. */
function floeToClimb(
  rider: EcoEntity,
  world: EcoWorld,
  input: EcoPlayInput,
  style: RiderStyle,
): EcoEntity | null {
  const unit = world.unit
  const up = input.vy < -unit * 0.5 && rider.y < floatLine(rider, world, style) + unit * 0.5

  if (!up && style.dives) {
    return null
  }

  for (const floe of world.entities) {
    if (floe.dying || !isFloe(floe)) {
      continue
    }

    const half = world.widthOf(floe) * 0.5
    const gap = floe.x - rider.x
    const toward = up || (gap * input.vx > 0 && Math.abs(input.vx) > unit * 0.5)
    // A tap somewhere else is a tap to swim past this one.
    const wanted = !input.go || Math.abs(input.go.x - floe.x) < half + unit

    if (toward && wanted && Math.abs(gap) < half + unit * (up ? 1.5 : 0.4)) {
      return floe
    }
  }

  return null
}

/** Walks about a floe, goes over its edge into the water, swims, and climbs out again. */
const steerRider =
  (style: RiderStyle) => (rider: EcoEntity, world: EcoWorld, input: EcoPlayInput, dt: number) => {
    const unit = world.unit
    const floe = ridden(rider, world)

    if (!rider.data.playAir && Math.abs(input.vx) > unit * 0.1) {
      rider.facing = input.vx > 0 ? 1 : -1
    }

    if (floe) {
      const half = deckHalf(floe, world)
      // A tap high above or far below is still a walk along the ice at the full pace.
      const along = input.go
        ? Math.sign(input.vx) *
          Math.min(Math.hypot(input.vx, input.vy), Math.abs(input.go.x - rider.x) / dt)
        : input.vx
      const off = (rider.data.off ?? 0) * unit + along * style.ice * dt
      // Into the water from here only for a tap under its own floe. For one further along it
      // walks to that end of the ice and goes over the edge.
      const under =
        input.go &&
        input.go.y > world.waterY + unit * 0.5 &&
        Math.abs(input.go.x - floe.x) <= half + unit
      const diving = input.vy > Math.abs(input.vx) && (!input.go || under)

      // An egg on its feet: it never leaves the ice.
      if (rider.data.playBrood || (Math.abs(off) <= half && !diving)) {
        rider.data.off = off / unit
        rideAlong(rider, floe, world)

        if (input.moving) {
          rider.y -= Math.abs(Math.sin(rider.t * 9)) * style.bob * unit
        }
        return
      }

      const side = diving ? ((rider.data.off ?? 0) >= 0 ? 1 : -1) : Math.sign(off)

      rider.data.floe = 0
      rider.data.playAir = 1
      rider.data.playDrop = diving ? 1 : 0
      rider.vx = side * unit * (diving ? 3 : 4.6)
      rider.vy = -unit * 6
      rider.facing = side > 0 ? 1 : -1
      return
    }

    if (aboard(rider)) {
      // The ice went from under its feet.
      rider.data.floe = 0
      rider.data.playAir = 1
    }

    const surface = floatLine(rider, world, style)

    if (rider.data.playAir) {
      const feet = toFeet(rider, world)
      const before = rider.y + feet

      rider.vy += unit * gravity * dt
      rider.x = clamp(rider.x + rider.vx * dt, unit, world.width - unit)
      rider.y += rider.vy * dt

      const lean = style.dives ? degrees(Math.atan2(rider.vy, Math.abs(rider.vx) + unit * 3)) : 0

      rider.tilt += (clamp(lean, -60, 60) - rider.tilt) * Math.min(1, dt * 12)

      const landing =
        rider.vy > 0 && !rider.data.playDrop
          ? landingFloe(world, rider.x, before, rider.y + feet)
          : null

      if (landing) {
        const half = deckHalf(landing, world)

        board(rider, landing, world, clamp(rider.x - landing.x, -half, half))
        rider.data.playAir = 0
        rider.data.playLeap = 0
        rideAlong(rider, landing, world)
      } else if (rider.vy > 0 && rider.y >= surface) {
        rider.data.playAir = 0
        rider.data.playDrop = 0
        rider.data.playLeap = 0

        if (!input.still) {
          splashAt(world, rider.x, clamp(world.widthOf(rider) / unit, 1.8, 3.2))
        }
      }
      return
    }

    const next = floeToClimb(rider, world, input, style)

    if (next) {
      climbOut(rider, next, world)
      return
    }

    swimBy(rider, world, style.dives ? input : { ...input, vx: input.vx * 0.7, vy: 0 }, dt, {
      bottom: style.dives ? seaBottom(world) : surface,
      margin: unit * 1.5,
      top: surface,
    })

    if (!style.dives) {
      rider.tilt = Math.sin(rider.t * 7) * 8
    }
  }

const penguinStyle: RiderStyle = { bob: 0, dives: true, ice: 0.42 }
const sealStyle: RiderStyle = { bob: 0.2, dives: true, ice: 0.4 }
const littleStyle: RiderStyle = { bob: 0.14, dives: false, ice: 0.8 }

/** The ones that never leave the water. */
const steerSwimmer =
  (
    limits: (entity: EcoEntity, world: EcoWorld) => { bottom: number; margin: number; top: number },
  ) =>
  (entity: EcoEntity, world: EcoWorld, input: EcoPlayInput, dt: number) =>
    swimBy(entity, world, input, dt, limits(entity, world))

const orcaPlay = (speed: number): EcoPlay => ({
  speed,
  steer: steerSwimmer((entity, world) => ({
    bottom: seaBottom(world),
    margin: world.widthOf(entity) * 0.3,
    top: seaTop(world),
  })),
})

const whalePlay = (speed: number): EcoPlay => ({
  speed,
  steer: steerSwimmer((entity, world) => ({
    bottom: world.groundY - world.heightOf(entity) * 0.5,
    margin: world.widthOf(entity) * 0.4,
    top: world.waterY + world.heightOf(entity) * 0.55,
  })),
})

function crackTallied(world: EcoWorld) {
  const cracks = world.tally(crackTally)

  if (cracks >= calveAt) {
    startCalving(world)
  }
}

/** Breaks a small piece of ice up into brash that melts away. */
function shatterFloe(floe: EcoEntity, world: EcoWorld) {
  const width = world.widthOf(floe)

  for (let index = 0; index < 3; index += 1) {
    if (world.count((other) => other.species === 'ice-bit') < 12) {
      world.spawn('ice-bit', {
        countAs: null,
        vx: (index - 1) * world.unit * between(0.8, 1.6),
        x: floe.x + (index - 1) * width * 0.3,
      })
    }
  }

  spillRiders(floe, world, 0)
  splashAt(world, floe.x, 3.4)
  world.remove(floe)
}

/**
 * Cracks a floe. A whole floe becomes two halves that drift apart and keep their riders; a
 * half (or a floe too small to split) breaks up altogether. `from` is the id of whatever
 * broke it, so the same icebreaker does not grind the halves to nothing in one pass. Every
 * crack counts toward the calving.
 */
function crackFloe(floe: EcoEntity, world: EcoWorld, push = 0, from = 0) {
  if (!isFloe(floe) || floe.removed) {
    return
  }

  world.shake(0.4)
  crackTallied(world)

  if ((floe.data.piece ?? 0) > 0 || floe.size * floe.scale < 3.6) {
    shatterFloe(floe, world)
    return
  }

  const unit = world.unit
  const width = world.widthOf(floe)
  const size = floe.size * floe.scale * (124 / 220)
  const halves = [-1, 1].map((side) =>
    world.spawn('ice-floe', {
      countAs: null,
      data: { brokenBy: from, piece: side < 0 ? 1 : 2, placed: 1 },
      size,
      vx: side * unit * 1.5 + push * unit * 1.2,
      x: floe.x + side * width * 0.27,
    }),
  )
  const [left, right] = halves

  for (const other of world.entities) {
    if ((other.data.floe ?? 0) !== floe.id || other.dying) {
      continue
    }

    const dx = (other.data.off ?? 0) * unit
    const half = dx < 0 ? left : right

    if (!half) {
      continue
    }

    other.data.floe = half.id
    other.data.off = (floe.x + dx - half.x) / unit

    // Whoever stood on the crack goes in.
    if (Math.abs(dx) < unit * 0.7) {
      other.data.spill = dx < 0 ? 1 : -1
    }
  }

  for (const half of halves) {
    if (half) {
      rockFloe(half, 11)
    }
  }

  splashAt(world, floe.x, 3.8)
  world.remove(floe)
}

function loadOf(floe: EcoEntity, world: EcoWorld) {
  let load = 0
  let balance = 0

  for (const other of world.entities) {
    if (!other.dying && !other.removed && (other.data.floe ?? 0) === floe.id) {
      const weight = weightOf(other)

      load += weight
      balance += weight * (other.data.off ?? 0)
    }
  }

  return { balance, load }
}

/** The scene's clock, kept by the oldest floe: new ice, and the patience secret. */
function polarClock(world: EcoWorld) {
  const scene = sceneOf(world)

  if (world.time > scene.passAt) {
    scene.passAt = world.time + between(45, 75)
    sighting(world)
  }

  // Fished out: a new school finds its way in from the open sea.
  if (world.count(isFish) < 3 && world.time > (scene.fishAt ?? 0)) {
    const exit = Math.random() < 0.5 ? 1 : -1

    scene.fishAt = world.time + 25
    world.spawn('silverfish', {
      data: { flock: 5 },
      facing: exit as 1 | -1,
      x: exit > 0 ? world.unit : world.width - world.unit,
      y: world.waterY + world.unit * between(4, 8),
    })
  }

  // Leave the scene alone long enough and something in the deep opens an eye.
  if (
    world.time - scene.lastTap > 45 &&
    world.time - scene.squidAt > 110 &&
    world.time > 40 &&
    world.count((other) => other.species === 'squid-eye') === 0
  ) {
    scene.squidAt = world.time

    const span = openWater(world)
    const side = Math.random() < 0.5 ? 0.22 : 0.78

    world.spawn('squid-eye', {
      countAs: null,
      x: span.left + (span.right - span.left) * side,
      y: world.groundY - world.unit * between(6, 7.5),
    })
  }
}

const iceFloe: EcoSpecies = {
  anchor: 'bottom',
  asset: floeArt,
  init(entity, world) {
    const span = openWater(world)
    const piece = entity.data.piece ?? 0

    entity.facing = 1

    if (piece > 0) {
      world.setAsset(entity, art(piece === 1 ? 'ice-floe-left' : 'ice-floe-right'))
    } else {
      entity.size = Math.min(
        entity.size,
        floeSizeCap(world) * ((entity.data.big ?? 0) > 0 ? 1.5 : 1),
      )

      // Too much ice for this stretch of water: the smallest empty pieces melt to make room,
      // and if every piece is taken the newcomer is a smaller one.
      for (let pass = 0; pass < 3 && iceRoom(world, entity) < entity.size; pass += 1) {
        let spare: EcoEntity | null = null

        for (const other of world.entities) {
          if (
            other !== entity &&
            isFloe(other) &&
            !other.dying &&
            ridersOn(other, world) === 0 &&
            (!spare || world.widthOf(other) < world.widthOf(spare))
          ) {
            spare = other
          }
        }

        if (!spare) {
          break
        }

        world.setState(spare, 'melt')
      }

      entity.size = clamp(iceRoom(world, entity), 3.6, entity.size)
    }

    const half = world.widthOf(entity) * 0.5

    if ((entity.data.at ?? -1) >= 0) {
      entity.x = span.left + half + (entity.data.at ?? 0.5) * (span.right - span.left - half * 2)
    } else if (entity.data.fresh) {
      entity.x = clamp(
        widestGap(world, entity),
        span.left + half,
        Math.max(span.left + half, span.right - half),
      )
    } else if (!entity.data.placed) {
      entity.x = clamp(entity.x, span.left + half, Math.max(span.left + half, span.right - half))
    }

    entity.data.drift = (Math.random() < 0.5 ? -1 : 1) * between(0.1, 0.26)
    entity.data.turn = between(14, 30)
    entity.data.life = piece > 0 ? between(45, 75) : 0
    entity.data.freeze = between(10, 18)
    entity.data.phase = between(0, Math.PI * 2)
    entity.data.zBoost = -world.unit * 5
    settleFloe(entity, world)
  },
  layer: 'front',
  size: [8.6, 11.4],
  state: 'float',
  tags: ['ice'],
  weakTo: ['humpback', 'icebreaker', 'narwhal'],
  tick(entity, world, dt) {
    const unit = world.unit

    meltSnowed(entity, dt)

    if (entity.state === 'melt') {
      entity.scale = Math.max(0.08, entity.scale - dt * 1.1)
      settleFloe(entity, world)

      if (entity.t > 0.8) {
        world.remove(entity)
      }

      return
    }

    if (oldestFloe(world) === entity) {
      polarClock(world)
    }

    // A broken piece does not last: once nothing is standing on it, it melts away.
    if ((entity.data.piece ?? 0) > 0 && countDown(entity, 'life', dt) <= 0) {
      if (ridersOn(entity, world) === 0) {
        world.setState(entity, 'melt')
        return
      }

      entity.data.life = 4
    }

    // New ice forms where the water has opened up.
    if (countDown(entity, 'freeze', dt) <= 0) {
      entity.data.freeze = between(14, 22)

      if (
        oldestFloe(world) === entity &&
        iceRoom(world) > spanUnits(world) * 0.3 &&
        world.count(isShip) === 0 &&
        world.canBreed()
      ) {
        world.spawn('ice-floe', { countAs: null, data: { fresh: 1 } })
      }
    }

    // Fresh snow thickens the ice a little.
    if (isSnowedOn(entity)) {
      entity.scale = Math.min(1.2, entity.scale + dt * 0.014)
    }

    // Too much weight: it leans to the heavy end, creaks, and gives way.
    const { balance, load } = loadOf(entity, world)
    const capacity = deckUnits(entity, world) * 2 * 0.82
    const strained = load > capacity + 0.05 && entity.age > 1.2
    const strain = strained
      ? (entity.data.strain ?? 0) + dt
      : Math.max(0, (entity.data.strain ?? 0) - dt * 2)

    entity.data.strain = strain

    if (strain > 1.7) {
      entity.data.strain = 0
      crackFloe(entity, world)
      return
    }

    if ((entity.data.piece ?? 0) === 0) {
      world.setAsset(entity, strain > 0.25 ? floeCreakArt : floeArt)
    }

    const span = openWater(world)
    const half = world.widthOf(entity) * 0.5
    let push = 0

    for (const other of world.entities) {
      if (other === entity || other.dying || !isFloe(other)) {
        continue
      }

      const gap = other.x - entity.x
      const reach = half + world.widthOf(other) * 0.5 + unit * 1.4

      if (Math.abs(gap) < reach) {
        push -= (gap >= 0 ? 1 : -1) * (reach - Math.abs(gap))
      }
    }

    // A beset ship draws the pack in around it.
    const beset = world.nearest(
      entity,
      (other) => isShip(other) && other.state === 'beset',
      world.width,
    )

    if (beset) {
      push += (beset.x >= entity.x ? 1 : -1) * unit * 3
    }

    // The current that carries it shifts now and then.
    if (countDown(entity, 'turn', dt) <= 0) {
      entity.data.turn = between(16, 34)
      entity.data.drift = (Math.random() < 0.5 ? -1 : 1) * between(0.1, 0.26)
    }

    entity.vx +=
      ((entity.data.drift ?? 0.2) * unit + push * 1.4 - entity.vx) * Math.min(1, dt * 1.4)
    entity.x += entity.vx * dt

    const leftEdge = span.left + half
    const rightEdge = Math.max(leftEdge, span.right - half)

    if (entity.x < leftEdge) {
      entity.x += (leftEdge - entity.x) * Math.min(1, dt * 3)
      entity.data.drift = Math.abs(entity.data.drift ?? 0.2)
    } else if (entity.x > rightEdge) {
      entity.x += (rightEdge - entity.x) * Math.min(1, dt * 3)
      entity.data.drift = -Math.abs(entity.data.drift ?? 0.2)
    }

    // Rocking after a crack, a breach or a passing wake, and the slow heel of a wave-wash.
    const rock = (entity.data.rock ?? 0) * Math.exp(-dt * 0.85)
    const tipFor = countDown(entity, 'tipFor', dt)
    const lean = clamp((balance / Math.max(1, capacity)) * 5, -7, 7)
    const tipTo = tipFor > 0 ? (entity.data.tipTo ?? 0) : lean
    const tip = (entity.data.tip ?? 0) + (tipTo - (entity.data.tip ?? 0)) * Math.min(1, dt * 5)
    const sway = Math.sin(world.time * 1.1 + (entity.data.phase ?? 0))
    const shudder = strain > 0 ? Math.sin(world.time * 40) * 0.9 : 0

    entity.data.rock = rock < 0.2 ? 0 : rock
    entity.data.tip = Math.abs(tip) < 0.05 ? 0 : tip
    entity.tilt = tip + rock * Math.sin(world.time * 4.6 + entity.id) + sway * 0.8 + shudder
    // A new floe bobs up out of the water; the two halves of a cracked one are already afloat.
    const rising = (entity.data.piece ?? 0) > 0 ? 0 : Math.max(0, 1 - entity.age / 0.8)

    entity.lift =
      sway * unit * 0.06 +
      Math.abs(rock) * unit * 0.012 -
      rising * rising * world.heightOf(entity) * 0.4
    settleFloe(entity, world)
    world.setState(
      entity,
      strain > 0.25 ? 'creak' : Math.abs(tip - lean) > 5 ? 'tip' : rock > 3 ? 'rock' : 'float',
    )
  },
}

const iceBit: EcoSpecies = {
  anchor: 'bottom',
  asset: art('ice-bit'),
  countAs: null,
  init(entity, world) {
    entity.facing = Math.random() < 0.5 ? -1 : 1
    entity.data.life = between(7, 12)
    entity.data.phase = between(0, Math.PI * 2)
    entity.data.zBoost = -world.unit * 4
    entity.y = world.waterY + world.heightOf(entity) * 0.5
  },
  layer: 'front',
  size: [1.3, 2.1],
  state: 'bob',
  tags: ['ice'],
  tick(entity, world, dt) {
    const left = (entity.data.life ?? 8) - entity.t

    entity.vx *= Math.exp(-dt * 0.9)
    entity.x += entity.vx * dt
    entity.scale = clamp(left / 2.5, 0.05, 1)
    entity.y = world.waterY + world.heightOf(entity) * 0.5
    entity.lift = Math.sin(world.time * 2 + (entity.data.phase ?? 0)) * world.unit * 0.07
    entity.tilt = Math.sin(world.time * 1.6 + (entity.data.phase ?? 0)) * 7

    if (left <= 0) {
      world.remove(entity)
    }
  },
}

// ---------------------------------------------------------------------------------------
// Krill and fish
// ---------------------------------------------------------------------------------------

const krillCap = (world: EcoWorld) => (roomy(world) < 1 ? 4 : 6)
const fishCap = (world: EcoWorld) => (roomy(world) < 1 ? 14 : 22)
const krillLeft = 0.3
const krillWorth = (other: EcoEntity) => isKrill(other) && (other.data.mass ?? 1) > krillLeft + 0.12

/** Takes a mouthful out of a krill swarm. Returns false when there was nothing left to take. */
function biteKrill(swarm: EcoEntity, amount: number) {
  if (swarm.dying || !krillWorth(swarm)) {
    return false
  }

  swarm.data.mass = Math.max(krillLeft, (swarm.data.mass ?? 1) - amount)
  swarm.data.jolt = 1.1
  swarm.data.bud = between(26, 40)

  return true
}

const krill: EcoSpecies = {
  anchor: 'center',
  asset: art('krill'),
  init(entity, world) {
    tapped(entity, world)
    entity.data.mass ??= 1
    entity.data.bud = between(22, 36)
    entity.data.phase = between(0, Math.PI * 2)
    entity.data.goalAt = 0
    entity.y = world.waterY + world.unit * between(2.4, 6.5)
    entity.x = clamp(entity.x, world.width * 0.08, world.width * 0.92)
  },
  layer: 'front',
  play: { speed: 3.6 },
  size: [4.4, 5.6],
  state: 'drift',
  style: (entity) => ({
    '--polar-pulse': `${(0.9 + ((entity.data.phase ?? 0) % 1) * 0.5).toFixed(2)}s`,
  }),
  tags: ['krill', 'prey', 'swimmer'],
  weakTo: ['silverfish', 'humpback', 'seal'],
  tick(entity, world, dt) {
    const unit = world.unit
    const top = world.waterY + unit * 1.8
    const mass = clamp((entity.data.mass ?? 1) + dt * 0.03, 0, 1.4)

    entity.data.mass = mass
    entity.scale = 0.42 + 0.56 * Math.min(mass, 1.3)

    // Held inside a humpback's bubble net, or dragged down by something in the deep.
    if ((entity.data.netted ?? 0) > world.time) {
      const holder = world.byId(entity.targetId)

      world.setState(entity, 'netted')

      if (holder) {
        steer(entity, holder.x, holder.y, unit * 3.2, dt, 5)
        integrate(entity, dt)
      }

      return
    }

    const jolt = countDown(entity, 'jolt', dt)
    const hunter = world.nearest(
      entity,
      (other) =>
        (isFish(other) || isLeopard(other) || sealAtSea(other)) &&
        Math.abs(midY(other, world) - entity.y) < unit * 3,
      unit * 3.4,
    )

    if (hunter || jolt > 0) {
      world.setState(entity, 'scatter')

      if (hunter && !isFish(hunter)) {
        flee(entity, { x: hunter.x, y: midY(hunter, world) }, unit * 2.6, dt, 4)
      }

      entity.data.bud = Math.max(entity.data.bud ?? 0, 12)
    } else {
      world.setState(entity, 'drift')

      // Krill graze the underside of the ice, so they gather beneath the nearest floe.
      if ((entity.data.goalAt ?? 0) < world.time) {
        const floe = world.nearest(entity, isFloe, unit * 30)

        entity.data.goalAt = world.time + between(5, 10)
        entity.data.goalX = floe
          ? floe.x + between(-0.4, 0.4) * world.widthOf(floe)
          : between(world.width * 0.1, world.width * 0.9)
        entity.data.goalY = floe
          ? world.waterY + world.heightOf(floe) * floeDraft + unit * between(2, 3.6)
          : world.waterY + unit * between(2.6, 7.5)
      }

      steer(
        entity,
        entity.data.goalX ?? entity.x,
        entity.data.goalY ?? entity.y,
        unit * 0.9,
        dt,
        1.2,
      )

      // Left alone, a swarm slowly buds off another one.
      if (countDown(entity, 'bud', dt) <= 0) {
        entity.data.bud = between(26, 40)

        if (world.canBreed() && world.count(isKrill) < krillCap(world) && mass > 0.8) {
          world.spawn('krill', {
            data: { mass: 0.6 },
            x: entity.x + between(-2, 2) * unit,
            y: entity.y + between(-1, 1) * unit,
          })
          entity.data.mass = mass * 0.8
        }
      }
    }

    entity.vx += Math.sin(world.time * 0.9 + (entity.data.phase ?? 0)) * unit * 0.3 * dt
    integrate(entity, dt)
    keepInSea(entity, world, top, world.waterY + unit * 10)
  },
}

/** The fish a school follows: the one whose id names the school, or the next one in line. */
function leaderOf(fish: EcoEntity, world: EcoWorld) {
  const school = fish.data.school ?? fish.id
  const named = world.byId(school)

  if (named && isFish(named)) {
    return named
  }

  let leader: EcoEntity | null = null

  for (const other of world.entities) {
    if (
      isFish(other) &&
      !other.dying &&
      !other.removed &&
      (other.data.school ?? other.id) === school &&
      (!leader || other.id < leader.id)
    ) {
      leader = other
    }
  }

  return leader ?? fish
}

/** Anything that eats fish and is close enough to frighten one. */
const fishHunter = (other: EcoEntity) =>
  penguinAtSea(other) || sealAtSea(other) || isLeopard(other) || isOrca(other)

/**
 * Antarctic silverfish, one entity per fish, swimming in schools. A school follows its leader
 * toward krill; a fish chased by a penguin darts away on its own, which is what the penguin
 * has to out-turn.
 */
const silverfish: EcoSpecies = {
  anchor: 'center',
  asset: art('fish'),
  init(entity, world) {
    tapped(entity, world)

    const unit = world.unit

    entity.data.school ??= entity.id
    entity.data.slot ??= 0
    entity.data.phase = between(0, Math.PI * 2)
    entity.y = entity.data.placed ? entity.y : world.waterY + unit * between(4, 9)
    entity.x = clamp(entity.x, world.width * 0.1, world.width * 0.9)

    // One tap brings a whole small school.
    if ((entity.user || (entity.data.flock ?? 0) > 0) && entity.data.school === entity.id) {
      const flock = Math.max(5, entity.data.flock ?? 5)
      const pass = entity.data.pass ?? 0

      for (let slot = 1; slot < flock && world.count(isFish) < fishCap(world); slot += 1) {
        world.spawn('silverfish', {
          countAs: entity.countAs,
          data: { exit: entity.data.exit ?? 1, pass, placed: 1, school: entity.id, slot },
          facing: entity.facing,
          x: entity.x - entity.facing * unit * (0.8 + slot * 0.7),
          y: entity.y + ((slot % 3) - 1) * unit * 0.9,
        })
      }
    }
  },
  layer: 'front',
  size: [1.45, 1.7],
  state: 'school',
  strongVs: ['krill'],
  tags: ['fish', 'prey', 'swimmer'],
  weakTo: ['penguin', 'seal', 'leopard-seal'],
  tick(entity, world, dt) {
    const unit = world.unit
    const leader = leaderOf(entity, world)
    const leading = leader === entity

    entity.scale = Math.min(1, entity.scale + dt * 0.02)

    // Darting away from whatever is closing in.
    const hunter = world.nearest(entity, fishHunter, unit * (entity.state === 'dart' ? 5 : 3.6))

    if (hunter) {
      if (entity.state !== 'dart') {
        // Off at an angle, not straight away: that is how a fish out-turns a penguin.
        const away = Math.atan2(entity.y - midY(hunter, world), entity.x - hunter.x)
        const angle = away + (Math.random() < 0.5 ? -1 : 1) * between(0.5, 1.1)

        entity.data.dartX = Math.cos(angle)
        entity.data.dartY = Math.sin(angle)
        world.setState(entity, 'dart')
      }
    } else if (entity.state === 'dart' && entity.t > 0.7) {
      world.setState(entity, 'school')
    }

    if (entity.state === 'dart') {
      steer(
        entity,
        entity.x + (entity.data.dartX ?? 1) * unit * 6,
        entity.y + (entity.data.dartY ?? 0) * unit * 6,
        unit * 8.4,
        dt,
        7,
      )
    } else if (leading && passBy(entity, world, dt, unit * 3, passDepth(world, 0.6))) {
      return
    } else if (leading) {
      // The leader takes the school to krill when there is any, and wanders otherwise.
      const food = world.nearest(entity, krillWorth, unit * 26)

      if (food) {
        const gap = steer(entity, food.x, food.y + unit, unit * 2.6, dt, 1.6)

        world.setState(entity, gap < unit * 3 ? 'feed' : 'school')

        if (gap < unit * 3) {
          biteKrill(food, dt * 0.02)

          // A school that eats well grows.
          if (countDown(entity, 'spawnIn', dt) <= 0) {
            entity.data.spawnIn = between(9, 14)

            const school = entity.data.school ?? entity.id
            const size = world.count(
              (other) => isFish(other) && (other.data.school ?? other.id) === school,
            )

            if (size < 7 && world.count(isFish) < fishCap(world) && world.canBreed()) {
              world.spawn('silverfish', {
                data: { placed: 1, school, slot: size },
                x: entity.x - entity.facing * unit,
                y: entity.y + unit * 0.6,
              })
            }
          }
        }
      } else {
        world.setState(entity, 'school')
        wander(entity, world, dt, unit * 2.4, world.waterY + unit * 3, seaBottom(world) - unit * 3)
      }
    } else {
      // Followers keep a loose place behind and around the leader.
      const slot = entity.data.slot ?? 1
      const wobble = Math.sin(world.time * 2.2 + (entity.data.phase ?? 0)) * unit * 0.3

      world.setState(entity, leader.state === 'feed' ? 'feed' : 'school')
      steer(
        entity,
        leader.x - leader.facing * unit * (0.7 + (slot % 4) * 0.55),
        leader.y + ((slot % 3) - 1) * unit * 0.85 + wobble,
        unit * 4.4,
        dt,
        2.4,
      )
    }

    integrate(entity, dt)
    faceTravel(entity, 3, 0.08)
    easeTilt(entity, dt, 24, 8)

    if ((entity.data.pass ?? 0) > 0) {
      if (entity.x < -unit * 4 || entity.x > world.width + unit * 4) {
        world.remove(entity)
      }

      return
    }

    keepInSea(entity, world, world.waterY + unit * 1.6)
  },
}

// ---------------------------------------------------------------------------------------
// Penguins
// ---------------------------------------------------------------------------------------

const penguinCap = (world: EcoWorld) => (roomy(world) < 1 ? 6 : 9)

function pose(entity: EcoEntity, world: EcoWorld, name: PenguinPose) {
  world.setAsset(entity, penguinArt[name])
}

/** A penguin's own chick, if it has one. */
const chickOf = (entity: EcoEntity, world: EcoWorld) =>
  world.nearest(entity, (other) => isChick(other) && other.data.parent === entity.id)

const restingPose = (entity: EcoEntity): PenguinPose =>
  (entity.data.fed ?? 0) >= 2 ? 'full' : 'stand'

const queuing = (state: string) =>
  state === 'edge' || state === 'queue' || state === 'push' || state === 'watch'

/** The place on the deck for the `rank`th penguin in a queue at one edge, in units. */
function edgeSpot(floe: EcoEntity, world: EcoWorld, side: number, rank: number) {
  const half = deckUnits(floe, world)

  return side * Math.max(half * 0.12, half - 0.15 - rank * 0.95)
}

/** Penguins on this floe queuing at, or heading for, the `side` edge. */
function queueAt(floe: EcoEntity, world: EcoWorld, side: number, except: EcoEntity | null = null) {
  return world.entities.filter(
    (other) =>
      other !== except &&
      isPenguin(other) &&
      !other.dying &&
      (other.data.floe ?? 0) === floe.id &&
      (other.data.fishSide ?? 0) === side &&
      (queuing(other.state) || (other.data.goEdge ?? 0) === 1),
  )
}

const frontOf = (floe: EcoEntity, world: EcoWorld, side: number) =>
  queueAt(floe, world, side).find((other) => other.state === 'edge') ?? null

/** Starts out of the water: a short hop off the edge, or a proper dive. */
function penguinDive(entity: EcoEntity, world: EcoWorld, direction: number, low: boolean) {
  const unit = world.unit

  entity.data.floe = 0
  entity.data.goEdge = 0
  entity.data.fishSide = 0
  entity.data.trip = 0
  entity.data.out = 0
  entity.data.swimFor = between(10, 16)
  entity.facing = direction >= 0 ? 1 : -1
  entity.vx = entity.facing * unit * (low ? between(5, 6) : between(3.6, 4.6))
  entity.vy = -unit * (low ? between(2, 3) : between(6, 7.5))
  entity.lift = 0
  entity.fx = ''
  pose(entity, world, 'leap')
  world.setState(entity, 'dive')
}

/** Shoved in by the one behind: off the edge, windmilling. */
function shove(entity: EcoEntity, world: EcoWorld, side: number) {
  const unit = world.unit

  entity.data.floe = 0
  entity.data.goEdge = 0
  entity.data.fishSide = 0
  entity.data.trip = 0
  entity.data.out = 0
  entity.data.swimFor = between(9, 14)
  entity.data.tested = world.time
  entity.data.spin = side * between(380, 560)
  entity.facing = side >= 0 ? 1 : -1
  entity.vx = side * unit * between(3.4, 4.4)
  entity.vy = -unit * between(4, 5.4)
  entity.lift = 0
  pose(entity, world, 'flail')
  world.setState(entity, 'shoved')
}

/** Goes over the edge of the deck by accident (a skid, a tip, a fright). */
function fallOff(entity: EcoEntity, world: EcoWorld, side: number, speed = 2.6) {
  entity.data.floe = 0
  entity.data.spill = 0
  entity.data.goEdge = 0
  entity.data.fishSide = 0
  entity.data.swimFor = between(4, 7)
  entity.data.spin = side * between(260, 420)
  entity.vx = side * world.unit * speed
  entity.vy = -world.unit * 2.2
  entity.lift = 0
  pose(entity, world, 'flail')
  world.setState(entity, 'fall')
}

/** Slides a spilled rider down the tilted deck. Returns true once it has gone over the edge. */
function slideOff(entity: EcoEntity, floe: EcoEntity, world: EcoWorld, dt: number) {
  const direction = (entity.data.spill ?? 0) >= 0 ? 1 : -1
  const raw = ((entity.data.off ?? 0) + direction * 6.5 * dt) * world.unit

  entity.facing = direction
  entity.data.off = raw / world.unit

  if (Math.abs(raw) >= deckHalf(floe, world)) {
    entity.x = floe.x + direction * (world.widthOf(floe) * 0.5 + world.unit * 0.3)
    entity.vx = direction * world.unit * 3
    return true
  }

  rideAlong(entity, floe, world)

  return false
}

/** A place under the open side of a floe to rocket out of the water from. */
function launchPoint(floe: EcoEntity, world: EcoWorld, side: number, depth: number) {
  return {
    x: clamp(
      floe.x + side * (world.widthOf(floe) * 0.5 + world.unit * 1.5),
      world.unit,
      world.width - world.unit,
    ),
    y: world.waterY + world.unit * depth,
  }
}

/** Throws a swimmer out of the water in an arc that ends on the near half of the floe's deck. */
function leapOnto(entity: EcoEntity, floe: EcoEntity, world: EcoWorld, side: number, time: number) {
  const land = deckPoint(floe, world, side * deckHalf(floe, world) * between(0.15, 0.6))
  const g = world.unit * gravity
  const targetY = land.y - world.heightOf(entity) * 0.5

  entity.vx = (land.x - entity.x) / time
  entity.vy = (targetY - entity.y - 0.5 * g * time * time) / time
  entity.facing = land.x >= entity.x ? 1 : -1
  entity.data.home = floe.id
  entity.data.wet = 1
}

/** Lands a penguin coming down out of the air on a floe: on its belly, still going. */
function landPenguin(entity: EcoEntity, floe: EcoEntity, world: EcoWorld) {
  const unit = world.unit
  const half = deckHalf(floe, world)
  const dazed = entity.state === 'fly'

  board(entity, floe, world, clamp(entity.x - floe.x, -half, half))

  // Most landings are a short belly-skid. Now and then one comes in far too fast and shoots
  // straight across the ice and off the other side.
  const direction = Math.abs(entity.vx) > unit * 0.5 ? Math.sign(entity.vx) : entity.facing
  const overshoot = !dazed && Math.random() < 0.12

  entity.data.skid = direction * (overshoot ? between(5.6, 6.6) : between(1.6, 3.4))

  entity.data.hunger = (entity.data.fed ?? 0) >= 2 ? between(18, 28) : between(9, 16)
  entity.data.spin = 0
  entity.lift = 0
  entity.fx = ''
  rockFloe(floe, 2.6)

  if (dazed) {
    entity.data.dazed = between(1.6, 2.2)
    pose(entity, world, 'slide')
    world.setState(entity, 'dazed')
  } else {
    pose(entity, world, 'slide')
    world.setState(entity, 'skid')
  }

  rideAlong(entity, floe, world)
}

function penguinInAir(entity: EcoEntity, world: EcoWorld, dt: number) {
  const unit = world.unit
  const height = world.heightOf(entity)
  const before = entity.y + height * 0.45

  entity.vy += unit * gravity * dt
  integrate(entity, dt)
  entity.x = clamp(entity.x, unit, world.width - unit)

  if (entity.state === 'dive' || entity.state === 'leap') {
    entity.tilt = clamp(degrees(Math.atan2(entity.vy, Math.abs(entity.vx) + 1)), -82, 82)
  } else {
    entity.tilt += (entity.data.spin ?? 0) * dt
  }

  // Bursting out of the surface on the way up.
  if ((entity.data.wet ?? 0) > 0 && entity.y < world.waterY) {
    entity.data.wet = 0
    splashAt(world, entity.x, 2.6)
  }

  const after = entity.y + height * 0.45

  if (entity.vy > 0 && (entity.state === 'leap' || entity.state === 'fly')) {
    const floe = landingFloe(world, entity.x, before, after)

    if (floe) {
      entity.tilt = 0
      landPenguin(entity, floe, world)
      return
    }
  }

  if (entity.vy > 0 && entity.y > world.waterY + unit * 0.3) {
    splashAt(world, entity.x, entity.state === 'dive' ? 2.6 : 3)
    entity.vy *= 0.45
    entity.vx *= 0.6
    entity.tilt = 30
    entity.data.spin = 0
    entity.data.home = 0
    pose(entity, world, (entity.data.carry ?? 0) > 0 ? 'swimFish' : 'swim')
    world.setState(entity, entity.state === 'dive' || entity.state === 'shoved' ? 'swim' : 'flee')

    if (entity.state === 'flee') {
      entity.data.swimFor = 0
    }
  }
}

/** On the ice: everything a penguin does when it is not in the water. */
function penguinOnDeck(entity: EcoEntity, floe: EcoEntity, world: EcoWorld, dt: number) {
  const unit = world.unit
  const half = deckUnits(floe, world)
  const off = entity.data.off ?? 0

  // Washed, tipped or cracked off.
  if ((entity.data.spill ?? 0) !== 0 && entity.state !== 'tumble') {
    entity.lift = 0
    pose(entity, world, 'flail')
    world.setState(entity, 'tumble')
  }

  if (entity.state === 'tumble') {
    if (slideOff(entity, floe, world, dt)) {
      fallOff(entity, world, (entity.data.spill ?? 1) >= 0 ? 1 : -1, 3)
    }

    return
  }

  // A ship's horn or a breach right beside the ice: everybody jumps.
  if (
    (entity.data.scare ?? 0) > 2.4 &&
    entity.state !== 'startle' &&
    entity.state !== 'skid' &&
    entity.state !== 'brood'
  ) {
    entity.data.scare = 2.4
    pose(entity, world, 'flail')
    world.setState(entity, 'startle')
  }

  switch (entity.state) {
    case 'skid': {
      // Belly-first, still going: friction, bowling, and sometimes straight off the far side.
      const skid = entity.data.skid ?? 0
      const next = skid - Math.sign(skid) * 6.2 * dt

      entity.facing = skid >= 0 ? 1 : -1
      entity.data.off = off + skid * dt

      if (Math.abs(entity.data.off ?? 0) > half) {
        fallOff(entity, world, skid >= 0 ? 1 : -1, Math.abs(skid))
        return
      }

      const struck = world.entities.find(
        (other) =>
          other !== entity &&
          !other.dying &&
          (other.data.floe ?? 0) === floe.id &&
          (isPenguin(other) || isChick(other)) &&
          ((other.data.off ?? 0) - (entity.data.off ?? 0)) * Math.sign(skid) > 0 &&
          Math.abs((other.data.off ?? 0) - (entity.data.off ?? 0)) < 0.8,
      )

      if (struck && Math.abs(skid) > 1.4) {
        if (isPenguin(struck) && struck.state !== 'brood' && struck.state !== 'skid') {
          // Strike: the one it hits goes sliding on, and it stops.
          struck.data.skid = skid * 0.85
          struck.data.goEdge = 0
          struck.data.fishSide = 0
          pose(struck, world, 'slide')
          world.setState(struck, 'skid')
          entity.data.skid = skid * 0.25
        } else {
          // A brooding parent or a chick: it stops dead, nose to tummy.
          entity.data.skid = 0
        }
      } else {
        entity.data.skid = Math.sign(next) === Math.sign(skid) ? next : 0
      }

      if (Math.abs(entity.data.skid ?? 0) < 0.25) {
        entity.data.skid = 0
        pose(entity, world, restingPose(entity))
        world.setState(entity, 'land')
      }

      rideAlong(entity, floe, world)
      return
    }

    case 'dazed': {
      rideAlong(entity, floe, world)

      if (countDown(entity, 'dazed', dt) <= 0) {
        pose(entity, world, restingPose(entity))
        world.setState(entity, 'land')
      }

      return
    }

    case 'land': {
      rideAlong(entity, floe, world)

      if (entity.t > 0.4) {
        entity.data.next = between(0.6, 1.6)
        world.setState(entity, 'stand')
      }

      return
    }

    case 'startle': {
      entity.lift = Math.sin(Math.min(1, entity.t / 0.55) * Math.PI) * unit * 1.1
      rideAlong(entity, floe, world)

      if (entity.t > 0.55) {
        entity.lift = 0

        if (Math.abs(off) > half * 0.78) {
          fallOff(entity, world, off >= 0 ? 1 : -1)
          return
        }

        pose(entity, world, restingPose(entity))
        entity.data.next = between(0.3, 1)
        world.setState(entity, 'stand')
      }

      return
    }

    case 'waddle':
    case 'slide':
    case 'panic': {
      const goal = (entity.data.goal ?? 0) * unit
      const now = off * unit
      const pace =
        unit *
        (entity.state === 'slide'
          ? 4.6
          : entity.state === 'panic'
            ? 2.8
            : (entity.data.fed ?? 0) >= 2
              ? 1
              : 1.35)
      const step = clamp(goal - now, -pace * dt, pace * dt)

      entity.facing = goal >= now ? 1 : -1
      entity.data.off = (now + step) / unit
      rideAlong(entity, floe, world)

      if (Math.abs(goal - now) > unit * 0.06) {
        return
      }

      const purpose = entity.data.goEdge ?? 0

      entity.data.goEdge = 0

      if (purpose === 2 || purpose === 3) {
        penguinDive(entity, world, entity.facing, purpose === 3)
        return
      }

      if (purpose === 1) {
        const side = (entity.data.fishSide ?? 1) >= 0 ? 1 : -1

        entity.facing = side

        if (!frontOf(floe, world, side)) {
          entity.data.hesitate = between(1.8, 3.2)
          pose(entity, world, 'peer')
          world.setState(entity, 'edge')
        } else {
          entity.data.pushIn = between(0.9, 2)
          pose(entity, world, 'stand')
          world.setState(entity, 'queue')
        }

        return
      }

      if (entity.state === 'panic') {
        entity.data.hunger = between(5, 9)
      }

      pose(entity, world, restingPose(entity))
      entity.data.next = between(1.2, 3.4)
      world.setState(entity, 'stand')
      return
    }

    case 'edge': {
      const side = (entity.data.fishSide ?? 1) >= 0 ? 1 : -1

      entity.facing = side
      pose(entity, world, 'peer')
      rideAlong(entity, floe, world)

      // It has seen the shadow under the ice, or the head that just came up: back off.
      const below = { x: entity.x + side * unit * 1.5, y: world.waterY + unit * 2 }
      const lurker = world.nearest(
        below,
        (other) => isLeopard(other) && (other.state === 'lurk' || other.state === 'peek'),
        unit * 5,
      )

      if (lurker && (lurker.state === 'peek' || chance(0.12, dt))) {
        for (const other of queueAt(floe, world, side)) {
          other.data.goal = -side * between(0.15, 0.7) * half
          other.data.goEdge = 0
          other.data.fishSide = 0
          pose(other, world, 'squawk')
          world.setState(other, 'panic')
        }

        return
      }

      if (entity.t > (entity.data.hesitate ?? 2.4)) {
        const pusher = queueAt(floe, world, side, entity).find((other) => other.state === 'queue')

        // Alone, it goes in by itself in the end. With somebody behind, it waits to be helped.
        if (!pusher || entity.t > (entity.data.hesitate ?? 2.4) + 4) {
          penguinDive(entity, world, side, false)
        }
      }

      return
    }

    case 'queue': {
      const side = (entity.data.fishSide ?? 1) >= 0 ? 1 : -1
      const front = frontOf(floe, world, side)

      if (!front) {
        // The one in front has gone: step up to the edge.
        entity.data.goal = edgeSpot(floe, world, side, 0)
        entity.data.goEdge = 1
        pose(entity, world, 'waddle')
        world.setState(entity, 'waddle')
        return
      }

      const ahead = queueAt(floe, world, side, entity).filter(
        (other) => Math.abs(other.data.off ?? 0) > Math.abs(off),
      ).length
      const spot = edgeSpot(floe, world, side, ahead) * unit
      const now = off * unit

      entity.facing = side
      entity.data.off = (now + clamp(spot - now, -unit * dt, unit * dt)) / unit
      pose(entity, world, 'stand')
      rideAlong(entity, floe, world)

      if (ahead === 1 && countDown(entity, 'pushIn', dt) <= 0 && front.t > 0.9) {
        world.setState(entity, 'push')
      }

      return
    }

    case 'push': {
      const side = (entity.data.fishSide ?? 1) >= 0 ? 1 : -1

      rideAlong(entity, floe, world)

      if (entity.t > 0.22 && !entity.data.pushed) {
        const front = frontOf(floe, world, side)

        entity.data.pushed = 1

        if (front) {
          shove(front, world, side)
          floe.data.testId = front.id
          floe.data.testAt = world.time

          for (const other of queueAt(floe, world, side)) {
            if (other.state === 'queue') {
              world.setState(other, 'watch')
            }
          }
        }
      }

      if (entity.t > 0.5) {
        entity.data.pushed = 0
        world.setState(entity, 'watch')
      }

      return
    }

    case 'watch': {
      const side = (entity.data.fishSide ?? 1) >= 0 ? 1 : -1

      entity.facing = side
      pose(entity, world, 'peer')
      rideAlong(entity, floe, world)

      if (entity.t > 1.5) {
        const test = world.byId(floe.data.testId ?? null)

        if (test && isPenguin(test)) {
          // It is fine down there: in they all go.
          entity.data.goal = edgeSpot(floe, world, side, 0)
          entity.data.goEdge = 2
          pose(entity, world, 'waddle')
          world.setState(entity, 'waddle')
        } else {
          // It is not fine down there.
          entity.data.goal = -side * between(0.15, 0.7) * half
          entity.data.goEdge = 0
          entity.data.fishSide = 0
          pose(entity, world, 'squawk')
          world.setState(entity, 'panic')
        }
      }

      return
    }

    case 'squawk':
    case 'shield': {
      pose(entity, world, 'squawk')
      rideAlong(entity, floe, world)

      if (entity.t > (entity.state === 'shield' ? 1.8 : 1.2)) {
        pose(entity, world, restingPose(entity))
        world.setState(entity, 'stand')
      }

      return
    }

    case 'gulp': {
      pose(entity, world, 'gulp')
      rideAlong(entity, floe, world)

      if (entity.t > 1.4) {
        entity.data.fed = Math.min(4, (entity.data.fed ?? 0) + 1)
        entity.data.hunger = between(16, 26)
        pose(entity, world, restingPose(entity))
        entity.data.next = between(1.5, 3)
        world.setState(entity, 'stand')
      }

      return
    }

    case 'feed': {
      // Bowing into the chick's open beak with the fish.
      rideAlong(entity, floe, world)

      if (entity.t > 0.55 && (entity.data.carry ?? 0) > 0) {
        const chick = world.byId(entity.targetId)

        entity.data.carry = 0

        if (chick && isChick(chick)) {
          chick.data.meals = (chick.data.meals ?? 0) + 1
          chick.data.joy = 1.6
        }
      }

      if (entity.t > 1.3) {
        entity.targetId = null
        entity.data.hunger = between(8, 14)
        pose(entity, world, restingPose(entity))
        entity.data.next = between(1, 2)
        world.setState(entity, 'stand')
      }

      return
    }

    case 'bow': {
      rideAlong(entity, floe, world)

      if (entity.t > 1.6) {
        if ((entity.data.lay ?? 0) > 0) {
          entity.data.lay = 0
          entity.data.egg = between(14, 18)
          pose(entity, world, 'brood')
          world.setState(entity, 'brood')
          return
        }

        pose(entity, world, restingPose(entity))
        world.setState(entity, 'stand')
      }

      return
    }

    case 'brood': {
      // Egg on its feet, belly over it. It shuffles a little but never leaves it.
      pose(entity, world, 'brood')

      if (countDown(entity, 'shuffle', dt) <= 0) {
        entity.data.shuffle = between(3, 6)
        entity.data.goal = clamp(off + between(-0.5, 0.5), -half * 0.8, half * 0.8)
      }

      const goal = (entity.data.goal ?? off) * unit
      const now = off * unit

      entity.data.off = (now + clamp(goal - now, -unit * 0.35 * dt, unit * 0.35 * dt)) / unit
      rideAlong(entity, floe, world)

      if (countDown(entity, 'egg', dt) <= 0) {
        entity.data.egg = 0

        if (world.canBreed()) {
          const chick = world.spawn('penguin-chick', {
            countAs: null,
            data: { parent: entity.id },
            facing: entity.facing,
            x: entity.x,
          })

          if (chick) {
            board(chick, floe, world, (off + entity.facing * 0.7) * unit)
            rideAlong(chick, floe, world)
          }
        }

        pose(entity, world, 'stand')
        entity.data.next = between(1, 2)
        world.setState(entity, 'bow')
      }

      return
    }

    case 'huddle': {
      const friend = world.nearest(
        entity,
        (other) => (penguinOnIce(other) || isChick(other)) && (other.data.floe ?? 0) === floe.id,
        unit * 12,
      )

      if (friend) {
        const side = off >= (friend.data.off ?? 0) ? 1 : -1
        const goal = ((friend.data.off ?? 0) + side * 0.85) * unit
        const now = off * unit

        if (Math.abs(goal - now) > unit * 0.1) {
          entity.facing = goal >= now ? 1 : -1
          entity.data.off = (now + clamp(goal - now, -unit * 1.2 * dt, unit * 1.2 * dt)) / unit
        } else {
          entity.facing = -side as 1 | -1
        }
      }

      pose(entity, world, 'huddle')
      rideAlong(entity, floe, world)

      if (!isSnowedOn(entity)) {
        pose(entity, world, restingPose(entity))
        entity.data.next = between(1, 2.5)
        world.setState(entity, 'stand')
      }

      return
    }

    default:
      penguinStand(entity, floe, world, dt)
  }
}

/** Standing about on the ice, deciding what to do next. */
function penguinStand(entity: EcoEntity, floe: EcoEntity, world: EcoWorld, dt: number) {
  const unit = world.unit
  const half = deckUnits(floe, world)
  const off = entity.data.off ?? 0

  world.setState(entity, 'stand')
  pose(entity, world, restingPose(entity))
  rideAlong(entity, floe, world)

  // A skua close overhead gets seen off, if the penguin spots it in time.
  const thief = world.nearest(
    { x: entity.x, y: midY(entity, world) },
    (other) =>
      isSkua(other) &&
      (other.state === 'buzz' || other.state === 'swoop' || other.state === 'carry'),
    unit * 4,
  )

  if (thief && chance(4, dt)) {
    entity.facing = thief.x >= entity.x ? 1 : -1
    world.setState(entity, chickOf(entity, world) ? 'shield' : 'squawk')
    return
  }

  if (isSnowedOn(entity)) {
    world.setState(entity, 'huddle')
    return
  }

  // Digesting: a full penguin slowly gets hungry again.
  if ((entity.data.fed ?? 0) > 0 && countDown(entity, 'digest', dt) <= 0) {
    entity.data.digest = 40
    entity.data.fed = (entity.data.fed ?? 0) - 1
  }

  // Home with a fish: the chick gets it if there is one, otherwise down it goes.
  if ((entity.data.carry ?? 0) > 0) {
    const chick =
      chickOf(entity, world) ??
      world.nearest(entity, (other) => isChick(other) && (other.data.floe ?? 0) === floe.id)

    if (chick && (chick.data.floe ?? 0) === floe.id) {
      const gap = (chick.data.off ?? 0) - off

      if (Math.abs(gap) < 1.15) {
        entity.facing = gap >= 0 ? 1 : -1
        entity.targetId = chick.id
        chick.data.begFor = 1.4
        chick.facing = entity.facing === 1 ? -1 : 1
        world.setState(entity, 'feed')
        return
      }

      entity.data.goal = clamp((chick.data.off ?? 0) - Math.sign(gap) * 0.9, -half, half)
      pose(entity, world, 'waddle')
      world.setState(entity, 'waddle')
      return
    }

    entity.data.carry = 0
    world.setState(entity, 'gulp')
    return
  }

  // Two fed penguins side by side become a pair with an egg.
  if (
    (entity.data.fed ?? 0) >= 1 &&
    (entity.data.pairCool ?? 0) <= 0 &&
    world.canBreed() &&
    world.count((other) => isPenguin(other) || isChick(other) || isEgg(other)) <
      penguinCap(world) &&
    world.count((other) => isChick(other) || isEgg(other) || other.state === 'brood') < 2
  ) {
    const mate = world.nearest(
      entity,
      (other) =>
        penguinOnIce(other) &&
        (other.data.floe ?? 0) === floe.id &&
        other.state === 'stand' &&
        (other.data.fed ?? 0) >= 1 &&
        (other.data.pairCool ?? 0) <= 0,
      unit * 5,
    )

    if (mate) {
      for (const bird of [entity, mate]) {
        bird.data.pairCool = between(50, 70)
        world.setState(bird, 'bow')
      }

      entity.facing = mate.x >= entity.x ? 1 : -1
      mate.facing = entity.facing === 1 ? -1 : 1
      entity.data.lay = 1
      return
    }
  }

  if (countDown(entity, 'next', dt) > 0) {
    return
  }

  entity.data.next = between(1.6, 4)

  // With a chick to feed it goes fishing sooner.
  if ((entity.data.hunger ?? 0) <= 0 || (chickOf(entity, world) && (entity.data.hunger ?? 0) < 6)) {
    goFish(entity, floe, world)
    return
  }

  const roll = Math.random()

  if (roll < 0.45) {
    entity.data.goal = pickSpot(floe, world, entity) / unit
    pose(entity, world, 'waddle')
    world.setState(entity, 'waddle')
  } else if (roll < 0.62 && half > 1.8 && (entity.data.fed ?? 0) < 2) {
    entity.data.goal = (off >= 0 ? -1 : 1) * between(0.4, 0.9) * half
    pose(entity, world, 'slide')
    world.setState(entity, 'slide')
  } else {
    entity.facing = entity.facing === 1 ? -1 : 1
  }
}

/** Off to fish: to the edge with open water, joining the queue if there is one. */
function goFish(entity: EcoEntity, floe: EcoEntity, world: EcoWorld) {
  const off = entity.data.off ?? 0
  const already = world.entities.find(
    (other) =>
      other !== entity &&
      isPenguin(other) &&
      (other.data.floe ?? 0) === floe.id &&
      (other.data.fishSide ?? 0) !== 0,
  )
  const side = already
    ? (already.data.fishSide ?? 1) >= 0
      ? 1
      : -1
    : clearSide(floe, world, off >= 0 ? 1 : -1)
  const rank = queueAt(floe, world, side, entity).length
  const goal = edgeSpot(floe, world, side, rank)
  const slide = Math.abs(goal - off) > 1.6 && Math.random() < 0.35

  entity.data.fishSide = side
  entity.data.goal = goal
  entity.data.goEdge = 1
  pose(entity, world, slide ? 'slide' : 'waddle')
  world.setState(entity, slide ? 'slide' : 'waddle')

  // Fishing is catching: others on the floe tag along, so a queue forms.
  for (const other of world.entities) {
    if (
      other !== entity &&
      isPenguin(other) &&
      (other.data.floe ?? 0) === floe.id &&
      other.state === 'stand' &&
      (other.data.carry ?? 0) === 0 &&
      Math.random() < 0.5
    ) {
      other.data.hunger = Math.min(other.data.hunger ?? 0, between(0, 0.6))
      other.data.next = Math.min(other.data.next ?? 0, between(0.2, 1.2))
    }
  }
}

/** In the water: fishing, fleeing, and going home. */
function penguinAtSeaTick(entity: EcoEntity, world: EcoWorld, dt: number) {
  const unit = world.unit
  const here = { x: entity.x, y: entity.y }
  const carrying = (entity.data.carry ?? 0) > 0
  const threat =
    world.nearest(here, isLeopardAttacking, unit * 8.5) ??
    world.nearest(here, isLeopardAbout, unit * 2.6) ??
    world.nearest(here, isOrcaHunting, unit * 6) ??
    world.nearest(here, isOrca, unit * 3)
  const fleeing = threat !== null
  const full = (entity.data.trip ?? 0) >= 2

  entity.data.out = (entity.data.out ?? 0) + dt
  countDown(entity, 'swimFor', dt)

  // Swallowing a catch, nose up, in the middle of the water.
  if (entity.state === 'eat') {
    entity.vx *= Math.exp(-dt * 3)
    entity.vy *= Math.exp(-dt * 3)
    integrate(entity, dt)
    entity.tilt += (-15 - entity.tilt) * Math.min(1, dt * 6)
    pose(entity, world, 'gulp')
    keepInSea(entity, world, world.waterY + unit * 0.9)

    if (entity.t > 1.4) {
      entity.data.fed = Math.min(4, (entity.data.fed ?? 0) + 1)
      entity.data.trip = (entity.data.trip ?? 0) + 1
      entity.data.gulp = 0.6
      world.setState(entity, 'swim')
    }

    return
  }

  const swimPose: PenguinPose = carrying ? 'swimFish' : 'swim'

  if (!threat && (entity.data.scare ?? 0) > 0) {
    // A ship overhead: down and away until it has passed.
    const away = entity.x >= (entity.data.scareX ?? entity.x) ? 1 : -1

    pose(entity, world, swimPose)
    world.setState(entity, 'flee')
    steer(entity, entity.x + away * unit * 8, world.waterY + unit * 8, unit * 11, dt, 5)
  } else if (
    fleeing ||
    carrying ||
    entity.state === 'approach' ||
    entity.state === 'porpoise' ||
    (entity.data.swimFor ?? 0) <= 0 ||
    (full && (entity.data.out ?? 0) > 6)
  ) {
    // Home: find ice, get beside it, and rocket out.
    let floe = world.byId(entity.data.home ?? null)

    if (!floe || !isFloe(floe)) {
      floe = homeFloe(world, entity.x, 1.25)
      entity.data.home = floe?.id ?? 0
      entity.data.side = 0
    }

    if (floe) {
      if (!entity.data.side) {
        entity.data.side = clearSide(floe, world, entity.x >= floe.x ? 1 : -1)
      }

      const side = (entity.data.side ?? 1) >= 0 ? 1 : -1
      const from = launchPoint(floe, world, side, 2.6)
      const gap = Math.hypot(from.x - entity.x, from.y - entity.y)

      if (gap < unit * 1.1) {
        leapOnto(entity, floe, world, side, 0.62)
        pose(entity, world, carrying ? 'swimFish' : 'leap')
        world.setState(entity, 'leap')
        return
      }

      // A long way off and in no danger: porpoise there, in and out of the surface.
      if (!fleeing && Math.abs(from.x - entity.x) > unit * 7 && entity.state !== 'approach') {
        world.setState(entity, 'porpoise')
        entity.data.hop = (entity.data.hop ?? 0) + dt * 3.6

        const wave = Math.sin(entity.data.hop ?? 0)
        const before = entity.y

        entity.facing = from.x >= entity.x ? 1 : -1
        entity.vx = entity.facing * unit * 8
        entity.x += entity.vx * dt
        entity.y = world.waterY + unit * (1 - Math.max(0, wave) * 2.6 - Math.min(0, wave) * 0.4)
        entity.vy = (entity.y - before) / Math.max(dt, 0.001)
        entity.tilt = clamp(degrees(Math.atan2(entity.vy, Math.abs(entity.vx))), -55, 55)

        if (before >= world.waterY !== entity.y >= world.waterY) {
          splashAt(world, entity.x, 1.8)
        }

        pose(entity, world, carrying ? 'swimFish' : entity.y < world.waterY ? 'leap' : 'swim')
        return
      }

      pose(entity, world, swimPose)
      world.setState(entity, fleeing ? 'flee' : 'approach')
      steer(entity, from.x, from.y, unit * (fleeing ? 12.5 : 10), dt, 5)
    } else if (threat) {
      world.setState(entity, 'flee')
      evade(entity, threat, world, unit * 12.5, dt)
    } else {
      entity.data.swimFor = 4
    }
  } else {
    // Fishing: pick one fish and chase that one fish.
    let prey = world.byId(entity.targetId)

    if (!prey || !isFish(prey)) {
      prey = world.nearest(here, isFish, unit * 30)
      entity.targetId = prey?.id ?? null
    }

    pose(entity, world, 'swim')

    if (prey && countDown(entity, 'gulp', dt) <= 0) {
      world.setState(entity, 'chase')

      const gap = steer(entity, prey.x, prey.y, unit * 10, dt, 3.8)

      if (gap < unit * 1.2) {
        // A darting fish is harder to snap up than one that has not seen it coming.
        if (Math.random() < (prey.state === 'dart' ? 0.4 : 0.75)) {
          world.remove(prey)
          entity.targetId = null

          if (chickOf(entity, world) || Math.random() < 0.3) {
            // Hold on to it and take it home.
            entity.data.carry = 1
            entity.data.swimFor = 0
            pose(entity, world, 'swimFish')
            world.setState(entity, 'approach')
          } else {
            entity.data.trip = (entity.data.trip ?? 0) + 1
            world.setState(entity, 'eat')
          }

          return
        }

        // Missed: a moment to turn round.
        entity.data.gulp = 0.4
      }
    } else {
      world.setState(entity, 'swim')
      wander(entity, world, dt, unit * 5.2, world.waterY + unit * 2, world.waterY + unit * 9, 2.4)

      // No fish at all: it does not stay out long.
      if (!prey) {
        countDown(entity, 'swimFor', dt * 2)
      }
    }
  }

  integrate(entity, dt)
  faceTravel(entity, 6, 0.1)
  easeTilt(entity, dt, 50, 9)
  keepInSea(entity, world, world.waterY + unit * 0.9)
}

const penguin: EcoSpecies = {
  anchor: 'center',
  asset: penguinArt.stand,
  init(entity, world) {
    tapped(entity, world)

    const span = openWater(world)

    if ((entity.data.at ?? -1) >= 0) {
      entity.x = span.left + (entity.data.at ?? 0.5) * (span.right - span.left)
    }

    entity.data.hunger ??= between(4, 10)
    entity.data.next = between(1, 3)
    entity.data.fed ??= 0
    entity.data.digest = 40

    // Spat out of a whale, or grown from a chick: the caller places it.
    if (entity.state === 'fly') {
      entity.data.spin = (entity.vx >= 0 ? 1 : -1) * between(380, 560)
      pose(entity, world, 'flail')
      return
    }

    if ((entity.data.placed ?? 0) > 0) {
      return
    }

    const floe = homeFloe(world, entity.x, 1.25)

    if (floe) {
      const room = deckRoom(floe, world) >= 1.25

      board(entity, floe, world, room ? pickSpot(floe, world, entity) : 0)
      rideAlong(entity, floe, world)
    } else {
      entity.data.swimFor = 6
      entity.y = world.waterY + world.unit * between(2, 5)
      pose(entity, world, 'swim')
      world.setState(entity, 'swim')
    }
  },
  layer: 'front',
  play: {
    look(entity, world, moving) {
      if (ridden(entity, world)) {
        if (entity.data.playBrood) {
          return { asset: penguinArt.brood, state: 'brood' }
        }

        return moving
          ? { asset: penguinArt.waddle, state: 'waddle' }
          : { asset: penguinArt[restingPose(entity)], state: 'stand' }
      }

      if (entity.data.playAir) {
        return { asset: penguinArt.leap, state: 'dive' }
      }

      return {
        asset: (entity.data.carry ?? 0) > 0 ? penguinArt.swimFish : penguinArt.swim,
        state: 'swim',
      }
    },
    release(entity, world) {
      if (ridden(entity, world)) {
        entity.data.goal = entity.data.off ?? 0
        entity.data.hunger = Math.max(entity.data.hunger ?? 0, 4)
        world.setState(entity, entity.data.playBrood ? 'brood' : 'stand')
        pose(entity, world, entity.data.playBrood ? 'brood' : restingPose(entity))
        return
      }

      entity.data.home = 0
      entity.data.out = 0
      entity.data.swimFor = between(5, 9)

      if (!entity.data.playAir) {
        world.setState(entity, 'swim')
      }
    },
    speed: 8,
    steer: steerRider(penguinStyle),
    take: takeRider(penguinStyle),
  },
  rest(entity, world) {
    const floe = ridden(entity, world)

    if (floe) {
      entity.lift = 0
      rideAlong(entity, floe, world)
    }
  },
  size: [3.1, 3.5],
  state: 'stand',
  strongVs: ['silverfish', 'skua'],
  tags: ['penguin', 'bird', 'prey', 'swimmer'],
  weakTo: ['leopard-seal'],
  tick(entity, world, dt) {
    meltSnowed(entity, dt)
    countDown(entity, 'scare', dt)
    countDown(entity, 'pairCool', dt)

    if (inAir(entity)) {
      penguinInAir(entity, world, dt)
      return
    }

    if (aboard(entity)) {
      const floe = ridden(entity, world)

      countDown(entity, 'hunger', dt)

      if (floe) {
        penguinOnDeck(entity, floe, world, dt)
      } else {
        // The ice went from under its feet.
        fallOff(entity, world, entity.facing, 1)
      }

      return
    }

    penguinAtSeaTick(entity, world, dt)
  },
}

// ---------------------------------------------------------------------------------------
// Eggs and chicks
// ---------------------------------------------------------------------------------------

/**
 * An egg out from under its parent: carried off by a skua, falling, lying on the ice waiting
 * to be picked up, or sinking. A brooded egg is not an entity: it is drawn on the parent.
 */
const penguinEgg: EcoSpecies = {
  anchor: 'center',
  asset: art('penguin-egg'),
  countAs: null,
  init(entity) {
    entity.facing = 1
    entity.data.hatch ??= between(10, 16)
  },
  layer: 'front',
  size: [0.78, 0.86],
  state: 'carried',
  tags: ['prey'],
  weakTo: ['skua'],
  tick(entity, world, dt) {
    const unit = world.unit

    if (entity.state === 'carried') {
      const thief = world.byId(entity.targetId)

      if (!thief || !isSkua(thief) || thief.state !== 'carry') {
        // Let go of in mid-air.
        entity.vx = thief ? thief.vx * 0.5 : 0
        entity.vy = 0
        world.setState(entity, 'fall')
        return
      }

      entity.x = thief.x + thief.facing * world.widthOf(thief) * 0.05
      entity.y = thief.y + world.heightOf(thief) * 0.38
      entity.tilt = Math.sin(world.time * 9) * 12
      return
    }

    if (entity.state === 'fall') {
      const before = entity.y + world.heightOf(entity) * 0.5

      entity.vy += unit * gravity * dt
      integrate(entity, dt)
      entity.tilt += dt * 400

      const floe =
        entity.vy > 0
          ? landingFloe(world, entity.x, before, entity.y + world.heightOf(entity) * 0.5)
          : null

      if (floe) {
        // Caught by the ice. The colony will want it back.
        board(entity, floe, world, entity.x - floe.x)
        entity.tilt = 0
        world.setState(entity, 'lie')
        rideAlong(entity, floe, world)
        return
      }

      if (entity.y > world.waterY + unit * 0.2) {
        splashAt(world, entity.x, 1.4)
        entity.vx *= 0.2
        entity.vy = unit * 0.8
        world.setState(entity, 'sink')
      }

      return
    }

    if (entity.state === 'sink') {
      entity.vx *= Math.exp(-dt)
      integrate(entity, dt)
      entity.tilt += dt * 30
      entity.scale = Math.max(0.1, 1 - entity.t / 5)

      if (entity.t > 5 || entity.y > world.groundY) {
        world.remove(entity)
      }

      return
    }

    // Lying on the ice.
    const floe = ridden(entity, world)

    if (!floe || (entity.data.spill ?? 0) !== 0) {
      entity.data.floe = 0
      entity.vy = 0
      world.setState(entity, 'fall')
      return
    }

    rideAlong(entity, floe, world)
    entity.fx = entity.t > (entity.data.hatch ?? 12) - 3 ? 'wobble' : ''

    // The nearest grown-up on the ice comes for it, tucks it on its feet and broods it.
    const keeper =
      world.byId(entity.data.parent ?? null) ??
      world.nearest(entity, (other) => penguinOnIce(other) && (other.data.floe ?? 0) === floe.id)

    if (keeper && isPenguin(keeper) && (keeper.data.floe ?? 0) === floe.id) {
      const gap = (entity.data.off ?? 0) - (keeper.data.off ?? 0)

      if (Math.abs(gap) < 0.7 && keeper.state !== 'brood' && !inAir(keeper)) {
        keeper.data.egg = Math.max(4, (entity.data.hatch ?? 12) - entity.t)
        world.setAsset(keeper, penguinArt.brood)
        world.setState(keeper, 'brood')
        world.remove(entity)
        return
      }

      if (keeper.state === 'stand') {
        keeper.data.goal = entity.data.off ?? 0
        keeper.data.goEdge = 0
        world.setAsset(keeper, penguinArt.waddle)
        world.setState(keeper, 'waddle')
      }
    }

    if (entity.t > (entity.data.hatch ?? 12) && world.canBreed()) {
      const chick = world.spawn('penguin-chick', {
        countAs: null,
        data: { parent: keeper?.id ?? 0 },
        x: entity.x,
      })

      if (chick) {
        board(chick, floe, world, (entity.data.off ?? 0) * unit)
        rideAlong(chick, floe, world)
      }

      world.remove(entity)
    }
  },
}

/**
 * The chick: follows its parent about, waits at the edge while it fishes, begs when it comes
 * back, runs to catch up when left behind, and hides by its parent's feet when a skua is about.
 */
const penguinChick: EcoSpecies = {
  anchor: 'bottom',
  asset: chickArt,
  countAs: null,
  init(entity) {
    entity.data.grow = between(55, 70)
    entity.data.next = between(1, 2)
  },
  layer: 'front',
  play: {
    look: (entity, world, moving) =>
      ridden(entity, world)
        ? { asset: moving ? chickRunArt : chickArt, state: moving ? 'run' : 'peep' }
        : { asset: chickBegArt, state: 'paddle' },
    // Its own tick knows where it is and what to do about it.
    release: (entity, world) => world.setState(entity, ridden(entity, world) ? 'peep' : 'paddle'),
    speed: 3.6,
    steer: steerRider(littleStyle),
    take: takeRider(littleStyle),
  },
  rest(entity, world) {
    const floe = ridden(entity, world)

    if (floe) {
      entity.lift = 0
      rideAlong(entity, floe, world)
    }
  },
  size: [1.65, 1.8],
  state: 'peep',
  tags: ['penguin', 'prey'],
  weakTo: ['skua'],
  tick(entity, world, dt) {
    const unit = world.unit

    meltSnowed(entity, dt)
    entity.scale = Math.min(1.45, 1 + (entity.data.meals ?? 0) * 0.12 + entity.age * 0.003)

    const joy = countDown(entity, 'joy', dt)
    const begging = countDown(entity, 'begFor', dt) > 0
    const floe = ridden(entity, world)

    if (!floe || (entity.data.spill ?? 0) !== 0) {
      // In the water: paddle for the nearest ice and scramble back up.
      const refuge = floeFor(world, entity.x, 0.7) ?? nearestFloe(world, entity.x)

      if (aboard(entity)) {
        entity.data.floe = 0
        entity.data.spill = 0
        splashAt(world, entity.x, 1.8)
      }

      world.setAsset(entity, chickBegArt)
      world.setState(entity, 'paddle')
      entity.tilt = Math.sin(world.time * 9 + entity.id) * 8
      entity.lift = Math.sin(world.time * 5 + entity.id) * unit * 0.08
      entity.y = world.waterY + world.heightOf(entity) * 0.42

      if (refuge) {
        const edge = world.widthOf(refuge) * 0.5
        const gap = refuge.x - entity.x

        entity.facing = gap >= 0 ? 1 : -1
        entity.x += entity.facing * Math.min(Math.abs(gap), unit * 2.2 * dt)

        if (Math.abs(gap) < edge + unit * 0.2) {
          board(entity, refuge, world, clamp(-gap, -edge, edge) * 0.7)
          entity.tilt = 0
          entity.lift = 0
          world.setState(entity, 'peep')
        }
      }

      return
    }

    // Grown and fed: it is a penguin now.
    if (
      entity.age > (entity.data.grow ?? 60) - (entity.data.meals ?? 0) * 8 &&
      world.canBreed() &&
      world.count(isPenguin) < penguinCap(world) + 2
    ) {
      const adult = world.spawn('penguin', {
        countAs: 'penguin',
        data: { fed: 1, hunger: between(5, 9), placed: 1 },
        facing: entity.facing,
        x: entity.x,
      })

      if (adult) {
        board(adult, floe, world, (entity.data.off ?? 0) * unit)
        rideAlong(adult, floe, world)
        world.setState(adult, 'land')
      }

      world.remove(entity)
      return
    }

    const off = entity.data.off ?? 0
    const parent =
      world.byId(entity.data.parent ?? null) ??
      world.nearest(entity, (other) => penguinOnIce(other) && (other.data.floe ?? 0) === floe.id)
    const parentHere = parent && isPenguin(parent) && (parent.data.floe ?? 0) === floe.id
    const skua = world.nearest(
      entity,
      (other) => isSkua(other) && other.state !== 'driven' && other.state !== 'away',
      unit * 7,
    )
    let goal = off
    let pace = unit * 1.4
    let look = 'peep'

    if (skua && parentHere && parent) {
      // Tuck in by the parent's feet.
      goal = (parent.data.off ?? 0) + parent.facing * 0.25
      pace = unit * 3
      look = 'hide'
      entity.facing = parent.facing
    } else if (begging || (joy > 0 && parentHere)) {
      look = joy > 0 ? 'fed' : 'beg'
    } else if (parentHere && parent) {
      const gap = (parent.data.off ?? 0) - off

      if (Math.abs(gap) > ((entity.data.running ?? 0) > 0 ? 1.2 : 2.4)) {
        // Left behind: run!
        goal = (parent.data.off ?? 0) - Math.sign(gap) * 0.9
        pace = unit * 3.2
        look = 'run'
      } else if (
        Math.abs(gap) > ((entity.data.following ?? 0) > 0 ? 0.95 : 1.4) &&
        countDown(entity, 'next', dt) <= 0
      ) {
        // Trotting after its parent, a step behind.
        goal = (parent.data.off ?? 0) - Math.sign(gap) * 0.9
        look = 'follow'
      }

      entity.data.following = look === 'follow' ? 1 : 0
      entity.data.running = look === 'run' ? 1 : 0

      // A parent coming home with a fish: run to it and beg.
      if ((parent.data.carry ?? 0) > 0) {
        goal = (parent.data.off ?? 0) - Math.sign(gap || 1) * 0.9
        pace = unit * 3
        look = Math.abs(gap) < 1.3 ? 'beg' : 'run'
      }
    } else {
      // Its parent is out fishing: it waits at the edge it went in from, calling.
      const side = off >= 0 ? 1 : -1

      goal = side * deckUnits(floe, world) * 0.7
      look = 'wait'
      entity.facing = side
    }

    if (isSnowedOn(entity) && look !== 'hide' && look !== 'run') {
      look = 'huddle'
    }

    const now = off * unit
    const target = clamp(goal, -deckUnits(floe, world), deckUnits(floe, world)) * unit

    if (Math.abs(target - now) > unit * 0.12) {
      entity.facing = target >= now ? 1 : -1
      entity.data.off = (now + clamp(target - now, -pace * dt, pace * dt)) / unit
      entity.lift =
        Math.abs(Math.sin(world.time * (look === 'run' ? 16 : 11) + entity.id)) * unit * 0.14
    } else {
      entity.lift = 0

      if (look === 'follow') {
        look = 'peep'
        entity.data.next = between(0.4, 1.4)
      }

      if (look === 'peep' && parentHere && parent) {
        entity.facing = (parent.data.off ?? 0) >= off ? 1 : -1
      }
    }

    entity.data.zBoost = look === 'hide' ? world.unit * 0.5 : 0
    world.setAsset(
      entity,
      look === 'beg' || look === 'fed' || look === 'wait'
        ? chickBegArt
        : look === 'run' || look === 'hide'
          ? chickRunArt
          : chickArt,
    )
    world.setState(entity, look)
    rideAlong(entity, floe, world)
  },
}

// ---------------------------------------------------------------------------------------
// Seals and pups
// ---------------------------------------------------------------------------------------

const sealNeed = (entity: EcoEntity, world: EcoWorld) => (world.widthOf(entity) / world.unit) * 0.8

/** Surfaces at a clear spot to breathe. Returns true while it is busy doing so. */
function breathe(entity: EcoEntity, world: EcoWorld, dt: number, hold: number) {
  const unit = world.unit

  if (entity.state !== 'breathe') {
    if (countDown(entity, 'air', dt) > 0) {
      return false
    }

    const above = world.nearest({ x: entity.x, y: world.waterY }, isFloe, unit * 6)

    entity.data.airX =
      above && Math.abs(above.x - entity.x) < world.widthOf(above) * 0.6
        ? clamp(
            above.x + (entity.x >= above.x ? 1 : -1) * (world.widthOf(above) * 0.5 + unit * 2.4),
            unit * 2,
            world.width - unit * 2,
          )
        : entity.x
    world.setState(entity, 'breathe')
  }

  const surface = world.waterY + world.heightOf(entity) * 0.22
  const gap = steer(entity, entity.data.airX ?? entity.x, surface, unit * 5, dt, 3)

  integrate(entity, dt)
  faceTravel(entity)

  if (gap > unit * 0.8) {
    entity.t = Math.min(entity.t, 0.01)
    easeTilt(entity, dt, 40)
    return true
  }

  entity.tilt += (-24 - entity.tilt) * Math.min(1, dt * 5)
  entity.vx *= 0.9
  entity.vy *= 0.6

  if (entity.t > hold) {
    entity.data.air = between(16, 26)
    world.setState(entity, 'swim')
  }

  return true
}

/** A seal thrown or leaping through the air: lands on a floe (flop) or back in the water. */
function sealInAir(entity: EcoEntity, world: EcoWorld, dt: number) {
  const unit = world.unit
  const height = world.heightOf(entity)
  const before = entity.y + height * 0.35

  entity.vy += unit * gravity * dt
  integrate(entity, dt)

  if (entity.state === 'flung') {
    entity.tilt += (entity.data.spin ?? 500) * dt
  } else {
    entity.tilt = clamp(degrees(Math.atan2(entity.vy, Math.abs(entity.vx) + 1)), -50, 40)
  }

  if ((entity.data.wet ?? 0) > 0 && entity.y < world.waterY) {
    entity.data.wet = 0
    splashAt(world, entity.x, 3.4)
  }

  const floe = entity.vy > 0 ? landingFloe(world, entity.x, before, entity.y + height * 0.35) : null

  if (floe) {
    const half = deckHalf(floe, world)
    const dx = clamp(entity.x - floe.x, -half * 0.8, half * 0.8)

    board(entity, floe, world, dx)
    entity.tilt = 0
    entity.data.nap = between(12, 22)
    entity.data.tossed = 0
    world.setAsset(entity, sealArt)
    world.setState(entity, 'flop')
    // Whoever is on the far end goes up in the air.
    seesaw(floe, world, dx >= 0 ? 1 : -1, entity.state === 'flung' ? 13 : 10)
    rideAlong(entity, floe, world)
    return
  }

  if (entity.vy > 0 && entity.y > world.waterY + unit * 0.5) {
    splashAt(world, entity.x, 3.6)
    entity.vy *= 0.3
    entity.tilt = 20
    entity.data.dunked = 1.2
    entity.data.swimFor = 4
    world.setAsset(entity, sealSwimArt)
    world.setState(entity, 'flee')
  }
}

const seal: EcoSpecies = {
  anchor: 'center',
  asset: sealArt,
  init(entity, world) {
    tapped(entity, world)
    entity.size *= roomy(world)
    entity.data.air = between(12, 22)
    entity.data.nap ??= between(10, 18)

    if ((entity.data.at ?? -1) >= 0) {
      const span = openWater(world)

      entity.x = span.left + (entity.data.at ?? 0.5) * (span.right - span.left)
    }

    const floe = floeFor(
      world,
      entity.x,
      sealNeed(entity, world) + (entity.user || entity.data.pup ? 1.4 : 0),
    )
    const fresh = floe ?? summonFloe(world, entity.x)

    if (fresh && deckRoom(fresh, world) >= sealNeed(entity, world)) {
      board(entity, fresh, world, pickSpot(fresh, world, entity) * 0.4)
      rideAlong(entity, fresh, world)

      // Every other seal the visitor adds has a pup with her, and so does the one already here.
      const scene = sceneOf(world)

      if (entity.user) {
        scene.seals += 1
      }

      if (entity.user || (entity.data.pup ?? 0) > 0) {
        if (
          (scene.seals % 2 === 1 || (entity.data.pup ?? 0) > 0) &&
          deckRoom(fresh, world) >= 1.4 &&
          world.count(isPup) < 2
        ) {
          const pup = world.spawn('seal-pup', {
            countAs: null,
            data: { mother: entity.id },
            x: entity.x,
          })

          if (pup) {
            const side = (entity.data.off ?? 0) >= 0 ? -1 : 1

            board(pup, fresh, world, ((entity.data.off ?? 0) + side * 1.9) * world.unit)
            rideAlong(pup, fresh, world)
          }
        }
      }
    } else {
      entity.y = world.waterY + world.unit * between(3, 7)
      entity.data.swimFor = between(8, 14)
      world.setAsset(entity, sealSwimArt)
      world.setState(entity, 'swim')
    }
  },
  layer: 'front',
  play: {
    look: (entity, world) =>
      ridden(entity, world)
        ? { asset: sealArt, state: 'doze' }
        : { asset: sealSwimArt, state: entity.data.playAir ? 'leap' : 'swim' },
    release(entity) {
      entity.data.home = 0
      entity.data.nap = Math.max(entity.data.nap ?? 0, 6)
      entity.data.swimFor = between(6, 10)
      entity.data.trip = 0
      entity.data.wet = 0
    },
    speed: 7,
    steer: steerRider(sealStyle),
    take: takeRider(sealStyle),
  },
  rest(entity, world) {
    const floe = ridden(entity, world)

    if (floe) {
      rideAlong(entity, floe, world)
    }
  },
  size: [5.4, 6.2],
  state: 'doze',
  strongVs: ['silverfish', 'krill'],
  tags: ['seal', 'mammal', 'prey', 'swimmer'],
  weakTo: ['orca'],
  tick(entity, world, dt) {
    const unit = world.unit

    meltSnowed(entity, dt)
    countDown(entity, 'scare', dt)

    if (entity.state === 'leap' || entity.state === 'flung') {
      sealInAir(entity, world, dt)
      return
    }

    // Riding on a humpback's back, out of the orcas' reach.
    if (entity.state === 'sheltered') {
      const whale = world.byId(entity.targetId)

      if (!whale || !isHumpback(whale) || whale.state !== 'carry') {
        entity.targetId = null
        entity.data.swimFor = 3
        world.setAsset(entity, sealSwimArt)
        world.setState(entity, 'swim')
        return
      }

      const angle = (whale.tilt * whale.facing * Math.PI) / 180

      entity.x = whale.x - whale.facing * world.widthOf(whale) * 0.05
      entity.y = whale.y - world.heightOf(whale) * 0.42 - world.heightOf(entity) * 0.3
      entity.tilt = degrees(angle) * 0.5 * whale.facing
      entity.facing = whale.facing
      world.setAsset(entity, sealArt)
      return
    }

    // Hauled out on the ice.
    if (aboard(entity)) {
      const floe = ridden(entity, world)

      if (!floe) {
        entity.data.floe = 0
        entity.data.swimFor = between(5, 9)
        splashAt(world, entity.x, 3)
        world.setAsset(entity, sealSwimArt)
        world.setState(entity, 'swim')
        return
      }

      if (
        entity.state !== 'slip' &&
        ((entity.data.spill ?? 0) !== 0 || (entity.data.scare ?? 0) > 2)
      ) {
        if ((entity.data.spill ?? 0) === 0) {
          entity.data.spill = entity.x >= (entity.data.scareX ?? entity.x) ? 1 : -1
        }

        // Tipped or frightened off: it is a moment before it gets its bearings back.
        entity.data.dunked = between(1.4, 2)
        world.setState(entity, 'slip')
      }

      if (entity.state === 'slip') {
        if (slideOff(entity, floe, world, dt)) {
          entity.data.floe = 0
          entity.data.spill = 0
          entity.y = Math.max(entity.y, world.waterY + unit * 0.5)
          entity.vy = unit * 3
          entity.data.swimFor = between(9, 15)
          entity.data.trip = 0
          splashAt(world, entity.x, 3.2)
          world.setAsset(entity, sealSwimArt)
          world.setState(entity, 'swim')
        }

        return
      }

      rideAlong(entity, floe, world)

      if (entity.state === 'flop') {
        if (entity.t > 0.6) {
          world.setState(entity, 'doze')
        }

        return
      }

      world.setAsset(entity, sealArt)

      // Now and then a slow roll and a scratch.
      if (entity.state === 'scratch') {
        if (entity.t > 1.6) {
          world.setState(entity, 'doze')
        }

        return
      }

      world.setState(entity, 'doze')

      if (chance(0.06, dt)) {
        world.setState(entity, 'scratch')
        return
      }

      // Nap over: slip in to fish. Not with orcas about, and not for long with a pup waiting.
      if (
        countDown(entity, 'nap', dt) <= 0 &&
        world.count(isOrca) === 0 &&
        world.count(isFish) > 0
      ) {
        entity.data.dunked = 0
        entity.data.swimFor = world.count(
          (other) => isPup(other) && other.data.mother === entity.id,
        )
          ? between(6, 9)
          : between(10, 16)
        entity.data.spill = clearSide(floe, world, (entity.data.off ?? 0) >= 0 ? 1 : -1)
        world.setState(entity, 'slip')
      }

      return
    }

    world.setAsset(entity, sealSwimArt)

    const hunter =
      world.nearest(entity, isOrcaHunting, unit * 16) ??
      world.nearest(entity, isOrca, unit * (entity.state === 'flee' ? 12 : 8))
    const dazed = countDown(entity, 'dunked', dt) > 0
    const whale = hunter
      ? world.nearest(
          entity,
          (other) =>
            isHumpback(other) &&
            (other.state === 'cruise' || other.state === 'guard' || other.state === 'carry') &&
            !world.byId(other.targetId),
          unit * 18,
        )
      : null

    if (whale && !dazed) {
      // Up onto the humpback's back, where the orcas will not follow.
      world.setState(entity, 'shelter')

      const backX = whale.x - whale.facing * world.widthOf(whale) * 0.05
      const backY = whale.y - world.heightOf(whale) * 0.6
      const gap = steer(entity, backX, backY, unit * 10, dt, 5)

      if (gap < unit * 1.6) {
        entity.targetId = whale.id
        whale.targetId = entity.id
        world.setState(whale, 'carry')
        world.setState(entity, 'sheltered')
        return
      }
    } else if (!hunter && breathe(entity, world, dt, 1.5)) {
      keepInSea(entity, world, world.waterY + unit * 0.3)
      return
    } else {
      countDown(entity, 'swimFor', dt)

      if (hunter && dazed) {
        // Just washed off the ice with the pod on top of it: nothing to do but swim for it.
        world.setState(entity, 'flee')
        evade(entity, hunter, world, unit * 9.4, dt)
      } else if (hunter || (entity.data.swimFor ?? 0) <= 0 || (entity.data.trip ?? 0) >= 2) {
        // Home to the ice: when chased, when full, or when it has been in long enough.
        let floe = world.byId(entity.data.home ?? null)
        const need = sealNeed(entity, world)

        if (!floe || !isFloe(floe) || (deckRoom(floe, world) < need && !hunter)) {
          floe = floeFor(world, entity.x, need) ?? summonFloe(world, entity.x)
          // Hunted, it takes any ice at all, crowded or not.
          floe = floe ?? (hunter ? nearestFloe(world, entity.x) : null)
          entity.data.home = floe?.id ?? 0
          entity.data.side = 0
        }

        if (floe) {
          if (!entity.data.side) {
            entity.data.side = clearSide(floe, world, entity.x >= floe.x ? 1 : -1)
          }

          const side = (entity.data.side ?? 1) >= 0 ? 1 : -1
          const from = launchPoint(floe, world, side, 2.2)

          world.setState(entity, hunter ? 'flee' : 'haul')

          if (steer(entity, from.x, from.y, unit * (hunter ? 9.6 : 6), dt, 4) < unit * 1.2) {
            leapOnto(entity, floe, world, side, 0.56)
            world.setState(entity, 'leap')
            return
          }
        } else if (hunter) {
          world.setState(entity, 'flee')
          evade(entity, hunter, world, unit * 9.4, dt)
        } else {
          entity.data.swimFor = between(6, 10)
          entity.data.trip = 0
        }
      } else {
        // Fishing.
        let prey = world.byId(entity.targetId)

        if (!prey || !(isFish(prey) || krillWorth(prey))) {
          prey =
            world.nearest(entity, isFish, unit * 26) ?? world.nearest(entity, krillWorth, unit * 26)
          entity.targetId = prey?.id ?? null
        }

        if (prey && countDown(entity, 'gulp', dt) <= 0) {
          world.setState(entity, 'hunt')

          const reach = unit * 1.6 + (isKrill(prey) ? world.widthOf(prey) * 0.2 : 0)

          if (steer(entity, prey.x, prey.y, unit * 6.8, dt, 2.8) < reach) {
            if (isFish(prey)) {
              if (Math.random() < (prey.state === 'dart' ? 0.35 : 0.7)) {
                world.remove(prey)
                entity.data.trip = (entity.data.trip ?? 0) + 1
                entity.data.gulp = 2
                entity.targetId = null
              } else {
                entity.data.gulp = 0.5
              }
            } else if (biteKrill(prey, 0.3)) {
              entity.data.trip = (entity.data.trip ?? 0) + 1
              entity.data.gulp = 2
            }
          }
        } else {
          world.setState(entity, prey ? 'hunt' : 'swim')
          wander(entity, world, dt, unit * 3.2, world.waterY + unit * 3, seaBottom(world), 1.6)
        }
      }
    }

    integrate(entity, dt)
    faceTravel(entity)
    easeTilt(entity, dt, 34)
    keepInSea(entity, world, world.waterY + unit * 1.2)
  },
}

/** A seal pup: stays on the ice by its mother, calls when she is in the water. */
const sealPup: EcoSpecies = {
  anchor: 'center',
  asset: pupArt,
  countAs: null,
  init(entity) {
    entity.data.next = between(1, 3)
  },
  layer: 'front',
  play: {
    look: (entity, world) =>
      ridden(entity, world)
        ? { asset: pupArt, state: 'lie' }
        : { asset: pupCallArt, state: 'paddle' },
    // Not a swimmer yet: it stays at the surface, so there is only left and right.
    move: 'ground',
    release: (entity, world) => world.setState(entity, ridden(entity, world) ? 'lie' : 'paddle'),
    speed: 3,
    steer: steerRider(littleStyle),
    take: takeRider(littleStyle),
  },
  rest(entity, world) {
    const floe = ridden(entity, world)

    if (floe) {
      rideAlong(entity, floe, world)
    }
  },
  size: [2.4, 2.6],
  state: 'lie',
  tags: ['seal', 'mammal', 'prey'],
  weakTo: ['orca'],
  tick(entity, world, dt) {
    const unit = world.unit
    const floe = ridden(entity, world)

    meltSnowed(entity, dt)

    // Riding a humpback's back to safety.
    if (entity.state === 'sheltered') {
      const whale = world.byId(entity.targetId)

      if (!whale || !isHumpback(whale) || whale.state !== 'carry') {
        entity.targetId = null
        world.setState(entity, 'paddle')
        return
      }

      entity.x = whale.x - whale.facing * world.widthOf(whale) * 0.08
      entity.y = whale.y - world.heightOf(whale) * 0.42 - world.heightOf(entity) * 0.35
      entity.tilt = whale.tilt * 0.4
      entity.facing = whale.facing
      world.setAsset(entity, pupArt)
      return
    }

    if (!floe || (entity.data.spill ?? 0) !== 0) {
      // In the water: it cannot swim well yet. It paddles for ice, calling for its mother,
      // and a humpback close by will lift it out.
      if (aboard(entity)) {
        entity.data.floe = 0
        entity.data.spill = 0
        splashAt(world, entity.x, 2.2)
      }

      world.setAsset(entity, pupCallArt)
      world.setState(entity, 'paddle')

      const whale = world.nearest(
        entity,
        (other) => isHumpback(other) && other.state === 'cruise' && !world.byId(other.targetId),
        unit * 14,
      )

      if (whale && world.nearest(entity, isOrca, unit * 14)) {
        entity.targetId = whale.id
        whale.targetId = entity.id
        world.setState(whale, 'carry')
        world.setState(entity, 'sheltered')
        return
      }

      const refuge = floeFor(world, entity.x, 1.2) ?? nearestFloe(world, entity.x)

      entity.tilt = Math.sin(world.time * 7 + entity.id) * 10
      entity.y = world.waterY + world.heightOf(entity) * 0.25

      if (refuge) {
        const edge = world.widthOf(refuge) * 0.5
        const gap = refuge.x - entity.x

        entity.facing = gap >= 0 ? 1 : -1
        entity.x += entity.facing * Math.min(Math.abs(gap), unit * 1.8 * dt)

        if (Math.abs(gap) < edge + unit * 0.2) {
          board(entity, refuge, world, clamp(-gap, -edge, edge) * 0.7)
          entity.tilt = 0
          world.setState(entity, 'lie')
        }
      }

      return
    }

    const mother = world.byId(entity.data.mother ?? null)
    const motherHere = mother && aboard(mother) && (mother.data.floe ?? 0) === floe.id

    rideAlong(entity, floe, world)

    if (!motherHere) {
      world.setAsset(entity, pupCallArt)
      world.setState(entity, 'call')

      // Mother back on another floe: the pup's floe drifts, the pup waits. It calls.
      if (mother && countDown(entity, 'next', dt) <= 0) {
        entity.data.next = between(1, 2)
        entity.facing = mother.x >= entity.x ? 1 : -1
      }

      return
    }

    // Snuggled up to her.
    const gap = (mother.data.off ?? 0) - (entity.data.off ?? 0)
    const want = Math.abs(gap) > 2.2 ? gap - Math.sign(gap) * 1.9 : 0

    if (Math.abs(want) > 0.1) {
      entity.data.off = (entity.data.off ?? 0) + clamp(want, -1.2 * dt, 1.2 * dt)
      entity.facing = want >= 0 ? 1 : -1
    } else {
      entity.facing = gap >= 0 ? 1 : -1
    }

    world.setAsset(entity, entity.state === 'call' && entity.t < 1 ? pupCallArt : pupArt)

    if (entity.state !== 'nurse' && chance(0.08, dt)) {
      world.setState(entity, 'nurse')
    } else if (entity.state === 'nurse' && entity.t > 3) {
      world.setState(entity, 'lie')
    } else if (entity.state !== 'nurse') {
      world.setState(entity, 'lie')
    }
  },
}

// ---------------------------------------------------------------------------------------
// Leopard seal
// ---------------------------------------------------------------------------------------

/** Penguins a leopard seal will go for: grown-ups only, and never the last two. */
const leopardPrey = (world: EcoWorld) => (other: EcoEntity) =>
  isPenguin(other) && world.count(isPenguin) > 2

/** Catches a penguin: it is gone, and the leopard seal has it. */
function leopardCatch(entity: EcoEntity, prey: EcoEntity, world: EcoWorld) {
  feathers(world, prey.x, midY(prey, world), 4)
  world.remove(prey)
  entity.targetId = null
  world.setAsset(entity, leopardCatchArt)
  world.setState(entity, 'thrash')
}

const leopardSeal: EcoSpecies = {
  anchor: 'center',
  asset: leopardArt,
  init(entity, world) {
    tapped(entity, world)
    entity.size *= roomy(world)
    entity.data.air = between(14, 24)
    entity.data.wait ??= between(1, 3)
    entity.y = world.waterY + world.unit * between(3, 7)

    if ((entity.data.at ?? -1) >= 0) {
      const span = openWater(world)

      entity.x = span.left + (entity.data.at ?? 0.5) * (span.right - span.left)
    }
  },
  layer: 'front',
  play: orcaPlay(7.5),
  size: [7.4, 8.2],
  state: 'prowl',
  strongVs: ['penguin', 'silverfish'],
  tags: ['seal', 'mammal', 'predator', 'swimmer'],
  weakTo: ['orca'],
  tick(entity, world, dt) {
    const unit = world.unit
    const here = { x: entity.x, y: entity.y }

    countDown(entity, 'wait', dt)
    countDown(entity, 'peekCool', dt)

    // Bursting out of the water at the edge of the ice.
    if (entity.state === 'erupt') {
      entity.vy += unit * gravity * dt
      integrate(entity, dt)
      entity.tilt += (-70 - entity.tilt) * Math.min(1, dt * 8)

      const prey = world.byId(entity.targetId)

      if (entity.vy > -unit * 2 && !entity.data.snapped) {
        entity.data.snapped = 1

        if (
          prey &&
          isPenguin(prey) &&
          aboard(prey) &&
          Math.hypot(
            prey.x - (entity.x + entity.facing * world.widthOf(entity) * 0.15),
            midY(prey, world) - (entity.y - world.widthOf(entity) * 0.42),
          ) <
            unit * 4 &&
          Math.random() < (prey.state === 'edge' ? 0.5 : 0.3)
        ) {
          leopardCatch(entity, prey, world)
          entity.data.erupted = 1
        } else if (prey && isPenguin(prey) && aboard(prey)) {
          // Missed by a beak's length.
          prey.data.goal = -(prey.data.fishSide ?? 1) * 0.4
          prey.data.goEdge = 0
          prey.data.fishSide = 0
          world.setAsset(prey, penguinArt.squawk)
          world.setState(prey, 'panic')
          entity.targetId = null
        }
      }

      if (entity.vy > 0 && entity.y > world.waterY + unit * 1.2) {
        splashAt(world, entity.x, 4)
        entity.vy *= 0.3

        if ((entity.data.erupted ?? 0) > 0) {
          entity.data.erupted = 0
          world.setState(entity, 'thrash')
        } else {
          entity.data.wait = between(6, 9)
          world.setAsset(entity, leopardArt)
          world.setState(entity, 'prowl')
        }

        entity.data.snapped = 0
      }

      return
    }

    // Orcas are the one thing it runs from.
    const hunter = world.nearest(here, isOrca, unit * (entity.state === 'flee' ? 16 : 11))

    if (hunter && entity.state !== 'thrash' && entity.state !== 'swallow') {
      entity.targetId = null
      world.setAsset(entity, leopardArt)
      world.setState(entity, 'flee')
      evade(entity, hunter, world, unit * 12.4, dt)
      integrate(entity, dt)
      faceTravel(entity)
      easeTilt(entity, dt, 30)
      keepInSea(entity, world)
      return
    }

    if (entity.state === 'flee') {
      world.setState(entity, 'prowl')
    }

    if (entity.state === 'thrash') {
      // At the surface, shaking its catch. Feathers everywhere.
      entity.vx *= 0.9
      entity.vy += ((world.waterY + unit * 0.6 - entity.y) * 4 - entity.vy) * Math.min(1, dt * 6)
      integrate(entity, dt)
      entity.tilt = Math.sin(entity.t * 22) * 14 - 10
      world.setAsset(entity, leopardCatchArt)

      if (countDown(entity, 'puff', dt) <= 0) {
        entity.data.puff = 0.3
        feathers(world, entity.x + entity.facing * world.widthOf(entity) * 0.4, world.waterY, 1)
      }

      if (entity.t > 1.4) {
        world.setAsset(entity, leopardSwallowArt)
        world.setState(entity, 'swallow')
      }

      return
    }

    if (entity.state === 'swallow') {
      // The lump goes down. Then one feather comes back up.
      entity.vx *= 0.92
      entity.vy *= 0.92
      integrate(entity, dt)
      entity.tilt += (0 - entity.tilt) * Math.min(1, dt * 4)
      keepInSea(entity, world, world.waterY + unit * 0.6)

      if (entity.t > 1.6) {
        feathers(world, entity.x + entity.facing * world.widthOf(entity) * 0.45, entity.y, 1)
        entity.data.wait = between(45, 60)
        world.setAsset(entity, leopardArt)
        world.setState(entity, 'prowl')
      }

      return
    }

    if (entity.state === 'lunge' || entity.state === 'chase') {
      const prey = world.byId(entity.targetId)
      const lunging = entity.state === 'lunge'

      if (
        !prey ||
        !isPenguin(prey) ||
        aboard(prey) ||
        inAir(prey) ||
        entity.t > (lunging ? 1 : 5.5)
      ) {
        world.setAsset(entity, leopardArt)

        if (lunging && prey && isPenguin(prey) && !aboard(prey)) {
          world.setState(entity, 'chase')
        } else {
          entity.targetId = null
          entity.data.wait = between(5, 9)
          world.setState(entity, 'prowl')
        }

        return
      }

      const gap = steer(entity, prey.x, midY(prey, world), unit * (lunging ? 15 : 10.4), dt, 5)

      integrate(entity, dt)
      faceTravel(entity, 4, 0.08)
      easeTilt(entity, dt, 46, 9)
      keepInSea(entity, world, world.waterY + unit * 0.4)

      if (gap < unit * 1.6 && countDown(entity, 'snap', dt) <= 0) {
        entity.data.snap = 0.7
        world.setAsset(entity, leopardLungeArt)

        // Most snaps miss. The one that was just pushed in is the easiest to take.
        const tested = world.time - (prey.data.tested ?? -99) < 3
        const odds = leopardPrey(world)(prey) ? (tested ? 0.6 : lunging ? 0.3 : 0.18) : 0

        if (Math.random() < odds) {
          leopardCatch(entity, prey, world)
        }
      }

      return
    }

    world.setAsset(entity, leopardArt)

    if (entity.state !== 'lurk' && entity.state !== 'peek' && breathe(entity, world, dt, 1.2)) {
      keepInSea(entity, world, world.waterY + unit * 0.3)
      return
    }

    // A penguin going in, or already in, close by: lunge.
    const prey =
      (entity.data.wait ?? 0) <= 0
        ? world.nearest(
            here,
            (other) =>
              leopardPrey(world)(other) &&
              (other.state === 'dive' || other.state === 'shoved' || penguinAtSea(other)) &&
              midY(other, world) > world.waterY - unit * 2.5,
            unit * (entity.state === 'lurk' ? 8 : 6),
          )
        : null

    if (prey) {
      entity.targetId = prey.id
      entity.data.snap = 0
      world.setAsset(entity, leopardLungeArt)
      world.setState(entity, 'lunge')
      return
    }

    // Otherwise wait in the shadow under the edge of a floe that has penguins on it.
    let floe = world.byId(entity.data.home ?? null)

    if (!floe || !isFloe(floe) || (entity.data.lurkBy ?? 0) < world.time) {
      floe = null
      entity.data.home = 0

      for (const other of world.entities) {
        if (
          isFloe(other) &&
          world.count((bird) => penguinOnIce(bird) && (bird.data.floe ?? 0) === other.id) > 0 &&
          (!floe || Math.abs(other.x - entity.x) < Math.abs(floe.x - entity.x))
        ) {
          floe = other
        }
      }

      if (floe) {
        entity.data.home = floe.id
        entity.data.lurkBy = world.time + between(14, 22)
      }
    }

    if (floe && ((entity.data.wait ?? 0) <= 0 || (entity.data.patient ?? 0) > 0)) {
      // Under the edge the penguins are queuing at, if they are.
      const queued = world.entities.find(
        (bird) =>
          isPenguin(bird) && (bird.data.floe ?? 0) === floe.id && (bird.data.fishSide ?? 0) !== 0,
      )
      const side = queued
        ? (queued.data.fishSide ?? 1) >= 0
          ? 1
          : -1
        : (entity.data.side ?? 0) || clearSide(floe, world, entity.x >= floe.x ? 1 : -1)
      const spotX = floe.x + side * (world.widthOf(floe) * 0.5 - unit * 0.4)
      const spotY = world.waterY + world.heightOf(floe) * floeDraft + unit * 1.4

      entity.data.side = side

      if (entity.state === 'peek') {
        // Head up out of the water at the edge, looking along the ice.
        entity.facing = -side as 1 | -1
        entity.x += (spotX + side * unit * 1.2 - entity.x) * Math.min(1, dt * 3)
        entity.y += (world.waterY + unit * 0.4 - entity.y) * Math.min(1, dt * 4)
        entity.tilt += (-58 - entity.tilt) * Math.min(1, dt * 5)
        entity.vx = 0
        entity.vy = 0

        if (entity.t > 1.7) {
          entity.data.peekCool = between(8, 14)
          world.setState(entity, 'lurk')
        }

        return
      }

      const gap = steer(entity, spotX, spotY, unit * 3.4, dt, 2.6)

      world.setState(entity, 'lurk')

      if (gap < unit * 0.9) {
        entity.vx *= 0.8
        entity.vy *= 0.8
        entity.facing = -side as 1 | -1
        entity.tilt += (8 - entity.tilt) * Math.min(1, dt * 3)
        integrate(entity, dt)
        entity.data.lurked = (entity.data.lurked ?? 0) + dt

        const front = frontOf(floe, world, side)

        if (front && (entity.data.lurked ?? 0) > 2.5) {
          if ((entity.data.peekCool ?? 0) <= 0 && chance(0.12, dt)) {
            splashAt(world, spotX + side * unit, 1.6)
            world.setState(entity, 'peek')
            return
          }

          if ((entity.data.wait ?? 0) <= 0 && chance(0.14, dt) && leopardPrey(world)(front)) {
            // Out of the water at it.
            const deck = deckPoint(floe, world, (front.data.off ?? 0) * unit)
            const rise = Math.max(unit * 1.5, entity.y - deck.y - world.widthOf(entity) * 0.25)

            entity.targetId = front.id
            entity.vy = -Math.sqrt(2 * unit * gravity * rise)
            entity.vx = (deck.x - entity.x) * 1.4
            entity.facing = (deck.x >= entity.x ? 1 : -1) as 1 | -1
            entity.data.snapped = 0
            entity.data.lurked = 0
            world.setAsset(entity, leopardLungeArt)
            world.setState(entity, 'erupt')
            splashAt(world, entity.x, 3.6)
            return
          }
        }

        return
      }
    } else {
      entity.data.lurked = 0

      // Nothing to ambush: take a fish now and then.
      const school = (entity.data.wait ?? 0) <= 0 ? world.nearest(here, isFish, unit * 18) : null

      if (school) {
        world.setState(entity, 'fish')

        if (steer(entity, school.x, school.y, unit * 7, dt, 2.6) < unit * 1.6) {
          world.remove(school)
          entity.data.wait = between(6, 10)
        }
      } else {
        world.setState(entity, 'prowl')
        wander(
          entity,
          world,
          dt,
          unit * 2.6,
          world.waterY + unit * 2.6,
          world.waterY + unit * 9,
          1.4,
        )
      }
    }

    integrate(entity, dt)
    faceTravel(entity)
    easeTilt(entity, dt, 26)
    keepInSea(entity, world)
  },
}

// ---------------------------------------------------------------------------------------
// Orcas
// ---------------------------------------------------------------------------------------

function podLeader(world: EcoWorld) {
  let leader: EcoEntity | null = null

  for (const other of world.entities) {
    if (isOrca(other) && !other.dying && !other.removed && (!leader || other.id < leader.id)) {
      leader = other
    }
  }

  return leader
}

/** A floe worth washing: a seal resting on it, or failing that a few penguins. */
function washTarget(world: EcoWorld, from: EcoEntity) {
  let best: EcoEntity | null = null
  let bestScore = 0

  for (const other of world.entities) {
    if (!isFloe(other) || other.dying) {
      continue
    }

    let score = 0

    for (const rider of world.entities) {
      if ((rider.data.floe ?? 0) === other.id && !rider.dying) {
        score += isSeal(rider) ? 5 : isPenguin(rider) ? 0.8 : 0
      }
    }

    score -= Math.abs(other.x - from.x) / (world.unit * 60)

    if (score > bestScore) {
      best = other
      bestScore = score
    }
  }

  return best
}

function orcaSwim(entity: EcoEntity, world: EcoWorld, dt: number, top = seaTop(world)) {
  integrate(entity, dt)
  faceTravel(entity)
  easeTilt(entity, dt, 30)
  keepInSea(entity, world, top, seaBottom(world), world.widthOf(entity) * 0.3)
}

/** Every orca gives up the hunt for a while. */
function podRests(world: EcoWorld, seconds: number) {
  for (const other of world.entities) {
    if (isOrca(other)) {
      other.targetId = null
      other.data.rest = seconds * between(0.9, 1.1)
      other.data.plan = seconds * between(0.6, 0.8)

      if (other.state === 'hunt' || other.state === 'toss') {
        world.setState(other, 'cruise')
      }
    }
  }
}

const orca: EcoSpecies = {
  anchor: 'center',
  asset: art('orca'),
  init(entity, world) {
    tapped(entity, world)

    const unit = world.unit

    entity.size *= roomy(world)
    entity.data.plan = between(4, 7)
    entity.data.air = between(8, 14)
    entity.data.slot = world.count(isOrca)
    entity.y = world.waterY + unit * between(5, 9)

    // The first orca a visitor adds brings a calf, learning the trade.
    if (entity.user && world.count(isOrcaCalf) === 0 && world.canBreed()) {
      world.spawn('orca-calf', {
        countAs: null,
        facing: entity.facing,
        x: clamp(entity.x - entity.facing * unit * 4, unit * 4, world.width - unit * 4),
        y: entity.y + unit,
      })
    }
  },
  layer: 'front',
  play: orcaPlay(7.5),
  size: [9, 10.2],
  state: 'cruise',
  strongVs: ['seal', 'leopard-seal'],
  tags: ['whale', 'mammal', 'predator', 'swimmer'],
  weakTo: ['humpback'],
  tick(entity, world, dt) {
    const unit = world.unit
    const length = world.widthOf(entity)
    const leader = podLeader(world) ?? entity
    const leading = leader === entity
    const slot = leading ? 0 : 1 + ((entity.data.slot ?? 1) % 3)

    countDown(entity, 'bite', dt)
    countDown(entity, 'scare', dt)

    if (
      passBy(entity, world, dt, unit * 4.4, entity.y + (passDepth(world, 0.66) - entity.y) * 0.02)
    ) {
      world.setState(entity, 'pass')
      return
    }

    // A humpback wading in, or one coming down on top of it, breaks up the hunt.
    if (
      (entity.state === 'hunt' || entity.state === 'lineup' || entity.state === 'charge') &&
      (world.nearest(entity, isHumpback, unit * 9) || (entity.data.scare ?? 0) > 1)
    ) {
      podRests(world, 24)
      return
    }

    if (entity.state === 'toss') {
      // Rising under the seal it just threw, then back down.
      entity.vy += unit * 18 * dt
      integrate(entity, dt)
      entity.tilt += (-50 - entity.tilt) * Math.min(1, dt * 6)

      if (entity.t > 0.7) {
        world.setState(entity, 'hunt')
      }

      return
    }

    if (entity.state === 'feast') {
      // Down into the dark with the catch. What is left drifts down afterwards.
      steer(entity, entity.x + entity.facing * unit * 4, seaBottom(world), unit * 5, dt, 2)
      orcaSwim(entity, world, dt)

      if (entity.t > 1.2 && !entity.data.boned) {
        entity.data.boned = 1
        dropBones(world, entity.x, entity.y)
      }

      if (entity.t > 3) {
        entity.data.boned = 0
        world.setState(entity, 'cruise')
      }

      return
    }

    if (entity.state === 'spyhop') {
      const floe = world.byId(entity.data.washFloe ?? null)

      if (!floe || !isFloe(floe)) {
        entity.data.plan = between(4, 8)
        world.setState(entity, 'cruise')
        return
      }

      const side = (entity.data.washSide ?? 1) >= 0 ? 1 : -1
      const spotX = clamp(
        floe.x + side * (world.widthOf(floe) * 0.5 + unit * 2.6),
        unit * 3,
        world.width - unit * 3,
      )
      const phase = entity.data.hop ?? 0

      if (phase === 0) {
        // Get underneath the spot.
        if (steer(entity, spotX, world.waterY + unit * 5.5, unit * 7, dt, 3) < unit * 1.2) {
          entity.data.hop = 1
          entity.t = 0
        }

        orcaSwim(entity, world, dt)
        return
      }

      // Stand on its tail with its head out, looking over the ice.
      const up = phase === 1
      const targetY = up ? world.waterY + length * 0.14 : world.waterY + unit * 5

      entity.facing = -side as 1 | -1
      entity.vx *= 0.8
      entity.x += (spotX - entity.x) * Math.min(1, dt * 2)
      entity.y += (targetY - entity.y) * Math.min(1, dt * (up ? 3.4 : 2.4))
      entity.tilt += ((up ? -84 : 0) - entity.tilt) * Math.min(1, dt * (up ? 5 : 3.2))
      entity.vy = 0

      if (up && entity.t > 0.5 && !entity.data.popped) {
        entity.data.popped = 1
        splashAt(world, entity.x, 2.6)
      }

      if (up && entity.t > 2.4) {
        entity.data.hop = 2
        entity.t = 0
      } else if (!up && entity.t > 0.9) {
        entity.data.hop = 0
        entity.data.popped = 0

        // Seen enough: call the pod in for the wave.
        const direction = -side
        let index = 0

        for (const other of world.entities) {
          if ((isOrca(other) || isOrcaCalf(other)) && !other.dying && other.state !== 'hunt') {
            // Calves tag along at the back; the grown-ups make the wave.
            other.data.washFloe = floe.id
            other.data.washDir = direction
            other.data.rank = isOrcaCalf(other) ? 9 : index
            other.data.ready = 0
            index += isOrcaCalf(other) ? 0 : 1
            world.setState(other, 'lineup')
          }
        }
      }

      return
    }

    if (entity.state === 'lineup' || entity.state === 'charge') {
      const floe = world.byId(entity.data.washFloe ?? null)

      if (!floe || !isFloe(floe)) {
        entity.data.plan = between(5, 9)
        world.setState(entity, 'cruise')
        return
      }

      const direction = (entity.data.washDir ?? 1) >= 0 ? 1 : -1
      const rank = entity.data.rank ?? 0
      const half = world.widthOf(floe) * 0.5

      if (entity.state === 'lineup') {
        const startX = clamp(
          floe.x - direction * (half + unit * (10 + rank * 1.4)),
          length * 0.4,
          world.width - length * 0.4,
        )
        const gap = steer(entity, startX, world.waterY + unit * (2.6 + rank * 1.5), unit * 8, dt, 3)

        entity.data.ready = gap < unit * 1.4 || entity.t > 3.6 ? 1 : 0
        orcaSwim(entity, world, dt)

        if (gap < unit * 1.4) {
          entity.facing = direction
        }

        if (
          leading &&
          (entity.t > 4.2 ||
            world.count(
              (other) => isOrca(other) && other.state === 'lineup' && !other.data.ready,
            ) === 0)
        ) {
          for (const other of world.entities) {
            if ((isOrca(other) || isOrcaCalf(other)) && other.state === 'lineup') {
              world.setState(other, 'charge')
            }
          }
        }

        return
      }

      // The charge: fast and shallow at the floe, then under it at the last moment.
      const near = (floe.x - entity.x) * direction
      const under = near < half + unit * 3.4
      const targetY = under
        ? world.waterY + world.heightOf(floe) * floeDraft + unit * (2.4 + rank * 0.9)
        : world.waterY + unit * (1.5 + rank * 1.1)

      steer(entity, floe.x + direction * (half + unit * 9), targetY, unit * 14, dt, under ? 5 : 3)
      orcaSwim(entity, world, dt, world.waterY + unit * 0.9)

      if (under && !floe.data.waveAt && rank === 0) {
        const chargers = world.count(
          (other) => isOrca(other) && other.state === 'charge' && other.data.washFloe === floe.id,
        )

        floe.data.waveAt = world.time
        world.spawn('wash-wave', {
          countAs: null,
          data: { dir: direction, power: chargers, target: floe.id },
          facing: direction,
          size: clamp(5 + chargers * 1.4, 6, 10) * roomy(world),
          x: floe.x - direction * (half + unit * 3),
        })
        splashAt(world, entity.x, 3)
      }

      if (near < -(half + unit * 3) || entity.t > 3.4) {
        floe.data.waveAt = 0
        entity.data.plan = between(22, 34)
        entity.data.rest = 0

        const prey = world.nearest(entity, sealAtSea, unit * 22)

        entity.targetId = prey?.id ?? null
        world.setState(entity, prey ? 'hunt' : 'cruise')
      }

      return
    }

    if (entity.state === 'hunt') {
      let prey = world.byId(entity.targetId)

      // A seal in the air is still the pod's seal: they wait under where it will come down.
      if (!prey || !(sealAtSea(prey) || (isSeal(prey) && prey.state === 'flung'))) {
        prey = world.nearest(entity, sealAtSea, unit * 20)
        entity.targetId = prey?.id ?? null
      }

      if (!prey || entity.t > 9) {
        podRests(world, between(14, 20))
        return
      }

      const gap = steer(entity, prey.x, midY(prey, world) + unit * 0.8, unit * 11.6, dt, 3.6)

      orcaSwim(entity, world, dt, world.waterY + unit)

      if (gap < length * 0.36 + unit && (entity.data.bite ?? 0) <= 0) {
        // The pod takes turns.
        for (const other of world.entities) {
          if (isOrca(other)) {
            other.data.bite = other === entity ? 2 : Math.max(other.data.bite ?? 0, 1.4)
          }
        }

        const tossed = prey.data.tossed ?? 0

        if (tossed >= 2 || (tossed >= 1 && Math.random() < 0.35)) {
          // Caught. A splash, a swirl of bubbles, and it is over.
          splashAt(world, prey.x, 4.6)
          world.shake(0.5)
          world.remove(prey)
          podRests(world, between(45, 60))
          world.setState(entity, 'feast')
          return
        }

        // Flipped up out of the water: it might come down on ice, or it might not.
        const ice = floeFor(world, prey.x, sealNeed(prey, world) * 0.6, unit * 14)
        const toIce = ice && Math.random() < 0.4
        const landX =
          toIce && ice
            ? ice.x + between(-0.2, 0.2) * world.widthOf(ice)
            : prey.x + between(-6, 6) * unit
        const time = 0.95
        const landY =
          toIce && ice
            ? deckPoint(ice, world, landX - ice.x).y - world.heightOf(prey) * 0.35
            : world.waterY + unit
        const startY = Math.min(prey.y, world.waterY - unit * 0.5)

        prey.data.tossed = tossed + 1
        prey.data.spin = (Math.random() < 0.5 ? -1 : 1) * between(420, 640)
        prey.x = clamp(prey.x, unit * 2, world.width - unit * 2)
        prey.y = startY
        prey.vx = (clamp(landX, unit * 2, world.width - unit * 2) - prey.x) / time
        prey.vy = (landY - startY - 0.5 * unit * gravity * time * time) / time
        splashAt(world, prey.x, 4)
        world.shake(0.35)
        world.setAsset(prey, sealSwimArt)
        world.setState(prey, 'flung')
        entity.vy = -unit * 8
        world.setState(entity, 'toss')
      }

      return
    }

    // Cruising. Come up for air now and then, with the dorsal fin clear of the water.
    if (entity.state === 'blow') {
      const surface = world.waterY + world.heightOf(entity) * 0.2

      steer(entity, entity.x + entity.facing * unit * 6, surface, unit * 5, dt, 2.6)
      orcaSwim(entity, world, dt, surface - unit * 0.2)

      if (Math.abs(entity.y - surface) < unit * 0.5 && !entity.data.popped) {
        entity.data.popped = 1
        world.spawn('whale-spout', {
          countAs: null,
          size: 1.6,
          x: entity.x + entity.facing * length * 0.24,
          y: world.waterY,
        })
      }

      if (entity.t > 2.6) {
        entity.data.popped = 0
        entity.data.air = between(10, 17)
        world.setState(entity, 'cruise')
      }

      return
    }

    if (countDown(entity, 'air', dt) <= 0) {
      world.setState(entity, 'blow')
      return
    }

    world.setState(entity, 'cruise')

    // Anything worth chasing that is already in the water.
    const loose =
      countDown(entity, 'rest', dt) <= 0 ? world.nearest(entity, sealAtSea, unit * 16) : null

    if (loose && !world.nearest(entity, isHumpback, unit * 9)) {
      entity.targetId = loose.id
      world.setState(entity, 'hunt')
      return
    }

    if (leading) {
      if (countDown(entity, 'plan', dt) <= 0) {
        const floe = washTarget(world, entity)

        entity.data.plan = between(6, 10)

        if (floe) {
          entity.data.washFloe = floe.id
          entity.data.washSide = clearSide(floe, world, entity.x >= floe.x ? 1 : -1)
          entity.data.hop = 0
          entity.data.popped = 0
          world.setState(entity, 'spyhop')
          return
        }
      }

      wander(entity, world, dt, unit * 4.6, world.waterY + unit * 4, seaBottom(world) - unit, 1.2)
    } else {
      // Keep station behind and below the leader.
      const gap = steer(
        entity,
        leader.x - leader.facing * unit * (3.4 + slot * 2.4),
        leader.y + unit * (0.8 + slot * 1.3),
        unit * 6.4,
        dt,
        2.4,
      )

      if (gap < unit * 1.5) {
        entity.vx += (leader.vx - entity.vx) * Math.min(1, dt * 2)
      }
    }

    orcaSwim(entity, world, dt)
  },
}

/**
 * The orca calf sticks to the pod, surfaces often, and copies the grown-ups a beat late: it
 * spy-hops when they spy-hop and makes its own tiny wave after the real one.
 */
const orcaCalf: EcoSpecies = {
  anchor: 'center',
  asset: art('orca'),
  countAs: null,
  init(entity, world) {
    entity.size *= roomy(world)
    entity.data.air = between(5, 8)
  },
  layer: 'front',
  play: orcaPlay(6.5),
  size: [4.6, 5],
  state: 'follow',
  tags: ['whale', 'mammal', 'swimmer'],
  weakTo: ['humpback'],
  tick(entity, world, dt) {
    const unit = world.unit
    const mother = world.nearest(entity, isOrca, Number.POSITIVE_INFINITY)

    if (!mother && passBy(entity, world, dt, unit * 4.6, passDepth(world, 0.6))) {
      return
    }

    if (mother && (mother.data.pass ?? 0) > 0) {
      world.setState(entity, 'follow')
      steer(
        entity,
        mother.x - mother.facing * world.widthOf(mother) * 0.15,
        mother.y - world.heightOf(mother) * 0.45,
        unit * 5,
        dt,
        3,
      )
      integrate(entity, dt)
      faceTravel(entity)
      easeTilt(entity, dt, 20)
      return
    }

    if (entity.state === 'blow') {
      const surface = world.waterY + world.heightOf(entity) * 0.2

      steer(entity, entity.x + entity.facing * unit * 4, surface, unit * 5, dt, 3)
      orcaSwim(entity, world, dt, surface - unit * 0.2)

      if (entity.t > 1.6) {
        entity.data.air = between(5, 8)
        world.setState(entity, 'follow')
      }

      return
    }

    if (entity.state === 'charge') {
      // Late, and small.
      const floe = world.byId(entity.data.washFloe ?? null)
      const direction = (entity.data.washDir ?? 1) >= 0 ? 1 : -1

      if (!floe || entity.t > 3.6) {
        world.setState(entity, 'follow')
        return
      }

      steer(
        entity,
        floe.x + direction * world.widthOf(floe),
        world.waterY + unit * 1.6,
        unit * 11,
        dt,
        3,
      )
      orcaSwim(entity, world, dt, world.waterY + unit * 0.9)

      if (!entity.data.waved && (floe.x - entity.x) * direction < world.widthOf(floe) * 0.5) {
        entity.data.waved = 1
        world.spawn('wash-wave', {
          countAs: null,
          data: { dir: direction, power: 0, target: 0 },
          facing: direction,
          size: 3,
          x: entity.x + direction * unit * 2,
        })
      }

      return
    }

    entity.data.waved = 0

    if (entity.state === 'lineup') {
      if (!mother || mother.state !== 'lineup') {
        world.setState(entity, 'follow')
      }
    } else if (countDown(entity, 'air', dt) <= 0) {
      world.setState(entity, 'blow')
      return
    } else {
      world.setState(entity, 'follow')
    }

    if (mother) {
      // Tucked in beside the grown-up, in its slipstream.
      steer(
        entity,
        mother.x - mother.facing * world.widthOf(mother) * 0.15,
        mother.y - world.heightOf(mother) * 0.45,
        unit * (mother.state === 'hunt' || mother.state === 'charge' ? 11 : 6.6),
        dt,
        3,
      )
    } else {
      wander(entity, world, dt, unit * 3, world.waterY + unit * 3, seaBottom(world) - unit * 2)
    }

    orcaSwim(entity, world, dt)
  },
}

const washWave: EcoSpecies = {
  anchor: 'bottom',
  asset: art('wave'),
  countAs: null,
  init(entity, world) {
    entity.data.zBoost = world.unit * 3
    entity.y = world.waterY + world.unit * 0.5
  },
  layer: 'front',
  size: [3, 10],
  state: 'roll',
  tags: [],
  tick(entity, world, dt) {
    const unit = world.unit
    const direction = (entity.data.dir ?? 1) >= 0 ? 1 : -1
    const floe = world.byId(entity.data.target ?? null)

    entity.facing = direction
    entity.x += direction * unit * 9 * dt
    entity.y = world.waterY + unit * 0.5
    entity.scale = clamp(Math.min(entity.t / 0.25, (1.5 - entity.t) / 0.5), 0.05, 1)

    if (floe && isFloe(floe) && !entity.data.hit && (floe.x - entity.x) * direction < unit) {
      entity.data.hit = 1
      tipFloe(floe, world, direction, entity.data.power ?? 1)
      rockFloes(world, floe.x, unit * 12, 6)
    }

    if (entity.t > 1.5) {
      world.remove(entity)
    }
  },
}

// ---------------------------------------------------------------------------------------
// Humpback and calf
// ---------------------------------------------------------------------------------------

function whaleTilt(entity: EcoEntity, target: number, dt: number, rate = 4) {
  entity.tilt += (target - entity.tilt) * Math.min(1, dt * rate)
}

function whaleSteer(entity: EcoEntity, x: number, y: number, speed: number, dt: number) {
  const gap = steer(entity, x, y, speed, dt, 1.6)

  integrate(entity, dt)
  faceTravel(entity, 3, 0.3)
  whaleTilt(entity, clamp(degrees(Math.atan2(entity.vy, Math.abs(entity.vx) + 0.001)), -24, 24), dt)

  return gap
}

const humpback: EcoSpecies = {
  anchor: 'center',
  asset: humpbackArt,
  init(entity, world) {
    tapped(entity, world)

    const unit = world.unit
    const scene = sceneOf(world)

    entity.size = Math.min(entity.size * roomy(world), (world.width / unit) * 0.42)
    entity.data.air = between(7, 12)
    entity.data.feedIn = between(3, 7)
    entity.data.breachIn = between(10, 18)
    entity.y = world.waterY + unit * between(6, 10)
    entity.x = clamp(entity.x, world.width * 0.2, world.width * 0.8)
    entity.data.zBoost = -unit * 2

    if (!entity.user) {
      return
    }

    scene.whales += 1

    // A mother with her calf, if no calf is about yet.
    if (world.count(isWhaleCalf) === 0 && world.canBreed()) {
      world.spawn('whale-calf', {
        countAs: null,
        data: { mother: entity.id },
        facing: entity.facing,
        x: entity.x,
        y: entity.y - unit * 2,
      })
    }

    // Every fourth whale has company that has no business being this far south.
    if (scene.whales % 4 === 0 && world.count((other) => other.species === 'narwhal') === 0) {
      const fromLeft = Math.random() < 0.5

      world.spawn('narwhal', {
        countAs: null,
        facing: fromLeft ? 1 : -1,
        x: fromLeft ? -unit * 6 : world.width + unit * 6,
        y: world.waterY + unit * between(5, 8),
      })
    }
  },
  layer: 'front',
  play: whalePlay(4.6),
  size: [15.5, 17],
  state: 'cruise',
  strongVs: ['krill', 'orca'],
  tags: ['whale', 'mammal', 'swimmer'],
  tick(entity, world, dt) {
    const unit = world.unit
    const length = world.widthOf(entity)
    const margin = length * 0.4
    const top = world.waterY + world.heightOf(entity) * 0.55
    const bottom = world.groundY - world.heightOf(entity) * 0.5

    const hold = () => {
      entity.x = clamp(entity.x, margin, world.width - margin)
    }

    if ((entity.data.pass ?? 0) > 0 && entity.state !== 'blow') {
      if (
        countDown(entity, 'air', dt) <= 0 &&
        entity.x > margin &&
        entity.x < world.width - margin
      ) {
        world.setState(entity, 'blow')
        return
      }

      world.setState(entity, 'pass')
      passBy(entity, world, dt, unit * 2.6, passDepth(world))
      return
    }

    if (entity.state === 'carry') {
      // A seal or a pup on its back: up to the surface and over to the nearest ice.
      const passenger = world.byId(entity.targetId)

      if (!passenger || passenger.state !== 'sheltered') {
        entity.targetId = null
        world.setState(entity, 'cruise')
        return
      }

      const floe = floeFor(world, entity.x, 1.2) ?? nearestFloe(world, entity.x)
      const goalX = floe
        ? floe.x + (entity.x >= floe.x ? 1 : -1) * (world.widthOf(floe) * 0.5 + length * 0.35)
        : entity.x
      const surface = world.waterY + world.heightOf(entity) * 0.32

      whaleSteer(entity, goalX, surface, unit * 2.4, dt)
      hold()

      // Close enough to the ice, or it has had enough: the passenger hops off.
      if ((floe && Math.abs(goalX - entity.x) < unit * 2 && entity.t > 2.5) || entity.t > 12) {
        passenger.targetId = null

        if (floe && isSeal(passenger)) {
          const side = entity.x >= floe.x ? 1 : -1

          leapOnto(passenger, floe, world, side, 0.5)
          world.setAsset(passenger, sealSwimArt)
          world.setState(passenger, 'leap')
        } else if (floe && isPup(passenger)) {
          board(passenger, floe, world, (entity.x >= floe.x ? 1 : -1) * deckHalf(floe, world) * 0.6)
          world.setState(passenger, 'lie')
        } else {
          world.setState(passenger, isPup(passenger) ? 'paddle' : 'swim')
        }

        entity.targetId = null
        entity.data.air = Math.min(entity.data.air ?? 8, 2)
        world.setState(entity, 'cruise')
      }

      return
    }

    if (entity.state === 'blow') {
      const surface = world.waterY + world.heightOf(entity) * 0.3

      whaleSteer(entity, entity.x + entity.facing * unit * 5, surface, unit * 2.6, dt)

      if (!entity.data.pass) {
        hold()
      }

      if (Math.abs(entity.y - surface) < unit * 0.6 && !entity.data.popped) {
        entity.data.popped = 1
        world.spawn('whale-spout', {
          countAs: null,
          size: 3,
          x: entity.x + entity.facing * length * 0.22,
          y: world.waterY,
        })
      }

      if (entity.t > 3.4) {
        entity.data.popped = 0
        entity.data.air = between(14, 22)
        world.setState(entity, entity.data.pass ? 'pass' : 'cruise')
      }

      return
    }

    // ---- bubble-net feeding ----
    if (entity.state === 'net-dive') {
      const swarm = world.byId(entity.targetId)

      if (!swarm || !isKrill(swarm)) {
        entity.targetId = null
        entity.data.feedIn = between(4, 8)
        world.setState(entity, 'cruise')
        return
      }

      const depth = Math.min(bottom, swarm.y + unit * 8)
      const gap = whaleSteer(entity, swarm.x, depth, unit * 5, dt)

      hold()

      if (gap < unit * 2.4 || entity.t > 5) {
        entity.data.netX = clamp(swarm.x, margin, world.width - margin)
        entity.data.netY = swarm.y

        const ring = world.spawn('bubble-net', {
          countAs: null,
          size: clamp(length / unit / 2.1, 5, 8.5),
          x: entity.data.netX,
          y: entity.y - world.heightOf(entity) * 0.2,
        })

        entity.data.ring = ring?.id ?? 0
        entity.targetId = null
        world.setState(entity, 'net-circle')
      }

      return
    }

    if (entity.state === 'net-circle') {
      // Circle under the swarm, blowing the ring of bubbles that pens it in.
      const centre = entity.data.netX ?? entity.x

      whaleSteer(
        entity,
        centre + Math.sin(entity.t * 2.1) * unit * 3.2,
        Math.min(bottom, (entity.data.netY ?? entity.y) + unit * 8),
        unit * 4,
        dt,
      )
      hold()

      if (entity.t > 2.8) {
        entity.data.gulped = 0
        world.setAsset(entity, humpbackLungeArt)
        world.setState(entity, 'lunge')
      }

      return
    }

    if (entity.state === 'lunge') {
      // Straight up through the ring with its mouth open, taking whatever is in the way.
      const centre = entity.data.netX ?? entity.x

      entity.vx = (centre - entity.facing * length * 0.12 - entity.x) * 2
      entity.vy += (-unit * 10 - entity.vy) * Math.min(1, dt * 4)
      integrate(entity, dt)
      whaleTilt(entity, -80, dt, 6)

      const mouthY = entity.y - length * 0.42

      for (const other of world.entities) {
        if (other.dying || Math.abs(other.x - centre) > unit * 4) {
          continue
        }

        if (isKrill(other) && other.y > mouthY - unit && other.y < entity.y && krillWorth(other)) {
          other.data.mass = krillLeft * 0.8
          other.data.netted = 0
          other.data.jolt = 2.4
          other.data.bud = between(30, 44)
        } else if (
          (penguinAtSea(other) || isFish(other)) &&
          Math.abs(other.y - mouthY) < unit * 2.6
        ) {
          // Oops.
          if (isPenguin(other)) {
            entity.data.gulped = (entity.data.gulped ?? 0) + 1
          }

          world.remove(other)
        }
      }

      if (mouthY < world.waterY - length * 0.12) {
        const ring = world.byId(entity.data.ring ?? null)

        if (ring) {
          world.setState(ring, 'pop')
        }

        splashAt(world, centre, clamp(length / unit / 2.4, 4, 7))
        world.shake(0.35)
        rockFloes(world, centre, unit * 11, 7)
        world.setState(entity, 'gulp')
      }

      return
    }

    if (entity.state === 'gulp') {
      // Head out of the water for a moment. Anything that should not be in there comes back out.
      entity.vy *= Math.exp(-dt * 6)
      entity.vx *= 0.9
      integrate(entity, dt)
      whaleTilt(
        entity,
        (entity.data.gulped ?? 0) > 0 ? -66 + Math.sin(entity.t * 30) * 4 : -74,
        dt,
        3,
      )

      if ((entity.data.gulped ?? 0) > 0 && entity.t > 0.8) {
        const mouthX = entity.x + entity.facing * length * 0.12
        const mouthY = Math.min(entity.y - length * 0.4, world.waterY - unit)

        for (let index = 0; index < (entity.data.gulped ?? 0); index += 1) {
          world.spawn('penguin', {
            countAs: 'penguin',
            data: { dazed: 1, fed: 0, hunger: 6 },
            facing: entity.facing,
            state: 'fly',
            vx: -entity.facing * unit * between(3, 6),
            vy: -unit * between(9, 12),
            x: mouthX,
            y: mouthY,
          })
        }

        entity.data.gulped = 0
        splashAt(world, mouthX, 2.4)
      }

      if (entity.t > ((entity.data.gulped ?? 0) > 0 ? 1.4 : 1)) {
        world.setAsset(entity, humpbackArt)
        entity.data.feedIn = between(16, 26)
        world.setState(entity, 'sink')
      }

      return
    }

    // ---- breach ----
    if (entity.state === 'sound') {
      const targetX = entity.data.breachX ?? entity.x
      const depth = Math.min(bottom, world.waterY + unit * 12)
      const gap = whaleSteer(entity, targetX - entity.facing * length * 0.3, depth, unit * 5.5, dt)

      hold()

      if (gap < unit * 2 || entity.t > 4.5) {
        world.setState(entity, 'surge')
      }

      return
    }

    const g = unit * 26
    const rise = clamp(
      length * 0.42,
      unit * 2.5,
      Math.max(unit * 2.5, world.waterY - world.skyTop - length * 0.42),
    )
    const launchSpeed = Math.sqrt(2 * g * rise)

    if (entity.state === 'surge') {
      entity.vy = Math.max(-launchSpeed, entity.vy - launchSpeed * 2.6 * dt)
      entity.vx += (entity.facing * unit * 3 - entity.vx) * Math.min(1, dt * 3)
      integrate(entity, dt)
      hold()
      whaleTilt(entity, -62, dt, 7)

      if (entity.y - length * 0.3 < world.waterY) {
        world.setAsset(entity, humpbackBreachArt)
      }

      if (entity.y < world.waterY + length * 0.12) {
        // Out it comes. The floe above cracks and everything close by rocks.
        const noseX = entity.x + entity.facing * length * 0.25
        const above = world.nearest({ x: noseX, y: world.waterY }, isFloe, length * 0.6)

        if (above && Math.abs(above.x - noseX) < world.widthOf(above) * 0.5 + unit * 2) {
          spillRiders(above, world, 0, 0.7)
          crackFloe(above, world, 0, entity.id)
        }

        entity.vy = -launchSpeed
        entity.data.spinFrom = entity.tilt
        splashAt(world, entity.x, clamp(length / unit / 2, 5, 8))
        world.shake(0.7)
        rockFloes(world, entity.x, unit * 20, 12)
        scareAround(world, entity.x, unit * 10, 2)

        // The calf has a go too, a moment later.
        const calf = world.nearest(
          entity,
          (other) => isWhaleCalf(other) && other.data.mother === entity.id,
          unit * 30,
        )

        if (calf && calf.state === 'follow') {
          calf.data.breachIn = 0.9
        }

        world.setState(entity, 'breach')
      }

      return
    }

    if (entity.state === 'breach') {
      const flight = (2 * launchSpeed) / g

      entity.vy += g * dt
      integrate(entity, dt)
      hold()
      entity.tilt = (entity.data.spinFrom ?? -62) + clamp(entity.t / flight, 0, 1) * 96

      if (entity.vy > 0 && entity.y > world.waterY + length * 0.06) {
        const size = clamp(length / unit / 1.7, 6, 10)

        splashAt(world, entity.x, size)
        splashAt(world, entity.x - length * 0.3, size * 0.6)
        splashAt(world, entity.x + length * 0.3, size * 0.6)
        world.shake(1)
        rockFloes(world, entity.x, unit * 24, 14)
        scareAround(world, entity.x, length * 0.7, 3)

        entity.vy *= 0.35
        entity.data.breachIn = between(24, 40)
        world.setAsset(entity, humpbackArt)
        world.setState(entity, 'sink')
      }

      return
    }

    if (entity.state === 'sink') {
      entity.vy += (unit * 2.4 - entity.vy) * Math.min(1, dt * 2)
      entity.vx += (entity.facing * unit * 1.5 - entity.vx) * Math.min(1, dt * 2)
      integrate(entity, dt)
      hold()
      whaleTilt(entity, 0, dt, 2.4)

      if (entity.t > 1.8 && entity.y > top) {
        world.setState(entity, 'cruise')
      }

      return
    }

    // ---- cruising ----
    world.setAsset(entity, humpbackArt)

    if (countDown(entity, 'air', dt) <= 0) {
      world.setState(entity, 'blow')
      return
    }

    // Humpbacks barge in on orca hunts, and the orcas give way.
    const pod = world.nearest(entity, (other) => isOrca(other) && other.state === 'hunt', unit * 28)

    if (pod) {
      world.setState(entity, 'guard')
      whaleSteer(entity, pod.x, clamp(pod.y, top, Math.max(top + unit, bottom)), unit * 4.6, dt)
      hold()
      return
    }

    world.setState(entity, 'cruise')

    if (countDown(entity, 'feedIn', dt) <= 0) {
      const swarm = world.nearest(
        entity,
        (other) => isKrill(other) && (other.data.mass ?? 1) > 0.7,
        Math.max(world.width, world.height),
      )

      entity.data.feedIn = between(4, 7)

      if (swarm) {
        entity.targetId = swarm.id
        world.setState(entity, 'net-dive')
        return
      }
    }

    if (countDown(entity, 'breachIn', dt) <= 0) {
      const span = openWater(world)
      const floe = world.nearest(entity, isFloe, Math.max(world.width, world.height))

      entity.data.breachX = clamp(
        floe && Math.random() < 0.75 ? floe.x : between(span.left, span.right),
        margin,
        world.width - margin,
      )
      world.setState(entity, 'sound')
      return
    }

    if ((entity.data.goalAt ?? 0) < world.time) {
      entity.data.goalX = between(margin, world.width - margin)
      entity.data.goalY = between(top + unit, Math.max(top + unit * 2, bottom - unit))
      entity.data.goalAt = world.time + between(7, 12)
    }

    whaleSteer(entity, entity.data.goalX ?? entity.x, entity.data.goalY ?? entity.y, unit * 2.4, dt)
    hold()
    entity.y = clamp(entity.y, top, Math.max(top + unit, bottom))
  },
}

/** A humpback calf: swims at its mother's flank, breathes often, and copies her breach. */
const whaleCalf: EcoSpecies = {
  anchor: 'center',
  asset: humpbackArt,
  countAs: null,
  init(entity, world) {
    entity.size *= roomy(world)
    entity.data.air = between(5, 8)
  },
  layer: 'front',
  play: whalePlay(5),
  size: [6.4, 7],
  state: 'follow',
  tags: ['whale', 'mammal', 'swimmer'],
  tick(entity, world, dt) {
    const unit = world.unit
    const length = world.widthOf(entity)
    const mother =
      world.byId(entity.data.mother ?? null) ??
      world.nearest(entity, isHumpback, Number.POSITIVE_INFINITY)

    if (mother && entity.data.mother !== mother.id) {
      entity.data.mother = mother.id
    }

    if (!mother && passBy(entity, world, dt, unit * 3, passDepth(world) - unit * 2)) {
      return
    }

    if (mother && (mother.data.pass ?? 0) > 0) {
      // Tucked in above her flank, crossing with her.
      world.setState(entity, 'follow')
      whaleSteer(
        entity,
        mother.x + mother.facing * world.widthOf(mother) * 0.08,
        mother.y - world.heightOf(mother) * 0.62,
        unit * 3.4,
        dt,
      )
      return
    }

    if (entity.state === 'breach') {
      // A small, earnest breach. Mostly splash.
      entity.vy += unit * 26 * dt
      integrate(entity, dt)
      entity.tilt += 220 * dt

      if (entity.vy > 0 && entity.y > world.waterY + length * 0.1) {
        splashAt(world, entity.x, 3)
        entity.vy *= 0.3
        world.setAsset(entity, humpbackArt)
        world.setState(entity, 'follow')
      }

      return
    }

    if ((entity.data.breachIn ?? 0) > 0 && countDown(entity, 'breachIn', dt) <= 0) {
      entity.y = Math.min(entity.y, world.waterY + length * 0.2)
      entity.vy = -Math.sqrt(2 * unit * 26 * Math.max(unit * 2, length * 0.5))
      entity.tilt = -60
      world.setAsset(entity, humpbackBreachArt)
      world.setState(entity, 'breach')
      splashAt(world, entity.x, 2.6)
      return
    }

    if (entity.state === 'blow') {
      const surface = world.waterY + world.heightOf(entity) * 0.3

      whaleSteer(entity, entity.x + entity.facing * unit * 3, surface, unit * 3, dt)

      if (Math.abs(entity.y - surface) < unit * 0.5 && !entity.data.popped) {
        entity.data.popped = 1
        world.spawn('whale-spout', {
          countAs: null,
          size: 1.4,
          x: entity.x + entity.facing * length * 0.22,
          y: world.waterY,
        })
      }

      if (entity.t > 2) {
        entity.data.popped = 0
        entity.data.air = between(6, 10)
        world.setState(entity, 'follow')
      }

      return
    }

    if (countDown(entity, 'air', dt) <= 0) {
      world.setState(entity, 'blow')
      return
    }

    world.setState(entity, 'follow')

    if (mother) {
      const busy = mother.state !== 'cruise' && mother.state !== 'guard' && mother.state !== 'blow'
      const side = busy ? -mother.facing : mother.facing

      whaleSteer(
        entity,
        mother.x + side * world.widthOf(mother) * (busy ? 0.7 : 0.1),
        mother.y - world.heightOf(mother) * (busy ? 0.1 : 0.62),
        unit * (busy ? 3 : 4),
        dt,
      )
    } else {
      wander(entity, world, dt, unit * 2.4, world.waterY + unit * 3, seaBottom(world) - unit * 3, 1)
      integrate(entity, dt)
      faceTravel(entity, 3, 0.3)
    }

    keepInSea(entity, world, seaTop(world) + unit, seaBottom(world), length * 0.4)
  },
}

const bubbleNet: EcoSpecies = {
  anchor: 'center',
  asset: art('bubble-net'),
  countAs: null,
  init(entity) {
    entity.facing = 1
  },
  layer: 'front',
  size: [5, 8.5],
  state: 'rise',
  tags: [],
  tick(entity, world, dt) {
    const unit = world.unit

    if (entity.state === 'pop') {
      entity.scale += dt * 1.6

      if (entity.t > 0.45) {
        world.remove(entity)
      }

      return
    }

    const ceiling = world.waterY + unit * 2.6

    entity.y = Math.max(ceiling, entity.y - unit * 2.6 * dt)
    entity.scale = clamp(0.55 + entity.t * 0.22, 0.55, 1.2)

    // Krill caught inside the ring are herded to its middle and carried up with it.
    for (const swarm of world.entities) {
      if (
        isKrill(swarm) &&
        !swarm.dying &&
        Math.hypot(swarm.x - entity.x, (swarm.y - entity.y) * 0.6) < world.widthOf(entity) * 0.7
      ) {
        swarm.data.netted = world.time + 0.5
        swarm.targetId = entity.id
      }
    }

    if (entity.t > 7) {
      world.setState(entity, 'pop')
    }
  },
}

// ---------------------------------------------------------------------------------------
// Skuas
// ---------------------------------------------------------------------------------------

const airTop = (world: EcoWorld) => world.skyTop + world.unit * 2.5
const airBottom = (world: EcoWorld) => world.waterY - world.unit * 2.2

function keepInAir(entity: EcoEntity, world: EcoWorld, bottom = airBottom(world)) {
  const margin = world.unit * 2

  if (entity.x < margin) {
    entity.x = margin
    entity.vx = Math.abs(entity.vx)
  } else if (entity.x > world.width - margin) {
    entity.x = world.width - margin
    entity.vx = -Math.abs(entity.vx)
  }

  entity.y = clamp(
    entity.y,
    world.skyTop + world.unit,
    Math.max(world.skyTop + world.unit * 2, bottom),
  )
}

/** An egg somebody can steal: one lying loose on the ice, or one under a brooding parent. */
const eggTarget = (other: EcoEntity) =>
  (isEgg(other) && other.state === 'lie') || (isPenguin(other) && other.state === 'brood')

/** How many penguins on this floe are squawking at the skua right now. */
const mobbing = (world: EcoWorld, floeId: number) =>
  world.count(
    (other) =>
      isPenguin(other) &&
      (other.data.floe ?? 0) === floeId &&
      (other.state === 'squawk' || other.state === 'shield'),
  )

const skua: EcoSpecies = {
  anchor: 'center',
  asset: skuaArt,
  idle: 'flap',
  init(entity, world) {
    tapped(entity, world)
    entity.data.angle = between(0, Math.PI * 2)
    entity.data.spin = (Math.random() < 0.5 ? -1 : 1) * between(0.55, 0.8)
    entity.data.mischief = between(4, 7)
    entity.y = between(airTop(world), airBottom(world) - world.unit * 2)
  },
  layer: 'front',
  play: {
    keep: (entity, world) => keepInAir(entity, world),
    ready: (entity) => entity.state !== 'away',
    speed: 8,
    take(entity, world) {
      const egg = entity.state === 'carry' ? world.byId(entity.targetId) : null

      // Caught with an egg: it lets go.
      if (egg && isEgg(egg)) {
        egg.targetId = null
      }

      entity.targetId = null
    },
  },
  size: [3.6, 4.2],
  state: 'circle',
  strongVs: ['penguin-egg'],
  tags: ['bird', 'flyer', 'predator', 'scavenger'],
  weakTo: ['penguin'],
  tick(entity, world, dt) {
    const unit = world.unit

    countDown(entity, 'scare', dt)

    // Seen off by the colony (or the ship's horn): up and away for a while.
    if ((entity.data.scare ?? 0) > 2.4 && entity.state !== 'driven' && entity.state !== 'away') {
      entity.data.fromX = entity.data.scareX ?? entity.x
      entity.targetId = null
      world.setAsset(entity, skuaArt)
      world.setState(entity, 'driven')
    }

    if (entity.state === 'driven') {
      const away = entity.x >= (entity.data.fromX ?? entity.x) ? 1 : -1

      entity.fx = 'dazed'
      steer(entity, entity.x + away * unit * 12, airTop(world), unit * 9, dt, 5)
      integrate(entity, dt)
      faceTravel(entity)
      easeTilt(entity, dt, 30)
      keepInAir(entity, world)

      if (entity.t > 2.2) {
        entity.fx = ''
        entity.data.mischief = between(7, 12)
        world.setState(entity, 'circle')
      }

      return
    }

    if (entity.state === 'away') {
      // Gone off to eat it somewhere. Back in a while.
      if (entity.t > 10) {
        entity.x = clamp(entity.x, unit * 2, world.width - unit * 2)
        entity.y = airTop(world)
        entity.data.mischief = between(8, 14)
        world.setAsset(entity, skuaArt)
        world.setState(entity, 'circle')
      }

      return
    }

    if (entity.state === 'carry') {
      // Off with the egg. The colony squawks; enough of them and it lets go.
      const egg = world.byId(entity.targetId)

      steer(entity, entity.x + entity.facing * unit * 10, airTop(world), unit * 6, dt, 2.4)
      integrate(entity, dt)
      faceTravel(entity)
      easeTilt(entity, dt, 24)

      const floe = world.byId(entity.data.from ?? null)

      if (egg && floe && entity.t < 3 && mobbing(world, floe.id) >= 2 && chance(1.4, dt)) {
        // Dropped!
        egg.targetId = null
        world.setAsset(entity, skuaArt)
        entity.data.fromX = floe.x
        world.setState(entity, 'driven')
        return
      }

      if (
        entity.x < -unit * 3 ||
        entity.x > world.width + unit * 3 ||
        entity.y <= world.skyTop + unit * 1.2
      ) {
        if (egg) {
          world.remove(egg)
        }

        entity.targetId = null
        entity.x = -unit * 8
        world.setState(entity, 'away')
        return
      }

      entity.x = clamp(entity.x, -unit * 6, world.width + unit * 6)
      return
    }

    if (entity.state === 'buzz' || entity.state === 'swoop') {
      const mark = world.byId(entity.targetId)
      const valid =
        mark !== null &&
        (entity.state === 'swoop' ? eggTarget(mark) : isPenguin(mark) && aboard(mark))

      if (!mark || !valid || entity.t > 5) {
        entity.targetId = null
        entity.data.mischief = between(4, 8)
        world.setState(entity, 'circle')
        return
      }

      // The thief hangs back until the decoy is in the parent's face, then comes in low from
      // behind; the decoy goes straight at the head.
      if (entity.state === 'swoop' && entity.t < 0) {
        steer(
          entity,
          mark.x - mark.facing * unit * 5,
          midY(mark, world) - unit * 5,
          unit * 6,
          dt,
          3,
        )
        integrate(entity, dt)
        faceTravel(entity)
        easeTilt(entity, dt, 24)
        keepInAir(entity, world)
        return
      }

      const behind = entity.state === 'swoop' ? -mark.facing * unit * 1.2 : 0
      const gap = steer(entity, mark.x + behind, midY(mark, world), unit * 10, dt, 4.4)

      integrate(entity, dt)
      faceTravel(entity)
      easeTilt(entity, dt, 40)
      keepInAir(entity, world, world.waterY - unit * 0.4)

      if (entity.state === 'buzz') {
        if (gap < unit * 1.6 && isPenguin(mark)) {
          // Got its attention.
          mark.facing = entity.x >= mark.x ? 1 : -1

          if (mark.state !== 'brood') {
            world.setAsset(mark, penguinArt.squawk)
            world.setState(mark, 'squawk')
          } else {
            mark.data.distracted = world.time
          }
        }

        if (entity.t > 2.4) {
          entity.data.mischief = between(5, 9)
          world.setState(entity, 'circle')
        }

        return
      }

      if (gap < unit * 1.2) {
        const floeId = mark.data.floe ?? 0
        const distracted = world.time - (mark.data.distracted ?? -99) < 2.5
        const odds = isEgg(mark) ? 0.85 : distracted ? 0.8 : 0.15

        if (Math.random() < odds) {
          // Got it.
          let egg: EcoEntity | null = mark

          if (isPenguin(mark)) {
            egg = world.spawn('penguin-egg', {
              countAs: null,
              data: { hatch: Math.max(6, mark.data.egg ?? 10), parent: mark.id },
              x: entity.x,
              y: entity.y,
            })
            mark.data.egg = 0
            world.setAsset(mark, penguinArt.squawk)
            world.setState(mark, 'squawk')
          } else {
            mark.data.floe = 0
          }

          if (egg) {
            egg.targetId = entity.id
            world.setState(egg, 'carried')
          }

          // The whole floe takes it personally.
          for (const other of world.entities) {
            if (isPenguin(other) && (other.data.floe ?? 0) === floeId && other.state !== 'brood') {
              other.facing = entity.x >= other.x ? 1 : -1
              world.setAsset(other, penguinArt.squawk)
              world.setState(other, 'squawk')
            }
          }

          entity.targetId = egg?.id ?? null
          entity.data.from = floeId
          world.setAsset(entity, skuaCarryArt)
          world.setState(entity, 'carry')
          return
        }

        // A beak in the face instead.
        if (isPenguin(mark) && mark.state !== 'brood') {
          world.setState(mark, 'squawk')
        }

        entity.data.fromX = mark.x
        world.setState(entity, 'driven')
      }

      return
    }

    // Circling over the ice, looking for something to steal.
    const span = openWater(world)
    const floe = world.nearest(
      entity,
      (other) => isFloe(other) && ridersOn(other, world) > 0,
      world.width,
    )
    const centreX = floe?.x ?? (span.left + span.right) / 2
    const angle = (entity.data.angle ?? 0) + dt * (entity.data.spin ?? 0.7)

    entity.data.angle = angle
    world.setState(entity, 'circle')
    steer(
      entity,
      centreX + Math.cos(angle) * unit * 7,
      world.waterY - unit * 6.5 + Math.sin(angle) * unit * 1.8,
      unit * 5.2,
      dt,
      2.6,
    )
    integrate(entity, dt)
    faceTravel(entity)
    easeTilt(entity, dt, 22)
    keepInAir(entity, world)

    if (countDown(entity, 'mischief', dt) > 0) {
      return
    }

    entity.data.mischief = between(3, 5)

    const loot = world.nearest(entity, eggTarget, world.width)

    if (loot) {
      // With a partner circling, one is the decoy and the other the thief.
      const partner = world.nearest(
        entity,
        (other) => isSkua(other) && other.state === 'circle',
        world.width,
      )

      if (partner && isPenguin(loot)) {
        partner.targetId = loot.id
        world.setState(partner, 'buzz')
        entity.data.mischief = 0
        entity.targetId = loot.id
        entity.data.sneak = 1
        world.setState(entity, 'swoop')
        entity.t = -0.9
        return
      }

      entity.targetId = loot.id
      world.setState(entity, 'swoop')
      return
    }

    // Nothing to steal: go and bother a penguin anyway.
    const bird = world.nearest(entity, (other) => penguinOnIce(other), world.width)

    if (bird && Math.random() < 0.5) {
      entity.targetId = bird.id
      world.setState(entity, 'buzz')
    }
  },
}

// ---------------------------------------------------------------------------------------
// Icebreaker
// ---------------------------------------------------------------------------------------

const icebreaker: EcoSpecies = {
  anchor: 'bottom',
  asset: art('icebreaker'),
  init(entity, world) {
    tapped(entity, world)

    const unit = world.unit
    const scene = sceneOf(world)

    entity.size = Math.min(entity.size * roomy(world), (world.width / unit) * 0.4)

    const half = world.widthOf(entity) * 0.5

    entity.facing = Math.random() < 0.5 ? -1 : 1
    entity.x = entity.facing === 1 ? -half - unit : world.width + half + unit
    entity.y = world.waterY + world.heightOf(entity) * shipDraft
    entity.data.hornIn = between(1.5, 3)
    entity.data.wakeIn = 0.4
    entity.data.zBoost = unit * 2

    // The third ship of the visit does not make it.
    if (entity.user) {
      scene.ships += 1
      entity.data.doomed = scene.ships === 3 ? 1 : 0
    }
  },
  layer: 'front',
  rest(entity, world) {
    if (entity.state !== 'wreck') {
      entity.x = world.width * (entity.facing === 1 ? 0.3 : 0.7)
    }
  },
  size: [13, 14.5],
  state: 'sail',
  strongVs: ['ice'],
  tags: [],
  weakTo: ['humpback'],
  tick(entity, world, dt) {
    const unit = world.unit
    const width = world.widthOf(entity)
    const half = width * 0.5
    const bow = entity.x + entity.facing * half * 0.92

    if (entity.state === 'wreck') {
      // On the sea floor, for good. Something lives in it now.
      entity.lift = 0
      entity.tilt = 9 * entity.facing
      entity.y = world.groundY + unit * 0.6
      return
    }

    if (entity.state === 'sinking') {
      // Down by the stern, slowly, all the way to the bottom.
      entity.y += unit * (0.9 + entity.t * 0.12) * dt
      entity.tilt += ((entity.facing > 0 ? -1 : 1) * -14 - entity.tilt) * Math.min(1, dt * 0.6)
      entity.data.zBoost = -unit * 40

      if (countDown(entity, 'bubble', dt) <= 0 && entity.y < world.groundY) {
        entity.data.bubble = 0.8
        splashAt(world, entity.x + between(-0.3, 0.3) * width, 1.6)
      }

      if (entity.y >= world.groundY + unit * 0.6) {
        entity.countAs = null
        world.setAsset(entity, art('wreck'))
        world.shake(0.5)
        world.setState(entity, 'wreck')
      }

      return
    }

    if (entity.state === 'beset') {
      // Stuck fast. The pack closes in; the hull groans; then it gives.
      entity.lift = Math.sin(world.time * 23) * unit * 0.05
      entity.tilt = Math.sin(world.time * 17) * 1.4
      entity.y = world.waterY + world.heightOf(entity) * shipDraft

      if (countDown(entity, 'hornIn', dt) <= 0) {
        entity.data.hornIn = 1.4
        world.spawn('ship-horn', {
          countAs: null,
          facing: entity.facing,
          x: entity.x - entity.facing * width * 0.04,
          y: entity.y - world.heightOf(entity) * 0.98,
        })
        world.shake(0.3)
      }

      if (entity.t > 4.5) {
        for (const other of world.entities) {
          if (isFloe(other) && Math.abs(other.x - entity.x) < half + world.widthOf(other)) {
            crackFloe(other, world, 0, entity.id)
          }
        }

        world.shake(1)
        splashAt(world, entity.x, 7)
        world.setState(entity, 'sinking')
      }

      return
    }

    const ploughing = countDown(entity, 'plough', dt) > 0
    const rock = (entity.data.rock ?? 0) * Math.exp(-dt * 1.1)

    entity.data.rock = rock < 0.2 ? 0 : rock
    entity.x += entity.facing * unit * (ploughing ? 1.5 : 2.7) * dt
    entity.y = world.waterY + world.heightOf(entity) * shipDraft
    entity.lift = Math.sin(world.time * 1.3 + entity.id) * unit * 0.07
    entity.tilt =
      Math.sin(world.time * 1.1 + entity.id) * 1.2 +
      rock * Math.sin(world.time * 4 + entity.id) +
      (ploughing ? -2.5 : 0)

    if (entity.state === 'horn' && entity.t > 1.3) {
      world.setState(entity, 'sail')
    } else if (entity.state !== 'horn') {
      world.setState(entity, ploughing ? 'plough' : 'sail')
    }

    // The doomed one gets stuck in the middle of the pack.
    if ((entity.data.doomed ?? 0) > 0 && Math.abs(entity.x - world.width / 2) < width * 0.1) {
      entity.data.hornIn = 0
      world.setState(entity, 'beset')
      return
    }

    // Through the ice: whole floes crack in two, pieces are ground to brash.
    for (const other of [...world.entities]) {
      if (!isFloe(other) || other.dying || (other.data.brokenBy ?? 0) === entity.id) {
        continue
      }

      const edge = world.widthOf(other) * 0.5

      if (Math.abs(bow - other.x) < edge) {
        spillRiders(other, world, entity.facing, 0.5)
        crackFloe(other, world, entity.facing, entity.id)
        entity.data.plough = 1.6
        world.shake(0.3)
      }
    }

    // The broken halves part to let the hull through: one in front of it, one behind.
    for (const other of world.entities) {
      if (isFloe(other) && (other.data.brokenBy ?? 0) === entity.id) {
        const passing = Math.abs(other.x - entity.x) < half + world.widthOf(other) * 0.5

        other.data.zBoost = (other.data.piece ?? 1) === 1 && passing ? unit * 6 : -unit * 5

        if (passing) {
          rockFloe(other, 4)
        }
      }
    }

    // The horn: everything on the ice ahead jumps out of its skin.
    if (countDown(entity, 'hornIn', dt) <= 0) {
      const ahead = world.nearest(
        { x: bow + entity.facing * unit * 6, y: world.waterY },
        (other) =>
          (aboard(other) || penguinAtSea(other) || sealAtSea(other)) &&
          (other.x - bow) * entity.facing > -unit,
        unit * 9,
      )

      entity.data.hornIn = ahead ? between(4, 6) : 0.6

      if (ahead) {
        world.setState(entity, 'horn')
        world.shake(0.2)
        world.spawn('ship-horn', {
          countAs: null,
          facing: entity.facing,
          x: entity.x - entity.facing * width * 0.04,
          y: entity.y - world.heightOf(entity) * 0.98,
        })

        for (const other of world.entities) {
          const lead = (other.x - bow) * entity.facing

          if (!other.dying && other !== entity && lead > -unit * 2 && lead < unit * 15) {
            other.data.scare = 3
            other.data.scareX = entity.x
          }
        }
      }
    }

    if (countDown(entity, 'wakeIn', dt) <= 0) {
      entity.data.wakeIn = 0.9

      const astern = entity.x - entity.facing * (half + unit * 1.2)

      if (
        astern > 0 &&
        astern < world.width &&
        world.count((other) => other.species === 'ship-wake') < 7
      ) {
        world.spawn('ship-wake', {
          countAs: null,
          facing: entity.facing,
          x: astern,
          y: world.waterY + unit * 0.3,
        })
      }
    }

    // Across and gone.
    if ((entity.x - world.width / 2) * entity.facing > world.width / 2 + half + unit) {
      world.remove(entity)
    }
  },
}

// ---------------------------------------------------------------------------------------
// Secrets: the lost narwhal, the eye in the deep, the calving
// ---------------------------------------------------------------------------------------

/** A narwhal, very lost: swims in, stops, looks about, pokes the ice, and goes back. */
const narwhal: EcoSpecies = {
  anchor: 'center',
  asset: art('narwhal'),
  countAs: null,
  init(entity, world) {
    entity.size *= roomy(world)
    entity.data.home = entity.x
  },
  layer: 'front',
  play: orcaPlay(6),
  size: [7.4, 8],
  state: 'enter',
  strongVs: ['ice'],
  tags: ['whale', 'mammal', 'swimmer'],
  tick(entity, world, dt) {
    const unit = world.unit
    const span = openWater(world)

    if (entity.state === 'enter') {
      const goal = (span.left + span.right) / 2 - entity.facing * unit * 2

      if (
        whaleSteer(entity, goal, world.waterY + unit * 6, unit * 4, dt) < unit * 2 ||
        entity.t > 8
      ) {
        world.setState(entity, 'look')
      }

      return
    }

    if (entity.state === 'look') {
      // This does not look like home.
      entity.vx *= 0.9
      entity.vy *= 0.9
      integrate(entity, dt)
      entity.tilt += (Math.sin(entity.t * 1.4) * 8 - entity.tilt) * Math.min(1, dt * 3)

      if (entity.t > 0.8 && !entity.data.asked) {
        entity.data.asked = 1
        world.spawn('question', {
          countAs: null,
          x: entity.x + entity.facing * world.widthOf(entity) * 0.3,
          y: entity.y - world.heightOf(entity) * 1.2,
        })
      }

      if (entity.t > 1.5 && entity.t < 2.6) {
        entity.facing = -1
      } else if (entity.t >= 2.6 && entity.t < 3.6) {
        entity.facing = 1
      }

      if (entity.t > 4.2) {
        const floe = world.nearest(entity, isFloe, unit * 30)

        entity.targetId = floe?.id ?? null
        world.setState(entity, floe ? 'poke' : 'leave')
      }

      return
    }

    if (entity.state === 'poke') {
      // A tentative jab at the ice from underneath. It does not take it well.
      const floe = world.byId(entity.targetId)

      if (!floe || !isFloe(floe) || entity.t > 6) {
        world.setState(entity, 'leave')
        return
      }

      const underY = world.waterY + world.heightOf(floe) * floeDraft + world.heightOf(entity)
      const gap = whaleSteer(
        entity,
        floe.x - entity.facing * world.widthOf(entity) * 0.45,
        underY,
        unit * 3.4,
        dt,
      )

      entity.tilt += (-30 - entity.tilt) * Math.min(1, dt * 3)

      if (gap < unit * 1.4) {
        crackFloe(floe, world, 0, entity.id)
        world.shake(0.5)
        entity.targetId = null
        world.setState(entity, 'leave')
      }

      return
    }

    // Back the way it came, and gone.
    const home = entity.data.home ?? -unit * 6

    whaleSteer(entity, home, world.waterY + unit * 7, unit * 5, dt)

    if (entity.x < -unit * 5 || entity.x > world.width + unit * 5) {
      world.remove(entity)
    }
  },
}

/** Something very large, very deep, opening one eye. */
const squidEye: EcoSpecies = {
  anchor: 'center',
  asset: art('squid-eye'),
  countAs: null,
  init(entity) {
    entity.facing = 1
  },
  layer: 'front',
  size: [4.4, 4.8],
  state: 'open',
  tags: [],
  tick(entity, world) {
    const unit = world.unit

    entity.data.zBoost = -unit * 30

    if (entity.state === 'open' && entity.t > 1.2) {
      world.setState(entity, 'look')
    } else if (entity.state === 'look' && entity.t > 2.6) {
      // Two arms reach up toward whatever is overhead.
      for (const side of [-1, 1]) {
        world.spawn('squid-arm', {
          countAs: null,
          data: { side },
          facing: side as 1 | -1,
          x: entity.x + side * unit * 2.2,
          y: world.groundY + unit,
        })
      }

      scareAround(world, entity.x, unit * 14, 4)
      world.setState(entity, 'reach')
    } else if (entity.state === 'reach' && entity.t > 4.2) {
      world.setState(entity, 'close')
    } else if (entity.state === 'close' && entity.t > 1.2) {
      world.remove(entity)
    }
  },
}

const squidArm: EcoSpecies = {
  anchor: 'bottom',
  asset: art('squid-arm'),
  countAs: null,
  init(entity) {
    entity.scale = 0.1
  },
  layer: 'front',
  size: [2.4, 2.8],
  state: 'rise',
  tags: [],
  tick(entity, world, dt) {
    const unit = world.unit
    const side = entity.data.side ?? 1

    entity.data.zBoost = -unit * 28
    entity.tilt = side * (12 + Math.sin(entity.t * 2.4) * 8)

    if (entity.state === 'rise') {
      entity.scale = Math.min(1, entity.scale + dt * 1.1)

      // A krill swarm within reach of the tip is dragged down into the dark.
      const tipY = entity.y - world.heightOf(entity)
      const swarm = world.nearest({ x: entity.x, y: tipY }, isKrill, unit * 5)

      if (swarm && !entity.targetId) {
        entity.targetId = swarm.id
      }

      const held = world.byId(entity.targetId)

      if (held && isKrill(held)) {
        held.data.netted = world.time + 0.4
        held.targetId = entity.id
        held.data.mass = Math.max(krillLeft, (held.data.mass ?? 1) - dt * 0.2)
      }

      if (entity.t > 3.2) {
        world.setState(entity, 'sink')
      }

      return
    }

    entity.scale = Math.max(0.05, entity.scale - dt * 0.9)

    if (entity.scale <= 0.06) {
      world.remove(entity)
    }
  },
}

/** Where the slab sits on the big right-hand iceberg in this painting, in pixels. */
function calveSpot(world: EcoWorld) {
  const frame = backdropFrame('antarctic', world)

  if (!frame) {
    return { height: world.unit * 6, mobile: false, x: world.width * 0.78 }
  }

  const spec = frame.mobile ? { h: 112, x: 344 } : { h: 80, x: 906 }

  return {
    height: spec.h * frame.scale,
    mobile: frame.mobile,
    x: frame.left + spec.x * frame.scale,
  }
}

function startCalving(world: EcoWorld) {
  const scene = sceneOf(world)

  if (scene.calving) {
    return
  }

  scene.calving = true

  const spot = calveSpot(world)
  const asset = spot.mobile ? art('calve-tall') : art('calve')
  const aspect = spot.mobile ? 130 / 60 : 1
  const slab = world.spawn('calve', {
    countAs: null,
    size: spot.height / aspect / world.unit,
    x: spot.x,
  })

  if (slab) {
    world.setAsset(slab, asset)
  }
}

/**
 * The milestone: a slab the size of a house breaks off the big iceberg, leans, and falls in.
 * The wave sweeps every floe clean, and the slab bobs back up as a new floe for everyone.
 */
const calve: EcoSpecies = {
  anchor: 'bottom',
  asset: art('calve'),
  countAs: null,
  init(entity, world) {
    entity.facing = 1
    entity.data.baseX = entity.x
    entity.y = world.waterY + world.unit * 0.2
    world.shake(0.6)
  },
  layer: 'front',
  size: [5, 8],
  state: 'creak',
  tags: ['ice'],
  tick(entity, world, dt) {
    const unit = world.unit
    const width = world.widthOf(entity)
    const height = world.heightOf(entity)

    entity.data.zBoost = -unit * 6

    if (entity.state === 'creak') {
      entity.x = (entity.data.baseX ?? entity.x) + Math.sin(world.time * 60) * unit * 0.08

      if (countDown(entity, 'groan', dt) <= 0) {
        entity.data.groan = 0.5
        world.shake(0.4)
      }

      if (entity.t > 2) {
        world.setState(entity, 'fall')
      }

      return
    }

    if (entity.state === 'fall') {
      // Topples out over the water, pivoting on its foot, then drops.
      const spin = Math.min(95, entity.t * entity.t * 90)

      entity.tilt = -spin
      entity.x = (entity.data.baseX ?? entity.x) - Math.sin((spin * Math.PI) / 180) * height * 0.5
      entity.y = world.waterY + unit * 0.2 + Math.max(0, entity.t - 0.7) * height * 1.6

      if (entity.t > 1.25) {
        const x = entity.x - width * 0.3

        world.shake(1.4)
        splashAt(world, x, 9)
        splashAt(world, x - unit * 6, 6)
        splashAt(world, x + unit * 4, 6)
        scareAround(world, x, world.width, 3)

        // The wave: every floe heels over and everyone on the ice goes in.
        for (const other of world.entities) {
          if (isFloe(other)) {
            tipFloe(other, world, other.x >= x ? 1 : -1, 3)
          }
        }

        rockFloes(world, x, world.width, 16)
        world.resetTally(crackTally)

        const berg = world.spawn('ice-floe', {
          countAs: null,
          data: { big: 1, fresh: 1 },
          size: floeSizeCap(world) * 1.4,
        })

        if (berg) {
          berg.x = clamp(x, openWater(world).left, openWater(world).right)
        }

        sceneOf(world).calving = false
        world.remove(entity)
      }
    }
  },
}

// ---------------------------------------------------------------------------------------
// Splashes, spouts, feathers, bones and other short-lived things
// ---------------------------------------------------------------------------------------

const fleeting = (asset: string, life: number, anchor: 'bottom' | 'center'): EcoSpecies => ({
  anchor,
  asset: art(asset),
  countAs: null,
  init(entity, world) {
    entity.data.zBoost = world.unit * 4
  },
  layer: 'front',
  size: [3, 3.4],
  state: 'burst',
  tags: [],
  tick(entity, world) {
    if (entity.t > life) {
      world.remove(entity)
    }
  },
})

/** A feather from a struggle: up out of it, then drifting and fading. */
const looseFeather: EcoSpecies = {
  anchor: 'center',
  asset: art('feather'),
  countAs: null,
  init(entity) {
    entity.data.phase = between(0, Math.PI * 2)
  },
  layer: 'front',
  size: [0.55, 0.75],
  state: 'drift',
  tags: [],
  tick(entity, world, dt) {
    const underwater = entity.y > world.waterY

    entity.vy += (underwater ? -world.unit * 3 : world.unit * 4) * dt
    entity.vy *= Math.exp(-dt * 2.4)
    entity.vx *= Math.exp(-dt * 1.6)
    integrate(entity, dt)

    if (underwater && entity.y < world.waterY + world.unit * 0.2) {
      entity.y = world.waterY + world.unit * 0.2
    }

    entity.tilt = Math.sin(world.time * 3 + (entity.data.phase ?? 0)) * 40
    entity.scale = clamp((3.2 - entity.t) / 1.2, 0.05, 1)

    if (entity.t > 3.2) {
      world.remove(entity)
    }
  },
}

/** What a kill leaves: it settles on the sea floor, stays a while, and fades. */
const bones: EcoSpecies = {
  anchor: 'center',
  asset: art('bones'),
  countAs: null,
  init(entity) {
    entity.facing = Math.random() < 0.5 ? -1 : 1
    entity.vy = 0
  },
  layer: 'front',
  size: [2.6, 3.4],
  state: 'sink',
  tags: ['carcass'],
  tick(entity, world, dt) {
    const floor = world.groundY - world.heightOf(entity) * 0.4

    entity.data.zBoost = -world.unit * 20

    if (entity.state === 'sink') {
      entity.y = Math.min(floor, entity.y + world.unit * 1.6 * dt)
      entity.x += Math.sin(entity.t * 1.6) * world.unit * 0.4 * dt
      entity.tilt = Math.sin(entity.t * 1.2) * 18

      if (entity.y >= floor) {
        entity.tilt = 0
        world.setState(entity, 'rest')
      }

      return
    }

    entity.scale = clamp((30 - entity.t) / 3, 0.05, 1)

    if (entity.t > 30) {
      world.remove(entity)
    }
  },
}

const question: EcoSpecies = {
  anchor: 'center',
  asset: art('question'),
  countAs: null,
  init(entity, world) {
    entity.facing = 1
    entity.data.zBoost = world.unit * 6
  },
  layer: 'front',
  size: [1.3, 1.5],
  state: 'pop',
  tags: [],
  tick(entity, world, dt) {
    entity.y -= world.unit * 0.4 * dt

    if (entity.t > 2.2) {
      world.remove(entity)
    }
  },
}

export const antarcticSpecies: EcoSpeciesMap = {
  bones,
  'bubble-net': bubbleNet,
  calve,
  humpback,
  'ice-bit': iceBit,
  'ice-floe': iceFloe,
  icebreaker,
  krill,
  'leopard-seal': leopardSeal,
  'loose-feather': looseFeather,
  narwhal,
  orca,
  'orca-calf': orcaCalf,
  penguin,
  'penguin-chick': penguinChick,
  'penguin-egg': penguinEgg,
  question,
  'sea-splash': fleeting('splash', 0.75, 'bottom'),
  seal,
  'seal-pup': sealPup,
  'ship-horn': fleeting('horn', 0.9, 'center'),
  'ship-wake': fleeting('wake', 2.8, 'center'),
  silverfish,
  skua,
  'squid-arm': squidArm,
  'squid-eye': squidEye,
  'wash-wave': washWave,
  'whale-calf': whaleCalf,
  'whale-spout': fleeting('spout', 1.5, 'bottom'),
}

// The opening picture, before any tap: three floes; a seal dozing on the middle one with her
// pup; three penguins on the right-hand ones (on the menu page the hero copy sits over the left
// end of the water), two of them about to get hungry together so a queue forms early; a
// leopard seal's shadow under their ice, which only watches for the first twenty seconds; a
// school of fish to catch and a krill swarm for the fish. The first passer-by in the deep comes
// along about fifteen seconds in.
export const antarcticSeeds: readonly EcoSeed[] = [
  { options: { data: { at: 0.06 }, size: 10 }, species: 'ice-floe' },
  { options: { data: { at: 0.5 }, size: 9.4 }, species: 'ice-floe' },
  { options: { data: { at: 0.96 }, size: 9.2 }, species: 'ice-floe' },
  { options: { data: { at: 0.5, nap: 30, pup: 1 } }, species: 'seal' },
  { options: { data: { at: 0.86, hunger: 5 } }, species: 'penguin' },
  { options: { data: { at: 0.92, hunger: 5.6 } }, species: 'penguin' },
  { options: { data: { at: 0.97, fed: 2, hunger: 16 } }, species: 'penguin' },
  { options: { data: { at: 0.9, patient: 1, wait: 20 } }, species: 'leopard-seal' },
  { options: { data: { flock: 1 } }, species: 'silverfish', x: 0.55 },
  { options: {}, species: 'krill', x: 0.6 },
]
