import { ecoAsset, registerAssetScales, registerViewBoxes } from '../assets'
import { ballistic, between, clamp, groundLine, pick } from '../behaviors'
import { sleighRunPresentCount } from '../../spawnables'
import { giantGingerbreadMilestone } from './santa-village.tray'
import type { EcoControls, EcoEntity, EcoSeed, EcoSpecies, EcoSpeciesMap, EcoWorld } from '../types'
import { isSnowedOn, meltSnowed } from './winter'

/**
 * Santa's Village. Elves wrap presents and carry them to the sleigh, reindeer harness up in
 * front of it, and Santa takes the team for a spin whenever there is one hitched; when twelve
 * presents are aboard the whole village sees him off on the big present run. Krampus sneaks
 * in to steal (presents, and the odd elf in his sack); beaten, he sulks in the snow, and a
 * kindness turns him. The frost dragon winds up and fires a frost beam that leaves whatever
 * it catches frozen in a block of ice. The young ones (a dragon hatchling, a reindeer calf, a
 * gingerbread kid) tag along after their grown-ups and try to do what they do.
 */

const art = (name: string) => ecoAsset(`santa-${name}`)

const boxes = (names: readonly string[], box: readonly [number, number]) =>
  Object.fromEntries(names.map((name) => [`santa-${name}`, box] as const))

const elfPoses = ['', '-walk', '-carry', '-work', '-throw', '-scared']
const deerPoses = ['', '-walk', '-run', '-graze']
const treeStages = ['yule-tree-bare', 'yule-tree-baubles', 'yule-tree']
const presentWraps = ['present', 'present-green', 'present-blue', 'present-gold']
const dragonPoses = ['', '-walk', '-charge', '-fire', '-pant', '-smug', '-sleep', '-fly', '-sneeze']
const dragonBox = [180, 140] as const
const sleighBox = 196
const flightBox = (team: number) => sleighBox + team * 100 + 4

registerViewBoxes({
  ...boxes(
    elfPoses.flatMap((pose) => [`elf${pose}`, `elf-red${pose}`]),
    [72, 84],
  ),
  ...boxes(
    deerPoses.flatMap((pose) => [`reindeer${pose}`, `reindeer-lead${pose}`]),
    [124, 104],
  ),
  ...boxes(['calf', 'calf-walk', 'calf-hop', 'calf-sad'], [84, 76]),
  ...boxes(['santa', 'santa-walk', 'santa-laugh', 'santa-list', 'santa-cookie'], [88, 104]),
  ...boxes(
    ['sleigh', 'sleigh-load1', 'sleigh-load2', 'sleigh-load3', 'sleigh-ready'],
    [sleighBox, 124],
  ),
  ...boxes(
    treeStages.flatMap((stage) => [stage, `${stage}-snowy`]),
    [120, 176],
  ),
  ...boxes(presentWraps, [48, 46]),
  ...boxes(
    ['snowman', 'snowman-wave', 'snowman-throw', 'snowman-headless', 'snowman-crown'],
    [84, 104],
  ),
  ...boxes(['gingerbread', 'gingerbread-taunt', 'gingerbread-frozen'], [60, 72]),
  ...boxes(['gingerkid', 'gingerkid-trip', 'gingerkid-stand'], [44, 52]),
  ...boxes(
    [
      'krampus',
      'krampus-sneak',
      'krampus-sneak-full',
      'krampus-sneak-elf',
      'krampus-grab',
      'krampus-boo',
      'krampus-flee',
      'krampus-sulk',
      'krampus-laugh',
      'krampus-kind',
      'krampus-kind-walk',
      'krampus-stuck',
    ],
    [128, 124],
  ),
  ...boxes(
    dragonPoses.map((pose) => `frost-dragon${pose}`),
    dragonBox,
  ),
  ...boxes(
    ['hatchling', 'hatchling-walk', 'hatchling-charge', 'hatchling-sneeze', 'hatchling-proud'],
    [64, 56],
  ),
  ...boxes(['egg', 'egg-crack'], [40, 48]),
  ...boxes(['ice-block', 'ice-block-crack'], [104, 104]),
  'santa-flight-1': [flightBox(1), 124],
  'santa-flight-2': [flightBox(2), 124],
  'santa-flight-3': [flightBox(3), 124],
  'santa-flight-4': [flightBox(4), 124],
  'santa-crumbs': [48, 36],
  'santa-frost-flash': [48, 48],
  'santa-frost-mote': [24, 24],
  'santa-frost-orb': [64, 64],
  'santa-frost-patch': [120, 20],
  'santa-gift-drop': [56, 88],
  'santa-ho-ho': [112, 40],
  'santa-ice-burst': [80, 80],
  'santa-snow-puff': [40, 32],
  'santa-snowball': [24, 24],
  'santa-snowman-head': [40, 40],
  'santa-sparkle': [32, 32],
})

// The flying team is one wide picture, drawn at the same scale as the parked sleigh.
registerAssetScales({
  'santa-flight-1': flightBox(1) / sleighBox,
  'santa-flight-2': flightBox(2) / sleighBox,
  'santa-flight-3': flightBox(3) / sleighBox,
  'santa-flight-4': flightBox(4) / sleighBox,
})

const loadedTally = 'present-loaded'
const presentCap = 14
const lootCap = 6

const isElf = (other: EcoEntity) => other.species === 'elf'
const isReindeer = (other: EcoEntity) => other.species === 'reindeer'
const isSanta = (other: EcoEntity) => other.species === 'santa'
const isSleigh = (other: EcoEntity) => other.species === 'sleigh'
const isTree = (other: EcoEntity) => other.species === 'yule-tree'
const isPresent = (other: EcoEntity) => other.species === 'present'
const isSnowman = (other: EcoEntity) => other.species === 'snowman'
const isGingerbread = (other: EcoEntity) => other.species === 'gingerbread'
const isDragon = (other: EcoEntity) => other.species === 'frost-dragon'
const isGiant = (other: EcoEntity) => other.species === 'giant-gingerbread'

// Krampus is a threat only while he is up to no good.
const harmlessKrampusStates = new Set([
  'beaten',
  'frozen',
  'laugh',
  'reformed',
  'sulk',
  'touched',
  'tumble',
  'farewell',
])
const isKrampus = (other: EcoEntity) =>
  other.species === 'krampus' && !harmlessKrampusStates.has(other.state)
const isSulkingKrampus = (other: EcoEntity) => other.species === 'krampus' && other.state === 'sulk'
const isParkedSleigh = (other: EcoEntity) => isSleigh(other) && other.state === 'parked'
const isFlyingSleigh = (other: EcoEntity) => isSleigh(other) && other.state !== 'parked'
const isFreeReindeer = (other: EcoEntity) =>
  isReindeer(other) &&
  (other.state === 'graze' || other.state === 'stroll' || other.state === 'prance')
const isLoosePresent = (other: EcoEntity) => isPresent(other) && other.state === 'idle'
const isStackedPresent = (other: EcoEntity) => isPresent(other) && other.state === 'stacked'
const isOnFoot = (other: EcoEntity) =>
  other.state !== 'aboard' &&
  other.state !== 'flying' &&
  other.state !== 'frozen' &&
  other.state !== 'sacked' &&
  other.state !== 'away'
const isFrozen = (other: EcoEntity) => (other.data.frozen ?? 0) > 0

// ---------------------------------------------------------------------------- shared helpers

// One pass over the scene per frame answers the questions nearly everyone asks.
type Census = {
  at: number
  charging: EcoEntity | null
  flying: boolean
  kidnapper: EcoEntity | null
  krampus: number
  quiet: number
}

const censusByWorld = new WeakMap<EcoWorld, Census>()
const flyoverByWorld = new WeakMap<EcoWorld, number>()

function census(world: EcoWorld) {
  let found = censusByWorld.get(world)

  if (!found) {
    found = { at: -1, charging: null, flying: false, kidnapper: null, krampus: 0, quiet: 0 }
    censusByWorld.set(world, found)
  }

  if (found.at !== world.time) {
    let youngestTap = Number.POSITIVE_INFINITY

    found.at = world.time
    found.charging = null
    found.flying = false
    found.kidnapper = null
    found.krampus = 0

    for (const other of world.entities) {
      if (other.dying) {
        continue
      }

      if (other.user) {
        youngestTap = Math.min(youngestTap, other.age)
      }

      if (isKrampus(other)) {
        found.krampus += 1

        if ((other.data.elves ?? 0) > 0) {
          found.kidnapper = other
        }
      } else if (isFlyingSleigh(other)) {
        found.flying = true
      } else if (isDragon(other) && (other.state === 'charge' || other.state === 'hold')) {
        found.charging = other
      }
    }

    found.quiet = Math.min(world.time, youngestTap)

    // Patience: leave the village alone for a minute and Santa's team crosses the night sky.
    const lastFlyover = flyoverByWorld.get(world) ?? -1000

    if (found.quiet > 60 && world.time - lastFlyover > 100 && !found.flying) {
      flyoverByWorld.set(world, world.time)

      const fromLeft = Math.random() < 0.5

      world.spawn('flyover', {
        facing: fromLeft ? 1 : -1,
        x: fromLeft ? -world.unit * 14 : world.width + world.unit * 14,
        y: world.skyTop + world.unit * between(2.2, 4),
      })
    }
  }

  return found
}

const krampusNear = (entity: EcoEntity, world: EcoWorld, radius: number) =>
  census(world).krampus > 0 ? world.nearest(entity, isKrampus, radius) : null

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

/**
 * Keeps a walker on the snow. It drifts to its own depth rather than snapping there, so a
 * reindeer leaving the harness line (which sets `restY`) does not jump.
 */
function settle(entity: EcoEntity, world: EcoWorld, dt: number) {
  const rest = entity.data.restY || groundLine(entity, world)
  const gap = rest - entity.y
  const step = world.unit * 2.4 * dt

  entity.data.restY = 0
  entity.y = Math.abs(gap) > world.unit * 2 ? rest : entity.y + clamp(gap, -step, step)
  entity.lift = Math.max(0, entity.lift - world.unit * 9 * dt)
}

function bounce(entity: EcoEntity, world: EcoWorld, height: number, rate: number) {
  entity.lift = Math.abs(Math.sin(entity.t * rate)) * world.unit * height
}

/** Walks toward a spot and returns how far away it still was. */
function stride(entity: EcoEntity, targetX: number, speed: number, dt: number) {
  const dx = targetX - entity.x

  entity.facing = dx >= 0 ? 1 : -1
  entity.x += Math.sign(dx) * Math.min(Math.abs(dx), speed * dt)

  return Math.abs(dx)
}

/** Runs in a direction, staying inside the scene. */
function dash(entity: EcoEntity, world: EcoWorld, direction: number, speed: number, dt: number) {
  const margin = world.unit * 1.4
  const inside = entity.x >= margin && entity.x <= world.width - margin

  entity.facing = direction >= 0 ? 1 : -1
  entity.x += entity.facing * speed * dt

  if (inside) {
    entity.x = clamp(entity.x, margin, world.width - margin)
  }
}

/** Which way to run from a threat; a cornered runner doubles back past it. */
function awayFrom(entity: EcoEntity, world: EcoWorld, threat: EcoEntity) {
  const direction = entity.x >= threat.x ? 1 : -1
  const edge = world.unit * 3
  const doubling = (entity.data.doubleBack ?? 0) > world.time
  const cornered =
    (direction < 0 && entity.x < edge) || (direction > 0 && entity.x > world.width - edge)

  if (cornered && !doubling) {
    entity.data.doubleBack = world.time + 2.4
  }

  return cornered || doubling ? -direction : direction
}

/** Strolls to a spot, waits a little, picks another. True while walking. */
function roam(entity: EcoEntity, world: EcoWorld, dt: number, speed: number, reach = 12) {
  if ((entity.data.pause ?? 0) > 0) {
    entity.data.pause = (entity.data.pause ?? 0) - dt

    return false
  }

  const goal = entity.data.goalX

  if (goal === undefined || Math.abs(goal - entity.x) < world.unit * 0.4) {
    entity.data.goalX = clamp(
      entity.x + between(-reach, reach) * world.unit,
      world.unit * 2.5,
      world.width - world.unit * 2.5,
    )

    if (goal !== undefined) {
      entity.data.pause = between(0.8, 2.6)

      return false
    }
  }

  stride(entity, entity.data.goalX ?? entity.x, speed, dt)

  return true
}

function knockback(entity: EcoEntity, world: EcoWorld, dt: number) {
  if (Math.abs(entity.vx) > 1) {
    entity.x = clamp(entity.x + entity.vx * dt, world.unit, world.width - world.unit)
    entity.vx *= Math.pow(0.004, dt)
  } else {
    entity.vx = 0
  }
}

/** A point on a bottom-anchored creature's art, from its own viewBox coordinates. */
function artPoint(
  entity: EcoEntity,
  world: EcoWorld,
  px: number,
  py: number,
  box: readonly [number, number],
) {
  const width = world.widthOf(entity)
  const scale = width / box[0]

  return {
    x: entity.x + entity.facing * (px - box[0] / 2) * scale,
    y: entity.y - entity.lift - (box[1] - py) * scale,
  }
}

/** The middle of something, wherever it is anchored. */
function middleOf(other: EcoEntity, world: EcoWorld) {
  return {
    x: other.x,
    y: other.anchor === 'bottom' ? other.y - other.lift - world.heightOf(other) * 0.5 : other.y,
  }
}

function hearts(entity: EcoEntity) {
  if (entity.fx === '' || entity.fx === 'happy') {
    setFx(entity, 'happy', 1.4)
  }
}

function banner(
  world: EcoWorld,
  entity: EcoEntity,
  text: string,
  tone: 'heavy' | 'heal' = 'heavy',
) {
  world.effect({
    text,
    tone,
    type: 'banner',
    x: entity.x,
    y: entity.y - entity.lift - world.heightOf(entity) - world.unit,
  })
}

const presentCount = (world: EcoWorld) =>
  world.count((other) => isPresent(other) || other.species === 'gift-drop')

/** The sleigh presents go to: the nearest parked one, unless the run is full or under way. */
function sleighToLoad(world: EcoWorld, from: EcoEntity) {
  let total = 0
  let best: EcoEntity | null = null

  for (const other of world.entities) {
    if (!isSleigh(other) || other.dying) {
      continue
    }

    if (other.state !== 'parked') {
      return null
    }

    total += other.data.load ?? 0

    if (!best || Math.abs(other.x - from.x) < Math.abs(best.x - from.x)) {
      best = other
    }
  }

  return total >= sleighRunPresentCount ? null : best
}

function puffOf(world: EcoWorld, species: string, x: number, y: number, size: number) {
  if (world.entities.length < 185) {
    world.spawn(species, { size, x, y })
  }
}

// ---------------------------------------------------------------------------- ice

/**
 * Freezes a creature in a block of ice. The creature's own tick holds it still (see
 * `iceHold`); the block follows it and shatters when the ice runs out or the elves chip it.
 */
function freeze(world: EcoWorld, victim: EcoEntity, seconds: number) {
  if (isFrozen(victim)) {
    victim.data.frozen = Math.max(victim.data.frozen ?? 0, seconds)
    return
  }

  victim.data.frozen = seconds

  const block = world.spawn('ice-block', {
    size: (Math.max(world.widthOf(victim), world.heightOf(victim)) * 1.14) / world.unit,
    x: victim.x,
    y: victim.y + 1,
  })

  if (block) {
    block.targetId = victim.id
  }
}

/** Holds a frozen creature still in the pose it was caught in. Says what happened. */
function iceHold(entity: EcoEntity, world: EcoWorld, dt: number, asset: string) {
  const left = entity.data.frozen ?? 0

  if (left <= 0) {
    if (entity.fx === 'frozen') {
      entity.fx = ''
    }

    return null
  }

  entity.data.frozen = left - dt
  entity.vx = 0
  entity.lift = Math.max(0, entity.lift - world.unit * 14 * dt)
  world.setAsset(entity, asset)
  world.setState(entity, 'frozen')
  entity.fx = 'frozen'

  if ((entity.data.frozen ?? 0) > 0) {
    return 'frozen'
  }

  entity.data.frozen = 0
  entity.fx = ''

  return 'thawed'
}

// -------------------------------------------------------------- when a visitor steers one

/** Out of the ice, out from behind the tree, hands empty, both feet on the snow. */
function freeHands(entity: EcoEntity) {
  entity.data.frozen = 0
  entity.data.holding = 0
  entity.data.restY = 0
  entity.data.zBoost = 0
}

const iceBlock: EcoSpecies = {
  anchor: 'bottom',
  asset: art('ice-block'),
  countAs: null,
  init(entity) {
    entity.facing = 1
  },
  layer: 'front',
  size: [3, 3],
  state: 'hold',
  tags: ['ice'],
  tick(entity, world) {
    const victim = world.byId(entity.targetId)

    if (!victim || !isFrozen(victim)) {
      const middle = middleOf(entity, world)

      puffOf(world, 'ice-burst', middle.x, middle.y, entity.size * 0.9)
      world.remove(entity)
      return
    }

    entity.x = victim.x
    entity.y = victim.y + 1
    entity.lift = victim.lift
    entity.data.zBoost = (victim.data.zBoost ?? 0) + 3
    world.setAsset(entity, art((victim.data.frozen ?? 0) < 2.6 ? 'ice-block-crack' : 'ice-block'))
  },
}

// ---------------------------------------------------------------------------- Krampus hits

function lootSpill(world: EcoWorld, krampus: EcoEntity) {
  const unit = world.unit

  for (let index = 0; index < (krampus.data.loot ?? 0); index += 1) {
    world.spawn('present', {
      data: { lift0: unit * 2.4, vz: between(8, 14) * unit },
      state: 'tossed',
      vx: between(-6, 6) * unit,
      x: clamp(krampus.x, unit * 2, world.width - unit * 2),
    })
  }

  krampus.data.loot = 0

  // Any elf in the sack tumbles out and legs it.
  for (const other of world.entities) {
    if (isElf(other) && other.state === 'sacked' && other.targetId === krampus.id) {
      other.targetId = null
      other.x = clamp(krampus.x - krampus.facing * unit * 1.6, unit * 2, world.width - unit * 2)
      other.lift = unit * 2.2
      other.data.scaredFor = 1.4
      other.facing = krampus.x > other.x ? -1 : 1
      world.setState(other, 'scared')
      setFx(other, 'alert', 0.9)
    }
  }

  krampus.data.elves = 0
}

/** Krampus is never killed: when his health runs out he drops his loot and sits down to sulk. */
function hitKrampus(world: EcoWorld, attacker: EcoEntity, krampus: EcoEntity, amount: number) {
  if (!isKrampus(krampus) || krampus.dying) {
    return
  }

  if (krampus.hp - amount * world.edge(attacker, krampus) > 0.6) {
    world.damage(attacker, krampus, amount)
    return
  }

  krampus.hp = 0.5
  krampus.x = clamp(krampus.x, world.unit * 2.5, world.width - world.unit * 2.5)
  banner(world, krampus, 'Oof!')
  world.shake(0.6)
  lootSpill(world, krampus)
  krampus.targetId = null
  krampus.vx = 0
  world.setAsset(krampus, art('krampus-flee'))
  world.setState(krampus, 'tumble')
  setFx(krampus, 'hurt', 0.5)
}

function throwSnowball(
  thrower: EcoEntity,
  target: EcoEntity,
  world: EcoWorld,
  power = 0.5,
  lead = 0,
) {
  if (!world.canBreed() || world.count((other) => other.species === 'snowball') >= 14) {
    return
  }

  const unit = world.unit
  const fromX = thrower.x + thrower.facing * unit * 0.9
  const fromY = thrower.y - world.heightOf(thrower) * 0.82
  const seconds = clamp(Math.abs(target.x - fromX) / (unit * 17), 0.42, 0.95)
  // Aims where a moving target will be, not where it is.
  const toX = target.x + lead * seconds + between(-0.5, 0.5) * unit
  const toY = target.y - world.heightOf(target) * 0.55
  const gravity = unit * 26
  const launch = ballistic(fromX, fromY, toX, toY, seconds, gravity)

  world.spawn('snowball', {
    data: { gravity, life: seconds + 0.6, power },
    size: power > 1.5 ? 1.6 : undefined,
    vx: launch.vx,
    vy: launch.vy,
    x: fromX,
    y: fromY,
  })
}

// ---------------------------------------------------------------------------- Christmas tree

const yuleTree: EcoSpecies = {
  anchor: 'bottom',
  asset: art('yule-tree-bare'),
  init(entity) {
    entity.facing = 1
    entity.data.decor = 0
    entity.data.snow = 0
  },
  layer: 'front',
  rest(entity, world) {
    entity.data.decor = 4
    world.setAsset(entity, art('yule-tree'))
    world.setState(entity, 'lit')
  },
  size: [7.2, 8.2],
  state: 'bare',
  style: (entity) => ({
    '--santa-sag': (entity.data.snow ?? 0).toFixed(2),
  }),
  tags: ['tree', 'plant'],
  tick(entity, world, dt) {
    tickFx(entity, dt)
    meltSnowed(entity, dt)
    // Always planted on the snow, even if the ground line moved after it was put down.
    entity.y = groundLine(entity, world)

    // Fresh snow piles up on the branches and slides off again a while after the flurry.
    const snow = isSnowedOn(entity)
      ? Math.min(1, (entity.data.snow ?? 0) + dt * 0.4)
      : Math.max(0, (entity.data.snow ?? 0) - dt * 0.04)

    entity.data.snow = snow

    if (snow > 0.5) {
      entity.data.white = 1
    } else if (snow < 0.2) {
      entity.data.white = 0
    }

    const decor = entity.data.decor ?? 0
    const stage = decor >= 4 ? 2 : decor >= 2 ? 1 : 0

    world.setAsset(entity, art(`${treeStages[stage]}${entity.data.white ? '-snowy' : ''}`))
    world.setState(entity, stage === 2 ? 'lit' : stage === 1 ? 'trimmed' : 'bare')

    // Every lit tree in the village sparkles while Santa is in the air.
    if (entity.fx === '' || entity.fx === 'party') {
      entity.fx = stage === 2 && census(world).flying ? 'party' : ''
    }
  },
}

// Presents are stacked along the foot of a tree, two more in front of the row.
const stackSpots = [-0.7, 0.8, -1.8, 1.9, -2.9, 3, -1.2, 1.4]

/** The first empty place under a tree, or -1 when the pile is full. */
function freeStackSpot(tree: EcoEntity, world: EcoWorld) {
  for (let spot = 0; spot < stackSpots.length; spot += 1) {
    const taken = world.count(
      (other) => isStackedPresent(other) && other.targetId === tree.id && other.data.spot === spot,
    )

    if (!taken) {
      return spot
    }
  }

  return -1
}

const stackX = (tree: EcoEntity, spot: number, world: EcoWorld) =>
  tree.x + (stackSpots[spot] ?? 0) * world.unit

// ---------------------------------------------------------------------------- presents

const present: EcoSpecies = {
  anchor: 'bottom',
  asset: () => art(pick(presentWraps)),
  init(entity) {
    entity.facing = 1

    if (entity.state === 'tossed') {
      entity.lift = entity.data.lift0 ?? 0
    }
  },
  layer: 'front',
  rest(entity, world) {
    entity.lift = 0
    world.setState(entity, 'idle')
  },
  size: [1.3, 1.6],
  state: 'idle',
  tags: ['gift'],
  tick(entity, world, dt) {
    const unit = world.unit

    switch (entity.state) {
      case 'carried': {
        const carrier = world.byId(entity.targetId)

        if (!carrier || carrier.data.holding !== entity.id) {
          // Dropped: it falls where the carrier let go.
          entity.targetId = null
          entity.data.vz = 0
          entity.vx = 0
          world.setState(entity, 'tossed')
          return
        }

        entity.x = carrier.x + carrier.facing * unit * 0.1
        entity.y = carrier.y + 1
        entity.lift = carrier.lift + world.heightOf(carrier) * 0.74
        return
      }

      case 'tossed': {
        entity.data.vz = (entity.data.vz ?? 0) - unit * 30 * dt
        entity.lift += (entity.data.vz ?? 0) * dt
        entity.x = clamp(entity.x + entity.vx * dt, unit * 1.2, world.width - unit * 1.2)
        entity.y = groundLine(entity, world)
        entity.tilt += entity.vx * dt * 0.6

        if (entity.lift <= 0) {
          entity.lift = 0
          entity.tilt = 0
          entity.vx = 0
          world.setState(entity, 'idle')
        }
        return
      }

      case 'loading': {
        // The last hop from an elf's hands over the side of the sleigh (or into a paw).
        const p = clamp(entity.t / 0.4, 0, 1)
        const fromX = entity.data.fromX ?? entity.x
        const fromLift = entity.data.fromLift ?? 0

        entity.x = fromX + ((entity.data.toX ?? fromX) - fromX) * p
        entity.lift =
          fromLift + ((entity.data.toLift ?? 0) - fromLift) * p + Math.sin(p * Math.PI) * unit * 1.2

        if (p >= 1) {
          world.remove(entity)
        }
        return
      }

      case 'stacked': {
        const tree = world.byId(entity.targetId)

        if (!tree) {
          entity.targetId = null
          world.setState(entity, 'idle')
          return
        }

        entity.y = tree.y + ((entity.data.spot ?? 0) >= 6 ? 7 : 2)
        return
      }

      default:
        entity.y = groundLine(entity, world)
    }
  },
}

/** Hands a carried present over: it hops from the carrier's hands to (toX, toLift). */
function handOver(holding: EcoEntity, world: EcoWorld, toX: number, toLift: number, y: number) {
  holding.targetId = null
  holding.data.fromX = holding.x
  holding.data.toX = toX
  holding.data.fromLift = holding.lift
  holding.data.toLift = toLift
  holding.y = y
  world.setState(holding, 'loading')
}

// ---------------------------------------------------------------------------- elves

type ElfPose = '' | 'carry' | 'scared' | 'throw' | 'walk' | 'work'

const elfArt = (entity: EcoEntity, pose: ElfPose) =>
  art(`elf${entity.data.kit ? '-red' : ''}${pose ? `-${pose}` : ''}`)

const elfPose = (entity: EcoEntity, world: EcoWorld, pose: ElfPose) =>
  world.setAsset(entity, elfArt(entity, pose))

const unclaimed = (item: EcoEntity, by: EcoEntity, world: EcoWorld) =>
  (item.data.claimBy ?? 0) === 0 ||
  item.data.claimBy === by.id ||
  (item.data.claimUntil ?? 0) < world.time

function claim(item: EcoEntity, by: EcoEntity, world: EcoWorld, seconds = 9) {
  item.data.claimBy = by.id
  item.data.claimUntil = world.time + seconds
}

function backToWork(entity: EcoEntity, world: EcoWorld, pause = 0.6) {
  entity.targetId = null
  entity.data.zBoost = 0
  entity.data.busy = pause
  world.setState(entity, 'wander')
}

// Elves this deep in a job (or a game, or a fright) do not see Krampus creeping up on them.
const absorbedStates = new Set(['work', 'decorate', 'tend', 'chip', 'chase', 'cheer', 'cower'])

/** A frozen friend the elves will chip out (Krampus stays in his ice). */
const isChippable = (other: EcoEntity) =>
  isFrozen(other) &&
  (isElf(other) ||
    isReindeer(other) ||
    isSanta(other) ||
    isGingerbread(other) ||
    (other.species === 'krampus' && !!other.data.kind))

function elfChoose(entity: EcoEntity, world: EcoWorld) {
  const unit = world.unit
  const reach = Math.max(unit * 40, world.width * 0.6)

  entity.data.busy = between(0.5, 1.4)

  const frozenFriend = world.nearest(
    entity,
    (other) => isChippable(other) && unclaimed(other, entity, world),
    reach,
  )

  if (frozenFriend) {
    claim(frozenFriend, entity, world, 8)
    entity.targetId = frozenFriend.id
    world.setState(entity, 'chip-go')
    return
  }

  // A frozen Krampus: take the presents back out of his sack.
  const iced = world.nearest(
    entity,
    (other) => other.species === 'krampus' && isFrozen(other) && (other.data.loot ?? 0) > 0,
    reach,
  )

  if (iced) {
    entity.targetId = iced.id
    world.setState(entity, 'chip-go')
    return
  }

  const sleigh = sleighToLoad(world, entity)
  const tree = sleigh ? null : world.nearest(entity, isTree)
  const canStack = tree !== null && freeStackSpot(tree, world) >= 0
  const gift =
    sleigh || canStack
      ? world.nearest(
          entity,
          (other) =>
            unclaimed(other, entity, world) &&
            (isLoosePresent(other) || (sleigh !== null && isStackedPresent(other))),
          reach,
        )
      : null

  if (gift && Math.random() < 0.85) {
    claim(gift, entity, world)
    entity.targetId = gift.id
    world.setState(entity, 'fetch')
    return
  }

  const bareTree = world.nearest(
    entity,
    (other) =>
      isTree(other) &&
      (other.data.decor ?? 0) < 4 &&
      world.count((helper) => isElf(helper) && helper.targetId === other.id) < 2,
    reach,
  )

  if (bareTree && Math.random() < 0.7) {
    entity.targetId = bareTree.id
    entity.data.side = Math.random() < 0.5 ? -1 : 1
    world.setState(entity, 'decorate-go')
    return
  }

  if ((entity.data.wrapIn ?? 0) <= 0 && world.canBreed() && presentCount(world) < presentCap) {
    world.setState(entity, 'work')
    return
  }

  if ((entity.data.tendIn ?? 0) <= 0 && Math.random() < 0.5) {
    const deer = world.nearest(
      entity,
      (other) => isFreeReindeer(other) && (other.data.tended ?? 0) <= 0,
      unit * 22,
    )

    if (deer) {
      entity.targetId = deer.id
      world.setState(entity, 'tend-go')
    }
  }
}

/** True while the elf is reacting to a dragon winding up a frost beam. */
function elfFright(entity: EcoEntity, world: EcoWorld, dt: number) {
  if ((entity.data.fright ?? 0) <= world.time) {
    if (entity.state === 'cower') {
      backToWork(entity, world)
    }

    return false
  }

  const dragon = world.byId(entity.data.frightOf ?? 0)

  entity.data.holding = 0
  entity.data.zBoost = 0
  elfPose(entity, world, 'scared')

  if (entity.data.kit && dragon) {
    // Red-kit elves scatter...
    world.setState(entity, 'scared')
    dash(entity, world, awayFrom(entity, world, dragon), world.unit * 5.8, dt)
    bounce(entity, world, 0.35, 16)
  } else {
    // ...the rest freeze to the spot, shaking.
    world.setState(entity, 'cower')
    entity.lift = 0

    if (dragon) {
      entity.facing = dragon.x >= entity.x ? 1 : -1
    }
  }

  return true
}

const elf: EcoSpecies = {
  anchor: 'bottom',
  asset: art('elf'),
  init(entity, world) {
    entity.data.kit = Math.random() < 0.4 ? 1 : 0
    entity.data.wrapIn = between(3, 9)
    entity.data.busy = between(0.4, 1.6)
    elfPose(entity, world, '')
  },
  layer: 'front',
  play: {
    hop: { height: 0.25, rate: 4.4 },
    look: (entity, world, moving) => ({ asset: elfArt(entity, moving ? 'walk' : '') }),
    ready: (entity) => entity.state !== 'sacked' && entity.state !== 'away',
    release: (entity, world) => backToWork(entity, world),
    speed: 4.4,
    take(entity) {
      freeHands(entity)
      entity.targetId = null
    },
  },
  rest(entity, world) {
    entity.lift = 0
    world.setState(entity, 'wander')
  },
  size: [2.4, 2.7],
  state: 'wander',
  tags: ['elf', 'person'],
  weakTo: ['krampus', 'frost-dragon'],
  tick(entity, world, dt) {
    const unit = world.unit

    tickFx(entity, dt)

    // Stuffed in Krampus's sack: carried about, out of sight.
    if (entity.state === 'sacked') {
      const krampus = world.byId(entity.targetId)

      if (krampus) {
        entity.x = krampus.x
        entity.lift = 0
        return
      }

      // He got away with it. The elf wriggles free off-screen and comes stomping back.
      entity.targetId = null
      entity.data.backAt = world.time + between(3.5, 5)
      entity.x = entity.x < world.width / 2 ? -unit * 3 : world.width + unit * 3
      world.setState(entity, 'away')
      return
    }

    if (entity.state === 'away') {
      if (world.time < (entity.data.backAt ?? 0)) {
        return
      }

      entity.facing = entity.x < world.width / 2 ? 1 : -1
      entity.data.goalX = clamp(
        entity.x + entity.facing * unit * 8,
        unit * 3,
        world.width - unit * 3,
      )
      setFx(entity, 'alert', 0.9)
      backToWork(entity, world, 0)
    }

    if (entity.state === 'away' || entity.x < 0 || entity.x > world.width) {
      // Walking back in from the edge.
      elfPose(entity, world, 'walk')
      entity.y = groundLine(entity, world)
      stride(entity, clamp(entity.x, unit * 3, world.width - unit * 3), unit * 3.6, dt)
      return
    }

    settle(entity, world, dt)

    const ice = iceHold(entity, world, dt, elfArt(entity, 'scared'))

    if (ice === 'frozen') {
      return
    }

    if (ice === 'thawed') {
      entity.data.holding = 0
      backToWork(entity, world, 0.4)
    }

    expired(entity, 'wrapIn', dt)
    expired(entity, 'tendIn', dt)

    if (elfFright(entity, world, dt)) {
      return
    }

    // Krampus has an elf in his sack: everyone gives chase, pelting him as they go.
    const kidnapper = census(world).kidnapper

    if (kidnapper && Math.abs(kidnapper.x - entity.x) < unit * 30) {
      entity.data.holding = 0
      entity.data.zBoost = 0
      entity.targetId = null
      world.setState(entity, 'rescue')

      const gap = Math.abs(kidnapper.x - entity.x)

      if (gap > unit * 4.5) {
        elfPose(entity, world, 'walk')
        stride(entity, kidnapper.x, unit * 4.4, dt)
        bounce(entity, world, 0.25, 14)
      } else {
        entity.facing = kidnapper.x >= entity.x ? 1 : -1
      }

      if (expired(entity, 'throwIn', dt) && gap < unit * 14) {
        throwSnowball(
          entity,
          kidnapper,
          world,
          1.1,
          kidnapper.state === 'leave' ? kidnapper.facing * unit * 2.6 : 0,
        )
        entity.data.throwIn = between(0.6, 0.9)
        entity.data.threw = 0.3
      }

      if (gap <= unit * 4.5) {
        elfPose(entity, world, expired(entity, 'threw', dt) ? '' : 'throw')
      }
      return
    }

    if (entity.state === 'rescue') {
      backToWork(entity, world)
    }

    // An elf deep in a job does not notice Krampus creeping up, and a Krampus on the hunt for
    // an elf creeps very quietly indeed.
    const near = absorbedStates.has(entity.state) ? null : krampusNear(entity, world, unit * 15)
    const krampus =
      near &&
      near.data.wantsElf &&
      !near.data.elves &&
      near.state === 'sneak' &&
      Math.abs(near.x - entity.x) > unit * 6
        ? null
        : near

    // Krampus up close: drop everything and run.
    if (
      krampus &&
      (Math.abs(krampus.x - entity.x) < unit * 5.2 || (entity.data.spooked ?? 0) > world.time)
    ) {
      entity.data.holding = 0
      entity.data.zBoost = 0
      entity.data.scaredFor = 0.9
      entity.targetId = null
      world.setState(entity, 'scared')
      elfPose(entity, world, 'scared')

      if (entity.fx === '') {
        setFx(entity, 'alert', 0.9)
      }

      dash(entity, world, awayFrom(entity, world, krampus), unit * 5.6, dt)
      bounce(entity, world, 0.35, 16)
      return
    }

    if (entity.state === 'scared') {
      if (!expired(entity, 'scaredFor', dt)) {
        elfPose(entity, world, 'scared')
        dash(entity, world, entity.facing, unit * 5.2, dt)
        bounce(entity, world, 0.35, 16)
        return
      }

      backToWork(entity, world)
    }

    // Krampus at a safe distance: pelt him with snowballs.
    if (krampus) {
      entity.data.holding = 0
      entity.data.zBoost = 0
      entity.targetId = null
      entity.facing = krampus.x >= entity.x ? 1 : -1
      world.setState(entity, 'throw')

      if (expired(entity, 'throwIn', dt)) {
        throwSnowball(entity, krampus, world)
        entity.data.throwIn = between(1.1, 1.7)
        entity.data.threw = 0.34
      }

      elfPose(entity, world, expired(entity, 'threw', dt) ? '' : 'throw')
      return
    }

    // Krampus sulking in the snow: somebody goes over with a present.
    if (
      entity.state !== 'offer-go' &&
      entity.state !== 'offer' &&
      (entity.state === 'wander' || entity.state === 'throw')
    ) {
      const sulker = world.nearest(
        entity,
        (other) => isSulkingKrampus(other) && !other.data.offered,
        unit * 22,
      )

      if (sulker) {
        sulker.data.offered = entity.id
        entity.targetId = sulker.id

        // Out of a pocket comes a present.
        const gift = world.spawn('present', { x: entity.x })

        if (gift) {
          gift.targetId = entity.id
          entity.data.holding = gift.id
          world.setState(gift, 'carried')
        }

        world.setState(entity, 'offer-go')
        return
      }
    }

    switch (entity.state) {
      case 'throw': {
        backToWork(entity, world)
        return
      }

      case 'fetch': {
        const gift = world.byId(entity.targetId)

        if (
          !gift ||
          !isPresent(gift) ||
          (gift.state !== 'idle' && gift.state !== 'stacked') ||
          entity.t > 12
        ) {
          backToWork(entity, world)
          return
        }

        claim(gift, entity, world, 2)
        elfPose(entity, world, 'walk')

        if (stride(entity, gift.x, unit * 3.5, dt) < unit * 0.7) {
          gift.targetId = entity.id
          gift.data.claimBy = 0
          world.setState(gift, 'carried')
          entity.data.holding = gift.id
          entity.data.spot = -1
          entity.targetId = null
          world.setState(entity, 'carry')
        }
        return
      }

      case 'carry': {
        const holding = world.byId(entity.data.holding ?? 0)

        if (!holding || holding.state !== 'carried') {
          entity.data.holding = 0
          backToWork(entity, world)
          return
        }

        elfPose(entity, world, 'carry')

        const sleigh = sleighToLoad(world, entity)

        if (sleigh) {
          entity.targetId = null

          if (stride(entity, sleigh.x - sleigh.facing * unit * 2.7, unit * 3, dt) < unit * 0.5) {
            // Up and over the side it goes.
            entity.facing = sleigh.facing
            entity.data.holding = 0
            handOver(
              holding,
              world,
              sleigh.x - sleigh.facing * unit * 1.5,
              world.heightOf(sleigh) * 0.45,
              sleigh.y - 1,
            )
            sleigh.data.load = (sleigh.data.load ?? 0) + 1
            setFx(sleigh, 'loaded', 0.4)
            world.tally(loadedTally)
            backToWork(entity, world, 0.5)
          }
          return
        }

        // No sleigh to load: the present goes under the nearest tree.
        let tree = world.byId(entity.targetId)

        if (!tree || !isTree(tree) || (entity.data.spot ?? -1) < 0) {
          tree = world.nearest(entity, isTree)
          entity.targetId = tree?.id ?? null
          entity.data.spot = tree ? freeStackSpot(tree, world) : -1
        }

        const spot = entity.data.spot ?? -1

        if (!tree || spot < 0 || entity.t > 20) {
          entity.data.holding = 0
          backToWork(entity, world, 2)
          return
        }

        if (stride(entity, stackX(tree, spot, world), unit * 3, dt) < unit * 0.4) {
          if (freeStackSpot(tree, world) !== spot) {
            // Somebody else got there first.
            entity.data.spot = -1
            return
          }

          entity.data.holding = 0
          holding.targetId = tree.id
          holding.data.spot = spot
          holding.x = stackX(tree, spot, world)
          holding.y = tree.y + (spot >= 6 ? 7 : 2)
          holding.lift = 0
          world.setState(holding, 'stacked')
          backToWork(entity, world, 0.8)
        }
        return
      }

      case 'offer-go': {
        // Walking a present over to a sulking Krampus, holding it up in both hands.
        const sulker = world.byId(entity.targetId)
        const holding = world.byId(entity.data.holding ?? 0)

        if (!sulker || !isSulkingKrampus(sulker) || !holding || entity.t > 18) {
          if (sulker && sulker.data.offered === entity.id) {
            sulker.data.offered = 0
          }

          entity.data.holding = 0
          backToWork(entity, world)
          return
        }

        elfPose(entity, world, 'carry')

        const front = sulker.x + (entity.x >= sulker.x ? 1 : -1) * unit * 2.4

        if (stride(entity, front, unit * 3.4, dt) < unit * 0.4) {
          entity.facing = sulker.x >= entity.x ? 1 : -1
          world.setState(entity, 'offer')
        }
        return
      }

      case 'offer': {
        const sulker = world.byId(entity.targetId)
        const holding = world.byId(entity.data.holding ?? 0)

        elfPose(entity, world, 'carry')
        bounce(entity, world, 0.2, 9)

        if (!sulker || !holding) {
          entity.data.holding = 0
          backToWork(entity, world)
          return
        }

        if (entity.t > 0.9) {
          entity.data.holding = 0
          handOver(holding, world, sulker.x, world.heightOf(sulker) * 0.4, sulker.y + 1)
          hearts(entity)
          befriendKrampus(world, sulker, 'gift')
          backToWork(entity, world, 1.2)
        }
        return
      }

      case 'chip-go': {
        const frozen = world.byId(entity.targetId)

        if (!frozen || !isFrozen(frozen) || entity.t > 12) {
          backToWork(entity, world)
          return
        }

        elfPose(entity, world, 'walk')

        const side = entity.x < frozen.x ? -1 : 1
        const spot = frozen.x + side * (world.widthOf(frozen) * 0.5 + unit * 1.1)

        if (stride(entity, spot, unit * 3.6, dt) < unit * 0.4) {
          entity.facing = frozen.x >= entity.x ? 1 : -1
          world.setState(entity, 'chip')
        }
        return
      }

      case 'chip': {
        // Hammering at the ice (or, for a frozen Krampus, pulling presents out of his sack).
        const frozen = world.byId(entity.targetId)

        if (!frozen || !isFrozen(frozen) || entity.t > 9) {
          backToWork(entity, world)
          return
        }

        if (frozen.species === 'krampus' && !frozen.data.kind) {
          elfPose(entity, world, 'carry')
          bounce(entity, world, 0.3, 8)

          if (expired(entity, 'pullIn', dt)) {
            entity.data.pullIn = 1.1

            if ((frozen.data.loot ?? 0) > 0) {
              frozen.data.loot = (frozen.data.loot ?? 0) - 1
              world.spawn('present', {
                data: { lift0: unit * 2.6, vz: unit * 10 },
                state: 'tossed',
                vx: -entity.facing * unit * between(2, 4),
                x: entity.x,
              })
            } else {
              backToWork(entity, world)
            }
          }
          return
        }

        elfPose(entity, world, 'work')
        frozen.data.frozen = (frozen.data.frozen ?? 0) - dt * 2.2

        if ((frozen.data.frozen ?? 0) <= 0.05) {
          frozen.data.frozen = 0.01
          hearts(frozen)
          backToWork(entity, world, 0.8)
        }
        return
      }

      case 'decorate-go': {
        const tree = world.byId(entity.targetId)

        if (!tree || (tree.data.decor ?? 0) >= 4 || entity.t > 12) {
          backToWork(entity, world)
          return
        }

        elfPose(entity, world, 'walk')

        if (
          stride(
            entity,
            tree.x + (entity.data.side ?? 1) * world.widthOf(tree) * 0.32,
            unit * 3.2,
            dt,
          ) <
          unit * 0.4
        ) {
          entity.facing = tree.x >= entity.x ? 1 : -1
          world.setState(entity, 'decorate')
        }
        return
      }

      case 'decorate': {
        const tree = world.byId(entity.targetId)

        if (!tree) {
          backToWork(entity, world)
          return
        }

        // Hops up to hang a bauble; drawn in front of the branches while it does.
        entity.data.zBoost = unit * 2
        elfPose(entity, world, 'carry')
        bounce(entity, world, 0.9, 7)

        if (entity.t > 2) {
          tree.data.decor = Math.min(4, (tree.data.decor ?? 0) + 1)
          setFx(tree, 'trim', 0.5)
          backToWork(entity, world)
        }
        return
      }

      case 'tend-go': {
        const deer = world.byId(entity.targetId)

        if (!deer || !isFreeReindeer(deer) || entity.t > 9) {
          backToWork(entity, world)
          return
        }

        elfPose(entity, world, 'walk')

        if (stride(entity, deer.x - deer.facing * unit * 2.3, unit * 3.6, dt) < unit * 0.5) {
          entity.facing = deer.x >= entity.x ? 1 : -1
          deer.data.tended = 2.6
          world.setState(entity, 'tend')
        }
        return
      }

      case 'tend': {
        // Brushes the reindeer down and slips it a treat.
        const deer = world.byId(entity.targetId)

        elfPose(entity, world, '')
        bounce(entity, world, 0.18, 9)

        if (!deer || entity.t > 2.4) {
          if (deer) {
            deer.data.fed = 1
          }

          entity.data.tendIn = between(14, 24)
          backToWork(entity, world)
        }
        return
      }

      case 'work': {
        // Hammer, wrap, ribbon: a new present every so often.
        elfPose(entity, world, 'work')

        if (entity.t > 2.6) {
          entity.data.wrapIn = between(11, 19)

          if (world.canBreed() && presentCount(world) < presentCap) {
            world.spawn('present', {
              x: clamp(entity.x + entity.facing * unit * 1.5, unit * 1.5, world.width - unit * 1.5),
            })
          }

          backToWork(entity, world)
        }
        return
      }

      case 'chase': {
        const cookie = world.byId(entity.targetId)

        if (!cookie || cookie.state === 'hide' || expired(entity, 'chaseFor', dt)) {
          backToWork(entity, world, 1)
          return
        }

        elfPose(entity, world, 'walk')
        stride(entity, cookie.x, unit * 4.6, dt)
        return
      }

      case 'cheer': {
        const flying = census(world).flying ? world.nearest(entity, isFlyingSleigh) : null

        if (!flying) {
          backToWork(entity, world)
          return
        }

        entity.facing = flying.x >= entity.x ? 1 : -1
        elfPose(entity, world, 'carry')
        bounce(entity, world, 0.8, 6 + (entity.id % 3))
        return
      }

      default: {
        if (census(world).flying) {
          world.setState(entity, 'cheer')
          return
        }

        elfPose(entity, world, roam(entity, world, dt, unit * 2.2) ? 'walk' : '')

        if (expired(entity, 'busy', dt)) {
          elfChoose(entity, world)
        }
      }
    }
  },
}

// ---------------------------------------------------------------------------- reindeer

type DeerPose = '' | 'graze' | 'run' | 'walk'

const deerArt = (entity: EcoEntity, pose: DeerPose) =>
  art(`reindeer${entity.data.red ? '-lead' : ''}${pose ? `-${pose}` : ''}`)

const deerPose = (entity: EcoEntity, world: EcoWorld, pose: DeerPose) =>
  world.setAsset(entity, deerArt(entity, pose))

const widthInUnits = (world: EcoWorld) => world.width / world.unit

// A narrow screen only has room for a few in front of the sleigh.
const teamCap = (world: EcoWorld) =>
  widthInUnits(world) >= 31 ? 4 : widthInUnits(world) >= 27 ? 3 : 2

// Harness places match where the reindeer are drawn in the flying picture.
const slotUnits = (sleigh: EcoEntity, slot: number) =>
  ((140 + slot * 100) / sleighBox) * sleigh.size

const slotX = (sleigh: EcoEntity, slot: number, world: EcoWorld) =>
  sleigh.x + sleigh.facing * slotUnits(sleigh, slot) * world.unit

const inTeam = (other: EcoEntity, sleigh: EcoEntity) =>
  isReindeer(other) &&
  other.targetId === sleigh.id &&
  (other.state === 'to-harness' || other.state === 'harnessed')

/** The sleigh that holds the full count and still has a place in its team, if any. */
function callingSleigh(world: EcoWorld) {
  const cap = teamCap(world)

  for (const other of world.entities) {
    if (isParkedSleigh(other) && !!other.data.full && (other.data.teamSize ?? 0) < cap) {
      return other
    }
  }

  return null
}

function hitch(entity: EcoEntity, world: EcoWorld, sleigh: EcoEntity) {
  entity.targetId = sleigh.id
  entity.data.slot = sleigh.data.teamSize ?? 0
  sleigh.data.teamSize = (sleigh.data.teamSize ?? 0) + 1
  world.setState(entity, 'to-harness')
}

function unhitch(entity: EcoEntity, world: EcoWorld, restFor: number) {
  entity.targetId = null
  entity.data.restFor = Math.max(entity.data.restFor ?? 0, restFor)
  world.setState(entity, 'stroll')
}

const calfCap = 2

const reindeer: EcoSpecies = {
  anchor: 'bottom',
  asset: art('reindeer'),
  init(entity, world) {
    // The first reindeer in the village is the one with the glowing red nose.
    entity.data.red = world.nearest(entity, (other) => isReindeer(other) && !!other.data.red)
      ? 0
      : 1
    entity.data.next = between(2, 5)
    entity.data.calfIn = between(14, 24)
    deerPose(entity, world, '')
  },
  layer: 'front',
  play: {
    look: (entity, world, moving) => ({ asset: deerArt(entity, moving ? 'walk' : '') }),
    ready: (entity) => entity.state !== 'flying',
    release: (entity, world) => unhitch(entity, world, 3),
    speed: 4.2,
    take(entity) {
      freeHands(entity)
      entity.data.tended = 0
      // Out of the harness: the rest of the team closes up.
      entity.targetId = null
    },
  },
  rest(entity, world) {
    entity.lift = 0
    world.setState(entity, 'stroll')
  },
  size: [4.5, 5],
  state: 'stroll',
  tags: ['reindeer', 'deer', 'mammal'],
  weakTo: ['krampus', 'frost-dragon'],
  tick(entity, world, dt) {
    const unit = world.unit

    tickFx(entity, dt)
    expired(entity, 'shy', dt)
    expired(entity, 'restFor', dt)
    expired(entity, 'calfIn', dt)

    if (entity.state === 'flying') {
      // Away with the sleigh (and drawn as part of it) until it lands.
      const sleigh = world.byId(entity.targetId)

      if (!sleigh || sleigh.state === 'parked') {
        unhitch(entity, world, 6)
        return
      }

      entity.x = clamp(sleigh.x, unit * 2, world.width - unit * 2)
      entity.y = groundLine(entity, world)
      entity.lift = 0
      return
    }

    settle(entity, world, dt)

    const ice = iceHold(entity, world, dt, deerArt(entity, ''))

    if (ice === 'frozen') {
      return
    }

    if (ice === 'thawed') {
      entity.targetId = null
      world.setState(entity, 'stroll')
    }

    const krampus = krampusNear(entity, world, unit * 7.5)

    if (krampus || (entity.data.spooked ?? 0) > world.time) {
      // Spooked loose, harness or no harness.
      if (entity.state === 'to-harness' || entity.state === 'harnessed') {
        entity.targetId = null
      }

      entity.data.shy = 9
      entity.data.spookFor = 1.3
      entity.data.tended = 0
      world.setState(entity, 'spooked')

      if (entity.fx === '') {
        setFx(entity, 'alert', 0.9)
      }

      if (krampus) {
        entity.data.runDir = awayFrom(entity, world, krampus)
      }
    }

    if (entity.state === 'spooked') {
      deerPose(entity, world, 'run')
      dash(entity, world, entity.data.runDir ?? entity.facing, unit * 7.4, dt)
      bounce(entity, world, 0.6, 10)

      if (expired(entity, 'spookFor', dt)) {
        world.setState(entity, 'stroll')
      }
      return
    }

    if ((entity.data.tended ?? 0) > 0) {
      // Standing still for a brush or a pat.
      entity.data.tended = (entity.data.tended ?? 0) - dt
      deerPose(entity, world, '')

      if (entity.fx === '') {
        setFx(entity, 'happy', 1.4)
      }
      return
    }

    if (entity.state === 'to-harness' || entity.state === 'harnessed') {
      const sleigh = world.byId(entity.targetId)

      if (!sleigh || sleigh.state !== 'parked') {
        unhitch(entity, world, 0)
        return
      }

      if (!sleigh.data.full && expired(entity, 'callIn', dt)) {
        // Another sleigh holds the full count: the team gathers there instead.
        const calling = callingSleigh(world)

        entity.data.callIn = 0.5

        if (calling && calling !== sleigh) {
          sleigh.data.teamSize = Math.max(0, (sleigh.data.teamSize ?? 0) - 1)
          hitch(entity, world, calling)
          return
        }
      }

      const spot = slotX(sleigh, entity.data.slot ?? 0, world)

      entity.data.restY = sleigh.y + 1

      if (entity.state === 'to-harness') {
        deerPose(entity, world, 'walk')

        if (stride(entity, spot, unit * 3.4, dt) < unit * 0.25) {
          world.setState(entity, 'harnessed')
        }
        return
      }

      // In the traces: shuffle up when the line changes, otherwise stand ready.
      entity.x += clamp(spot - entity.x, -unit * 2.4 * dt, unit * 2.4 * dt)
      entity.facing = sleigh.facing
      deerPose(entity, world, Math.abs(spot - entity.x) > unit * 0.2 ? 'walk' : '')
      return
    }

    if (entity.state === 'chase') {
      const cookie = world.byId(entity.targetId)

      if (!cookie || cookie.state === 'hide' || expired(entity, 'chaseFor', dt)) {
        entity.targetId = null
        world.setState(entity, 'stroll')
        return
      }

      deerPose(entity, world, 'run')
      stride(entity, cookie.x, unit * 5.2, dt)
      bounce(entity, world, 0.5, 9)
      return
    }

    // Free to roam: is there a sleigh that needs pulling?
    if ((entity.data.shy ?? 0) <= 0 && (entity.data.restFor ?? 0) <= 0) {
      const cap = teamCap(world)
      const sleigh =
        callingSleigh(world) ??
        world.nearest(entity, (other) => isParkedSleigh(other) && (other.data.teamSize ?? 0) < cap)

      if (sleigh) {
        hitch(entity, world, sleigh)
        return
      }
    }

    // Two grown reindeer grazing side by side: before long there is a calf between them.
    if (
      entity.state === 'graze' &&
      (entity.data.calfIn ?? 0) <= 0 &&
      world.canBreed() &&
      world.count((other) => other.species === 'calf') < calfCap
    ) {
      const partner = world.nearest(
        entity,
        (other) => isFreeReindeer(other) && other.age > 4,
        unit * 9,
      )

      entity.data.calfIn = between(30, 45)

      if (partner) {
        partner.data.calfIn = between(30, 45)

        const calf = world.spawn('calf', {
          facing: entity.facing,
          x: (entity.x + partner.x) / 2,
        })

        if (calf) {
          calf.targetId = entity.id
          hearts(entity)
          hearts(partner)
        }
      }
    }

    if ((entity.data.fed ?? 0) > 0) {
      entity.data.fed = 0
      entity.data.next = between(2.4, 3.6)
      world.setState(entity, 'prance')
    }

    if (entity.state === 'prance') {
      deerPose(entity, world, 'run')
      dash(entity, world, entity.facing, unit * 4.4, dt)
      bounce(entity, world, 0.9, 7)

      if (entity.x < unit * 3) {
        entity.facing = 1
      } else if (entity.x > world.width - unit * 3) {
        entity.facing = -1
      }

      if (expired(entity, 'next', dt)) {
        entity.data.next = between(3, 6)
        world.setState(entity, 'stroll')
      }
      return
    }

    if (entity.state === 'graze') {
      deerPose(entity, world, 'graze')

      if (expired(entity, 'next', dt)) {
        entity.data.next = between(4, 8)
        world.setState(entity, 'stroll')
      }
      return
    }

    world.setState(entity, 'stroll')
    deerPose(entity, world, roam(entity, world, dt, unit * 1.7, 9) ? 'walk' : '')

    if (expired(entity, 'next', dt)) {
      const friend = world.nearest(entity, isFreeReindeer, unit * 9)

      if (friend && Math.random() < 0.5) {
        // Two reindeer near each other start a game of tag.
        entity.facing = friend.x >= entity.x ? -1 : 1
        entity.data.next = between(2, 3.2)
        friend.data.fed = 1
        world.setState(entity, 'prance')
      } else if (Math.random() < 0.3) {
        entity.data.next = between(1.8, 2.8)
        world.setState(entity, 'prance')
      } else {
        entity.data.next = between(3, 6)
        world.setState(entity, 'graze')
      }
    }
  },
}

// ---------------------------------------------------------------------------- reindeer calf

type CalfPose = '' | 'hop' | 'sad' | 'walk'

const calfPose = (entity: EcoEntity, world: EcoWorld, pose: CalfPose) =>
  world.setAsset(entity, art(`calf${pose ? `-${pose}` : ''}`))

/**
 * A calf on wobbly legs. It trails its mother, joins in when she prances, and tries to get
 * into the sleigh team: it is far too small for the harness, so it watches the team fly off,
 * sits down in the snow, and bounds over to them when they land. It grows up in a few minutes.
 */
const calf: EcoSpecies = {
  anchor: 'bottom',
  asset: art('calf'),
  countAs: null,
  init(entity) {
    entity.data.growAt = between(150, 190)
  },
  layer: 'front',
  play: {
    look: (entity, world, moving) => ({ asset: art(moving ? 'calf-walk' : 'calf') }),
    speed: 4,
    take: freeHands,
  },
  rest(entity, world) {
    entity.lift = 0
    world.setState(entity, 'follow')
  },
  size: [2.6, 2.8],
  state: 'follow',
  tags: ['reindeer', 'mammal'],
  tick(entity, world, dt) {
    const unit = world.unit

    tickFx(entity, dt)
    settle(entity, world, dt)

    if (entity.age > (entity.data.growAt ?? 170)) {
      // Grown up: a reindeer in its own right.
      const grown = world.spawn('reindeer', {
        countAs: 'reindeer',
        facing: entity.facing,
        x: entity.x,
      })

      if (grown) {
        hearts(grown)
      }

      world.remove(entity)
      return
    }

    let mother = world.byId(entity.targetId)

    if (!mother || !isReindeer(mother)) {
      mother = world.nearest(entity, isReindeer)
      entity.targetId = mother?.id ?? null
    }

    const sleigh = world.nearest(entity, isSleigh)
    const threat = krampusNear(entity, world, unit * 8) ?? census(world).charging

    if (threat && mother) {
      // Hides on the far side of its mother.
      const side = mother.x >= threat.x ? 1 : -1

      world.setState(entity, 'hide')
      calfPose(entity, world, 'walk')
      stride(entity, mother.x + side * unit * 2.4, unit * 4.4, dt)
      return
    }

    if (sleigh && sleigh.state !== 'parked') {
      // The team has taken off without it.
      if (entity.state !== 'left-behind') {
        world.setState(entity, 'left-behind')
      }

      if (entity.t < 2.2) {
        calfPose(entity, world, 'walk')
        dash(entity, world, sleigh.x >= entity.x ? 1 : -1, unit * 4.6, dt)
        bounce(entity, world, 0.3, 12)
      } else {
        calfPose(entity, world, 'sad')
        entity.lift = 0
      }
      return
    }

    if (entity.state === 'left-behind') {
      hearts(entity)
      world.setState(entity, 'reunite')
    }

    if (entity.state === 'reunite' || entity.state === 'prance') {
      // Bounding over to the grown-ups.
      calfPose(entity, world, 'hop')
      bounce(entity, world, 1.1, 8)

      const goal = mother?.x ?? entity.x

      if (entity.state === 'reunite' && stride(entity, goal, unit * 4.8, dt) < unit * 2.5) {
        world.setState(entity, 'follow')
      } else if (entity.state === 'prance') {
        dash(entity, world, entity.facing, unit * 4, dt)

        if (entity.t > 1.6) {
          world.setState(entity, 'follow')
        }
      }
      return
    }

    // Wants to pull the sleigh too.
    const team =
      sleigh && sleigh.state === 'parked' && (sleigh.data.harnessed ?? 0) > 0 ? sleigh : null

    if (team && (entity.data.triedAt ?? -99) < world.time - 30 && entity.state !== 'try') {
      entity.data.triedAt = world.time
      world.setState(entity, 'try')
    }

    if (entity.state === 'try' && team) {
      const front = slotX(team, (team.data.teamSize ?? 1) + 0.2, world)

      if (entity.t < 6 && stride(entity, front, unit * 3.4, dt) > unit * 0.4) {
        calfPose(entity, world, 'walk')
        return
      }

      // Hops up at the harness: far too small. Sits down, crestfallen.
      if (entity.t < 6) {
        entity.data.tryT = (entity.data.tryT ?? 0) + dt
        entity.facing = team.facing
        calfPose(entity, world, 'hop')
        bounce(entity, world, 0.9, 9)

        if ((entity.data.tryT ?? 0) > 2.2) {
          entity.data.tryT = 0
          setFx(entity, 'alert', 0.9)
          entity.t = 6
        }
        return
      }

      calfPose(entity, world, 'sad')
      entity.lift = 0

      if (entity.t > 9) {
        world.setState(entity, 'follow')
      }
      return
    }

    if (entity.state === 'try') {
      world.setState(entity, 'follow')
    }

    if (mother && mother.state === 'prance' && Math.abs(mother.x - entity.x) < unit * 8) {
      entity.facing = mother.facing
      world.setState(entity, 'prance')
      return
    }

    // Trailing its mother on wobbly legs.
    world.setState(entity, 'follow')

    const goal = mother ? mother.x - mother.facing * unit * 2.6 : entity.x
    const moving = Math.abs(goal - entity.x) > unit * 0.8

    if (moving) {
      stride(entity, goal, unit * (Math.abs(goal - entity.x) > unit * 6 ? 3.8 : 2.2), dt)
    } else if (mother) {
      entity.facing = mother.facing
    }

    calfPose(entity, world, moving ? 'walk' : '')
  },
}

// ---------------------------------------------------------------------------- Santa

function laugh(entity: EcoEntity, world: EcoWorld) {
  if (world.count((other) => other.species === 'ho-ho') < 4) {
    world.spawn('ho-ho', {
      x: clamp(entity.x + entity.facing * world.unit, world.unit * 4, world.width - world.unit * 4),
      y: entity.y - entity.lift - world.heightOf(entity) - world.unit * 0.6,
    })
  }
}

const santaBusy = new Set([
  'aboard',
  'to-sleigh',
  'to-ride',
  'hitch',
  'cookie-go',
  'cookie',
  'mercy-go',
  'mercy',
])

const santa: EcoSpecies = {
  anchor: 'bottom',
  asset: art('santa'),
  init(entity) {
    entity.data.act = between(2, 4)
    entity.data.rideIn = 1.5
  },
  layer: 'front',
  play: {
    look: (entity, world, moving) => ({ asset: art(moving ? 'santa-walk' : 'santa') }),
    ready: (entity) => entity.state !== 'aboard',
    release(entity, world) {
      entity.targetId = null
      entity.data.rideIn = Math.max(entity.data.rideIn ?? 0, 4)
      world.setState(entity, 'stroll')
    },
    speed: 3.6,
    take(entity) {
      freeHands(entity)
      entity.targetId = null
    },
  },
  rest(entity, world) {
    entity.lift = 0
    world.setState(entity, 'stroll')
  },
  size: [3.6, 3.9],
  state: 'stroll',
  strongVs: ['krampus', 'frost-dragon'],
  tags: ['person', 'grown-up'],
  tick(entity, world, dt) {
    const unit = world.unit

    tickFx(entity, dt)
    expired(entity, 'scoldIn', dt)
    expired(entity, 'rideIn', dt)
    expired(entity, 'cookieIn', dt)

    if (entity.state === 'aboard') {
      // In the driving seat (drawn as part of the sleigh).
      const sleigh = world.byId(entity.targetId)
      const waiting = sleigh?.state === 'parked'

      if (
        !sleigh ||
        (waiting && !sleigh.data.full && (sleigh.data.harnessed ?? 0) < 1) ||
        (waiting && entity.t > 12)
      ) {
        entity.targetId = null
        entity.data.rideIn = 8
        world.setState(entity, 'stroll')
        return
      }

      entity.x = clamp(sleigh.x, unit * 2, world.width - unit * 2)
      entity.y = groundLine(entity, world)
      entity.lift = 0
      return
    }

    settle(entity, world, dt)

    const ice = iceHold(entity, world, dt, art('santa'))

    if (ice === 'frozen') {
      return
    }

    if (ice === 'thawed') {
      entity.targetId = null
      world.setState(entity, 'stroll')
    }

    // Krampus does not get to stand near Santa.
    const krampus = krampusNear(entity, world, unit * 5.5)

    if (krampus && (entity.data.scoldIn ?? 0) <= 0 && !santaBusy.has(entity.state)) {
      entity.facing = krampus.x >= entity.x ? 1 : -1
      entity.data.scoldIn = 3.6
      entity.targetId = null
      hitKrampus(world, entity, krampus, 3)
      laugh(entity, world)
      world.setState(entity, 'laugh')
      entity.t = 0
    }

    // A dragon winding up (or still puffed up after a beam): a cookie settles it down.
    if ((entity.data.cookieIn ?? 0) <= 0 && !santaBusy.has(entity.state)) {
      const dragon = world.nearest(
        entity,
        (other) =>
          isDragon(other) &&
          ['charge', 'hold', 'fire', 'pant', 'smug', 'grumpy'].includes(other.state),
        unit * 15,
      )

      if (dragon) {
        entity.targetId = dragon.id
        entity.data.cookieIn = 20
        world.setState(entity, 'cookie-go')
      }
    }

    switch (entity.state) {
      case 'laugh': {
        world.setAsset(entity, art('santa-laugh'))

        if (entity.t > 1.7) {
          world.setState(entity, 'stroll')
        }
        return
      }

      case 'list': {
        world.setAsset(entity, art('santa-list'))

        if (entity.t > 2.8) {
          world.setState(entity, 'stroll')
        }
        return
      }

      case 'gift': {
        world.setAsset(entity, art('santa'))

        if (entity.t > 1.1) {
          world.setState(entity, 'stroll')
        }
        return
      }

      case 'cookie-go': {
        const dragon = world.byId(entity.targetId)

        if (!dragon || dragon.state === 'sleep' || dragon.state === 'munch' || entity.t > 8) {
          entity.targetId = null
          world.setState(entity, 'stroll')
          return
        }

        // Hurrying over as fast as his boots allow; from in front, he may be too late.
        world.setAsset(entity, art('santa-walk'))
        bounce(entity, world, 0.18, 13)

        const side = entity.x >= dragon.x ? 1 : -1
        const spot = dragon.x + side * world.widthOf(dragon) * 0.55

        if (stride(entity, spot, unit * 6, dt) < unit * 0.6) {
          entity.facing = dragon.x >= entity.x ? 1 : -1
          world.setState(entity, 'cookie')
        }
        return
      }

      case 'cookie': {
        // "Now, now." A cookie from his pocket.
        world.setAsset(entity, art('santa-cookie'))

        const dragon = world.byId(entity.targetId)

        if (entity.t > 0.8 && dragon && dragon.state !== 'munch' && dragon.state !== 'sleep') {
          dragon.data.calm = 1
        }

        if (entity.t > 1.6) {
          entity.targetId = null
          laugh(entity, world)
          world.setState(entity, 'laugh')
        }
        return
      }

      case 'mercy-go': {
        const sulker = world.byId(entity.targetId)

        if (!sulker || !isSulkingKrampus(sulker) || entity.t > 10) {
          if (sulker && sulker.data.offered === entity.id) {
            sulker.data.offered = 0
          }

          entity.targetId = null
          world.setState(entity, 'stroll')
          return
        }

        world.setAsset(entity, art('santa-walk'))

        if (stride(entity, sulker.x + sulker.facing * unit * 2.8, unit * 2.6, dt) < unit * 0.5) {
          entity.facing = sulker.x >= entity.x ? 1 : -1
          world.setState(entity, 'mercy')
        }
        return
      }

      case 'mercy': {
        // A present for the naughtiest one of all.
        world.setAsset(entity, art('santa'))

        const sulker = world.byId(entity.targetId)

        if (entity.t > 0.9) {
          if (sulker && isSulkingKrampus(sulker)) {
            const gift = world.spawn('present', { x: entity.x + entity.facing * unit })

            if (gift) {
              handOver(gift, world, sulker.x, world.heightOf(sulker) * 0.4, sulker.y + 1)
            }

            befriendKrampus(world, sulker, 'gift')
          }

          entity.targetId = null
          laugh(entity, world)
          world.setState(entity, 'laugh')
        }
        return
      }

      case 'pat-go': {
        const deer = world.byId(entity.targetId)

        if (!deer || !isFreeReindeer(deer) || entity.t > 9) {
          entity.targetId = null
          world.setState(entity, 'stroll')
          return
        }

        world.setAsset(entity, art('santa-walk'))

        if (stride(entity, deer.x - deer.facing * unit * 3, unit * 2.6, dt) < unit * 0.5) {
          entity.facing = deer.x >= entity.x ? 1 : -1
          deer.data.tended = 1.8
          world.setState(entity, 'pat')
        }
        return
      }

      case 'pat': {
        world.setAsset(entity, art('santa'))

        if (entity.t > 1.8) {
          const deer = world.byId(entity.targetId)

          if (deer) {
            deer.data.fed = 1
          }

          entity.targetId = null
          world.setState(entity, 'stroll')
        }
        return
      }

      case 'to-sleigh':
      case 'to-ride': {
        const sleigh = world.byId(entity.targetId)
        const joy = entity.state === 'to-ride'

        if (
          !sleigh ||
          sleigh.state !== 'parked' ||
          (!joy && !sleigh.data.full) ||
          (joy && (sleigh.data.harnessed ?? 0) < 1) ||
          entity.t > 25
        ) {
          entity.targetId = null
          entity.data.rideIn = 6
          world.setState(entity, 'stroll')
          return
        }

        // A jolly jog over to the sleigh.
        world.setAsset(entity, art('santa-walk'))
        bounce(entity, world, 0.15, 11)

        if (stride(entity, sleigh.x, unit * 5.2, dt) < unit * 0.8) {
          world.setState(entity, 'hitch')
        }
        return
      }

      case 'hitch': {
        // A pat for each reindeer in the traces, a check of the straps, and up he gets.
        const sleigh = world.byId(entity.targetId)

        world.setAsset(entity, art('santa'))

        if (!sleigh || sleigh.state !== 'parked') {
          entity.targetId = null
          world.setState(entity, 'stroll')
          return
        }

        if (entity.t < 0.1) {
          for (const other of world.entities) {
            if (inTeam(other, sleigh)) {
              hearts(other)
            }
          }
        }

        if (entity.t > 0.9) {
          laugh(entity, world)
          world.setState(entity, 'aboard')
        }
        return
      }

      default: {
        // A full sleigh is waiting: Santa heads over on his own.
        const sleigh = world.nearest(
          entity,
          (other) => isParkedSleigh(other) && !!other.data.full && !other.data.rider,
        )

        if (sleigh) {
          sleigh.data.rider = 1
          entity.targetId = sleigh.id
          world.setState(entity, 'to-sleigh')
          return
        }

        // A team in the traces and nobody in the seat: time for a spin.
        if ((entity.data.rideIn ?? 0) <= 0) {
          const team = world.nearest(
            entity,
            (other) =>
              isParkedSleigh(other) && (other.data.harnessed ?? 0) >= 1 && !other.data.rider,
          )

          if (team) {
            team.data.rider = 1
            entity.targetId = team.id
            world.setState(entity, 'to-ride')
            return
          }
        }

        // Krampus sulking in the snow: even he gets a present.
        const sulker = world.nearest(
          entity,
          (other) => isSulkingKrampus(other) && !other.data.offered,
          unit * 20,
        )

        if (sulker) {
          sulker.data.offered = entity.id
          entity.targetId = sulker.id
          world.setState(entity, 'mercy-go')
          return
        }

        world.setAsset(
          entity,
          art(roam(entity, world, dt, unit * 1.5, 10) ? 'santa-walk' : 'santa'),
        )

        if (!expired(entity, 'act', dt)) {
          return
        }

        entity.data.act = between(4.5, 8)
        entity.data.pause = 0

        const roll = Math.random()

        if (roll < 0.3) {
          laugh(entity, world)
          world.setState(entity, 'laugh')
        } else if (roll < 0.5) {
          world.setState(entity, 'list')
        } else if (roll < 0.74 && world.canBreed() && presentCount(world) < presentCap - 2) {
          // Hands out a present: it sails a little way and lands in the snow.
          world.spawn('present', {
            data: { lift0: world.heightOf(entity) * 0.55, vz: unit * 7 },
            state: 'tossed',
            vx: entity.facing * unit * between(3, 5),
            x: clamp(entity.x + entity.facing * unit * 1.4, unit * 2, world.width - unit * 2),
          })
          world.setState(entity, 'gift')
        } else {
          const deer = world.nearest(
            entity,
            (other) => isFreeReindeer(other) && (other.data.tended ?? 0) <= 0,
            unit * 16,
          )

          if (deer) {
            entity.targetId = deer.id
            world.setState(entity, 'pat-go')
          } else {
            laugh(entity, world)
            world.setState(entity, 'laugh')
          }
        }
      }
    }
  },
}

// ---------------------------------------------------------------------------- the sleigh

const lerp = (from: number, to: number, amount: number) => from + (to - from) * amount

/** How far the flying picture's middle sits ahead of the sleigh's own middle, in pixels. */
const flightShift = (entity: EcoEntity, world: EcoWorld) =>
  (flightBox(entity.data.team ?? 2) / 2 - sleighBox / 2) *
  ((entity.size * world.unit * entity.scale) / sleighBox)

/** A point on the flying sleigh: pixels ahead of, and above, the middle of its runners. */
function sleighPoint(entity: EcoEntity, world: EcoWorld, ahead: number, up: number) {
  const along = ahead - flightShift(entity, world)
  const angle = (entity.tilt * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)

  return {
    x: entity.x + entity.facing * (along * cos + up * sin),
    y: entity.y - entity.lift + along * sin - up * cos,
  }
}

const skyHigh = (entity: EcoEntity, world: EcoWorld) =>
  Math.max(world.unit * 8, world.groundY - world.skyTop - world.heightOf(entity) - world.unit)

/** One leg of the big run: 0 take-off, 1 to 3 sweeps across the sky, 4 the landing. */
function flightPoint(entity: EcoEntity, world: EcoWorld, leg: number, p: number) {
  const unit = world.unit
  const home = (entity.data.homeFacing ?? 1) >= 0 ? 1 : -1
  const margin = world.widthOf(entity) / 2 + unit * 2
  const high = skyHigh(entity, world)
  const low = Math.min(high, unit * 7.5)
  const leftEdge = -margin
  const rightEdge = world.width + margin

  if (leg === 0) {
    // A run-up along the snow, then up and away.
    const fromX = entity.data.fromX ?? entity.x
    const toX = home > 0 ? rightEdge : leftEdge
    const run = Math.pow(p, 1.8)

    return {
      alt: high * 0.8 * Math.pow(run, 1.8),
      direction: home,
      span: Math.abs(toX - fromX),
      x: lerp(fromX, toX, run),
    }
  }

  if (leg === 4) {
    // Glide in from behind, touch down, slide to a stop on the parking spot.
    const fromX = home > 0 ? leftEdge : rightEdge
    const toX = (entity.data.homeX ?? entity.x) + home * flightShift(entity, world)
    const togo = Math.pow(1 - p, 1.7)

    return {
      alt: crashBounce(entity, world, lerp(low, high, 0.45) * Math.pow(togo, 1.5), p),
      direction: home,
      span: Math.abs(toX - fromX),
      x: lerp(toX, fromX, togo),
    }
  }

  const direction = leg % 2 === 1 ? -home : home
  const arc =
    leg === 1
      ? 0.7 + 0.25 * Math.sin(Math.PI * p)
      : leg === 2
        ? 0.62 - 0.5 * Math.sin(Math.PI * p)
        : 0.5 + 0.32 * Math.sin(Math.PI * 2 * p)

  return {
    alt: lerp(low, high, arc),
    direction,
    span: rightEdge - leftEdge,
    x: direction > 0 ? lerp(leftEdge, rightEdge, p) : lerp(rightEdge, leftEdge, p),
  }
}

/** A frosted or overloaded landing comes in hard and bounces. */
function crashBounce(entity: EcoEntity, world: EcoWorld, alt: number, p: number) {
  if (!entity.data.crash) {
    return alt
  }

  const touch = 0.7

  if (p < touch) {
    return alt * (1 - p / touch) + world.unit * 0.2
  }

  const k = (p - touch) / (1 - touch)

  return Math.abs(Math.sin(k * Math.PI * 3)) * world.unit * 1.6 * (1 - k)
}

/** Lines the team up in front of a parked sleigh; the red-nosed one always leads. */
function muster(entity: EcoEntity, world: EcoWorld) {
  const cap = teamCap(world)
  let lead: EcoEntity | null = null
  let slot = 0
  let harnessed = 0
  let front = -1

  for (const other of world.entities) {
    if (!lead && !other.dying && inTeam(other, entity) && other.data.red) {
      lead = other
    }
  }

  for (const other of world.entities) {
    if (other.dying || other === lead || !inTeam(other, entity)) {
      continue
    }

    if (slot >= cap - (lead ? 1 : 0)) {
      unhitch(other, world, 4)
      continue
    }

    other.data.slot = slot

    if (other.state === 'harnessed') {
      harnessed += 1
      front = slot
    }

    slot += 1
  }

  if (lead) {
    lead.data.slot = slot

    if (lead.state === 'harnessed') {
      harnessed += 1
      front = slot
    }

    slot += 1
  }

  entity.data.teamSize = slot
  entity.data.harnessed = harnessed
  // The traces run from the dash to the collar of the front reindeer.
  entity.data.reins = front >= 0 ? slotUnits(entity, front) + 1 - entity.size * 0.4 : 0
}

function launch(entity: EcoEntity, world: EcoWorld, joy: boolean) {
  let pulling = 0
  let front: EcoEntity | null = null
  let hasRed = false

  for (const other of world.entities) {
    if (other.dying || !inTeam(other, entity)) {
      continue
    }

    if (other.state === 'harnessed' && pulling < 4) {
      pulling += 1
      hasRed = hasRed || !!other.data.red
      front = !front || (other.data.slot ?? 0) > (front.data.slot ?? 0) ? other : front
      other.lift = 0
      world.setState(other, 'flying')
    } else {
      unhitch(other, world, 4)
    }
  }

  // Whoever leads the team tonight gets the glowing nose.
  if (front && !hasRed) {
    for (const other of world.entities) {
      if (isReindeer(other)) {
        other.data.red = other === front ? 1 : 0
      }
    }
  }

  if (!joy) {
    // Every loaded present rides on this run.
    for (const other of world.entities) {
      if (isSleigh(other)) {
        other.data.load = other === entity ? sleighRunPresentCount : 0
      }
    }
  }

  entity.data.joy = joy ? 1 : 0
  entity.data.crash = 0
  entity.data.team = clamp(pulling, joy ? 1 : 2, 4)
  entity.data.homeX = entity.x
  entity.data.homeFacing = entity.facing
  entity.x += entity.facing * flightShift(entity, world)
  entity.data.fromX = entity.x
  entity.data.leg = 0
  entity.data.legT = 0
  entity.data.drops = 0
  entity.data.dropIn = 0.6
  entity.data.sparkIn = 0
  entity.data.loopDrop = 0
  entity.data.zBoost = world.height * 2
  entity.data.full = 0
  entity.data.reins = 0
  entity.fx = ''
  world.setAsset(entity, art(`flight-${entity.data.team}`))
  world.setState(entity, 'takeoff')
  world.shake(joy ? 0.3 : 0.5)
  laugh(entity, world)
}

function land(entity: EcoEntity, world: EcoWorld) {
  const unit = world.unit
  const joy = !!entity.data.joy

  world.setAsset(entity, art('sleigh'))
  entity.x = entity.data.homeX ?? entity.x
  entity.facing = (entity.data.homeFacing ?? 1) >= 0 ? 1 : -1
  entity.lift = 0
  entity.tilt = 0
  entity.data.zBoost = 0
  entity.data.ready = 0
  entity.data.rider = 0
  entity.data.aboard = 0
  entity.data.teamSize = 0
  entity.data.harnessed = 0
  entity.data.muster = 1

  for (const other of world.entities) {
    if (isSleigh(other) && !joy) {
      other.data.load = 0
    }

    if (other.targetId !== entity.id) {
      continue
    }

    if (isReindeer(other) && other.state === 'flying') {
      // The team steps out of the traces and trots off for a well-earned rest.
      other.x = clamp(slotX(entity, other.data.slot ?? 0, world), unit * 2, world.width - unit * 2)
      other.y = entity.y + 1
      other.facing = entity.facing
      other.targetId = null
      other.data.restFor = between(16, 24)
      other.data.next = between(1.6, 2.6)
      world.setState(other, 'prance')
    } else if (isSanta(other) && other.state === 'aboard') {
      other.x = clamp(entity.x + entity.facing * unit * 1.2, unit * 2, world.width - unit * 2)
      other.facing = entity.facing
      other.targetId = null
      other.data.act = between(5, 8)
      other.data.rideIn = between(24, 32)
      laugh(other, world)
      world.setState(other, 'laugh')
    }
  }

  if (!joy) {
    world.resetTally(loadedTally)
  }

  if (entity.data.crash) {
    banner(world, entity, 'Oof!')
    puffOf(world, 'snow-puff', entity.x, entity.y - unit, 3)
  }

  entity.data.crash = 0
  world.setState(entity, 'parked')
  setFx(entity, 'landed', 0.9)
  world.shake(0.4)
}

function sparkleTrail(entity: EcoEntity, world: EcoWorld, dt: number, every: number) {
  const unit = world.unit
  const seat = sleighPoint(entity, world, 0, unit * 2)
  const inView = seat.x > -unit && seat.x < world.width + unit

  if (
    inView &&
    entity.lift > unit &&
    expired(entity, 'sparkIn', dt) &&
    world.entities.length < 190
  ) {
    const tail = sleighPoint(entity, world, -unit * between(3.4, 4.4), unit * between(0.4, 2.4))

    entity.data.sparkIn = every
    world.spawn('sparkle', { size: between(0.55, 1.3), x: tail.x, y: tail.y })
  }

  return seat
}

function fly(entity: EcoEntity, world: EcoWorld, dt: number) {
  const unit = world.unit

  if (entity.data.crash === 1 && (entity.data.leg ?? 0) < 4) {
    entity.data.crash = 2
    entity.data.leg = 4
    entity.data.legT = 0
  }

  const leg = entity.data.leg ?? 0
  const speed = clamp(world.width * 0.34, unit * 18, unit * 34)
  const span = flightPoint(entity, world, leg, 0).span
  const seconds = span / speed + (leg === 0 ? 1.1 : leg === 4 ? 1.4 : 0)

  entity.data.legT = (entity.data.legT ?? 0) + dt

  const p = clamp((entity.data.legT ?? 0) / seconds, 0, 1)
  const here = flightPoint(entity, world, leg, p)
  const ahead = flightPoint(entity, world, leg, Math.min(1, p + 0.012))
  const climb = (ahead.alt - here.alt) / Math.max(1, Math.abs(ahead.x - here.x))
  const pitch = clamp((-Math.atan(climb) * 180) / Math.PI, -20, 20)
  const tilt = p >= 0.99 ? 0 : leg === 4 ? pitch * 0.45 : pitch

  entity.x = here.x
  entity.y = groundLine(entity, world)
  entity.lift = here.alt
  entity.facing = here.direction >= 0 ? 1 : -1
  entity.tilt += (tilt - entity.tilt) * Math.min(1, dt * 7)
  world.setState(entity, leg === 0 ? 'takeoff' : leg === 4 ? 'landing' : 'flight')

  const seat = sparkleTrail(entity, world, dt, 0.07)

  // Presents tumble out over the village on the sweeps.
  if (
    leg >= 1 &&
    leg <= 3 &&
    seat.x > world.width * 0.08 &&
    seat.x < world.width * 0.92 &&
    expired(entity, 'dropIn', dt) &&
    (entity.data.drops ?? 0) < 8 &&
    presentCount(world) < presentCap + 2
  ) {
    entity.data.dropIn = between(0.5, 0.95)
    entity.data.drops = (entity.data.drops ?? 0) + 1
    world.spawn('gift-drop', {
      data: { alt: Math.max(unit * 3, world.groundY - seat.y) },
      x: clamp(seat.x, unit * 2, world.width - unit * 2),
    })
  }

  if (p < 1) {
    return
  }

  if (leg >= 4) {
    land(entity, world)
    return
  }

  entity.data.leg = leg + 1
  entity.data.legT = 0
}

/**
 * A spin round the village with whatever team is hitched. One reindeer can barely get the
 * sleigh off the snow; two make a smooth circuit; three manage a loop-the-loop; four loop
 * twice, higher and faster, in a storm of sparkles.
 */
function joyPlan(entity: EcoEntity, world: EcoWorld) {
  const unit = world.unit
  const team = entity.data.team ?? 1
  const high = skyHigh(entity, world)
  const cruise =
    team === 1 ? unit * 2.4 : team === 2 ? high * 0.5 : team === 3 ? high * 0.58 : high * 0.66
  const speed =
    team === 1
      ? clamp(world.width * 0.2, unit * 7, unit * 14)
      : clamp(world.width * (0.24 + team * 0.03), unit * 13, unit * 32)
  const loops = team >= 4 ? 2 : team === 3 ? 1 : 0
  const radius = clamp(high * 0.2, unit * 2.4, unit * 4.6)
  const margin = world.widthOf(entity) / 2 + unit * 2

  return { cruise, high, loops, margin, radius, speed, team }
}

const loopSeconds = 1.5

function joyFly(entity: EcoEntity, world: EcoWorld, dt: number) {
  const unit = world.unit
  const plan = joyPlan(entity, world)
  const home = (entity.data.homeFacing ?? 1) >= 0 ? 1 : -1
  const leftEdge = -plan.margin
  const rightEdge = world.width + plan.margin

  if (entity.data.crash === 1 && (entity.data.leg ?? 0) < 2) {
    entity.data.crash = 2
    entity.data.leg = 2
    entity.data.legT = 0
  }

  const leg = entity.data.leg ?? 0

  entity.data.legT = (entity.data.legT ?? 0) + dt

  const t = entity.data.legT ?? 0
  let x = entity.x
  let alt = entity.lift
  let tilt = 0
  let direction = home
  let seconds = 1

  if (leg === 0) {
    // The run-up and climb, out past the edge on the home side.
    const fromX = entity.data.fromX ?? entity.x
    const toX = home > 0 ? rightEdge : leftEdge

    seconds = Math.abs(toX - fromX) / plan.speed + (plan.team === 1 ? 1.6 : 1)

    const p = clamp(t / seconds, 0, 1)
    const run = Math.pow(p, 1.7)

    x = lerp(fromX, toX, run)
    alt =
      plan.team === 1
        ? plan.cruise * Math.pow(p, 2.4) + Math.abs(Math.sin(p * 22)) * unit * 0.5 * (1 - p)
        : plan.cruise * Math.pow(run, 1.5)
    tilt = plan.team === 1 ? Math.sin(t * 9) * 5 : -12 * Math.sin(Math.PI * p)
  } else if (leg === 1) {
    // Back across the sky, looping the loop on the way if the team is strong enough.
    direction = -home

    const span = rightEdge - leftEdge
    const travel = span / plan.speed

    seconds = travel + plan.loops * loopSeconds

    // Loops happen beside the product cookie on a wide screen; on a phone there is no room
    // beside it, so the team loops once (or twice, in place) high above it instead.
    const wide = world.width >= 700
    const loopAt = (x: number) =>
      clamp((direction > 0 ? x - leftEdge : rightEdge - x) / span, 0.05, 0.95)
    const first = loopAt(
      wide ? (direction > 0 ? world.width * 0.26 : world.width * 0.74) : world.width / 2,
    )
    const second = loopAt(
      wide ? (direction > 0 ? world.width * 0.74 : world.width * 0.26) : world.width / 2,
    )
    const centers = plan.loops === 2 ? [first, second] : plan.loops === 1 ? [first] : []
    let along = t

    for (let index = 0; index < centers.length; index += 1) {
      const at = (centers[index] ?? 0.5) * travel + index * loopSeconds

      if (t > at && t <= at + loopSeconds) {
        along = (centers[index] ?? 0.5) * travel
        break
      }

      if (t > at + loopSeconds) {
        along = t - (index + 1) * loopSeconds
      }
    }

    const p = clamp(along / travel, 0, 1)
    const cruise = plan.loops && !wide ? Math.max(plan.cruise, plan.high * 0.64) : plan.cruise
    const base =
      plan.team === 1
        ? plan.cruise + Math.sin(t * 4) * unit * 0.7
        : cruise * (0.92 + 0.12 * Math.sin(Math.PI * p))

    x = direction > 0 ? lerp(leftEdge, rightEdge, p) : lerp(rightEdge, leftEdge, p)
    alt = base
    tilt = plan.team === 1 ? Math.sin(t * 7) * 7 : 0

    for (let index = 0; index < centers.length; index += 1) {
      const at = (centers[index] ?? 0.5) * travel + index * loopSeconds

      if (t > at && t <= at + loopSeconds) {
        const phi = ((t - at) / loopSeconds) * Math.PI * 2

        x += Math.sin(phi) * plan.radius * direction
        alt += plan.radius * (1 - Math.cos(phi))
        tilt = (-phi * 180) / Math.PI

        // Upside down at the top: a present falls out, if there are any aboard.
        if (phi > Math.PI && !entity.data.loopDrop && (entity.data.load ?? 0) > 0) {
          const seat = sleighPoint(entity, world, 0, unit * 2)

          entity.data.loopDrop = 1
          entity.data.load = (entity.data.load ?? 0) - 1
          world.tally(loadedTally, -1)
          world.spawn('gift-drop', {
            data: { alt: Math.max(unit * 3, world.groundY - seat.y) },
            x: clamp(seat.x, unit * 2, world.width - unit * 2),
          })
        }
      }
    }
  } else {
    // In to land, from behind, back onto the parking spot.
    const fromX = home > 0 ? leftEdge : rightEdge
    const toX = (entity.data.homeX ?? entity.x) + home * flightShift(entity, world)

    if (plan.team === 1) {
      entity.data.crash = Math.max(1, entity.data.crash ?? 0)
    }

    seconds = Math.abs(toX - fromX) / plan.speed + 1.3

    const p = clamp(t / seconds, 0, 1)
    const togo = Math.pow(1 - p, 1.6)

    x = lerp(toX, fromX, togo)
    alt = crashBounce(entity, world, plan.cruise * 0.8 * Math.pow(togo, 1.4), p)
    tilt = p > 0.95 ? 0 : 8 * Math.sin(Math.PI * p) * (plan.team === 1 ? 1.6 : 1)
  }

  entity.x = x
  entity.y = groundLine(entity, world)
  entity.lift = Math.max(0, alt)
  entity.facing = direction >= 0 ? 1 : -1
  entity.tilt = tilt
  world.setState(entity, leg === 0 ? 'takeoff' : leg === 2 ? 'landing' : 'flight')

  if (plan.team >= 2) {
    sparkleTrail(entity, world, dt, plan.team >= 4 ? 0.035 : plan.team === 3 ? 0.06 : 0.1)
  }

  if (t < seconds) {
    return
  }

  if (leg >= 2) {
    land(entity, world)
    return
  }

  entity.data.leg = leg + 1
  entity.data.legT = 0
}

const sleighArt = (load: number, full: boolean, aboard: boolean) =>
  aboard
    ? 'sleigh-ready'
    : full || load >= 9
      ? 'sleigh-load3'
      : load >= 4
        ? 'sleigh-load2'
        : load >= 1
          ? 'sleigh-load1'
          : 'sleigh'

const sleigh: EcoSpecies = {
  anchor: 'bottom',
  asset: art('sleigh'),
  init(entity, world) {
    const unit = world.unit
    const back = unit * 4.6
    const front = (slotUnits(entity, teamCap(world) - 1) + 2.9) * unit

    // It parks facing the middle of the village, with room in front for the team.
    entity.facing = entity.x < world.width / 2 ? 1 : -1
    entity.x =
      entity.facing > 0
        ? clamp(entity.x, back, Math.max(back, world.width - front))
        : clamp(entity.x, Math.min(world.width - back, front), world.width - back)
    // A lone new sleigh picks up the count where the village left it.
    entity.data.load =
      world.count(isSleigh) === 0 ? Math.min(sleighRunPresentCount, world.tally(loadedTally, 0)) : 0
    entity.data.ready = 0
    entity.data.teamSize = 0
  },
  layer: 'front',
  size: [8.2, 8.6],
  state: 'parked',
  style: (entity, world) => ({
    '--santa-reins': `${Math.round((entity.data.reins ?? 0) * world.unit)}px`,
  }),
  tags: [],
  tick(entity, world, dt) {
    tickFx(entity, dt)

    if (entity.state !== 'parked') {
      if (entity.data.joy) {
        joyFly(entity, world, dt)
      } else {
        fly(entity, world, dt)
      }
      return
    }

    entity.y = groundLine(entity, world)
    entity.lift = 0
    entity.tilt = 0

    if (expired(entity, 'muster', dt)) {
      entity.data.muster = 0.25
      muster(entity, world)

      // The run is on once the sleighs between them hold the full count.
      let total = 0
      let fullest: EcoEntity | null = null

      for (const other of world.entities) {
        if (isSleigh(other) && !other.dying) {
          total += other.data.load ?? 0

          if (!fullest || (other.data.load ?? 0) > (fullest.data.load ?? 0)) {
            fullest = other
          }
        }
      }

      entity.data.full = total >= sleighRunPresentCount && fullest === entity ? 1 : 0

      const rider = world.nearest(
        entity,
        (other) => isSanta(other) && other.targetId === entity.id && santaBusy.has(other.state),
      )

      entity.data.rider = rider ? 1 : 0
      entity.data.aboard = rider?.state === 'aboard' ? 1 : 0
    }

    const full = !!entity.data.full
    const aboard = !!entity.data.aboard
    const harnessed = entity.data.harnessed ?? 0

    world.setAsset(entity, art(sleighArt(entity.data.load ?? 0, full, aboard)))

    if (aboard && harnessed >= (full ? 2 : 1)) {
      // Santa is in, the team is hitched: a breath, a shake of the bells, and away.
      entity.data.ready = (entity.data.ready ?? 0) + dt

      const allIn = harnessed >= (entity.data.teamSize ?? 0)

      if ((entity.data.ready ?? 0) > (allIn ? 1.2 : 5)) {
        launch(entity, world, !full)
      }
      return
    }

    entity.data.ready = 0

    if (full && entity.fx === '') {
      entity.fx = 'waiting'
    } else if (!full && entity.fx === 'waiting') {
      entity.fx = ''
    }
  },
}

// ---------------------------------------------------------------------------- snowman

/** The frost beam is the best thing that ever happened to a snowman. */
function snowmanFrosted(world: EcoWorld, snowman: EcoEntity) {
  snowman.data.frosted = (snowman.data.frosted ?? 0) + 1
  snowman.data.grow = Math.min(0.42, (snowman.data.grow ?? 0) + 0.12)
  setFx(snowman, 'iced', 1.6)
  hearts(snowman)

  if (snowman.data.frosted >= 3 && !snowman.data.giant && snowman.state !== 'headless') {
    // Third time: a snow giant, with a crown of icicles.
    snowman.data.giant = 1
    snowman.data.grow = 0.95
    banner(world, snowman, 'Snow giant!', 'heal')
    world.shake(0.5)
  }

  if (snowman.state !== 'headless') {
    world.setState(snowman, 'wave')
  }
}

function snowmanHeadOff(world: EcoWorld, snowman: EcoEntity, from: EcoEntity) {
  const unit = world.unit
  const head = artPoint(snowman, world, 41, 27, [84, 104])
  const away = snowman.x >= from.x ? 1 : -1

  world.setState(snowman, 'headless')
  world.setAsset(snowman, art('snowman-headless'))
  snowman.data.lookIn = between(0.8, 1.6)
  snowman.data.wrongWay = Math.random() < 0.6 ? 1 : 0
  setFx(snowman, 'crash', 0.5)
  world.shake(0.4)

  const rolling = world.spawn('snowman-head', {
    size: snowman.size * snowman.scale * 0.5,
    vx: away * unit * between(4, 7),
    x: head.x,
    y: head.y,
  })

  if (rolling) {
    rolling.targetId = snowman.id
    snowman.targetId = rolling.id
    rolling.data.vy = -unit * 6
  }
}

const snowman: EcoSpecies = {
  anchor: 'bottom',
  asset: art('snowman'),
  init(entity) {
    entity.data.grow = 0
    entity.data.waveIn = between(1, 3)
  },
  layer: 'front',
  play: {
    // No legs: he shuffles along in little hops. Without his head, he feels his way.
    hop: { height: 0.3, rate: 2.8 },
    look: (entity) =>
      entity.state === 'headless'
        ? { asset: art('snowman-headless'), state: 'headless' }
        : { asset: art(entity.data.giant ? 'snowman-crown' : 'snowman'), state: 'idle' },
    release(entity, world) {
      if (entity.state !== 'headless') {
        world.setState(entity, 'idle')
      }
    },
    speed: 2.8,
  },
  rest(entity, world) {
    world.setAsset(entity, art('snowman'))
    world.setState(entity, 'idle')
  },
  size: [2.9, 3.3],
  state: 'idle',
  tags: ['snowman', 'snow'],
  weakTo: ['krampus'],
  tick(entity, world, dt) {
    const unit = world.unit
    const giant = !!entity.data.giant

    tickFx(entity, dt)
    meltSnowed(entity, dt)
    entity.y = groundLine(entity, world)

    // Each fresh flurry packs a little more snow on.
    const snowed = isSnowedOn(entity)

    if (snowed && !entity.data.wasSnowed && entity.state !== 'headless') {
      entity.data.grow = Math.min(giant ? 0.95 : 0.42, (entity.data.grow ?? 0) + 0.07)
      setFx(entity, 'grow', 0.6)
    }

    entity.data.wasSnowed = snowed ? 1 : 0
    entity.scale += (1 + (entity.data.grow ?? 0) - entity.scale) * Math.min(1, dt * 3)

    if (entity.state === 'headless') {
      // Stick arms out, feeling about for its head. Often sets off the wrong way first.
      world.setAsset(entity, art('snowman-headless'))

      const head = world.byId(entity.targetId)

      if (!head) {
        if (entity.t > 8) {
          // Lost for good: it packs itself a new one.
          world.setAsset(entity, art('snowman'))
          world.setState(entity, 'idle')
          setFx(entity, 'grow', 0.6)
        }
        return
      }

      if (head.state !== 'rest' || entity.t < (entity.data.lookIn ?? 1)) {
        return
      }

      const toward = head.x >= entity.x ? 1 : -1
      const wrong = entity.data.wrongWay && entity.t < (entity.data.lookIn ?? 1) + 1.4

      entity.facing = wrong ? (-toward as 1 | -1) : toward
      entity.x = clamp(
        entity.x + entity.facing * unit * 1.3 * dt,
        unit * 1.5,
        world.width - unit * 1.5,
      )

      if (Math.abs(head.x - entity.x) < unit * 0.7) {
        // Found it. Pops it back on.
        world.remove(head)
        entity.targetId = null
        world.setAsset(entity, art(giant ? 'snowman-crown' : 'snowman'))
        world.setState(entity, 'wave')
        setFx(entity, 'grow', 0.6)
      }
      return
    }

    const krampus = krampusNear(entity, world, unit * 14)

    if (krampus) {
      // Comes alive to defend the village.
      entity.facing = krampus.x >= entity.x ? 1 : -1
      world.setState(entity, 'throw')

      if (expired(entity, 'throwIn', dt)) {
        throwSnowball(entity, krampus, world, giant ? 2 : 0.5)
        entity.data.throwIn = between(1.3, 1.9)
        entity.data.threw = 0.4
      }

      // Arm up with the next snowball, arm down just after letting go.
      world.setAsset(
        entity,
        art(giant ? 'snowman-crown' : expired(entity, 'threw', dt) ? 'snowman-throw' : 'snowman'),
      )
      return
    }

    if (entity.state === 'wave') {
      world.setAsset(entity, art(giant ? 'snowman-crown' : 'snowman-wave'))

      if (entity.t > 1.7) {
        entity.data.waveIn = between(5, 8)
        world.setState(entity, 'idle')
      }
      return
    }

    world.setState(entity, 'idle')
    world.setAsset(entity, art(giant ? 'snowman-crown' : 'snowman'))

    if (expired(entity, 'waveIn', dt)) {
      const passer = world.nearest(
        entity,
        (other) =>
          (isElf(other) || isSanta(other) || isGingerbread(other) || isDragon(other)) &&
          isOnFoot(other),
        unit * 4.5,
      )

      if (passer || census(world).flying || census(world).charging) {
        entity.facing = passer && passer.x < entity.x ? -1 : 1
        world.setState(entity, 'wave')
      } else {
        entity.data.waveIn = 0.4
      }
    }
  },
}

/** The snowman's head, rolling away across the snow. */
const snowmanHead: EcoSpecies = {
  anchor: 'center',
  asset: art('snowman-head'),
  countAs: null,
  init(entity) {
    entity.facing = 1
  },
  layer: 'front',
  size: [1.4, 1.6],
  state: 'roll',
  tags: ['snow'],
  tick(entity, world, dt) {
    const unit = world.unit
    const radius = world.heightOf(entity) / 2
    const floor = world.groundY + unit * 0.4 - radius

    if (!world.byId(entity.targetId) || entity.age > 30) {
      world.remove(entity)
      return
    }

    if (entity.state === 'rest') {
      entity.y = floor
      return
    }

    entity.data.vy = (entity.data.vy ?? 0) + unit * 30 * dt
    entity.y = Math.min(floor, entity.y + (entity.data.vy ?? 0) * dt)
    entity.x = clamp(entity.x + entity.vx * dt, unit, world.width - unit)
    entity.tilt += ((entity.vx * dt) / Math.max(1, radius)) * (180 / Math.PI)

    if (entity.y >= floor) {
      entity.data.vy = -(entity.data.vy ?? 0) * 0.3
      entity.vx *= Math.pow(0.25, dt)
    }

    if (Math.abs(entity.vx) < unit * 0.3 && entity.y >= floor - 0.5) {
      entity.vx = 0
      world.setState(entity, 'rest')
    }
  },
}

// ---------------------------------------------------------------------------- gingerbread

const chasing = (cookie: EcoEntity) => (other: EcoEntity) =>
  other.state === 'chase' && other.targetId === cookie.id

/** True while the gingerbread is busy with something new (ice, a dodge, a dragon, a kid). */
function gingerbreadExtras(entity: EcoEntity, world: EcoWorld, dt: number) {
  const unit = world.unit
  const ice = iceHold(entity, world, dt, art('gingerbread-frozen'))

  if (ice === 'frozen') {
    entity.data.zBoost = 0
    return true
  }

  if (ice === 'thawed') {
    entity.targetId = null
    entity.data.tauntIn = between(0.6, 1.2)
    world.setState(entity, 'run')
  }

  // The frost beam is on its way: jump it.
  if ((entity.data.dodgeAt ?? 0) > 0 && world.time >= (entity.data.dodgeAt ?? 0)) {
    entity.data.dodgeAt = 0
    entity.data.vz = unit * 17
    entity.data.zBoost = 0
    world.setState(entity, 'jump')
  }

  if (entity.state === 'jump') {
    world.setAsset(entity, art('gingerbread-taunt'))
    entity.data.vz = (entity.data.vz ?? 0) - unit * 36 * dt
    entity.lift = Math.max(0, entity.lift + (entity.data.vz ?? 0) * dt)

    if (entity.lift <= 0 && entity.t > 0.2) {
      // Lands, and pulls a face at the dragon for good measure.
      entity.data.dodging = 0
      world.setState(entity, 'taunt')
    }
    return true
  }

  if (entity.state === 'cheer-go' || entity.state === 'cheer') {
    // Off to cheer up a sulking Krampus with the silliest dance it knows.
    const sulker = world.byId(entity.targetId)

    if (!sulker || !isSulkingKrampus(sulker) || entity.t > 10) {
      if (sulker && sulker.data.offered === entity.id) {
        sulker.data.offered = 0
      }

      entity.targetId = null
      world.setState(entity, 'run')
      return false
    }

    if (entity.state === 'cheer-go') {
      world.setAsset(entity, art('gingerbread'))
      bounce(entity, world, 0.35, 13)

      if (stride(entity, sulker.x + sulker.facing * unit * 2.4, unit * 5.4, dt) < unit * 0.5) {
        entity.facing = sulker.x >= entity.x ? 1 : -1
        world.setState(entity, 'cheer')
      }
      return true
    }

    world.setAsset(entity, art('gingerbread-taunt'))
    bounce(entity, world, 0.6, 12)

    if (entity.t > 1.8) {
      befriendKrampus(world, sulker, 'laugh')
      entity.targetId = null
      entity.data.tauntIn = between(4, 6)
      world.setState(entity, 'run')
    }
    return true
  }

  if (entity.state !== 'run') {
    return false
  }

  const sulker = world.nearest(
    entity,
    (other) => isSulkingKrampus(other) && !other.data.offered,
    unit * 18,
  )

  if (sulker) {
    sulker.data.offered = entity.id
    entity.targetId = sulker.id
    world.setState(entity, 'cheer-go')
    return true
  }

  // A dragon nearby is far too tempting to leave alone.
  if ((entity.data.tauntIn ?? 0) <= 0.05 && (entity.data.dragonIn ?? 0) <= world.time) {
    const dragon = world.nearest(
      entity,
      (other) => isDragon(other) && ['idle', 'walk', 'sleep'].includes(other.state),
      unit * 15,
    )

    if (dragon) {
      entity.data.dragonIn = world.time + between(9, 14)
      entity.data.tauntIn = between(5, 9)
      entity.facing = dragon.x >= entity.x ? 1 : -1
      dragon.data.provokedBy = entity.id
      world.setState(entity, 'taunt')
      return true
    }
  }

  // Waits up for the little one when it falls too far behind.
  const kid = world.nearest(
    entity,
    (other) => other.species === 'gingerkid' && other.targetId === entity.id,
  )

  if (kid && kid.state === 'trip' && Math.abs(kid.x - entity.x) > unit * 5) {
    world.setState(entity, 'wait')
    entity.targetId = kid.id
    return true
  }

  return false
}

const gingerbread: EcoSpecies = {
  anchor: 'bottom',
  asset: art('gingerbread'),
  init(entity, world) {
    // Every one the visitor spawns counts towards the giant (the tray shows how many).
    if (entity.user) {
      const spawned = world.tally(giantGingerbreadMilestone.tally)

      // One giant at a time: while he is about, the count waits at full.
      if (spawned >= giantGingerbreadMilestone.at && world.count(isGiant) === 0) {
        world.resetTally(giantGingerbreadMilestone.tally)
        world.spawn('giant-gingerbread', { facing: entity.facing, x: entity.x })
      }
    }

    entity.data.tauntIn = entity.data.tauntIn ?? between(2, 4)
    entity.data.hideIn = between(7, 12)

    // Now and then a little one comes along too.
    if (
      (entity.data.kid || Math.random() < 0.4) &&
      world.count((other) => other.species === 'gingerkid') < 2
    ) {
      const kid = world.spawn('gingerkid', {
        facing: entity.facing,
        x: clamp(
          entity.x - entity.facing * world.unit * 2.4,
          world.unit * 2,
          world.width - world.unit * 2,
        ),
      })

      if (kid) {
        kid.targetId = entity.id
      }
    }
  },
  layer: 'front',
  play: {
    // The very same run he does on his own.
    hop: { height: 0.35, rate: 13 / Math.PI },
    look: (entity, world, moving) =>
      moving
        ? { asset: art('gingerbread'), state: 'run' }
        : { asset: art('gingerbread-taunt'), state: 'wait' },
    release(entity, world) {
      entity.targetId = null
      world.setState(entity, 'run')
    },
    speed: 5.4,
    take(entity) {
      freeHands(entity)
      entity.data.dodgeAt = 0
      entity.data.dodging = 0
      entity.data.vz = 0
    },
  },
  rest(entity, world) {
    entity.lift = 0
    world.setState(entity, 'run')
  },
  size: [1.9, 2.2],
  state: 'run',
  tags: ['prey'],
  weakTo: ['krampus', 'frost-dragon'],
  tick(entity, world, dt) {
    const unit = world.unit

    tickFx(entity, dt)

    if (entity.state !== 'jump') {
      settle(entity, world, dt)
    }

    if (gingerbreadExtras(entity, world, dt)) {
      return
    }

    if (entity.state === 'wait') {
      const kid = world.byId(entity.targetId)

      world.setAsset(entity, art('gingerbread-taunt'))
      bounce(entity, world, 0.2, 10)

      if (!kid || kid.state !== 'trip' || entity.t > 3) {
        entity.targetId = null
        world.setState(entity, 'run')
      } else {
        entity.facing = kid.x >= entity.x ? 1 : -1
      }
      return
    }

    // Too busy showing off to notice Krampus until he is close.
    const krampus =
      entity.state === 'hide'
        ? null
        : krampusNear(entity, world, unit * (entity.state === 'taunt' ? 4 : 7))

    if (krampus) {
      // Krampus would eat him. He bolts for a Christmas tree to hide behind if there is one
      // he can reach first, and otherwise just runs.
      const tree =
        (entity.state === 'hide-go' ? world.byId(entity.targetId) : null) ??
        world.nearest(
          entity,
          (other) => isTree(other) && Math.abs(other.x - entity.x) < Math.abs(other.x - krampus.x),
          unit * 30,
        )

      entity.data.zBoost = 0

      if (entity.fx === '') {
        setFx(entity, 'alert', 0.8)
      }

      if (tree) {
        entity.targetId = tree.id
        world.setState(entity, 'hide-go')
      } else {
        world.setAsset(entity, art('gingerbread'))
        world.setState(entity, 'run')
        entity.targetId = null
        dash(entity, world, awayFrom(entity, world, krampus), unit * 7.2, dt)
        bounce(entity, world, 0.4, 14)
        return
      }
    }

    switch (entity.state) {
      case 'taunt': {
        // Stops to pull a face at whoever is chasing.
        world.setAsset(entity, art('gingerbread-taunt'))
        bounce(entity, world, 0.3, 12)

        if (entity.t > 1.3) {
          const chaser = world.nearest(entity, chasing(entity))

          entity.facing = chaser && chaser.x > entity.x ? -1 : 1
          entity.data.tauntIn = between(5, 9)
          world.setState(entity, 'run')
        }
        return
      }

      case 'hide-go': {
        const tree = world.byId(entity.targetId)

        if (!tree || entity.t > 8) {
          entity.targetId = null
          world.setState(entity, 'run')
          return
        }

        world.setAsset(entity, art('gingerbread'))
        bounce(entity, world, 0.35, 13)

        if (stride(entity, tree.x, unit * 7.6, dt) < unit * 1.6) {
          entity.data.hideFor = between(3.5, 6)
          entity.data.side = entity.x >= tree.x ? 1 : -1
          world.setState(entity, 'hide')
        }
        return
      }

      case 'hide': {
        const tree = world.byId(entity.targetId)

        if (!tree || expired(entity, 'hideFor', dt)) {
          entity.targetId = null
          entity.data.zBoost = 0
          entity.data.hideIn = between(9, 16)
          entity.data.tauntIn = between(1, 2.5)
          world.setState(entity, 'run')
          return
        }

        // He stays put for as long as Krampus is prowling about.
        if (krampusNear(entity, world, unit * 12)) {
          entity.data.hideFor = Math.max(entity.data.hideFor ?? 0, 1.5)
        }

        // Tucked in behind the branches, peeking out one side now and then.
        const side = (entity.data.side ?? 1) >= 0 ? 1 : -1
        const peek = Math.max(0, Math.sin(entity.t * 1.8))

        world.setAsset(entity, art('gingerbread-taunt'))
        entity.data.zBoost = -unit * 3
        entity.lift = 0
        entity.facing = side
        entity.x = tree.x + side * world.widthOf(tree) * (0.2 + 0.27 * peek)
        return
      }

      default: {
        // Running: nobody can catch the gingerbread man.
        world.setAsset(entity, art('gingerbread'))
        bounce(entity, world, 0.35, 13)

        const pursuer = world.nearest(entity, chasing(entity), unit * 2.4)

        if (pursuer) {
          entity.facing = pursuer.x > entity.x ? -1 : 1
        }

        dash(entity, world, entity.facing, unit * (pursuer ? 7.4 : 5.4), dt)

        if (entity.x <= unit * 1.6) {
          entity.facing = 1
        } else if (entity.x >= world.width - unit * 1.6) {
          entity.facing = -1
        }

        if (expired(entity, 'hideIn', dt)) {
          const tree = world.nearest(entity, isTree)

          entity.data.hideIn = between(9, 16)

          if (tree) {
            entity.targetId = tree.id
            world.setState(entity, 'hide-go')
            return
          }
        }

        if (expired(entity, 'tauntIn', dt)) {
          // "Can't catch me!" Any idle elf or loose reindeer nearby takes the bait.
          let recruited = 0

          entity.data.tauntIn = 1.2

          for (const other of world.entities) {
            if (recruited >= 3) {
              break
            }

            if (
              !other.dying &&
              ((isElf(other) && other.state === 'wander') || isFreeReindeer(other)) &&
              Math.abs(other.x - entity.x) < unit * 10
            ) {
              other.targetId = entity.id
              other.data.chaseFor = between(3.5, 5.5)
              world.setState(other, 'chase')
              recruited += 1
            }
          }

          if (recruited > 0) {
            world.setState(entity, 'taunt')
          }
        }
      }
    }
  },
}

// ---------------------------------------------------------------------------- gingerbread kid

/**
 * The gingerbread's little one. Same dough, shorter legs: it runs after the big one and
 * cannot keep up, trips flat on its face, gets up and carries on. It copies every taunt.
 */
const gingerkid: EcoSpecies = {
  anchor: 'bottom',
  asset: art('gingerkid'),
  countAs: null,
  init(entity) {
    entity.data.tripIn = between(4, 8)
    entity.data.growAt = between(180, 220)
  },
  layer: 'front',
  play: {
    hop: { height: 0.3, rate: 15 / Math.PI },
    look: (entity, world, moving) =>
      moving
        ? { asset: art('gingerkid'), state: 'run' }
        : { asset: art('gingerkid-stand'), state: 'stand' },
    speed: 4.6,
    take: freeHands,
  },
  rest(entity, world) {
    entity.lift = 0
    world.setAsset(entity, art('gingerkid-stand'))
    world.setState(entity, 'stand')
  },
  size: [1.3, 1.4],
  state: 'run',
  tags: ['prey', 'child'],
  tick(entity, world, dt) {
    const unit = world.unit

    tickFx(entity, dt)
    settle(entity, world, dt)
    expired(entity, 'tripIn', dt)

    if (entity.age > (entity.data.growAt ?? 200)) {
      world.spawn('gingerbread', { countAs: 'gingerbread', facing: entity.facing, x: entity.x })
      world.remove(entity)
      return
    }

    let parent = world.byId(entity.targetId)

    if (!parent || !isGingerbread(parent)) {
      parent = world.nearest(entity, isGingerbread)
      entity.targetId = parent?.id ?? null
    }

    if (entity.state === 'trip') {
      world.setAsset(entity, art('gingerkid-trip'))
      entity.lift = 0

      if (entity.t > 1.3) {
        world.setState(entity, 'run')
      }
      return
    }

    const threat = krampusNear(entity, world, unit * 6)

    if (threat) {
      world.setAsset(entity, art('gingerkid'))
      world.setState(entity, 'run')
      dash(entity, world, awayFrom(entity, world, threat), unit * 4.6, dt)
      bounce(entity, world, 0.3, 15)
      return
    }

    // Copies the big one: a taunt is a taunt.
    if (
      parent &&
      (parent.state === 'taunt' || parent.state === 'cheer' || parent.state === 'wait')
    ) {
      world.setAsset(entity, art('gingerkid-stand'))
      world.setState(entity, 'stand')
      entity.facing = parent.state === 'wait' ? (parent.x >= entity.x ? 1 : -1) : parent.facing
      bounce(entity, world, 0.25, 14)

      if (parent.state === 'wait') {
        stride(entity, parent.x, unit * 3.6, dt)
      }
      return
    }

    if (parent && parent.state === 'hide') {
      // Hides too, not very well.
      world.setAsset(entity, art('gingerkid-stand'))
      world.setState(entity, 'stand')
      stride(entity, parent.x - parent.facing * unit * 1.2, unit * 4, dt)
      entity.lift = 0
      return
    }

    world.setAsset(entity, art('gingerkid'))
    world.setState(entity, 'run')
    bounce(entity, world, 0.3, 15)

    const goal = parent ? parent.x - parent.facing * unit * 1.6 : entity.x
    const far = Math.abs(goal - entity.x)

    if (!parent) {
      dash(entity, world, entity.facing, unit * 3.6, dt)

      if (entity.x <= unit * 1.6) {
        entity.facing = 1
      } else if (entity.x >= world.width - unit * 1.6) {
        entity.facing = -1
      }
    } else if (far > unit * 0.6) {
      stride(entity, goal, unit * 4.2, dt)
    } else {
      entity.facing = parent.facing
    }

    // Little legs: down it goes.
    if ((entity.data.tripIn ?? 0) <= 0 && far > unit * 2) {
      entity.data.tripIn = between(5, 9)
      world.setState(entity, 'trip')
    }
  },
}

// ---------------------------------------------------------------------------- giant gingerbread

/**
 * The giant gingerbread: the very same gingerbread man, drawn about three times bigger, who
 * runs about and teases just like the small ones. He turns up after the visitor has spawned
 * enough gingerbread men from the tray (`giantGingerbreadMilestone`), rising out of a burst of
 * crumbs where the last one landed. After a minute he runs off home, and the count starts again.
 */
const giantSize = 6
// How much bigger than an ordinary gingerbread he is, so his hops are the same, only bigger.
const giantHop = giantSize / 2.05
const giantStaySeconds = 60

/** Keeps him (most of him) inside the scene. */
function giantBounds(entity: EcoEntity, world: EcoWorld) {
  const margin = Math.min(world.widthOf(entity) * 0.5, world.width * 0.2)

  entity.x = clamp(entity.x, margin, world.width - margin)
}

const giantGingerbread: EcoSpecies = {
  anchor: 'bottom',
  asset: art('gingerbread'),
  countAs: null,
  init(entity, world) {
    // He grows in his first frames (see 'emerge'), so a still, reduced-motion scene shows him
    // at full size.
    entity.data.stayLeft = giantStaySeconds
    entity.data.tauntIn = between(3, 5)
    puffOf(world, 'crumbs', entity.x, entity.y - world.unit * 2, 2.8)
    world.shake(1)
    banner(world, entity, 'The giant gingerbread!', 'heal')
  },
  layer: 'front',
  play: {
    hop: { height: 0.35 * giantHop, rate: 13 / Math.PI },
    keep: giantBounds,
    look: (entity, world, moving) =>
      moving
        ? { asset: art('gingerbread'), state: 'run' }
        : { asset: art('gingerbread-taunt'), state: 'taunt' },
    ready: (entity) => entity.state !== 'emerge',
    release: (entity, world) => world.setState(entity, 'run'),
    speed: 9,
  },
  rest(entity) {
    entity.lift = 0
    entity.scale = 1
  },
  size: [giantSize, giantSize],
  state: 'emerge',
  tags: ['grown-up'],
  tick(entity, world, dt) {
    const unit = world.unit
    const hop = (height: number, rate: number) => bounce(entity, world, height * giantHop, rate)

    tickFx(entity, dt)
    // A giant stands in front of everybody.
    entity.data.zBoost = unit * 4

    if (entity.state === 'emerge') {
      // Rises like dough, a little too far, then settles.
      world.setAsset(entity, art('gingerbread-taunt'))
      entity.y = groundLine(entity, world)
      entity.scale =
        entity.t < 1.2
          ? 0.4 + 0.72 * (entity.t / 1.2)
          : 1.12 - 0.12 * Math.min(1, (entity.t - 1.2) / 0.3)
      entity.x += entity.facing * unit * 2.4 * dt
      hop(0.3, 12)

      if (entity.t > 1.5) {
        entity.scale = 1
        world.setState(entity, 'run')
      }
      return
    }

    settle(entity, world, dt)

    switch (entity.state) {
      case 'taunt': {
        // "Can't catch me!", just like the little ones.
        world.setAsset(entity, art('gingerbread-taunt'))
        hop(0.3, 12)

        if (entity.t > 1.3) {
          entity.data.tauntIn = between(5, 9)
          world.setState(entity, 'run')
        }
        return
      }

      case 'leave': {
        // Off home. Runs out of the scene and is gone.
        world.setAsset(entity, art('gingerbread'))
        hop(0.35, 13)
        entity.x += entity.facing * unit * 9 * dt

        if (entity.x < -world.widthOf(entity) || entity.x > world.width + world.widthOf(entity)) {
          world.remove(entity)
        }
        return
      }

      default: {
        // Running, just like the little ones: nobody can catch him either.
        world.setAsset(entity, art('gingerbread'))
        hop(0.35, 13)
        dash(entity, world, entity.facing, unit * 9, dt)
        giantBounds(entity, world)

        if (entity.x <= world.widthOf(entity) * 0.55) {
          entity.facing = 1
        } else if (entity.x >= world.width - world.widthOf(entity) * 0.55) {
          entity.facing = -1
        }

        if (expired(entity, 'stayLeft', dt)) {
          // Had his fun: off home, out the nearest side.
          entity.facing = entity.x < world.width / 2 ? -1 : 1
          world.setState(entity, 'leave')
          return
        }

        if (expired(entity, 'tauntIn', dt)) {
          world.setState(entity, 'taunt')
        }
      }
    }
  },
}

// ---------------------------------------------------------------------------- Krampus

function krampusTarget(entity: EcoEntity, world: EcoWorld) {
  const unit = world.unit
  const far = Math.max(world.width, unit * 40)
  // A gingerbread frozen in ice looks very like a lolly.
  const lolly = world.nearest(
    entity,
    (other) => isGingerbread(other) && other.state === 'frozen' && (other.data.frozen ?? 0) > 2,
    far,
  )

  if (lolly) {
    return lolly
  }

  // A snowman close enough to be pelting him gets knocked about first.
  const pest = world.nearest(
    entity,
    (other) =>
      isSnowman(other) &&
      other.state !== 'headless' &&
      !other.data.giant &&
      other.state === 'throw',
    unit * 7,
  )

  if (pest) {
    return pest
  }

  // An elf with its back turned, lost in its work: into the sack.
  if (!entity.data.elves && (entity.data.wantsElf ?? 0) > 0) {
    const victim = world.nearest(
      entity,
      (other) => isElf(other) && absorbedStates.has(other.state),
      far,
    )

    if (victim) {
      return victim
    }
  }

  if ((entity.data.loot ?? 0) < lootCap) {
    const gift = world.nearest(
      entity,
      (other) => isLoosePresent(other) || isStackedPresent(other),
      far,
    )

    if (gift) {
      return gift
    }

    const loaded = world.nearest(
      entity,
      (other) => isParkedSleigh(other) && (other.data.load ?? 0) > 0 && !other.data.full,
      far,
    )

    if (loaded) {
      return loaded
    }
  }

  return (
    world.nearest(
      entity,
      (other) => isSnowman(other) && other.state !== 'headless' && !other.data.giant,
      unit * 24,
    ) ?? world.nearest(entity, (other) => isElf(other) || isFreeReindeer(other), far)
  )
}

function scare(entity: EcoEntity, world: EcoWorld, radius: number) {
  for (const other of world.entities) {
    if (
      (isElf(other) || isReindeer(other)) &&
      isOnFoot(other) &&
      Math.abs(other.x - entity.x) < radius
    ) {
      other.data.spooked = world.time + 1.2
    }
  }
}

function krampusPose(entity: EcoEntity, world: EcoWorld, pose: 'boo' | 'grab') {
  world.setAsset(entity, art(`krampus-${pose}`))
  world.setState(entity, pose)
}

/** A kindness reaches him: a present, or a gingerbread that makes him laugh. */
function befriendKrampus(world: EcoWorld, krampus: EcoEntity, how: 'gift' | 'laugh') {
  if (krampus.state !== 'sulk') {
    return
  }

  krampus.data.offered = 0
  krampus.data.kind = 1
  krampus.hp = krampus.maxHp
  krampus.data.giveIn = between(3, 5)
  krampus.data.leaveAt = world.time + between(55, 70)
  world.setState(krampus, how === 'laugh' ? 'laugh' : 'touched')
  world.setAsset(krampus, art(how === 'laugh' ? 'krampus-laugh' : 'krampus-kind'))
  hearts(krampus)
}

const krampusSneakArt = (entity: EcoEntity) =>
  art(
    (entity.data.elves ?? 0) > 0
      ? 'krampus-sneak-elf'
      : (entity.data.loot ?? 0) >= 3
        ? 'krampus-sneak-full'
        : 'krampus-sneak',
  )

const krampus: EcoSpecies = {
  anchor: 'bottom',
  asset: art('krampus'),
  hp: 14,
  init(entity, world) {
    const fromLeft = entity.x < world.width / 2

    // He sneaks in from the nearer edge of the village.
    entity.data.homeX = entity.x
    entity.x = fromLeft ? -world.unit * 3 : world.width + world.unit * 3
    entity.facing = fromLeft ? 1 : -1
    entity.data.loot = 0
    entity.data.elves = 0
    entity.data.think = 0
    entity.data.booIn = 2
    entity.data.bored = 0
    entity.data.wantsElf = Math.random() < 0.55 ? 1 : 0
  },
  layer: 'front',
  play: {
    look(entity, world, moving) {
      if (entity.data.kind) {
        return { asset: art(moving ? 'krampus-kind-walk' : 'krampus-kind'), state: 'reformed' }
      }

      // His creeping picture walks by itself, so he stands still in his upright one.
      return { asset: moving ? krampusSneakArt(entity) : art('krampus'), state: 'sneak' }
    },
    release(entity, world) {
      entity.targetId = null
      entity.data.bored = 0
      entity.data.leaveAt = Math.max(entity.data.leaveAt ?? 0, world.time + 20)
      world.setState(entity, entity.data.kind ? 'reformed' : 'sneak')
    },
    speed: 3.6,
    take(entity) {
      freeHands(entity)
      entity.targetId = null
    },
  },
  rest(entity) {
    entity.x = entity.data.homeX ?? entity.x
  },
  size: [4.8, 5.2],
  state: 'sneak',
  strongVs: ['elf', 'reindeer', 'gingerbread', 'snowman'],
  tags: ['predator'],
  weakTo: ['santa', 'frost-dragon'],
  tick(entity, world, dt) {
    const unit = world.unit
    const loot = entity.data.loot ?? 0
    const sneakArt = krampusSneakArt(entity)

    tickFx(entity, dt)
    entity.y = groundLine(entity, world)

    const ice = iceHold(entity, world, dt, art(entity.data.kind ? 'krampus-kind' : 'krampus-boo'))

    if (ice === 'frozen') {
      return
    }

    if (ice === 'thawed') {
      entity.targetId = null

      if (entity.data.kind) {
        world.setState(entity, 'reformed')
      } else {
        // Shivering and sorry for himself.
        lootSpill(world, entity)
        world.setState(entity, 'sulk')
      }
    }

    if (entity.state === 'beaten' || entity.state === 'leave' || entity.state === 'farewell') {
      // Off the nearest edge: at a run if beaten, at a smug creep with a full sack, at a
      // cheerful stroll once he has made his peace with the village.
      const direction = entity.x < world.width / 2 ? -1 : 1
      const beaten = entity.state === 'beaten'
      const kind = entity.state === 'farewell'

      entity.facing = direction
      entity.x +=
        direction *
        unit *
        (beaten ? 8.5 : kind ? 2.4 : (entity.data.elves ?? 0) > 0 ? 2.6 : 2.8) *
        dt
      world.setAsset(
        entity,
        beaten ? art('krampus-flee') : kind ? art('krampus-kind-walk') : sneakArt,
      )

      if (beaten) {
        bounce(entity, world, 0.5, 12)
      }

      if (entity.x < -unit * 4 || entity.x > world.width + unit * 4) {
        world.remove(entity)
      }
      return
    }

    entity.lift = Math.max(0, entity.lift - unit * 9 * dt)
    knockback(entity, world, dt)

    switch (entity.state) {
      case 'tumble': {
        // Bowled over, sack spilling.
        world.setAsset(entity, art('krampus-flee'))
        entity.tilt = Math.sin(entity.t * 20) * 12 * (1 - entity.t / 0.8)

        if (entity.t > 0.8) {
          entity.tilt = 0
          entity.data.offered = 0
          world.setState(entity, 'sulk')
        }
        return
      }

      case 'sulk': {
        // Sat in the snow, arms folded, lip out. If nobody is kind to him, he slinks off.
        world.setAsset(entity, art('krampus-sulk'))

        if (entity.t > (entity.data.offered ? 22 : 14)) {
          entity.data.offered = 0
          world.setState(entity, 'beaten')
        }
        return
      }

      case 'touched':
      case 'laugh': {
        if (entity.t > (entity.state === 'laugh' ? 2.2 : 1.6)) {
          banner(world, entity, 'Merry Christmas!', 'heal')
          world.setState(entity, 'reformed')
        }
        return
      }

      case 'reformed': {
        // A changed Krampus: he hands presents out of his sack and hugs the elves.
        expired(entity, 'giveIn', dt)
        expired(entity, 'hugIn', dt)

        if (world.time > (entity.data.leaveAt ?? Number.POSITIVE_INFINITY)) {
          banner(world, entity, 'Bye!', 'heal')
          world.setState(entity, 'farewell')
          return
        }

        const pal = world.nearest(entity, (other) => isElf(other) && isOnFoot(other), unit * 1.8)

        if (pal && (entity.data.hugIn ?? 0) <= 0) {
          entity.data.hugIn = between(6, 10)
          hearts(pal)
          hearts(entity)
        }

        if ((entity.data.giveIn ?? 0) <= 0) {
          entity.data.giveIn = between(7, 11)

          if (world.canBreed() && presentCount(world) < presentCap) {
            const toward = world.nearest(entity, isElf)
            const direction = toward ? (toward.x >= entity.x ? 1 : -1) : entity.facing

            entity.facing = direction
            world.spawn('present', {
              data: { lift0: unit * 3, vz: unit * 9 },
              state: 'tossed',
              vx: direction * unit * between(3, 5),
              x: clamp(entity.x + direction * unit * 1.5, unit * 2, world.width - unit * 2),
            })
            world.setAsset(entity, art('krampus-kind'))
            entity.data.pause = 1
            return
          }
        }

        world.setAsset(
          entity,
          art(roam(entity, world, dt, unit * 1.6, 10) ? 'krampus-kind-walk' : 'krampus-kind'),
        )
        return
      }

      case 'stuck': {
        // Licked the ice lolly. Tongue frozen fast to it.
        const lolly = world.byId(entity.targetId)

        world.setAsset(entity, art('krampus-stuck'))

        if (!lolly || !isFrozen(lolly)) {
          // The ice lets go and so does he: over backwards in the snow.
          entity.targetId = null
          banner(world, entity, 'Thwip!')
          lootSpill(world, entity)
          world.setState(entity, 'tumble')
        }
        return
      }

      case 'grab':
      case 'boo': {
        // A pose is held for a moment.
        if (entity.t > 0.85) {
          world.setState(entity, (entity.data.elves ?? 0) > 0 ? 'leave' : 'sneak')
        }
        return
      }

      default:
        break
    }

    expired(entity, 'booIn', dt)

    // Santa is the one person he will not go near.
    const boss = world.nearest(entity, (other) => isSanta(other) && isOnFoot(other), unit * 7)

    if (boss) {
      world.setAsset(entity, sneakArt)
      world.setState(entity, 'sneak')
      dash(entity, world, entity.x >= boss.x ? 1 : -1, unit * 3.4, dt)
      return
    }

    // A dragon winding up a beam at him: run.
    const charging = census(world).charging

    if (charging && charging.targetId === entity.id) {
      world.setAsset(entity, art('krampus-flee'))
      world.setState(entity, 'sneak')
      dash(entity, world, awayFrom(entity, world, charging), unit * 6, dt)
      bounce(entity, world, 0.4, 12)
      return
    }

    if (loot >= lootCap || (entity.data.bored ?? 0) > 40) {
      // Sack full, or nothing left to spoil: slink away.
      world.setState(entity, 'leave')
      return
    }

    let target = world.byId(entity.targetId)

    if (!target || expired(entity, 'think', dt)) {
      target = krampusTarget(entity, world)
      entity.targetId = target?.id ?? null
      entity.data.think = 0.6
    }

    const huntingElf = !!target && isElf(target)

    // Boo! Anyone close gets a fright (unless he is creeping up on someone).
    if (
      !huntingElf &&
      (entity.data.booIn ?? 0) <= 0 &&
      world.nearest(entity, (other) => isElf(other) || isFreeReindeer(other), unit * 4.5)
    ) {
      entity.data.booIn = between(4.5, 7)
      scare(entity, world, unit * 9)
      krampusPose(entity, world, 'boo')
      return
    }

    const cookie = world.nearest(
      entity,
      (other) =>
        isGingerbread(other) &&
        other.state !== 'hide' &&
        other.state !== 'frozen' &&
        // Even Krampus will not eat a gingerbread in front of its little one.
        !world.nearest(
          other,
          (kid) => kid.species === 'gingerkid' && kid.targetId === other.id,
          unit * 6,
        ),
      unit * 11,
    )

    if (cookie && (!target || !(isGingerbread(target) && target.state === 'frozen'))) {
      target = cookie
    }

    world.setAsset(entity, sneakArt)
    world.setState(entity, 'sneak')

    if (!target) {
      entity.data.bored = (entity.data.bored ?? 0) + dt
      roam(entity, world, dt, unit * 1.8, 10)
      return
    }

    const isLolly = isGingerbread(target) && target.state === 'frozen'
    const lickX =
      target.x -
      (target.x >= entity.x ? 1 : -1) *
        (world.widthOf(entity) * 0.42 + world.widthOf(target) * 0.62)
    const goalX = isSleigh(target)
      ? target.x - target.facing * unit * 2.6
      : isLolly
        ? lickX
        : target.x
    const speed =
      target === cookie ? 7.8 : huntingElf && Math.abs(target.x - entity.x) < unit * 6 ? 4.4 : 2.8
    const gap = stride(entity, goalX, unit * speed, dt)

    if (target === cookie) {
      if (gap < unit * 1.3) {
        // Gobbles the gingerbread man.
        const middle = middleOf(cookie, world)

        puffOf(world, 'crumbs', middle.x, middle.y, 1.6)
        banner(world, entity, 'Crunch!')
        world.kill(cookie)
        world.heal(entity, 1)
        krampusPose(entity, world, 'grab')
      }
      return
    }

    if (isLolly) {
      if (gap < unit * 0.3) {
        // A big lick.
        entity.facing = target.x >= entity.x ? 1 : -1
        target.data.frozen = Math.max(target.data.frozen ?? 0, 7)
        world.setState(entity, 'stuck')
        world.setAsset(entity, art('krampus-stuck'))
        banner(world, entity, 'Stuck!')
      }
      return
    }

    if (huntingElf) {
      if (!absorbedStates.has(target.state)) {
        entity.targetId = null
      } else if (gap < unit * 1.4) {
        // Into the sack.
        target.targetId = entity.id
        target.data.holding = 0
        target.data.zBoost = 0
        target.lift = 0
        world.setState(target, 'sacked')
        entity.data.elves = 1
        entity.data.wantsElf = 0
        entity.targetId = null
        banner(world, entity, 'Gotcha!')
        krampusPose(entity, world, 'grab')
      }
      return
    }

    if (isPresent(target)) {
      if (target.state !== 'idle' && target.state !== 'stacked') {
        entity.targetId = null
      } else if (gap < unit * 1.3) {
        // Into the sack it goes.
        world.kill(target)
        entity.data.loot = loot + 1
        entity.data.bored = 0
        entity.targetId = null
        krampusPose(entity, world, 'grab')
      }
      return
    }

    if (isSleigh(target)) {
      if (target.state !== 'parked' || (target.data.load ?? 0) <= 0 || target.data.full) {
        entity.targetId = null
      } else if (gap < unit * 0.8) {
        // Helps himself from the back of the sleigh.
        target.data.load = (target.data.load ?? 0) - 1
        world.tally(loadedTally, -1)
        entity.data.loot = loot + 1
        entity.data.bored = 0
        entity.targetId = null
        krampusPose(entity, world, 'grab')
      }
      return
    }

    if (isSnowman(target)) {
      if (target.state === 'headless' || target.data.giant) {
        entity.targetId = null
      } else if (gap < unit * 2) {
        // Knocks the snowman's head clean off.
        snowmanHeadOff(world, target, entity)
        entity.targetId = null
        krampusPose(entity, world, 'boo')
      }
      return
    }

    // Just prowling after someone to frighten.
    entity.data.bored = (entity.data.bored ?? 0) + dt
  },
}

// ---------------------------------------------------------------------------- frost dragon

const dragonArt = (pose: string) => art(`frost-dragon${pose ? `-${pose}` : ''}`)
// Where the frost comes out, in the dragon's own picture.
const mouthCharge = [166, 62] as const
const mouthFire = [163, 83] as const
const mouthSneeze = [160, 46] as const
const dragonCap = 3

const isTiny = (other: EcoEntity) =>
  other.species === 'calf' || other.species === 'gingerkid' || other.species === 'hatchling'

/** Things the beam can freeze (or delight). */
function beamCatches(other: EcoEntity) {
  if (other.dying || isTiny(other)) {
    return false
  }

  if (isElf(other) || isGingerbread(other) || isSanta(other) || isReindeer(other)) {
    return isOnFoot(other) && !isFrozen(other)
  }

  return (
    (other.species === 'krampus' && !isFrozen(other) && other.state !== 'beaten') ||
    isSnowman(other) ||
    isTree(other) ||
    isFlyingSleigh(other)
  )
}

/** What the frost beam does to whatever it touches. */
function frostBeamHit(world: EcoWorld, beam: EcoEntity, victim: EcoEntity) {
  const power = beam.data.power ?? 1

  victim.data.beamHit = beam.id

  if (isSnowman(victim)) {
    snowmanFrosted(world, victim)
    return
  }

  if (isTree(victim)) {
    victim.data.snow = 1
    victim.data.white = 1
    setFx(victim, 'trim', 0.5)
    return
  }

  if (isFlyingSleigh(victim)) {
    // Frosted out of the sky: the team comes down in a hurry.
    if (!victim.data.crash) {
      victim.data.crash = 1
      banner(world, victim, 'Whoa!')
    }
    return
  }

  if (isGingerbread(victim) && victim.data.dodging === beam.id) {
    return
  }

  beam.data.caught = (beam.data.caught ?? 0) + 1
  freeze(world, victim, between(9, 12) * (0.6 + 0.4 * power))

  if (victim.species === 'krampus') {
    victim.targetId = null
  }
}

function aimAt(dragon: EcoEntity, world: EcoWorld, target: EcoEntity | null) {
  if (!target) {
    return -30
  }

  const mouth = artPoint(dragon, world, mouthFire[0], mouthFire[1], dragonBox)
  const middle = middleOf(target, world)
  const angle =
    (Math.atan2(middle.y - mouth.y, Math.max(world.unit, Math.abs(middle.x - mouth.x))) * 180) /
    Math.PI

  return clamp(angle, -40, 24)
}

function fireBeam(
  dragon: EcoEntity,
  world: EcoWorld,
  power: number,
  angle: number,
  mouth: readonly [number, number],
) {
  const unit = world.unit
  const from = artPoint(dragon, world, mouth[0], mouth[1], dragonBox)
  const radians = (angle * Math.PI) / 180
  const toEdge = dragon.facing > 0 ? world.width - from.x : from.x
  const reach = Math.min(
    toEdge / Math.max(0.2, Math.cos(radians)) + unit * 3,
    angle < -5
      ? (from.y - world.skyTop) / Math.max(0.15, -Math.sin(radians))
      : Number.POSITIVE_INFINITY,
    angle > 5
      ? (world.groundY + unit - from.y) / Math.max(0.15, Math.sin(radians))
      : Number.POSITIVE_INFINITY,
  )
  const beam = world.spawn('frost-beam', {
    data: {
      power,
      reach: Math.max(unit * 4, reach * (power < 0.4 ? 0.35 : 1)),
      width: unit * (0.7 + 0.7 * power),
    },
    facing: dragon.facing,
    size: 1.4 + power,
    x: from.x,
    y: from.y,
  })

  if (beam) {
    beam.tilt = angle
    beam.targetId = dragon.id
  }

  world.shake(0.4 + 0.6 * power)

  // The blast shakes snow loose from the roofs and branches along its path.
  const puffs = Math.round(3 + 5 * power)

  for (let index = 0; index < puffs; index += 1) {
    const along = between(0.15, 1) * Math.min(reach, world.width)

    puffOf(
      world,
      'snow-puff',
      clamp(from.x + dragon.facing * along, unit, world.width - unit),
      world.groundY - unit * between(5, 10),
      between(1.4, 2.4),
    )
  }

  // ...and scars the snow with frost if it runs low.
  if (from.y + Math.sin(radians) * reach > world.groundY - unit * 5) {
    for (
      let along = unit * 3;
      along < Math.min(reach, world.width);
      along += unit * between(4, 6)
    ) {
      const x = from.x + dragon.facing * along

      if (
        x > unit &&
        x < world.width - unit &&
        world.entities.length < 185 &&
        world.count((other) => other.species === 'frost-patch') < 12
      ) {
        world.spawn('frost-patch', { size: between(3.4, 5), x })
      }
    }
  }

  return beam
}

/** The scene notices a dragon winding up: everyone in front of it reacts. */
function dragonAlarm(dragon: EcoEntity, world: EcoWorld) {
  const unit = world.unit

  for (const other of world.entities) {
    if (other.dying || Math.abs(other.x - dragon.x) > unit * 18) {
      continue
    }

    const ahead = (other.x - dragon.x) * dragon.facing > -unit

    if (isElf(other) && isOnFoot(other) && ahead) {
      other.data.fright = world.time + 2.6
      other.data.frightOf = dragon.id

      if (other.fx === '') {
        setFx(other, 'alert', 0.9)
      }
    } else if (isReindeer(other) && isFreeReindeer(other)) {
      other.data.spooked = world.time + 1.4
      other.data.runDir = awayFrom(other, world, dragon)
    }
  }
}

function orbFor(dragon: EcoEntity, world: EcoWorld) {
  if (world.byId(dragon.data.orbId ?? 0)) {
    return
  }

  const orb = world.spawn('frost-orb', { x: dragon.x, y: dragon.y })

  if (orb) {
    orb.targetId = dragon.id
    dragon.data.orbId = orb.id
  }
}

/** Loose snow drawn in toward the dragon's mouth while it breathes in. */
function pullMotes(dragon: EcoEntity, world: EcoWorld, dt: number) {
  if (
    !expired(dragon, 'moteIn', dt) ||
    world.count((other) => other.species === 'frost-mote') > 14
  ) {
    return
  }

  dragon.data.moteIn = 0.09

  const mouth = artPoint(dragon, world, mouthCharge[0], mouthCharge[1], dragonBox)
  const angle = between(-Math.PI * 0.9, Math.PI * 0.4)
  const distance = world.unit * between(3.5, 6.5)
  const mote = world.spawn('frost-mote', {
    size: between(0.5, 0.9),
    x: mouth.x + Math.cos(angle) * distance * dragon.facing,
    y: mouth.y + Math.sin(angle) * distance,
  })

  if (mote) {
    mote.targetId = dragon.id
    world.setState(mote, 'pull')
  }
}

function dragonEgg(dragon: EcoEntity, world: EcoWorld) {
  const family = world.count(
    (other) => isDragon(other) || other.species === 'hatchling' || other.species === 'dragon-egg',
  )

  if ((dragon.data.laid ?? 0) >= 1 || family >= dragonCap || !world.canBreed()) {
    return
  }

  dragon.data.laid = 1
  world.spawn('dragon-egg', {
    x: clamp(
      dragon.x - dragon.facing * world.widthOf(dragon) * 0.38,
      world.unit * 2,
      world.width - world.unit * 2,
    ),
  })
}

/** The wind-up, release and after of a frost beam, shared by the dragon and its rider. */
function dragonPoseFor(dragon: EcoEntity, phase: 'charge' | 'fire' | 'hold' | 'pant') {
  return dragonArt(phase === 'hold' ? 'charge' : phase)
}

const dragonControls: EcoControls = {
  abilities: [
    {
      active: 0.9,
      archetype: 'Beam',
      charge: { max: 2.2, min: 0.7 },
      cooldown: 0,
      description:
        'Hold to breathe in frost; let go to fire. The longer you hold, the bigger the beam.',
      icon: 'frost',
      key: 'q',
      name: 'Frost beam',
      recovery: 1.3,
      run(entity, world) {
        const power = 0.35 + 0.65 * (entity.data.controlCharge ?? 0)
        const target = world.nearest(
          entity,
          (other) =>
            beamCatches(other) &&
            (other.x - entity.x) * entity.facing > 0 &&
            Math.abs(other.x - entity.x) < world.unit * 30,
        )

        fireBeam(entity, world, power, target ? aimAt(entity, world, target) : 0, mouthFire)
        entity.data.recoil = 0.45
        entity.data.orbPower = 0
      },
      telegraph: { range: 26, shape: 'line', width: 1.6 },
      tick(entity, world, _context, dt) {
        // Recoil: the beam shoves the dragon back on its heels.
        if ((entity.data.recoil ?? 0) > 0) {
          entity.data.recoil = (entity.data.recoil ?? 0) - dt
          entity.x = clamp(
            entity.x - entity.facing * world.unit * 6 * (entity.data.recoil ?? 0) * dt,
            world.unit * 2,
            world.width - world.unit * 2,
          )
        }
      },
    },
    {
      active: 0.5,
      archetype: 'Roar',
      cooldown: 0,
      description: 'A great frosty roar. Krampus runs; everyone else jumps out of their skin.',
      key: 'w',
      name: 'Roar',
      recovery: 0.4,
      run(entity, world) {
        world.shake(0.7)
        banner(world, entity, 'ROAR!')

        for (const other of world.entities) {
          if (Math.abs(other.x - entity.x) > world.unit * 12 || other === entity) {
            continue
          }

          if (isElf(other) && isOnFoot(other)) {
            other.data.fright = world.time + 1.6
            other.data.frightOf = entity.id
          } else if (isReindeer(other) && isFreeReindeer(other)) {
            other.data.spooked = world.time + 1.4
            other.data.runDir = awayFrom(other, world, entity)
          } else if (isKrampus(other)) {
            other.targetId = null
            world.setState(other, 'leave')
          }
        }
      },
      windup: 0.25,
    },
  ],
  idleState: 'idle',
  move: 'ground',
  moveState: 'walk',
  pose(entity, world, moving) {
    const cast = entity.controlCast

    if (cast?.key === 'q') {
      if (cast.phase === 'windup') {
        if (!entity.data.alarmed) {
          entity.data.alarmed = 1
          dragonAlarm(entity, world)
        }

        entity.data.orbPower = entity.data.controlCastProgress ?? 0
        orbFor(entity, world)
        pullMotes(entity, world, 1 / 60)

        return { asset: dragonPoseFor(entity, 'charge'), state: 'charge' }
      }

      entity.data.alarmed = 0
      entity.data.orbPower = 0

      return cast.phase === 'active'
        ? { asset: dragonPoseFor(entity, 'fire'), state: 'fire' }
        : { asset: dragonPoseFor(entity, 'pant'), state: 'pant' }
    }

    if (cast?.key === 'w') {
      return { asset: dragonArt('fire'), state: 'roar' }
    }

    entity.data.orbPower = 0

    return moving
      ? { asset: dragonArt('walk'), state: 'walk' }
      : { asset: dragonArt(''), state: 'idle' }
  },
  speed: 4,
}

function dragonCalm(entity: EcoEntity, world: EcoWorld) {
  entity.data.calm = 0
  entity.data.orbPower = 0
  entity.data.fireIn = between(16, 24)
  world.setState(entity, 'munch')
  hearts(entity)
}

const frostDragon: EcoSpecies = {
  anchor: 'bottom',
  asset: dragonArt('fly'),
  controls: dragonControls,
  init(entity, world) {
    entity.data.fireIn = between(5, 8)
    entity.data.napIn = between(28, 38)
    entity.data.homeX = entity.x

    // It flies in from above and lands with a thump.
    if (entity.state === 'arrive') {
      entity.lift = Math.max(world.unit * 6, world.groundY - world.skyTop - world.unit * 4)
      entity.x = clamp(
        entity.x - entity.facing * world.unit * 10,
        -world.unit * 4,
        world.width + world.unit * 4,
      )
    }
  },
  layer: 'front',
  rest(entity, world) {
    entity.lift = 0
    entity.x = entity.data.homeX ?? entity.x
    world.setAsset(entity, dragonArt(''))
    world.setState(entity, 'idle')
  },
  size: [7.4, 8],
  state: 'arrive',
  strongVs: ['krampus', 'gingerbread', 'elf', 'reindeer'],
  tags: ['predator'],
  weakTo: ['santa'],
  tick(entity, world, dt) {
    const unit = world.unit

    tickFx(entity, dt)
    meltSnowed(entity, dt)
    expired(entity, 'fireIn', dt)
    expired(entity, 'sneezeIn', dt)
    expired(entity, 'napIn', dt)
    entity.y = groundLine(entity, world)

    if (entity.data.calm && !['munch', 'sleep', 'arrive'].includes(entity.state)) {
      dragonCalm(entity, world)
    }

    switch (entity.state) {
      case 'arrive': {
        world.setAsset(entity, dragonArt('fly'))

        const home = entity.data.homeX ?? entity.x

        entity.x += (home - entity.x) * Math.min(1, dt * 1.6)
        entity.lift = Math.max(0, entity.lift - unit * 9 * dt)
        entity.tilt = 8

        if (entity.lift <= 0) {
          entity.tilt = 0
          world.shake(0.6)
          puffOf(world, 'snow-puff', entity.x - unit * 2, entity.y - unit * 0.6, 2.2)
          puffOf(world, 'snow-puff', entity.x + unit * 2, entity.y - unit * 0.6, 2.2)
          world.setState(entity, 'land')
        }
        return
      }

      case 'land': {
        world.setAsset(entity, dragonArt(''))

        if (entity.t > 0.5) {
          world.setState(entity, 'idle')
        }
        return
      }

      case 'munch': {
        // Santa's cookie: crunched, savoured, and off to sleep.
        world.setAsset(entity, dragonArt('smug'))

        if (entity.t > 1.8) {
          dragonEgg(entity, world)
          world.setState(entity, 'sleep')
          entity.data.sleepFor = between(16, 22)
        }
        return
      }

      case 'sleep': {
        world.setAsset(entity, dragonArt('sleep'))

        const waker =
          world.byId(entity.data.provokedBy ?? 0) ?? world.nearest(entity, isKrampus, unit * 4)

        if (waker) {
          // Woken up: grumpy, and it knows exactly who did it.
          entity.data.provokedBy = 0
          entity.targetId = waker.id
          setFx(entity, 'alert', 0.9)
          world.setState(entity, 'grumpy')
          return
        }

        if (entity.t > (entity.data.sleepFor ?? 18)) {
          entity.data.napIn = between(45, 70)
          world.setState(entity, 'idle')
        }
        return
      }

      case 'grumpy': {
        world.setAsset(entity, dragonArt(''))

        if (entity.t > 0.6) {
          world.setState(entity, 'charge')
        }
        return
      }

      case 'charge': {
        // Wind-up: feet planted, throat and horns glowing, snow drawn in, breath held.
        const target = world.byId(entity.targetId)

        if (target) {
          entity.facing = target.x >= entity.x ? 1 : -1
        }

        if (entity.t < dt * 1.5) {
          dragonAlarm(entity, world)
        }

        world.setAsset(entity, dragonPoseFor(entity, 'charge'))
        entity.data.orbPower = clamp(entity.t / 1.8, 0, 1)
        orbFor(entity, world)
        pullMotes(entity, world, dt)

        if (entity.t > 1.8) {
          // The gingerbread sees it coming and (usually) jumps it.
          if (target && isGingerbread(target) && Math.random() < 0.7) {
            target.data.dodgeAt = world.time + 0.3
            target.data.dodging = -1
          }

          world.setState(entity, 'hold')
        }
        return
      }

      case 'hold': {
        // The held beat: everything goes quiet.
        world.setAsset(entity, dragonPoseFor(entity, 'hold'))
        entity.data.orbPower = 1

        if (entity.t > 0.4) {
          const target = world.byId(entity.targetId)
          const beam = fireBeam(entity, world, 1, aimAt(entity, world, target), mouthFire)

          if (beam && target && isGingerbread(target) && target.data.dodging === -1) {
            target.data.dodging = beam.id
          }

          entity.data.orbPower = 0
          entity.data.recoil = 0.45
          world.setState(entity, 'fire')
        }
        return
      }

      case 'fire': {
        world.setAsset(entity, dragonPoseFor(entity, 'fire'))

        if ((entity.data.recoil ?? 0) > 0) {
          entity.data.recoil = (entity.data.recoil ?? 0) - dt
          entity.x = clamp(
            entity.x - entity.facing * unit * 6 * (entity.data.recoil ?? 0) * dt,
            unit * 2,
            world.width - unit * 2,
          )
        }

        if (entity.t > 0.95) {
          world.setState(entity, 'pant')
        }
        return
      }

      case 'pant': {
        // Winded: it needs a moment before it can do that again.
        world.setAsset(entity, dragonPoseFor(entity, 'pant'))

        if (entity.t > 1.6) {
          world.setState(entity, 'smug')
        }
        return
      }

      case 'smug': {
        world.setAsset(entity, dragonArt('smug'))

        if (entity.t > 1.5) {
          entity.targetId = null
          entity.data.fireIn = between(14, 22)
          world.setState(entity, 'idle')
        }
        return
      }

      case 'sneeze': {
        // Ah... ah...
        world.setAsset(entity, dragonArt('sneeze'))
        entity.lift = entity.t > 0.9 ? Math.abs(Math.sin(entity.t * 18)) * unit * 0.2 : 0

        if (entity.t > 1.4) {
          // ...CHOO. Somewhere up into the sky (usually).
          const angle = Math.random() < 0.75 ? between(-40, -22) : between(-4, 6)

          fireBeam(entity, world, 0.45, angle, mouthSneeze)
          banner(world, entity, 'Achoo!')
          entity.lift = unit * 0.9
          entity.data.recoil = 0.35
          entity.data.sneezeIn = between(10, 14)
          world.setState(entity, 'sniff')
        }
        return
      }

      case 'sniff': {
        world.setAsset(entity, dragonArt('pant'))

        if ((entity.data.recoil ?? 0) > 0) {
          entity.data.recoil = (entity.data.recoil ?? 0) - dt
          entity.x = clamp(
            entity.x - entity.facing * unit * 5 * dt,
            unit * 2,
            world.width - unit * 2,
          )
        }

        if (entity.t > 1.2) {
          world.setState(entity, 'idle')
        }
        return
      }

      default:
        break
    }

    // ---- idle and walking: what to do next
    if (isSnowedOn(entity) && (entity.data.sneezeIn ?? 0) <= 0) {
      world.setState(entity, 'sneeze')
      return
    }

    const provoker = world.byId(entity.data.provokedBy ?? 0)

    entity.data.provokedBy = 0

    if (provoker && (entity.data.fireIn ?? 0) < 10) {
      // Taunted. Right, that does it.
      entity.targetId = provoker.id
      world.setState(entity, 'charge')
      return
    }

    if ((entity.data.fireIn ?? 0) <= 0) {
      const krampus = world.nearest(entity, isKrampus, unit * 16)

      if (krampus) {
        entity.targetId = krampus.id
        world.setState(entity, 'charge')
        return
      }

      // Showing off, if anyone is watching: a snowman makes a lovely target, else the sky.
      const audience = world.count(
        (other) =>
          (isElf(other) || isSanta(other) || isGingerbread(other) || isReindeer(other)) &&
          Math.abs(other.x - entity.x) < unit * 16,
      )

      if (audience >= 2) {
        const snowman = world.nearest(
          entity,
          (other) => isSnowman(other) && other.state !== 'headless',
          unit * 26,
        )

        entity.targetId = snowman?.id ?? null
        world.setState(entity, 'charge')
        return
      }

      entity.data.fireIn = between(4, 8)
    }

    if ((entity.data.napIn ?? 0) <= 0) {
      dragonEgg(entity, world)
      entity.data.sleepFor = between(14, 20)
      world.setState(entity, 'sleep')
      return
    }

    const walking = roam(entity, world, dt, unit * 1.6, 8)

    world.setState(entity, walking ? 'walk' : 'idle')
    world.setAsset(entity, dragonArt(walking ? 'walk' : ''))
  },
}

// ---------------------------------------------------------------------------- frost effects

/** The light gathering at the dragon's mouth. Grows with the breath it is holding. */
const frostOrb: EcoSpecies = {
  anchor: 'center',
  asset: art('frost-orb'),
  countAs: null,
  layer: 'front',
  size: [1.8, 1.8],
  state: 'grow',
  tags: [],
  tick(entity, world) {
    const owner = world.byId(entity.targetId)
    const power = owner?.data.orbPower ?? 0

    if (!owner || power <= 0) {
      world.remove(entity)
      return
    }

    const mouth = artPoint(owner, world, mouthCharge[0], mouthCharge[1], dragonBox)

    entity.x = mouth.x + owner.facing * world.unit * 0.6
    entity.y = mouth.y
    entity.scale = 0.35 + 1.25 * power
    entity.data.zBoost = world.height
    world.setState(entity, power >= 1 ? 'full' : 'grow')
  },
}

/**
 * The frost beam itself: a bar of light drawn by CSS from the mouth outward, along `tilt`.
 * It grows to full length in a blink and freezes what it touches, then fades.
 */
const frostBeam: EcoSpecies = {
  anchor: 'center',
  asset: art('frost-flash'),
  countAs: null,
  init(entity, world) {
    entity.data.length = 0
    entity.data.zBoost = world.height * 2
  },
  layer: 'front',
  size: [2, 2],
  state: 'fire',
  style: (entity) => ({
    '--santa-beam': `${Math.round(entity.data.length ?? 0)}px`,
    '--santa-beam-width': `${Math.round(entity.data.width ?? 12)}px`,
  }),
  tags: ['beam'],
  tick(entity, world, dt) {
    const unit = world.unit
    const reach = entity.data.reach ?? unit * 20
    const power = entity.data.power ?? 1
    const lasts = 0.35 + 0.55 * power

    entity.data.length = Math.min(reach, (entity.data.length ?? 0) + unit * 120 * dt)

    if (entity.t > lasts) {
      world.setState(entity, 'fade')

      if (entity.t > lasts + 0.3) {
        if ((entity.data.caught ?? 0) >= 3) {
          banner(world, entity, 'Deep freeze!', 'heal')
        }

        world.remove(entity)
      }
      return
    }

    const radians = (entity.tilt * Math.PI) / 180
    const dx = Math.cos(radians) * entity.facing
    const dy = Math.sin(radians)
    const length = entity.data.length ?? 0
    const half = (entity.data.width ?? unit) / 2

    for (const other of world.entities) {
      if (other.data.beamHit === entity.id || !beamCatches(other)) {
        continue
      }

      const middle = middleOf(other, world)
      const vx = middle.x - entity.x
      const vy = middle.y - entity.y
      const along = vx * dx + vy * dy

      if (along < 0 || along > length) {
        continue
      }

      const across = Math.abs(vx * dy - vy * dx)

      if (across < half + world.heightOf(other) * (isFlyingSleigh(other) ? 0.2 : 0.34)) {
        frostBeamHit(world, entity, other)
      }
    }

    // Snowflakes spun off the beam.
    if (expired(entity, 'moteIn', dt) && world.entities.length < 180) {
      const along = between(0.1, 1) * length

      entity.data.moteIn = 0.05
      world.spawn('frost-mote', {
        size: between(0.4, 0.8),
        vx: between(-1, 1) * unit,
        vy: between(0.5, 2) * unit,
        x: entity.x + dx * along,
        y: entity.y + dy * along + between(-half, half),
      })
    }
  },
}

const iceBurst: EcoSpecies = {
  anchor: 'center',
  asset: art('ice-burst'),
  countAs: null,
  init(entity, world) {
    entity.data.zBoost = world.height
    entity.tilt = between(-30, 30)
  },
  layer: 'front',
  size: [3, 3],
  state: 'burst',
  tags: [],
  tick(entity, world) {
    if (entity.t > 0.55) {
      world.remove(entity)
    }
  },
}

const crumbs: EcoSpecies = {
  ...iceBurst,
  asset: art('crumbs'),
  size: [1.6, 1.6],
}

const snowPuff: EcoSpecies = {
  anchor: 'center',
  asset: art('snow-puff'),
  countAs: null,
  init(entity, world) {
    entity.data.zBoost = world.height * 0.5
    entity.vx = between(-1, 1) * world.unit
  },
  layer: 'front',
  size: [1.4, 2.4],
  state: 'fall',
  tags: ['snow'],
  tick(entity, world, dt) {
    entity.vy += world.unit * 14 * dt
    entity.x += entity.vx * dt
    entity.y += entity.vy * dt

    if (entity.t > 1.2 || entity.y > world.groundY + world.unit) {
      world.remove(entity)
    }
  },
}

/** A snowflake: pulled toward a dragon's mouth, or drifting down off the beam. */
const frostMote: EcoSpecies = {
  anchor: 'center',
  asset: art('frost-mote'),
  countAs: null,
  init(entity, world) {
    entity.data.zBoost = world.height
    entity.tilt = between(0, 60)
  },
  layer: 'front',
  size: [0.5, 0.9],
  state: 'drift',
  tags: ['snow'],
  tick(entity, world, dt) {
    entity.tilt += 90 * dt

    if (entity.state === 'pull') {
      const owner = world.byId(entity.targetId)

      if (!owner || (owner.data.orbPower ?? 0) <= 0) {
        world.setState(entity, 'drift')
        return
      }

      const mouth = artPoint(owner, world, mouthCharge[0], mouthCharge[1], dragonBox)
      const dx = mouth.x - entity.x
      const dy = mouth.y - entity.y
      const gap = Math.hypot(dx, dy) || 1
      const speed = world.unit * (6 + entity.t * 14)

      entity.x += (dx / gap) * Math.min(gap, speed * dt)
      entity.y += (dy / gap) * Math.min(gap, speed * dt)

      if (gap < world.unit * 0.5 || entity.t > 1.4) {
        world.remove(entity)
      }
      return
    }

    entity.x += entity.vx * dt
    entity.y += (entity.vy || world.unit) * dt

    if (entity.t > 1.4 || entity.y > world.groundY) {
      world.remove(entity)
    }
  },
}

/** Frost left on the snow where the beam ran low. It fades in its own time. */
const frostPatch: EcoSpecies = {
  anchor: 'bottom',
  asset: art('frost-patch'),
  countAs: null,
  init(entity, world) {
    entity.facing = Math.random() < 0.5 ? -1 : 1
    entity.data.zBoost = -world.unit * 8
    entity.data.life = between(14, 20)
  },
  layer: 'front',
  size: [3.4, 5],
  state: 'frost',
  style: (entity) => ({
    '--santa-fade': clamp(((entity.data.life ?? 16) - entity.t) / 3, 0, 1).toFixed(2),
  }),
  tags: ['ice'],
  tick(entity, world) {
    entity.y = groundLine(entity, world) + 1

    if (entity.t > (entity.data.life ?? 16)) {
      world.remove(entity)
    }
  },
}

// ---------------------------------------------------------------------------- dragon young

/** An egg laid by a sleepy dragon: it wobbles, cracks, and out comes a hatchling. */
const dragonEggSpecies: EcoSpecies = {
  anchor: 'bottom',
  asset: art('egg'),
  countAs: null,
  init(entity) {
    entity.facing = 1
    entity.data.hatchAt = between(10, 14)
  },
  layer: 'front',
  size: [1.4, 1.5],
  state: 'rest',
  tags: [],
  tick(entity, world) {
    const hatchAt = entity.data.hatchAt ?? 12

    entity.y = groundLine(entity, world)
    world.setState(
      entity,
      entity.age > hatchAt - 3 ? 'crack' : entity.age > hatchAt - 7 ? 'wobble' : 'rest',
    )
    world.setAsset(entity, art(entity.age > hatchAt - 3 ? 'egg-crack' : 'egg'))

    if (entity.age > hatchAt) {
      const middle = middleOf(entity, world)
      const baby = world.spawn('hatchling', { x: entity.x })

      puffOf(world, 'ice-burst', middle.x, middle.y, 1.8)

      if (baby) {
        hearts(baby)
      }

      world.remove(entity)
    }
  },
}

/**
 * The dragon's hatchling: it toddles after its parent and copies it. When the parent winds
 * up a beam, so does the hatchling, with everything it has, and out comes a sneeze and a
 * single snowflake. It looks very pleased anyway, and tries again. Every third go works, a bit.
 */
const hatchling: EcoSpecies = {
  anchor: 'bottom',
  asset: art('hatchling'),
  countAs: null,
  init(entity) {
    entity.data.growAt = between(160, 200)
    entity.data.tries = 0
  },
  layer: 'front',
  play: {
    look: (entity, world, moving) => ({ asset: art(moving ? 'hatchling-walk' : 'hatchling') }),
    speed: 3.6,
  },
  rest(entity, world) {
    world.setAsset(entity, art('hatchling'))
    world.setState(entity, 'follow')
  },
  size: [2, 2.2],
  state: 'follow',
  tags: ['child'],
  tick(entity, world, dt) {
    const unit = world.unit

    tickFx(entity, dt)
    entity.y = groundLine(entity, world)
    entity.lift = Math.max(0, entity.lift - unit * 8 * dt)

    if (entity.age > (entity.data.growAt ?? 180)) {
      const grown = world.spawn('frost-dragon', {
        countAs: 'frost-dragon',
        facing: entity.facing,
        state: 'idle',
        x: entity.x,
      })

      if (grown) {
        grown.data.laid = 1
        hearts(grown)
      }

      world.remove(entity)
      return
    }

    let parent = world.byId(entity.targetId)

    if (!parent || !isDragon(parent)) {
      parent = world.nearest(entity, isDragon)
      entity.targetId = parent?.id ?? null
    }

    switch (entity.state) {
      case 'copy': {
        // Copying the big one: puffed up, eyes screwed shut, everything it has.
        world.setAsset(entity, art('hatchling-charge'))
        entity.lift = Math.abs(Math.sin(entity.t * 30)) * unit * 0.08

        if (entity.t > 1.3) {
          world.setState(entity, 'sneeze')
        }
        return
      }

      case 'sneeze': {
        world.setAsset(entity, art('hatchling-sneeze'))

        if (entity.t < dt * 1.5) {
          entity.data.tries = (entity.data.tries ?? 0) + 1

          const mouth = artPoint(entity, world, 56, 31, [64, 56])

          if ((entity.data.tries ?? 0) % 3 === 0) {
            // It worked! A very small frost beam.
            const beam = world.spawn('frost-beam', {
              data: { power: 0.2, reach: unit * 5, width: unit * 0.5 },
              facing: entity.facing,
              size: 1,
              x: mouth.x,
              y: mouth.y,
            })

            if (beam) {
              beam.targetId = entity.id
            }
          } else {
            // One snowflake. Achoo.
            world.spawn('frost-mote', {
              size: 0.8,
              vx: entity.facing * unit * 2.4,
              vy: unit * 0.6,
              x: mouth.x,
              y: mouth.y,
            })
          }

          entity.lift = unit * 0.4
        }

        if (entity.t > 0.7) {
          world.setState(entity, 'proud')
        }
        return
      }

      case 'proud': {
        world.setAsset(entity, art('hatchling-proud'))

        if (entity.t < dt * 1.5) {
          hearts(entity)
        }

        if (entity.t > 1.4) {
          // Not quite. One more go?
          world.setState(
            entity,
            (entity.data.tries ?? 0) % 3 !== 0 && Math.random() < 0.5 ? 'copy' : 'follow',
          )
        }
        return
      }

      default:
        break
    }

    if (
      parent &&
      (parent.state === 'charge' || parent.state === 'sneeze') &&
      entity.state !== 'copy'
    ) {
      entity.facing = parent.facing
      world.setState(entity, 'copy')
      return
    }

    if (parent && parent.state === 'sleep') {
      // Curls up beside its parent.
      world.setAsset(entity, art('hatchling-proud'))
      world.setState(entity, 'nap')
      return
    }

    world.setState(entity, 'follow')

    const goal = parent ? parent.x - parent.facing * world.widthOf(parent) * 0.55 : entity.x
    const moving = parent
      ? Math.abs(goal - entity.x) > unit * 0.8
      : roam(entity, world, dt, unit * 1.6, 6)

    if (parent && moving) {
      stride(entity, goal, unit * (Math.abs(goal - entity.x) > unit * 5 ? 3.6 : 2), dt)
    } else if (parent) {
      entity.facing = parent.facing
    }

    world.setAsset(entity, art(moving ? 'hatchling-walk' : 'hatchling'))

    // Practising on its own now and then.
    if (!parent && entity.t > 6 && Math.random() < dt * 0.15) {
      world.setState(entity, 'copy')
    }
  },
}

// ---------------------------------------------------------------------------- small things

const snowball: EcoSpecies = {
  anchor: 'center',
  asset: art('snowball'),
  countAs: null,
  init(entity, world) {
    entity.data.zBoost = world.height
  },
  layer: 'front',
  size: [0.7, 0.9],
  state: 'fly',
  tags: ['snowball', 'projectile'],
  tick(entity, world, dt) {
    const unit = world.unit

    entity.vy += (entity.data.gravity ?? unit * 26) * dt
    entity.x += entity.vx * dt
    entity.y += entity.vy * dt
    entity.tilt += 420 * dt

    const victim = krampusNear(entity, world, unit * 6)

    if (
      victim &&
      Math.abs(victim.x - entity.x) < unit * 1.7 &&
      entity.y > victim.y - victim.lift - world.heightOf(victim) &&
      entity.y < victim.y
    ) {
      hitKrampus(world, entity, victim, entity.data.power ?? 0.5)
      world.kill(entity)
      return
    }

    if (entity.y > world.groundY || entity.t > (entity.data.life ?? 1.4) + 1) {
      world.kill(entity)
    }
  },
}

const sparkle: EcoSpecies = {
  anchor: 'center',
  asset: art('sparkle'),
  countAs: null,
  init(entity) {
    entity.data.life = between(0.9, 1.4)
    entity.tilt = between(-30, 30)
  },
  layer: 'front',
  size: [0.6, 1.3],
  state: 'twinkle',
  style: (entity) => ({
    '--santa-life': `${(entity.data.life ?? 1).toFixed(2)}s`,
  }),
  tags: [],
  tick(entity, world, dt) {
    entity.y += world.unit * 0.9 * dt

    if (entity.t > (entity.data.life ?? 1)) {
      world.remove(entity)
    }
  },
}

const giftDrop: EcoSpecies = {
  anchor: 'bottom',
  asset: art('gift-drop'),
  countAs: null,
  init(entity, world) {
    entity.facing = 1
    entity.lift = entity.data.alt ?? world.unit * 12
    entity.data.baseX = entity.x
    entity.data.sway = between(0, Math.PI * 2)
    entity.data.zBoost = world.height
  },
  layer: 'front',
  rest(entity) {
    entity.lift = 0
  },
  size: [2.7, 2.9],
  state: 'drift',
  tags: ['gift'],
  tick(entity, world, dt) {
    const unit = world.unit
    const swing = Math.sin(entity.t * 2.1 + (entity.data.sway ?? 0))

    // Floats down under its little parachute and lands as a real present.
    entity.lift -= unit * 4.4 * dt
    entity.x = clamp(
      (entity.data.baseX ?? entity.x) + swing * unit * 0.9,
      unit * 1.5,
      world.width - unit * 1.5,
    )
    entity.y = groundLine(entity, world)
    entity.tilt = swing * 9

    if (entity.lift <= 0) {
      world.spawn('present', { x: entity.x })
      world.remove(entity)
    }
  },
}

const hoHo: EcoSpecies = {
  anchor: 'center',
  asset: art('ho-ho'),
  countAs: null,
  init(entity, world) {
    entity.facing = 1
    entity.data.zBoost = world.height
  },
  layer: 'front',
  size: [4.2, 4.6],
  state: 'float',
  tags: [],
  tick(entity, world, dt) {
    entity.y -= world.unit * 1.5 * dt

    if (entity.t > 1.4) {
      world.remove(entity)
    }
  },
}

/** The patience secret: Santa's team, far away, crossing the night sky. */
const flyover: EcoSpecies = {
  anchor: 'center',
  asset: art('flight-4'),
  countAs: null,
  init(entity, world) {
    entity.data.zBoost = -world.height
    entity.data.baseY = entity.y
  },
  layer: 'back',
  size: [3, 3],
  state: 'fly',
  tags: [],
  tick(entity, world, dt) {
    const unit = world.unit

    entity.x += entity.facing * Math.max(unit * 9, world.width * 0.14) * dt
    entity.y = (entity.data.baseY ?? entity.y) + Math.sin(entity.t * 1.3) * unit * 0.8
    entity.tilt = Math.cos(entity.t * 1.3) * -4

    const middle = Math.abs(entity.x - world.width / 2) < unit

    if (middle && !entity.data.dropped) {
      entity.data.dropped = 1
      laugh(entity, world)
      world.spawn('gift-drop', { data: { alt: world.groundY - entity.y }, x: entity.x })
    }

    if (
      (entity.facing > 0 && entity.x > world.width + unit * 16) ||
      (entity.facing < 0 && entity.x < -unit * 16)
    ) {
      world.remove(entity)
    }
  },
}

export const santaVillageSpecies: EcoSpeciesMap = {
  calf,
  crumbs,
  'dragon-egg': dragonEggSpecies,
  elf,
  flyover,
  'frost-beam': frostBeam,
  'frost-dragon': frostDragon,
  'frost-mote': frostMote,
  'frost-orb': frostOrb,
  'frost-patch': frostPatch,
  'gift-drop': giftDrop,
  'giant-gingerbread': giantGingerbread,
  gingerbread,
  gingerkid,
  hatchling,
  'ho-ho': hoHo,
  'ice-block': iceBlock,
  'ice-burst': iceBurst,
  krampus,
  present,
  reindeer,
  santa,
  sleigh,
  snowball,
  snowman,
  'snowman-head': snowmanHead,
  'snow-puff': snowPuff,
  sparkle,
  'yule-tree': yuleTree,
}

// What a visitor sees on arrival: a gingerbread (and its little one) already teasing the elves
// at the tree, a reindeer grazing, a snowman. Nothing stands where the cookie floats.
export const santaVillageSeeds: readonly EcoSeed[] = [
  { species: 'yule-tree', x: 0.14 },
  { species: 'elf', x: 0.3 },
  { options: { data: { kid: 1, tauntIn: 1.6 } }, species: 'gingerbread', x: 0.46 },
  { species: 'elf', x: 0.62 },
  { species: 'reindeer', x: 0.78 },
  { species: 'snowman', x: 0.92 },
]
