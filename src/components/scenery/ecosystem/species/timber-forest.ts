import { ecoAsset, registerViewBoxes } from '../assets'
import {
  between,
  chance,
  clamp,
  faceTravel,
  groundLine,
  integrate,
  steer,
  walkToward,
} from '../behaviors'
import type { EcoEntity, EcoSeed, EcoSpecies, EcoSpeciesMap, EcoWorld } from '../types'
import { isSnowedOn, meltSnowed } from './winter'

/*
 * Timber Forest: deep winter in an old pine wood. The wild one of the four winter scenes:
 * predators and prey, the pack, hunger, the cold, and the young everyone is trying to raise.
 *
 * Tray tiles (eight):
 *   pine      grows, gives cover and perches, and drops its snow load on whoever is under it
 *   hare      "jumpy": freezes flat, thumps, zigzags; has leverets; sits on things it shouldn't
 *   deer      "skittish": browse, head up, stamp, bound. A doe brings a fawn that hides flat
 *   red-fox   "show-off": listen, leap, nose-first dive. Her kits copy it and get it wrong
 *   raven     "smug": follows the wolves, shows them the deer, mocks every miss, steals
 *   wolf      "hungry": howls the pack together, stalks, rushes, lunges; raises pups at a den
 *   moose     "cranky": warns twice, then charges whatever is nearest and tosses it
 *   grizzly   "grumpy": sleeps under the snow with her cubs, and wakes up furious
 *
 * Helpers the forest makes by itself: young (cub, pup, fawn, kit, leveret), voles under the
 * snow, carcasses, the brawl cloud, snow, the wolf den, and three secrets: the great grey owl
 * (leave the forest alone), the wolverine (fight a bear over a kill), the white stag (every
 * seventh deer, or a lucky one). The milestone: twelve howls call the Wild Hunt.
 */

registerViewBoxes({
  'timber-alert': [20, 40],
  'timber-brawl': [110, 84],
  'timber-call': [40, 40],
  'timber-carcass': [120, 56],
  'timber-carcass-bones': [120, 56],
  'timber-carcass-home': [120, 56],
  'timber-carcass-picked': [120, 56],
  'timber-carcass-wolf': [120, 60],
  'timber-cub': [60, 50],
  'timber-cub-climb': [60, 50],
  'timber-cub-play': [60, 50],
  'timber-cub-sit': [60, 50],
  'timber-cub-tumble': [60, 50],
  'timber-cub-walk': [60, 50],
  'timber-deer': [96, 100],
  'timber-deer-alert': [96, 100],
  'timber-deer-browse': [96, 100],
  'timber-deer-gather': [96, 100],
  'timber-deer-leap': [96, 100],
  'timber-deer-look': [96, 100],
  'timber-deer-walk': [96, 100],
  'timber-dusk': [200, 120],
  'timber-fawn': [56, 60],
  'timber-fawn-leap': [56, 60],
  'timber-fawn-lie': [56, 60],
  'timber-fawn-walk': [56, 60],
  'timber-grey-owl': [110, 92],
  'timber-grey-owl-glide': [110, 92],
  'timber-grey-owl-gulp': [110, 92],
  'timber-grey-owl-plunge': [110, 92],
  'timber-grizzly': [140, 104],
  'timber-grizzly-den': [140, 104],
  'timber-grizzly-dig': [140, 104],
  'timber-grizzly-eat': [140, 104],
  'timber-grizzly-flip': [140, 104],
  'timber-grizzly-run': [140, 104],
  'timber-grizzly-sniff': [140, 104],
  'timber-grizzly-stand': [140, 140],
  'timber-grizzly-swat': [140, 104],
  'timber-grizzly-walk': [140, 104],
  'timber-hare': [64, 60],
  'timber-hare-crouch': [64, 60],
  'timber-hare-flat': [64, 60],
  'timber-hare-hop': [64, 60],
  'timber-hare-tumble': [64, 60],
  'timber-heart': [24, 22],
  'timber-howl': [60, 60],
  'timber-kit': [52, 42],
  'timber-kit-dive': [52, 42],
  'timber-kit-flop': [52, 42],
  'timber-kit-leap': [52, 42],
  'timber-kit-trot': [52, 42],
  'timber-leveret': [38, 34],
  'timber-leveret-hop': [38, 34],
  'timber-moon': [120, 120],
  'timber-moose': [160, 140],
  'timber-moose-browse': [160, 140],
  'timber-moose-charge': [160, 140],
  'timber-moose-kick': [160, 140],
  'timber-moose-threat': [160, 140],
  'timber-moose-walk': [160, 140],
  'timber-pine': [120, 210],
  'timber-pine-loaded': [120, 210],
  'timber-pine-sapling': [120, 210],
  'timber-pup': [64, 46],
  'timber-pup-eat': [64, 46],
  'timber-pup-howl': [64, 46],
  'timber-pup-play': [64, 46],
  'timber-pup-sleep': [64, 46],
  'timber-pup-trot': [64, 46],
  'timber-pup-tumble': [64, 46],
  'timber-raven': [72, 56],
  'timber-raven-caw': [72, 56],
  'timber-raven-fly': [72, 56],
  'timber-raven-fly-b': [72, 56],
  'timber-raven-peck': [72, 56],
  'timber-raven-tug': [72, 56],
  'timber-red-fox': [100, 72],
  'timber-red-fox-crouch': [100, 72],
  'timber-red-fox-dive': [100, 72],
  'timber-red-fox-gulp': [100, 72],
  'timber-red-fox-leap': [100, 72],
  'timber-red-fox-listen': [100, 72],
  'timber-red-fox-run': [100, 72],
  'timber-red-fox-run-b': [100, 72],
  'timber-red-fox-snowface': [100, 72],
  'timber-red-fox-stuck': [100, 72],
  'timber-red-fox-trot': [100, 72],
  'timber-red-fox-trot-b': [100, 72],
  'timber-red-fox-tumble': [100, 72],
  'timber-ridge': [48, 16],
  'timber-sniff': [30, 26],
  'timber-snow-dump': [70, 64],
  'timber-snow-puff': [90, 60],
  'timber-spirit-wolf': [120, 84],
  'timber-spirit-wolf-b': [120, 84],
  'timber-stag': [96, 100],
  'timber-stag-alert': [96, 100],
  'timber-stag-browse': [96, 100],
  'timber-stag-gather': [96, 100],
  'timber-stag-leap': [96, 100],
  'timber-stag-look': [96, 100],
  'timber-stag-walk': [96, 100],
  'timber-stars': [44, 20],
  'timber-steam': [34, 22],
  'timber-vole': [60, 36],
  'timber-vole-tunnel': [60, 36],
  'timber-wolf': [120, 84],
  'timber-wolf-crouch': [120, 84],
  'timber-wolf-den': [90, 44],
  'timber-wolf-eat': [120, 84],
  'timber-wolf-gulp': [120, 84],
  'timber-wolf-howl': [120, 84],
  'timber-wolf-lunge': [120, 84],
  'timber-wolf-pant': [120, 84],
  'timber-wolf-run': [120, 84],
  'timber-wolf-run-b': [120, 84],
  'timber-wolf-sniff': [120, 84],
  'timber-wolf-snarl': [120, 84],
  'timber-wolf-stalk': [120, 84],
  'timber-wolf-stalk-b': [120, 84],
  'timber-wolf-trot': [120, 84],
  'timber-wolf-trot-b': [120, 84],
  'timber-wolf-tumble': [120, 84],
  'timber-wolverine': [84, 50],
  'timber-wolverine-snarl': [84, 50],
  'timber-zzz': [44, 44],
})

const art = (name: string) => ecoAsset(`timber-${name}`)

const A = {
  bones: art('carcass-bones'),
  brawl: art('brawl'),
  carcass: art('carcass'),
  carcassWolf: art('carcass-wolf'),
  cub: art('cub'),
  cubClimb: art('cub-climb'),
  cubPlay: art('cub-play'),
  cubSit: art('cub-sit'),
  cubTumble: art('cub-tumble'),
  cubWalk: art('cub-walk'),
  den: art('wolf-den'),
  dusk: art('dusk'),
  fawn: art('fawn'),
  fawnLeap: art('fawn-leap'),
  fawnLie: art('fawn-lie'),
  fawnWalk: art('fawn-walk'),
  fox: art('red-fox'),
  foxCrouch: art('red-fox-crouch'),
  foxDive: art('red-fox-dive'),
  foxGulp: art('red-fox-gulp'),
  foxLeap: art('red-fox-leap'),
  foxListen: art('red-fox-listen'),
  foxRun: art('red-fox-run'),
  foxRunB: art('red-fox-run-b'),
  foxSnowface: art('red-fox-snowface'),
  foxStuck: art('red-fox-stuck'),
  foxTrot: art('red-fox-trot'),
  foxTrotB: art('red-fox-trot-b'),
  foxTumble: art('red-fox-tumble'),
  bear: art('grizzly'),
  bearDen: art('grizzly-den'),
  bearDig: art('grizzly-dig'),
  bearEat: art('grizzly-eat'),
  bearFlip: art('grizzly-flip'),
  bearRun: art('grizzly-run'),
  bearSniff: art('grizzly-sniff'),
  bearStand: art('grizzly-stand'),
  bearSwat: art('grizzly-swat'),
  bearWalk: art('grizzly-walk'),
  hare: art('hare'),
  hareCrouch: art('hare-crouch'),
  hareFlat: art('hare-flat'),
  hareHop: art('hare-hop'),
  hareTumble: art('hare-tumble'),
  home: art('carcass-home'),
  kit: art('kit'),
  kitDive: art('kit-dive'),
  kitFlop: art('kit-flop'),
  kitLeap: art('kit-leap'),
  kitTrot: art('kit-trot'),
  leveret: art('leveret'),
  leveretHop: art('leveret-hop'),
  moon: art('moon'),
  moose: art('moose'),
  mooseBrowse: art('moose-browse'),
  mooseCharge: art('moose-charge'),
  mooseKick: art('moose-kick'),
  mooseThreat: art('moose-threat'),
  mooseWalk: art('moose-walk'),
  owl: art('grey-owl'),
  owlGlide: art('grey-owl-glide'),
  owlGulp: art('grey-owl-gulp'),
  owlPlunge: art('grey-owl-plunge'),
  picked: art('carcass-picked'),
  pine: art('pine'),
  pineLoaded: art('pine-loaded'),
  pineSapling: art('pine-sapling'),
  pup: art('pup'),
  pupEat: art('pup-eat'),
  pupHowl: art('pup-howl'),
  pupPlay: art('pup-play'),
  pupSleep: art('pup-sleep'),
  pupTrot: art('pup-trot'),
  pupTumble: art('pup-tumble'),
  raven: art('raven'),
  ravenCaw: art('raven-caw'),
  ravenFly: art('raven-fly'),
  ravenFlyB: art('raven-fly-b'),
  ravenPeck: art('raven-peck'),
  ravenTug: art('raven-tug'),
  ridge: art('ridge'),
  snowDump: art('snow-dump'),
  snowPuff: art('snow-puff'),
  spirit: art('spirit-wolf'),
  spiritB: art('spirit-wolf-b'),
  vole: art('vole'),
  voleTunnel: art('vole-tunnel'),
  wolf: art('wolf'),
  wolfCrouch: art('wolf-crouch'),
  wolfEat: art('wolf-eat'),
  wolfGulp: art('wolf-gulp'),
  wolfHowl: art('wolf-howl'),
  wolfLunge: art('wolf-lunge'),
  wolfPant: art('wolf-pant'),
  wolfRun: art('wolf-run'),
  wolfRunB: art('wolf-run-b'),
  wolfSniff: art('wolf-sniff'),
  wolfSnarl: art('wolf-snarl'),
  wolfStalk: art('wolf-stalk'),
  wolfStalkB: art('wolf-stalk-b'),
  wolfTrot: art('wolf-trot'),
  wolfTrotB: art('wolf-trot-b'),
  wolfTumble: art('wolf-tumble'),
  wolverine: art('wolverine'),
  wolverineSnarl: art('wolverine-snarl'),
} as const

// Deer poses come in two coats: the ordinary doe and the white stag.
const deerArt = (white: boolean) =>
  white
    ? {
        alert: art('stag-alert'),
        browse: art('stag-browse'),
        gather: art('stag-gather'),
        leap: art('stag-leap'),
        look: art('stag-look'),
        stand: art('stag'),
        walk: art('stag-walk'),
      }
    : {
        alert: art('deer-alert'),
        browse: art('deer-browse'),
        gather: art('deer-gather'),
        leap: art('deer-leap'),
        look: art('deer-look'),
        stand: art('deer'),
        walk: art('deer-walk'),
      }

/** Howls it takes to call the Wild Hunt. The tray file shows the same number. */
export const wildHuntHowls = 12

// What the forest may grow by itself. Tray spawns are never refused.
const caps = { cub: 2, fawn: 2, hare: 6, kit: 2, leveret: 3, pine: 4, pup: 3, ridge: 20, vole: 3 }

// Seconds before the young grow up.
const growUp = { cub: 140, fawn: 110, kit: 100, leveret: 80, pup: 130 }

// ---------------------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------------------

type Test = (other: EcoEntity) => boolean

const gone = (other: EcoEntity) => other.dying || other.removed
const sideOf = (value: number): 1 | -1 => (value >= 0 ? 1 : -1)
const coin = (): 1 | -1 => (Math.random() < 0.5 ? -1 : 1)
const hidden = (other: EcoEntity) => (other.data.hidden ?? 0) > 0
const variant = (entity: EcoEntity, a: string, b: string) => (entity.id % 2 === 0 ? a : b)

/** Nearest thing along the ground (left/right distance only) that passes `test`. */
function nearX(world: EcoWorld, from: EcoEntity, reach: number, test: Test) {
  let best: EcoEntity | null = null
  let bestGap = reach

  for (const other of world.entities) {
    if (other === from || gone(other)) {
      continue
    }

    const gap = Math.abs(other.x - from.x)

    if (gap < bestGap && test(other)) {
      best = other
      bestGap = gap
    }
  }

  return best
}

function countNear(world: EcoWorld, x: number, reach: number, test: Test) {
  let total = 0

  for (const other of world.entities) {
    if (!gone(other) && Math.abs(other.x - x) <= reach && test(other)) {
      total += 1
    }
  }

  return total
}

function setFx(entity: EcoEntity, fx: string, seconds: number) {
  entity.fx = fx
  entity.data.fx = seconds
}

// Counts a timed fx down. This also clears the engine's own 'hurt' flash.
function fxTick(entity: EcoEntity, dt: number) {
  const left = entity.data.fx ?? 0

  if (left <= 0) {
    if (entity.fx === 'hurt') {
      entity.data.fx = 0.4
    }

    return
  }

  entity.data.fx = Math.max(0, left - dt)

  if (entity.data.fx === 0) {
    entity.fx = ''
  }
}

// A bite or a kick shoves its target (the engine adds to `vx`). Ride it out, then stop.
function shove(entity: EcoEntity, world: EcoWorld, dt: number) {
  if (entity.vx === 0) {
    return
  }

  entity.x += entity.vx * dt
  entity.vx *= Math.max(0, 1 - 7 * dt)

  if (Math.abs(entity.vx) < 3) {
    entity.vx = 0
  }

  keepOnScene(entity, world)
}

function keepOnScene(entity: EcoEntity, world: EcoWorld) {
  // Big animals keep most of themselves on the screen.
  const margin = Math.max(world.unit * 1.2, world.widthOf(entity) * 0.4)

  entity.x = clamp(entity.x, margin, Math.max(margin, world.width - margin))
}

const inside = (world: EcoWorld, x: number, margin = 2) =>
  clamp(x, world.unit * margin, Math.max(world.unit * margin, world.width - world.unit * margin))

function atEdge(entity: EcoEntity, world: EcoWorld, dir: number) {
  const margin = Math.max(world.unit * 1.6, world.widthOf(entity) * 0.4 + world.unit * 0.3)

  return dir < 0 ? entity.x <= margin : entity.x >= world.width - margin
}

function runToward(entity: EcoEntity, world: EcoWorld, targetX: number, speed: number, dt: number) {
  const left = walkToward(entity, world, targetX, speed, dt)

  keepOnScene(entity, world)

  return left
}

function runAway(entity: EcoEntity, world: EcoWorld, fromX: number, speed: number, dt: number) {
  const dir = sideOf(entity.x - fromX)

  entity.facing = dir
  entity.x += dir * speed * dt
  entity.y = groundLine(entity, world)
  keepOnScene(entity, world)
}

function roam(entity: EcoEntity, world: EcoWorld, reach: number) {
  entity.data.goalX = inside(world, entity.x + between(-reach, reach) * world.unit)
}

// A fright with a direction: falling snow, a roar, a charge. Each animal reads it at the
// top of its own tick and decides what that means for it.
function startle(target: EcoEntity, fromX: number) {
  target.data.startle = 1
  target.data.startleX = fromX
}

function takeStartle(entity: EcoEntity) {
  if ((entity.data.startle ?? 0) > 0) {
    entity.data.startle = 0

    return true
  }

  return false
}

function snowPuff(world: EcoWorld, x: number, size: number) {
  world.spawn('snow-puff', { facing: 1, size, x: clamp(x, 0, world.width), y: world.groundY + 1 })
}

/**
 * A two-pose gait for animals that leave the ground: a gathered pose on the snow, a
 * stretched one in the air. Returns true while airborne.
 */
function leapGait(
  entity: EcoEntity,
  world: EcoWorld,
  dt: number,
  rate: number,
  height: number,
  ground: string,
  air: string,
) {
  const phase = ((entity.data.gait ?? 0) + dt * rate) % 1

  entity.data.gait = phase

  if (phase < 0.2) {
    entity.lift = 0
    world.setAsset(entity, ground)

    return false
  }

  const k = (phase - 0.2) / 0.8

  entity.lift = Math.sin(k * Math.PI) * height
  world.setAsset(entity, k > 0.12 && k < 0.82 ? air : ground)

  return true
}

function settleLift(entity: EcoEntity, world: EcoWorld, dt: number) {
  entity.lift = Math.max(0, entity.lift - world.unit * 12 * dt)
  entity.data.gait = 0
}

// -------------------------------------------------------------- when a visitor steers one

/** Off in the trees, inside the snow cloud of a brawl, or already dead. */
const outOfReach = (entity: EcoEntity) =>
  ['away', 'brawl', 'down', 'fade'].includes(entity.state) ||
  (entity.species !== 'grizzly' && entity.state === 'den')

/** Out of the cover and on its feet, whatever was about to happen to it. */
function onItsFeet(entity: EcoEntity) {
  entity.data.doomed = 0
  entity.data.hidden = 0
  entity.data.startle = 0
  entity.data.zBoost = 0
  entity.hp = Math.max(1, entity.hp)
}

const steered = {
  ready: (entity: EcoEntity) => !outOfReach(entity),
  take: onItsFeet,
}

// ----------------------------------------------------------------------- toss and land

/** Sends something flying away from `fromX`. Power is roughly how far, in units. */
function toss(entity: EcoEntity, world: EcoWorld, fromX: number, power: number) {
  const dir = sideOf(entity.x - fromX)

  entity.data.tvx = dir * world.unit * power * 2
  entity.data.tvy = world.unit * power * 2.8
  entity.data.spin = dir * between(420, 640)
  entity.data.tossedBy = fromX
  entity.targetId = null
  world.setState(entity, 'tossed')
}

/** One step of flight. Returns true on the frame it lands. */
function fly(entity: EcoEntity, world: EcoWorld, dt: number) {
  entity.data.tvy = (entity.data.tvy ?? 0) - world.unit * 30 * dt
  entity.lift = Math.max(0, entity.lift + (entity.data.tvy ?? 0) * dt)
  entity.x = inside(world, entity.x + (entity.data.tvx ?? 0) * dt, 1.2)
  entity.y = groundLine(entity, world)
  entity.tilt += (entity.data.spin ?? 0) * dt

  if (entity.lift <= 0 && (entity.data.tvy ?? 0) < 0) {
    entity.lift = 0
    entity.tilt = 0
    snowPuff(world, entity.x, world.widthOf(entity) / world.unit)

    return true
  }

  return false
}

/**
 * A blow that may be the last. Something that would die of it is left on its feet with
 * the smallest sliver of life and marked doomed, so it can fly, land and become a carcass.
 */
function strike(world: EcoWorld, attacker: EcoEntity, target: EcoEntity, amount: number) {
  const edge = world.edge(attacker, target)

  if (target.hp - amount * edge <= 0.05) {
    target.data.doomed = 1
    world.damage(attacker, target, Math.max(0.1, (target.hp - 0.05) / edge))

    return true
  }

  world.damage(attacker, target, amount)

  return false
}

/** The end of something that was doomed: a body in the snow, and the ravens told. */
function fall(entity: EcoEntity, world: EcoWorld) {
  const kind = entity.species === 'wolf' ? 2 : entity.species === 'red-fox' ? 3 : 0

  leaveCarcass(world, entity.x, kind, entity.facing)
  world.kill(entity)

  if (entity.species === 'wolf') {
    mourn(world, entity.x)
  }
}

// Slapstick within earshot: every raven nearby has to say something about it.
function slapstick(world: EcoWorld, x: number) {
  for (const other of world.entities) {
    if (other.species === 'raven' && !gone(other) && Math.abs(other.x - x) < world.unit * 22) {
      other.data.laughAt = world.time + between(0.15, 0.7)
    }
  }
}

// ---------------------------------------------------------------------------------------
// The forest itself: the patient owl, voles under the snow, the Wild Hunt.
// ---------------------------------------------------------------------------------------

type Forest = {
  wolverineAt: number
  deerCount: number
  lastUser: number
  owlAt: number
  step: number
  voleAt: number
}

const forests = new WeakMap<EcoWorld, Forest>()

function forest(world: EcoWorld) {
  let state = forests.get(world)

  if (!state) {
    state = {
      deerCount: 0,
      lastUser: world.time,
      owlAt: world.time + 30,
      step: -1,
      voleAt: 0,
      wolverineAt: 0,
    }
    forests.set(world, state)
  }

  if (state.step === world.time) {
    return state
  }

  state.step = world.time

  let busy = false
  let voles = 0
  let hunters = 0
  let owl = false

  for (const other of world.entities) {
    if (gone(other)) {
      continue
    }

    if (other.user && other.age < 0.5) {
      busy = true
    }

    if (other.species === 'vole') {
      voles += 1
    } else if (
      other.species === 'red-fox' ||
      other.species === 'grizzly' ||
      other.species === 'pine' ||
      other.species === 'grey-owl'
    ) {
      hunters += 1
    }

    if (other.species === 'grey-owl') {
      owl = true
    }
  }

  if (busy) {
    state.lastUser = world.time
  }

  // There are always a few voles under the snow where there is something to hunt them.
  if (world.time >= state.voleAt) {
    state.voleAt = world.time + between(5, 9)

    if (
      hunters > 0 &&
      voles < Math.min(caps.vole, 1 + Math.ceil(hunters / 2)) &&
      world.canBreed()
    ) {
      world.spawn('vole', { state: 'tunnel', x: between(world.width * 0.1, world.width * 0.9) })
    }
  }

  // Leave the forest alone for long enough and the owl comes down to hunt.
  if (
    !owl &&
    world.entities.length > 0 &&
    world.time - state.lastUser > 38 &&
    world.time >= state.owlAt
  ) {
    state.owlAt = world.time + 110
    world.spawn('grey-owl', { x: between(world.width * 0.2, world.width * 0.8) })
  }

  return state
}

// ---------------------------------------------------------------------------------------
// Snow, carcasses, the brawl, the den, the Wild Hunt
// ---------------------------------------------------------------------------------------

const snowPuffSpecies: EcoSpecies = {
  anchor: 'bottom',
  asset: A.snowPuff,
  countAs: null,
  init(entity, world) {
    entity.data.depth = entity.y - world.groundY
    entity.data.zBoost = world.unit * 2
  },
  layer: 'front',
  rest(entity, world) {
    world.remove(entity)
  },
  size: [2, 2.6],
  state: 'puff',
  tags: ['snow'],
  tick(entity, world) {
    entity.scale = 1 + entity.t * 0.8

    if (entity.t > 0.65) {
      world.remove(entity)
    }
  },
}

// The clump of snow that slides off a loaded pine, and the whump where it lands.
const snowDump: EcoSpecies = {
  anchor: 'bottom',
  asset: A.snowDump,
  countAs: null,
  init(entity, world) {
    entity.data.depth = entity.y - world.groundY
    entity.data.zBoost = world.unit * 2
    entity.lift = entity.data.drop ?? 0
  },
  layer: 'front',
  rest(entity, world) {
    world.remove(entity)
  },
  size: [3.4, 3.8],
  state: 'fall',
  tags: ['snow'],
  tick(entity, world, dt) {
    if (entity.state === 'fall') {
      entity.data.fall = (entity.data.fall ?? 0) + world.unit * 46 * dt
      entity.lift = Math.max(0, entity.lift - (entity.data.fall ?? 0) * dt)

      if (entity.lift === 0) {
        world.setState(entity, 'puff')
        world.setAsset(entity, A.snowPuff)
        whump(world, entity.x, entity.data.reach ?? world.unit * 3)
      }

      return
    }

    entity.scale = 1 + entity.t * 0.9

    if (entity.t > 0.7) {
      world.remove(entity)
    }
  },
}

// The load lands on whatever is underneath. Every animal reads `startle` its own way; a
// few take it personally.
function whump(world: EcoWorld, x: number, reach: number) {
  world.shake(0.4)

  for (const other of world.entities) {
    if (gone(other) || Math.abs(other.x - x) > reach || other.lift > world.unit * 2) {
      continue
    }

    if (other.species === 'moose') {
      other.data.irk = (other.data.irk ?? 0) + 2
      other.data.irkX = x
    }

    if (other.anchor === 'bottom') {
      startle(other, x)
      other.data.snowedOn = 1
    }
  }

  slapstick(world, x)
}

// One stretch of the raised line a tunnelling vole leaves in the snow.
const ridge: EcoSpecies = {
  anchor: 'bottom',
  asset: A.ridge,
  countAs: null,
  init(entity, world) {
    entity.data.depth = entity.y - world.groundY
    entity.data.zBoost = -2
  },
  layer: 'front',
  rest(entity, world) {
    world.remove(entity)
  },
  size: [1.5, 1.8],
  state: 'fade',
  tags: ['snow'],
  tick(entity, world) {
    if (entity.t > 6) {
      world.remove(entity)
    }
  },
}

// ------------------------------------------------------------------------------ carcass

// Kinds: 0 deer, 1 moose, 2 wolf, 3 fox.
function leaveCarcass(world: EcoWorld, x: number, kind: number, facing: 1 | -1) {
  const size = kind === 1 ? 7 : kind === 2 ? 5.2 : kind === 3 ? 3.4 : 4.8
  const food = kind === 1 ? 6 : kind === 3 ? 1.2 : kind === 2 ? 2.6 : 3.6

  return world.spawn('carcass', {
    data: { food, full: food, kind },
    facing,
    size,
    x: inside(world, x, 1.5),
    y: world.groundY + world.unit * 0.2,
  })
}

// A wolf, bear, fox or wolverine with its head in it: smaller mouths wait their turn.
function carcassOwner(world: EcoWorld, meal: EcoEntity) {
  const reach = world.unit * 5

  for (const other of world.entities) {
    if (gone(other) || Math.abs(other.x - meal.x) > reach || other.targetId !== meal.id) {
      continue
    }

    if (
      (other.species === 'wolf' && other.state === 'feed') ||
      (other.species === 'grizzly' && other.state === 'eat') ||
      (other.species === 'wolverine' && other.state === 'eat')
    ) {
      return other
    }
  }

  return null
}

function bearOn(world: EcoWorld, meal: EcoEntity) {
  for (const other of world.entities) {
    if (
      !gone(other) &&
      other.species === 'grizzly' &&
      other.targetId === meal.id &&
      (other.state === 'eat' || other.state === 'claim' || other.state === 'roar')
    ) {
      return other
    }
  }

  return null
}

// Nearest carcass with meat on it. One that a raven has called over carries any distance.
function findCarcass(entity: EcoEntity, world: EcoWorld, reach: number) {
  let best: EcoEntity | null = null
  let bestGap = Number.POSITIVE_INFINITY

  for (const other of world.entities) {
    if (gone(other) || other.species !== 'carcass' || (other.data.food ?? 0) <= 0.05) {
      continue
    }

    const gap = Math.abs(other.x - entity.x)

    if (gap < bestGap && (gap <= reach || (other.data.called ?? 0) > world.time)) {
      best = other
      bestGap = gap
    }
  }

  return best
}

function eatFrom(meal: EcoEntity, amount: number) {
  meal.data.food = Math.max(0, (meal.data.food ?? 0) - amount)
}

const carcass: EcoSpecies = {
  anchor: 'bottom',
  asset: A.carcass,
  countAs: null,
  init(entity, world) {
    entity.data.depth = entity.y - world.groundY
    entity.data.food = entity.data.food ?? 3
    entity.data.full = entity.data.full ?? entity.data.food
    entity.data.zBoost = -world.unit * 0.8
    world.setAsset(
      entity,
      (entity.data.kind ?? 0) === 2
        ? A.carcassWolf
        : (entity.data.kind ?? 0) === 3
          ? A.picked
          : A.carcass,
    )
  },
  layer: 'front',
  rest(entity, world) {
    world.setState(entity, 'bones')
    world.setAsset(entity, A.bones)
  },
  size: [4.6, 5],
  state: 'fresh',
  tags: ['carcass'],
  tick(entity, world, dt) {
    const data = entity.data
    const share = (data.food ?? 0) / Math.max(0.1, data.full ?? 1)

    if (entity.state === 'gone') {
      if (entity.t > 1.4) {
        world.remove(entity)
      }

      return
    }

    if (entity.state === 'home') {
      // A vole has moved into the ribs. It stays a good while, then the snow takes it.
      if (entity.t > 45) {
        world.setState(entity, 'gone')
      }

      return
    }

    if (entity.state === 'bones') {
      if (entity.t > 14 && (data.homed ?? 0) === 0) {
        data.homed = 1

        // Something small makes a home in the ribcage, more often than not.
        if (Math.random() < 0.6) {
          const vole = nearX(world, entity, world.unit * 14, (other) => other.species === 'vole')

          if (vole) {
            world.remove(vole)
          }

          world.setState(entity, 'home')
          world.setAsset(entity, A.home)

          return
        }
      }

      if (entity.t > 30) {
        world.setState(entity, 'gone')
      }

      return
    }

    // The cold and the small beaks finish what the big mouths leave.
    data.food = Math.max(0, (data.food ?? 0) - dt / 80)

    if (share <= 0.55 && entity.state === 'fresh') {
      world.setState(entity, 'picked')
      world.setAsset(entity, A.picked)
    }

    if ((data.food ?? 0) <= 0.05) {
      data.food = 0
      world.setState(entity, 'bones')
      world.setAsset(entity, A.bones)
    }
  },
}

// --------------------------------------------------------------------------------- brawl

// A cartoon fight cloud over a takedown. When it clears there is a carcass and a pack
// with its heads down.
const brawl: EcoSpecies = {
  anchor: 'bottom',
  asset: A.brawl,
  countAs: null,
  init(entity, world) {
    entity.data.depth = entity.y - world.groundY
    entity.data.zBoost = world.unit * 3
    world.shake(0.8)
  },
  layer: 'front',
  rest(entity, world) {
    world.remove(entity)
  },
  size: [5.6, 6],
  state: 'fight',
  tags: ['snow'],
  tick(entity, world) {
    entity.scale = 1 + Math.sin(entity.t * 9) * 0.04

    if (entity.t > (entity.data.life ?? 1.8)) {
      const meal = leaveCarcass(world, entity.x, entity.data.kind ?? 0, entity.facing)

      if (meal) {
        meal.data.called = 0

        for (const other of world.entities) {
          if (other.species === 'wolf' && other.state === 'brawl' && other.targetId === entity.id) {
            other.targetId = meal.id
            other.x = inside(world, meal.x + coin() * world.unit * between(1.8, 2.8))
            world.setState(other, 'feed')
            // The first to its feet throws its head back: the kill is announced.
            other.data.howlAt = Math.min(other.data.howlAt ?? 0, world.time + between(4, 7))
          }
        }
      }

      snowPuff(world, entity.x, 4)
      world.remove(entity)
    }
  },
}

// A takedown: prey and the wolves on it vanish into the brawl cloud.
function takedown(world: EcoWorld, prey: EcoEntity, kind: number) {
  const cloud = world.spawn('brawl', {
    data: { kind, life: kind === 1 ? 2.6 : 1.8 },
    facing: prey.facing,
    size: kind === 1 ? 7.4 : 5.8,
    x: prey.x,
    y: world.groundY + world.unit * 0.3,
  })

  if (!cloud) {
    return
  }

  for (const other of world.entities) {
    if (
      other.species === 'wolf' &&
      !gone(other) &&
      other.targetId === prey.id &&
      Math.abs(other.x - prey.x) < world.unit * 6
    ) {
      other.targetId = cloud.id
      other.lift = 0
      other.tilt = 0
      world.setState(other, 'brawl')
    }
  }

  world.remove(prey)
  slapstick(world, prey.x)
}

// ----------------------------------------------------------------------------- wolf den

const wolfDen: EcoSpecies = {
  anchor: 'bottom',
  asset: A.den,
  countAs: null,
  init(entity, world) {
    entity.data.depth = -world.unit * 0.4
    entity.y = world.groundY + entity.data.depth
    entity.data.zBoost = -world.unit * 2
    entity.facing = 1
  },
  layer: 'front',
  rest(entity) {
    entity.scale = 1
  },
  size: [4.6, 5],
  state: 'dug',
  tags: [],
  tick(entity, world) {
    // Nobody left to use it: the snow fills it in.
    if (world.time >= (entity.data.checkAt ?? 0)) {
      entity.data.checkAt = world.time + 3

      if (world.count((other) => other.species === 'wolf' || other.species === 'pup') === 0) {
        entity.data.empty = (entity.data.empty ?? 0) + 1

        if ((entity.data.empty ?? 0) > 4) {
          world.kill(entity)
        }
      } else {
        entity.data.empty = 0
      }
    }
  },
}

const denOf = (world: EcoWorld) =>
  world.entities.find((other) => other.species === 'wolf-den' && !gone(other)) ?? null

// ---------------------------------------------------------------------------- Wild Hunt

// Twelve howls: the forest goes dark, a moon comes up behind the pines, every wolf howls at
// once, and a pack of spirit wolves runs the length of the sky.
const moon: EcoSpecies = {
  anchor: 'center',
  asset: A.moon,
  countAs: null,
  init(entity, world) {
    entity.facing = 1
    entity.data.zBoost = -world.height
    entity.x = world.width * between(0.3, 0.7)
    entity.data.top = world.skyTop + world.unit * 5
    entity.data.from = world.groundY - world.unit * 4
    entity.y = entity.data.from
    entity.data.side = coin()
    entity.data.next = 1.6
    entity.data.sent = 0
  },
  layer: 'back',
  rest(entity, world) {
    world.remove(entity)
  },
  size: [9, 10],
  state: 'rise',
  tags: [],
  tick(entity, world) {
    const data = entity.data
    const t = entity.t
    const up = Math.min(1, t / 2.2)
    const down = t > 10 ? Math.min(1, (t - 10) / 1.6) : 0
    const k = up * (1 - down)

    entity.y = (data.from ?? 0) + ((data.top ?? 0) - (data.from ?? 0)) * (1 - (1 - k) * (1 - k))

    if (t > 1.2 && (data.called ?? 0) === 0) {
      data.called = 1

      // Every wolf, every pup, howls. Everything else goes still.
      for (const other of world.entities) {
        if (gone(other)) {
          continue
        }

        if (other.species === 'wolf' && other.state !== 'tossed' && other.state !== 'brawl') {
          wolfHowl(other, world, false, true)
        } else if (other.species === 'pup' && other.state !== 'hide') {
          world.setState(other, 'howl')
        } else if (other.anchor === 'bottom' && other.species !== 'pine') {
          other.data.awe = world.time + 7
        }
      }
    }

    // The spirit pack, one after another, from one edge of the sky to the other.
    if (t > (data.next ?? 2) && (data.sent ?? 0) < 7) {
      data.sent = (data.sent ?? 0) + 1
      data.next = t + between(0.28, 0.45)

      const dir = sideOf(data.side ?? 1)

      world.spawn('spirit-wolf', {
        data: { dir, wave: between(0, 6) },
        facing: dir,
        size: between(4.4, 5.4),
        x: dir > 0 ? -world.unit * 4 : world.width + world.unit * 4,
        y: between(
          world.skyTop + world.unit * 4,
          Math.max(world.skyTop + world.unit * 5, world.groundY - world.unit * 10),
        ),
      })
    }

    if (t > 11.8) {
      world.resetTally('howl')
      world.remove(entity)
    }
  },
}

const dusk: EcoSpecies = {
  anchor: 'center',
  asset: A.dusk,
  countAs: null,
  init(entity, world) {
    entity.facing = 1
    entity.size = Math.max(world.width, world.height / 0.6) / world.unit + 2
    entity.x = world.width / 2
    entity.y = (world.width * 0.6) / 2 - world.unit
    entity.data.zBoost = -world.height * 2
  },
  layer: 'back',
  rest(entity, world) {
    world.remove(entity)
  },
  size: [80, 80],
  state: 'fall',
  tags: [],
  tick(entity, world) {
    if (entity.t > 10.6 && entity.state === 'fall') {
      world.setState(entity, 'lift')
    }

    if (entity.t > 1.8 && entity.state === 'lift') {
      world.remove(entity)
    }
  },
}

const spiritWolf: EcoSpecies = {
  anchor: 'center',
  asset: A.spirit,
  countAs: null,
  init(entity, world) {
    world.setAsset(entity, variant(entity, A.spirit, A.spiritB))
    entity.data.baseY = entity.y
    entity.data.zBoost = world.height
  },
  layer: 'back',
  rest(entity, world) {
    world.remove(entity)
  },
  size: [4.4, 5.4],
  state: 'run',
  tags: [],
  tick(entity, world, dt) {
    const dir = sideOf(entity.data.dir ?? 1)

    entity.facing = dir
    entity.x += dir * world.unit * 12 * dt
    entity.y =
      (entity.data.baseY ?? entity.y) +
      Math.sin(entity.t * 2.4 + (entity.data.wave ?? 0)) * world.unit * 1.2

    if (
      (dir > 0 && entity.x > world.width + world.unit * 5) ||
      (dir < 0 && entity.x < -world.unit * 5)
    ) {
      world.remove(entity)
    }
  },
}

function callTheHunt(world: EcoWorld) {
  if (world.hasSpecies('moon') && !world.entities.some((other) => other.species === 'moon')) {
    world.spawn('dusk', {})
    world.spawn('moon', {})
  }
}

const huntRunning = (world: EcoWorld) =>
  world.entities.some((other) => other.species === 'moon' && !gone(other))

// Struck still by the Wild Hunt overhead.
const awed = (entity: EcoEntity, world: EcoWorld) => (entity.data.awe ?? 0) > world.time

// ---------------------------------------------------------------------------------------
// Pine
// ---------------------------------------------------------------------------------------

const isPine: Test = (other) => other.species === 'pine'

// Only a grown pine gives cover and a perch.
const isGrownPine: Test = (other) =>
  other.species === 'pine' &&
  (other.state === 'stand' || other.state === 'loaded' || other.state === 'dump')

function growPine(pine: EcoEntity, world: EcoWorld, dt: number) {
  pine.data.grow = (pine.data.grow ?? 0) + dt

  if (pine.state === 'sprout') {
    pine.scale = 0.5 + 0.5 * Math.min(1, (pine.data.grow ?? 0) / 1.2)

    if ((pine.data.grow ?? 0) >= 1.6) {
      world.setState(pine, 'grow')
      world.setAsset(pine, A.pine)
      pine.scale = 0.36
      pine.data.grow = 0
    }

    return
  }

  const k = Math.min(1, (pine.data.grow ?? 0) / 3)

  pine.scale = 0.36 + 0.64 * (1 - (1 - k) * (1 - k))

  if (k >= 1) {
    pine.scale = 1
    world.setState(pine, 'stand')
  }
}

/** Lets go of whatever snow the boughs hold. A loaded pine drops all of it. */
function shed(pine: EcoEntity, world: EcoWorld) {
  if (pine.state === 'loaded') {
    world.setState(pine, 'dump')
    world.setAsset(pine, A.pine)
    pine.data.load = 0
    world.spawn('snow-dump', {
      data: { drop: world.heightOf(pine) * 0.5, reach: world.widthOf(pine) * 0.5 },
      facing: 1,
      size: pine.size * 0.55,
      x: pine.x,
      y: world.groundY + world.unit * 0.35,
    })
  } else if (pine.state === 'stand') {
    // Even bare boughs hold a little: a shake and a sift.
    setFx(pine, 'shake', 0.6)
    snowPuff(world, pine.x + coin() * world.unit, 2.2)
  }
}

const pine: EcoSpecies = {
  anchor: 'bottom',
  asset: A.pine,
  init(entity, world) {
    const unit = world.unit
    const crowd = nearX(world, entity, unit * 3, isPine)

    // Two trunks on one spot read as one blob: step aside.
    if (crowd) {
      entity.x = inside(world, crowd.x + sideOf(entity.x - crowd.x) * unit * between(3.2, 4.4))
    }

    // Rooted a little behind the walk line, and drawn behind the animals that pass.
    entity.data.depth = -between(0.15, 0.6) * unit
    entity.y = world.groundY + entity.data.depth
    entity.data.zBoost = -unit * 2.5
    entity.data.load = 0
    entity.facing = 1

    if (entity.state !== 'stand') {
      entity.state = 'sprout'
      entity.scale = 0.5
      world.setAsset(entity, A.pineSapling)
    }
  },
  layer: 'front',
  rest(entity, world) {
    entity.scale = 1
    world.setState(entity, 'stand')
    world.setAsset(entity, A.pine)
  },
  size: [6.2, 7.2],
  state: 'sprout',
  tags: ['tree', 'plant'],
  tick(entity, world, dt) {
    const data = entity.data

    forest(world)
    meltSnowed(entity, dt)
    fxTick(entity, dt)

    if (entity.state === 'sprout' || entity.state === 'grow') {
      growPine(entity, world, dt)

      return
    }

    if (entity.state === 'dump') {
      if (entity.t > 0.7) {
        world.setState(entity, 'stand')
      }

      return
    }

    if (isSnowedOn(entity)) {
      data.load = Math.min(1, (data.load ?? 0) + dt / 6)
    }

    if (entity.state === 'stand' && (data.load ?? 0) >= 0.4) {
      world.setState(entity, 'loaded')
      world.setAsset(entity, A.pineLoaded)
      data.dumpAt = world.time + between(10, 16)
    }

    // Boughs that cannot hold any more let go, usually right on top of someone.
    if (entity.state === 'loaded' && world.time >= (data.dumpAt ?? 0)) {
      shed(entity, world)
    }
  },
}

// ---------------------------------------------------------------------------------------
// Vole: lives under the snow. Food for the fox and the owl; in the end, a lodger in the ribs.
// ---------------------------------------------------------------------------------------

const isVole: Test = (other) => other.species === 'vole'

const vole: EcoSpecies = {
  anchor: 'bottom',
  asset: A.voleTunnel,
  countAs: null,
  init(entity, world) {
    entity.data.zBoost = -2
    entity.data.tunnelFor = between(4, 8)
    roam(entity, world, 6)
    world.setAsset(entity, entity.state === 'surface' ? A.vole : A.voleTunnel)
  },
  layer: 'front',
  play: {
    ...steered,
    hop: { height: 0.1, rate: 4 },
    look: () => ({ asset: A.vole, state: 'surface' }),
    release(entity, world) {
      world.setState(entity, 'surface')
      entity.data.surfaceFor = between(1.8, 3.2)
      entity.data.zBoost = -2
    },
    speed: 3.6,
  },
  rest(entity, world) {
    world.setState(entity, 'tunnel')
    world.setAsset(entity, A.voleTunnel)
  },
  size: [1.5, 1.7],
  state: 'tunnel',
  tags: ['prey', 'mammal'],
  tick(entity, world, dt) {
    const unit = world.unit
    const data = entity.data

    if (takeStartle(entity)) {
      data.fleeUntil = world.time + 2
      data.goalX = inside(
        world,
        entity.x + sideOf(entity.x - (data.startleX ?? entity.x)) * unit * 8,
      )
      world.setState(entity, 'tunnel')
      world.setAsset(entity, A.voleTunnel)
    }

    if (entity.state === 'surface') {
      // Up for a look round, then gone again.
      if (entity.t > (data.surfaceFor ?? 2.5)) {
        snowPuff(world, entity.x, 1.2)
        world.setState(entity, 'tunnel')
        world.setAsset(entity, A.voleTunnel)
        data.tunnelFor = between(4, 8)
      }

      return
    }

    const fleeing = world.time < (data.fleeUntil ?? 0)
    const before = entity.x
    const left = runToward(entity, world, data.goalX ?? entity.x, unit * (fleeing ? 4.6 : 1.8), dt)

    data.trail = (data.trail ?? 0) + Math.abs(entity.x - before)

    // The ridge it pushes up stays behind a few seconds.
    if ((data.trail ?? 0) > unit * 1.1) {
      data.trail = 0

      if (world.count((other) => other.species === 'ridge') < caps.ridge) {
        world.spawn('ridge', {
          facing: entity.facing,
          x: entity.x - entity.facing * unit * 0.8,
          y: entity.y,
        })
      }
    }

    if (left < unit * 0.3) {
      roam(entity, world, 7)
    }

    if (!fleeing && entity.t > (data.tunnelFor ?? 6)) {
      snowPuff(world, entity.x, 1.2)
      world.setState(entity, 'surface')
      world.setAsset(entity, A.vole)
      data.surfaceFor = between(1.8, 3.2)
    }
  },
}

// ---------------------------------------------------------------------------------------
// Hare and leveret
// ---------------------------------------------------------------------------------------

const isHare: Test = (other) => other.species === 'hare'
const isWolf: Test = (other) => other.species === 'wolf'

// What a hare runs from. A bear asleep under the snow is no threat to anyone.
const isGroundHunter: Test = (other) =>
  other.species === 'red-fox' ||
  other.species === 'wolf' ||
  other.species === 'wolverine' ||
  (other.species === 'grizzly' && other.state !== 'den')

const isDen: Test = (other) => other.species === 'grizzly' && other.state === 'den'

function hareBolt(entity: EcoEntity, world: EcoWorld, fromX: number) {
  const unit = world.unit
  const away = sideOf(entity.x - fromX)
  let cover: EcoEntity | null = null
  let best = unit * 50

  for (const other of world.entities) {
    if (gone(other) || !isGrownPine(other)) {
      continue
    }

    const dx = other.x - entity.x
    const toward = dx !== 0 && sideOf(dx) !== away

    if (toward && Math.abs(dx) > Math.abs(fromX - entity.x) * 0.5) {
      continue
    }

    const cost = Math.abs(dx) * (toward ? 3 : 1)

    if (cost < best) {
      cover = other
      best = cost
    }
  }

  world.setState(entity, 'bolt')
  entity.targetId = cover ? cover.id : null
  entity.data.hidden = 0
  entity.data.zBoost = 0
  entity.data.fleeDir = cover ? sideOf(cover.x - entity.x) : away
  entity.data.jukeAt = world.time + between(0.35, 0.7)
}

function hareSit(entity: EcoEntity, world: EcoWorld) {
  world.setState(entity, 'sit')
  world.setAsset(entity, A.hare)
  entity.lift = 0
  entity.data.waitFor = between(1.5, 4)
}

const hare: EcoSpecies = {
  anchor: 'bottom',
  asset: A.hare,
  hp: 2,
  init(entity) {
    entity.data.waitFor = between(1, 2.5)
    entity.data.litterAt = entity.age + between(22, 40)
  },
  layer: 'front',
  play: {
    ...steered,
    hop: { height: 0.9, rate: 2.6 },
    look: (entity, world, moving) =>
      entity.lift > world.unit * 0.25
        ? { asset: A.hareHop, state: 'hop' }
        : { asset: moving ? A.hareCrouch : A.hare, state: moving ? 'hop' : 'sit' },
    release: hareSit,
    speed: 6,
  },
  rest(entity, world) {
    hareSit(entity, world)
  },
  size: [2.6, 2.9],
  state: 'sit',
  tags: ['prey', 'mammal', 'walker'],
  tick(entity, world, dt) {
    const unit = world.unit
    const data = entity.data

    forest(world)
    fxTick(entity, dt)

    if (entity.state === 'tossed') {
      if (fly(entity, world, dt)) {
        hareBolt(entity, world, data.startleX ?? entity.x)
      }

      return
    }

    shove(entity, world, dt)

    if (awed(entity, world) && entity.state !== 'bolt') {
      world.setState(entity, 'flat')
      world.setAsset(entity, A.hareFlat)
      entity.lift = 0

      return
    }

    const threat = nearX(
      world,
      entity,
      unit * 9,
      (other) => isGroundHunter(other) && !hidden(other),
    )
    const gap = threat ? Math.abs(threat.x - entity.x) : Number.POSITIVE_INFINITY

    if (takeStartle(entity) && entity.state !== 'bolt' && entity.state !== 'mound') {
      hareBolt(entity, world, data.startleX ?? entity.x)
    }

    switch (entity.state) {
      case 'bolt': {
        const cover = world.byId(entity.targetId)
        let dir = sideOf(data.fleeDir ?? 1)

        if (cover && isGrownPine(cover)) {
          dir = sideOf(cover.x - entity.x)
        } else if (threat && gap > unit * 1.5 && world.time >= (data.backUntil ?? 0)) {
          dir = sideOf(entity.x - threat.x)
        }

        // The zigzag: a sideways jink that wrong-foots whatever is right behind.
        if (world.time >= (data.jukeAt ?? 0)) {
          data.jukeUntil = world.time + 0.16
          data.jukeAt = world.time + between(0.45, 0.85)

          if (threat && threat.targetId === entity.id && gap < unit * 3.4 && Math.random() < 0.7) {
            threat.data.stumbleUntil = world.time + 0.4
          }
        }

        const juking = world.time < (data.jukeUntil ?? 0)

        entity.x += dir * unit * 8.4 * (juking ? 0.25 : 1) * dt
        entity.facing = juking ? (dir === 1 ? -1 : 1) : dir
        entity.y = groundLine(entity, world)
        leapGait(entity, world, dt, 3.4, unit * (juking ? 1.4 : 0.9), A.hareCrouch, A.hareHop)

        if (!cover && atEdge(entity, world, dir)) {
          data.backUntil = world.time + 1.6
          data.fleeDir = -dir
        }

        keepOnScene(entity, world)

        if (cover && Math.abs(cover.x - entity.x) < unit * 0.5) {
          world.setState(entity, 'hide')
          world.setAsset(entity, A.hare)
          entity.lift = 0
          data.hidden = 1
          data.zBoost = -unit * 4.5
          data.safeAt = world.time + between(3, 5)
        } else if (entity.t > 1 && (!threat || gap > unit * 12)) {
          hareSit(entity, world)
        } else if (entity.t > 7) {
          world.setState(entity, 'flat')
          world.setAsset(entity, A.hareFlat)
          entity.lift = 0
        }

        break
      }

      case 'hide': {
        if (threat) {
          data.safeAt = Math.max(data.safeAt ?? 0, world.time + 2.5)
        }

        if (!world.byId(entity.targetId) || world.time >= (data.safeAt ?? 0)) {
          data.hidden = 0
          data.zBoost = 0
          entity.targetId = null
          roam(entity, world, 6)
          world.setState(entity, 'hop')
        }

        break
      }

      case 'flat': {
        settleLift(entity, world, dt)

        if (!threat) {
          if (entity.t > 1.4) {
            hareSit(entity, world)
          }
        } else if (gap < unit * 3.4 || (threat.targetId === entity.id && gap < unit * 7)) {
          hareBolt(entity, world, threat.x)
        }

        break
      }

      case 'mound': {
        // Sat on top of a snow mound that is breathing. It is a bear.
        const den = world.byId(entity.targetId)

        if (!den || den.state !== 'den') {
          toss(entity, world, den ? den.x - unit : entity.x - unit, 3.4)
          setFx(entity, 'alert', 0.8)
          data.startleX = den ? den.x : entity.x

          break
        }

        entity.x = den.x + world.widthOf(den) * 0.06
        entity.lift = world.heightOf(den) * (0.5 + 0.03 * Math.sin(world.time * 2))
        world.setAsset(entity, A.hare)

        if (entity.t > 1.8 && world.time >= (data.thumpAt ?? 0)) {
          // Thump, thump. Down below, something stirs.
          data.thumpAt = world.time + between(0.9, 1.6)
          setFx(entity, 'thump', 0.4)
          den.data.nuisance = (den.data.nuisance ?? 0) + 1
          den.data.waker = entity.id
        }

        break
      }

      case 'hop': {
        if (threat && gap < unit * 7) {
          if (gap < unit * 4.5 || threat.targetId === entity.id) {
            hareBolt(entity, world, threat.x)
          } else {
            world.setState(entity, 'flat')
            world.setAsset(entity, A.hareFlat)
          }

          break
        }

        const left = runToward(entity, world, data.goalX ?? entity.x, unit * 3.1, dt)

        leapGait(entity, world, dt, 2.6, unit * 0.7, A.hareCrouch, A.hareHop)

        if (left < unit * 0.25 || entity.t > 7) {
          const den = world.byId(data.denId ?? 0)

          data.denId = 0

          if (den && den.state === 'den' && Math.abs(den.x - entity.x) < unit * 1.6) {
            entity.targetId = den.id
            world.setState(entity, 'mound')
            data.thumpAt = world.time + 1.6
          } else if (Math.random() < 0.4) {
            world.setState(entity, 'nibble')
            world.setAsset(entity, A.hare)
            entity.lift = 0
            data.waitFor = between(1.6, 2.8)
          } else {
            hareSit(entity, world)
          }
        }

        break
      }

      case 'nibble': {
        settleLift(entity, world, dt)

        if (threat && gap < unit * 7) {
          world.setState(entity, 'flat')
          world.setAsset(entity, A.hareFlat)
        } else if (entity.t > (data.waitFor ?? 2)) {
          hareSit(entity, world)
        }

        break
      }

      default: {
        settleLift(entity, world, dt)

        if (threat && gap < unit * 7) {
          // Thump the alarm, then decide.
          setFx(entity, 'thump', 0.5)

          for (const kin of world.entities) {
            if (
              kin !== entity &&
              (kin.species === 'hare' || kin.species === 'leveret') &&
              Math.abs(kin.x - entity.x) < unit * 10
            ) {
              kin.data.alarm = world.time + 3
            }
          }

          if (gap < unit * 4.5 || threat.targetId === entity.id) {
            hareBolt(entity, world, threat.x)
          } else {
            world.setState(entity, 'flat')
            world.setAsset(entity, A.hareFlat)
          }

          break
        }

        if (entity.t > (data.waitFor ?? 2)) {
          // A breathing snow mound is irresistible.
          const den = Math.random() < 0.6 ? nearX(world, entity, unit * 14, isDen) : null

          if (
            den &&
            !world.entities.some(
              (other) =>
                other.species === 'hare' && other.state === 'mound' && other.targetId === den.id,
            )
          ) {
            data.denId = den.id
            data.goalX = den.x
          } else {
            roam(entity, world, 7)
          }

          world.setState(entity, 'hop')
          break
        }

        // Left alone long enough, a pair raises leverets.
        if (
          entity.age > (data.litterAt ?? 30) &&
          world.count((other) => other.species === 'leveret') < caps.leveret &&
          world.count(isHare) < caps.hare &&
          world.canBreed()
        ) {
          data.litterAt = entity.age + between(50, 80)

          if (world.count(isHare) >= 2 || Math.random() < 0.4) {
            const young = world.spawn('leveret', { x: entity.x + coin() * unit * 1.2 })

            if (young) {
              young.targetId = entity.id
              setFx(young, 'heart', 1.2)
            }
          }
        }
      }
    }
  },
}

const leveret: EcoSpecies = {
  anchor: 'bottom',
  asset: A.leveret,
  countAs: null,
  layer: 'front',
  play: {
    ...steered,
    hop: { height: 0.5, rate: 3 },
    look: (entity, world, moving) => ({
      asset: entity.lift > world.unit * 0.15 ? A.leveretHop : A.leveret,
      state: moving ? 'hop' : 'sit',
    }),
    speed: 4.6,
  },
  rest(entity, world) {
    world.setState(entity, 'sit')
    world.setAsset(entity, A.leveret)
    entity.lift = 0
  },
  size: [1.4, 1.6],
  state: 'sit',
  tags: ['prey', 'mammal', 'walker'],
  tick(entity, world, dt) {
    const unit = world.unit
    const data = entity.data

    fxTick(entity, dt)

    if (entity.state === 'tossed') {
      if (fly(entity, world, dt)) {
        world.setState(entity, 'sit')
      }

      return
    }

    if (entity.age > growUp.leveret && entity.state === 'sit' && world.canBreed()) {
      const adult = world.spawn('hare', { facing: entity.facing, x: entity.x })

      if (adult) {
        setFx(adult, 'heart', 1)
      }

      world.remove(entity)

      return
    }

    let mother = world.byId(entity.targetId)

    if (!mother || mother.species !== 'hare') {
      mother = nearX(world, entity, unit * 60, isHare)
      entity.targetId = mother ? mother.id : null
    }

    // Does what the grown-up does: flat when it is flat, off when it bolts.
    const alarmed =
      (data.alarm ?? 0) > world.time ||
      (mother !== null && (mother.state === 'flat' || mother.state === 'hide')) ||
      awed(entity, world)

    if (
      takeStartle(entity) ||
      (mother && mother.state === 'bolt' && Math.abs(mother.x - entity.x) < unit * 6)
    ) {
      data.dashUntil = world.time + 1.4
    }

    if (world.time < (data.dashUntil ?? 0) && mother) {
      runToward(entity, world, mother.x - mother.facing * unit, unit * 6.6, dt)
      leapGait(entity, world, dt, 4, unit * 0.6, A.leveret, A.leveretHop)
      world.setState(entity, 'dash')

      return
    }

    if (alarmed) {
      settleLift(entity, world, dt)
      world.setAsset(entity, A.leveret)
      world.setState(entity, 'flat')

      return
    }

    const targetX = mother
      ? mother.x - mother.facing * unit * 1.6 + ((entity.id % 3) - 1) * unit * 0.8
      : (data.goalX ?? entity.x)

    if (Math.abs(targetX - entity.x) > unit * 0.6) {
      runToward(entity, world, targetX, unit * 3.4, dt)
      leapGait(entity, world, dt, 3.6, unit * 0.45, A.leveret, A.leveretHop)
      world.setState(entity, 'hop')
    } else {
      settleLift(entity, world, dt)
      world.setAsset(entity, A.leveret)
      world.setState(entity, 'sit')

      if (!mother && entity.t > 3) {
        roam(entity, world, 4)
      }
    }
  },
}

// ---------------------------------------------------------------------------------------
// Deer and fawn
// ---------------------------------------------------------------------------------------

const isDeer: Test = (other) =>
  other.species === 'deer' && other.state !== 'away' && other.state !== 'down'
const white = (entity: EcoEntity) => (entity.data.white ?? 0) > 0

function deerPose(entity: EcoEntity, world: EcoWorld, pose: keyof ReturnType<typeof deerArt>) {
  world.setAsset(entity, deerArt(white(entity))[pose])
}

// The nearest danger and how close it is. Wolves frozen mid-stalk are hard to see.
function deerDanger(entity: EcoEntity, world: EcoWorld, reach: number) {
  let best: EcoEntity | null = null
  let bestGap = reach

  for (const other of world.entities) {
    if (gone(other) || hidden(other)) {
      continue
    }

    let gap = Math.abs(other.x - entity.x)

    if (other.species === 'wolf') {
      if (other.state === 'feed' || other.state === 'pant') {
        gap *= 2
      } else if (other.state === 'freeze') {
        gap *= 2.6
      } else if (other.state === 'stalk') {
        gap *= 1.5
      }
    } else if (other.species === 'grizzly' && other.state !== 'den') {
      gap *= 1.8
    } else if (other.species !== 'wolverine') {
      continue
    }

    if (gap < bestGap) {
      best = other
      bestGap = gap
    }
  }

  return best
}

function deerBound(entity: EcoEntity, world: EcoWorld, fromX: number) {
  world.setState(entity, 'bound')
  entity.data.fleeDir = sideOf(entity.x - fromX)
  entity.data.turnAt = world.time + 0.5
  entity.data.calm = 0
  entity.data.shelterId = 0

  // One goes, they all go.
  for (const other of world.entities) {
    if (
      other !== entity &&
      isDeer(other) &&
      other.state !== 'bound' &&
      Math.abs(other.x - entity.x) < world.unit * 10
    ) {
      startle(other, fromX)
    }
  }
}

function deerAlert(entity: EcoEntity, world: EcoWorld, threat: EcoEntity) {
  world.setState(entity, 'alert')
  deerPose(entity, world, 'alert')
  entity.facing = sideOf(threat.x - entity.x)
  setFx(entity, 'alert', 0.7)

  for (const other of world.entities) {
    if (
      other !== entity &&
      (other.species === 'deer' || other.species === 'fawn') &&
      Math.abs(other.x - entity.x) < world.unit * 12
    ) {
      other.data.alarm = world.time + 3
    }
  }
}

function deerBrowse(entity: EcoEntity, world: EcoWorld) {
  world.setState(entity, 'browse')
  deerPose(entity, world, 'browse')
  entity.lift = 0
  entity.data.lookAt = world.time + between(2.2, 4.4)
}

function deerWalk(entity: EcoEntity, world: EcoWorld) {
  const unit = world.unit
  const friend = nearX(world, entity, unit * 80, isDeer)

  if (friend && Math.abs(friend.x - entity.x) > unit * 5) {
    entity.data.goalX = inside(
      world,
      friend.x + sideOf(entity.x - friend.x) * unit * between(1.8, 3.2),
      3,
    )
  } else {
    roam(entity, world, 5)
    entity.data.goalX = inside(world, entity.data.goalX ?? entity.x, 3)
  }

  world.setState(entity, 'walk')
  deerPose(entity, world, 'walk')
}

const isMoose: Test = (other) => other.species === 'moose'

const deer: EcoSpecies = {
  anchor: 'bottom',
  asset: art('deer'),
  hp: 3,
  init(entity, world) {
    const F = forest(world)

    F.deerCount += 1
    entity.data.tired = 0

    // The seventh deer, or one in fourteen, is the white stag.
    if ((entity.data.noFawn ?? 0) === 0 && (F.deerCount % 7 === 0 || Math.random() < 1 / 14)) {
      entity.data.white = 1
      entity.size = 5.2
    }

    deerPose(entity, world, 'walk')
    roam(entity, world, 4)

    // A doe comes with her fawn.
    if (
      !white(entity) &&
      (entity.data.noFawn ?? 0) === 0 &&
      world.count((other) => other.species === 'fawn') < caps.fawn
    ) {
      const fawn = world.spawn('fawn', {
        facing: entity.facing,
        x: entity.x - entity.facing * world.unit * 2.2,
      })

      if (fawn) {
        fawn.targetId = entity.id
      }
    }
  },
  layer: 'front',
  play: {
    ...steered,
    look: (entity, world, moving) => ({
      asset: deerArt(white(entity))[moving ? 'walk' : 'stand'],
      state: moving ? 'walk' : 'stand',
    }),
    release: deerWalk,
    speed: 4.4,
  },
  rest(entity, world) {
    entity.lift = 0
    world.setState(entity, 'browse')
    deerPose(entity, world, 'browse')
  },
  size: [4.7, 5.1],
  state: 'walk',
  style(entity) {
    return {
      '--timber-coat': white(entity)
        ? 'drop-shadow(0 0 0.35rem rgba(255, 236, 170, 0.95)) drop-shadow(0 0 0.1rem #ffffff)'
        : 'none',
    }
  },
  tags: ['deer', 'prey', 'mammal', 'walker'],
  tick(entity, world, dt) {
    const unit = world.unit
    const data = entity.data
    const ghost = white(entity)

    forest(world)
    fxTick(entity, dt)

    if (entity.state === 'down') {
      return
    }

    if (entity.state === 'away') {
      // Gone off into the trees. Back later from one side or the other.
      if (entity.t > (data.awayFor ?? 15)) {
        // Back in from whichever side is further from the wolves.
        const wolfX =
          nearX(world, entity, world.width * 2, isWolf)?.x ?? world.width * Math.random()
        const side = wolfX < world.width / 2 ? 1 : -1

        entity.x = side > 0 ? world.width + unit * 2 : -unit * 2
        entity.facing = side > 0 ? -1 : 1
        data.goalX = inside(world, side > 0 ? world.width * 0.72 : world.width * 0.28, 3)
        data.tired = 0
        world.setState(entity, 'walk')
        deerPose(entity, world, 'walk')
      }

      return
    }

    if (entity.state === 'fade') {
      // The white stag is not caught. It is simply not there any more.
      if (entity.t > 1.2) {
        data.awayFor = between(20, 30)
        entity.x = -unit * 6
        world.setState(entity, 'away')
      }

      return
    }

    shove(entity, world, dt)

    data.tired =
      entity.state === 'bound' && !ghost
        ? Math.min(1, (data.tired ?? 0) + dt / 10)
        : Math.max(0, (data.tired ?? 0) - dt / 14)

    if (entity.hp < entity.maxHp && entity.state !== 'bound' && chance(0.06, dt)) {
      world.heal(entity, 1)
    }

    if (awed(entity, world) && entity.state !== 'bound') {
      world.setState(entity, 'look')
      deerPose(entity, world, 'look')

      return
    }

    const threat = deerDanger(entity, world, unit * 15)
    const gap = threat ? Math.abs(threat.x - entity.x) : Number.POSITIVE_INFINITY
    const hunted = threat !== null && threat.targetId === entity.id && threat.state === 'chase'

    if (takeStartle(entity) && entity.state !== 'bound') {
      deerBound(entity, world, data.startleX ?? entity.x)
    }

    switch (entity.state) {
      case 'bound': {
        // Make for the moose, if there is one: nothing hunts in its shadow.
        let dir = sideOf(data.fleeDir ?? 1)
        const big = nearX(
          world,
          entity,
          unit * 20,
          (other) => isMoose(other) && other.state !== 'charge',
        )

        if (big && threat && sideOf(big.x - entity.x) === sideOf(entity.x - threat.x)) {
          dir = sideOf(big.x + sideOf(big.x - threat.x) * unit * 2.4 - entity.x)

          if (Math.abs(big.x + sideOf(big.x - threat.x) * unit * 2.4 - entity.x) < unit * 0.8) {
            data.shelterId = big.id
            entity.lift = 0
            world.setState(entity, 'shelter')
            deerPose(entity, world, 'look')
            break
          }
        } else if (
          threat &&
          gap > unit * 1.2 &&
          world.time >= (data.turnAt ?? 0) &&
          world.time >= (data.backUntil ?? 0)
        ) {
          const want = sideOf(entity.x - threat.x)

          if (want !== dir) {
            dir = want
            data.turnAt = world.time + 0.6
          }
        }

        if (atEdge(entity, world, dir) && world.time >= (data.backUntil ?? 0)) {
          if (ghost || entity.t < (world.width < unit * 40 ? 2.5 : 6) || Math.random() < 0.35) {
            // One long leap back, right over the pack.
            dir = dir === 1 ? -1 : 1
            data.backUntil = world.time + 1.4
            data.turnAt = world.time + 1.4
          } else {
            // Out of the clearing and away into the trees.
            data.awayFor = between(12, 20)
            entity.x = dir > 0 ? world.width + unit * 4 : -unit * 4
            entity.lift = 0
            world.setState(entity, 'away')
            break
          }
        }

        const leaping = world.time < (data.backUntil ?? 0)
        const burst = world.time < (data.burstUntil ?? 0) ? 1.25 : 1
        const stumble = world.time < (data.stumbleUntil ?? 0) ? 0.45 : 1
        const pace = (8.6 - 2.8 * (data.tired ?? 0)) * (leaping ? 1.25 : 1) * burst * stumble

        data.fleeDir = dir
        entity.facing = dir
        entity.x += dir * unit * pace * dt
        entity.y = groundLine(entity, world)
        leapGait(
          entity,
          world,
          dt,
          1.7,
          unit * (leaping ? 3.2 : 1.6),
          deerArt(ghost).gather,
          deerArt(ghost).leap,
        )

        if (!threat || gap > unit * 15) {
          data.calm = (data.calm ?? 0) + dt

          if ((data.calm ?? 0) > 1) {
            entity.lift = 0
            world.setState(entity, 'look')
            deerPose(entity, world, 'look')
          }
        } else {
          data.calm = 0
        }

        // The white stag, chased long enough, is simply gone.
        if (ghost && hunted && entity.t > 7) {
          setFx(entity, 'fade', 1.2)
          world.setState(entity, 'fade')
          snowPuff(world, entity.x, 4)

          for (const other of world.entities) {
            if (other.species === 'wolf' && other.targetId === entity.id) {
              other.targetId = null
              world.setState(other, 'lost')
            }
          }
        }

        break
      }

      case 'shelter': {
        const big = world.byId(data.shelterId ?? 0)

        entity.lift = 0

        if (!big || big.state === 'charge' || !threat || gap > unit * 16) {
          if (entity.t > 1.5) {
            deerBrowse(entity, world)
          }

          break
        }

        // Peeking out from behind the moose at the wolves.
        entity.facing = sideOf(threat.x - entity.x)
        entity.x = inside(world, big.x + sideOf(big.x - threat.x) * unit * 2.4)
        big.data.irk = Math.max(big.data.irk ?? 0, 1.6)
        big.data.irkX = threat.x

        break
      }

      case 'alert': {
        // Stamp and stare: the beat before the break.
        settleLift(entity, world, dt)

        if (!threat) {
          if (entity.t > 1.4) {
            deerBrowse(entity, world)
          }
        } else if (entity.t > 0.8 || gap < unit * 5 || hunted) {
          deerBound(entity, world, threat.x)
        }

        break
      }

      case 'look': {
        // Head up, ears turning. Anything moving gets seen.
        settleLift(entity, world, dt)

        if (threat && (gap < unit * 11 || hunted)) {
          deerAlert(entity, world, threat)
        } else if (entity.t > (data.lookFor ?? 1.3)) {
          deerBrowse(entity, world)
        }

        break
      }

      case 'browse': {
        settleLift(entity, world, dt)

        // Head down, the deer only notices what is close or loud.
        if (threat && (gap < unit * 5 || hunted)) {
          deerAlert(entity, world, threat)
        } else if ((data.alarm ?? 0) > world.time || world.time >= (data.lookAt ?? 0)) {
          data.lookFor = between(1, 1.7)
          world.setState(entity, 'look')
          deerPose(entity, world, 'look')
        } else if (entity.t > 9) {
          deerWalk(entity, world)
        }

        break
      }

      default: {
        settleLift(entity, world, dt)

        if (threat && gap < unit * 9) {
          deerAlert(entity, world, threat)
          break
        }

        const left = runToward(
          entity,
          world,
          data.goalX ?? entity.x,
          unit * (ghost ? 1.3 : 1.8),
          dt,
        )

        if (left < unit * 0.3 || entity.t > 9) {
          deerBrowse(entity, world)
        }
      }
    }
  },
}

const fawn: EcoSpecies = {
  anchor: 'bottom',
  asset: A.fawn,
  countAs: null,
  hp: 2,
  layer: 'front',
  play: {
    ...steered,
    look: (entity, world, moving) => ({ asset: moving ? A.fawnWalk : A.fawn }),
    speed: 4,
  },
  rest(entity, world) {
    world.setState(entity, 'stand')
    world.setAsset(entity, A.fawn)
    entity.lift = 0
  },
  size: [2.6, 2.8],
  state: 'stand',
  tags: ['deer', 'prey', 'mammal', 'walker'],
  tick(entity, world, dt) {
    const unit = world.unit
    const data = entity.data

    fxTick(entity, dt)
    shove(entity, world, dt)

    if (entity.age > growUp.fawn && entity.state === 'stand' && world.canBreed()) {
      const adult = world.spawn('deer', { data: { noFawn: 1 }, facing: entity.facing, x: entity.x })

      if (adult) {
        setFx(adult, 'heart', 1.2)
      }

      world.remove(entity)

      return
    }

    let mother = world.byId(entity.targetId)

    if (!mother || mother.species !== 'deer' || mother.state === 'away') {
      mother = nearX(world, entity, unit * 80, isDeer)
      entity.targetId = mother ? mother.id : entity.targetId
    }

    const wolfNear = nearX(world, entity, unit * 13, (other) => isWolf(other) && !hidden(other))
    const chaser = nearX(
      world,
      entity,
      unit * 6,
      (other) => isWolf(other) && other.targetId === entity.id,
    )

    if (chaser) {
      // Found. Up and running for its mother, and she comes back for it.
      world.setState(entity, 'run')
      data.hidden = 0

      if (mother && Math.abs(mother.x - entity.x) < unit * 30) {
        mother.data.defendId = chaser.id
      }
    }

    switch (entity.state) {
      case 'run': {
        const dir = mother
          ? sideOf(mother.x - entity.x)
          : chaser
            ? sideOf(entity.x - chaser.x)
            : entity.facing

        entity.facing = dir
        entity.x += dir * unit * 6.6 * dt
        entity.y = groundLine(entity, world)
        keepOnScene(entity, world)
        leapGait(entity, world, dt, 2.4, unit * 1.1, A.fawn, A.fawnLeap)

        if (!chaser && entity.t > 1.4) {
          entity.lift = 0
          world.setState(entity, 'stand')
        }

        break
      }

      case 'hide': {
        // Flat in the snow, chin down, eyes open. It does not move until it is found or the
        // danger has passed.
        entity.lift = 0
        world.setAsset(entity, A.fawnLie)
        data.hidden = 1

        if (!wolfNear && entity.t > 2.5 && !awed(entity, world)) {
          data.hidden = 0
          world.setState(entity, 'stand')
        }

        break
      }

      default: {
        // Wolves about, or mother has given the alarm: drop flat where it stands.
        if (wolfNear || (data.alarm ?? 0) > world.time || awed(entity, world)) {
          world.setState(entity, 'hide')
          break
        }

        const targetX = mother ? mother.x - mother.facing * unit * 2.2 : entity.x

        if (Math.abs(targetX - entity.x) > unit * 0.7) {
          runToward(
            entity,
            world,
            targetX,
            unit * (Math.abs(targetX - entity.x) > unit * 6 ? 4.4 : 2.2),
            dt,
          )
          world.setAsset(entity, A.fawnWalk)
          entity.lift = 0
        } else {
          world.setAsset(entity, A.fawn)
          entity.facing = mother ? mother.facing : entity.facing
          settleLift(entity, world, dt)
        }
      }
    }
  },
}

// ---------------------------------------------------------------------------------------
// Fox and kits
// ---------------------------------------------------------------------------------------

const isFox: Test = (other) => other.species === 'red-fox'

// The fox keeps out of reach of anything bigger. How far depends on who it is.
function foxBoss(entity: EcoEntity, world: EcoWorld) {
  const unit = world.unit
  let best: EcoEntity | null = null
  let bestSlack = 0

  for (const other of world.entities) {
    if (gone(other) || hidden(other)) {
      continue
    }

    let limit = 0

    if (other.species === 'wolf' && other.state !== 'brawl') {
      limit = unit * (other.state === 'feed' || other.state === 'snarl' ? 3.4 : 6)
    } else if (other.species === 'grizzly' && other.state !== 'den') {
      limit = unit * 5.5
    } else if (other.species === 'moose' || other.species === 'wolverine') {
      limit = unit * 4.6
    } else {
      continue
    }

    const slack = limit - Math.abs(other.x - entity.x)

    if (slack > bestSlack) {
      best = other
      bestSlack = slack
    }
  }

  return best
}

function foxTrot(entity: EcoEntity, world: EcoWorld) {
  world.setState(entity, 'trot')
  world.setAsset(entity, variant(entity, A.foxTrot, A.foxTrotB))
  entity.tilt = 0
  entity.lift = 0
  roam(entity, world, 9)
}

function foxRun(entity: EcoEntity, world: EcoWorld) {
  world.setAsset(entity, variant(entity, A.foxRun, A.foxRunB))
}

// The kits copy everything she does, a beat late and badly.
function kitsCopy(world: EcoWorld, mother: EcoEntity) {
  for (const other of world.entities) {
    if (
      other.species === 'kit' &&
      !gone(other) &&
      other.targetId === mother.id &&
      other.state === 'follow'
    ) {
      other.data.copyAt = world.time + between(0.25, 0.6)
      other.data.copyX = inside(world, other.x + mother.facing * world.unit * between(1.6, 2.8))
    }
  }
}

function foxLand(entity: EcoEntity, world: EcoWorld) {
  const unit = world.unit
  const data = entity.data
  const prey = world.byId(entity.targetId)

  entity.lift = 0
  entity.tilt = 0
  snowPuff(world, entity.x + entity.facing * unit, 2.6)

  // That was not a vole.
  if (prey && prey.species === 'grizzly') {
    prey.data.waker = entity.id
    wakeBear(prey, world, true)
    toss(entity, world, prey.x, 5.4)
    setFx(entity, 'alert', 1)
    data.terror = world.time + 5
    slapstick(world, entity.x)

    return
  }

  world.setState(entity, 'dive')
  world.setAsset(entity, A.foxDive)
  data.outcome = 0

  if (prey && !hidden(prey) && Math.abs(prey.x - entity.x) < unit * 2.1 && Math.random() < 0.62) {
    world.remove(prey)
    data.outcome = 1
  } else {
    if (prey) {
      startle(prey, entity.x)
    }

    data.outcome = Math.random() < 0.4 ? 3 : 2
  }

  data.mouseAt = world.time + (data.outcome === 1 ? between(14, 22) : between(3, 5))
}

const redFox: EcoSpecies = {
  anchor: 'bottom',
  asset: A.fox,
  hp: 3,
  init(entity, world) {
    entity.data.hunger = between(0.4, 0.7)
    entity.data.mouseAt = world.time + between(0.6, 1.6)
    world.setAsset(entity, variant(entity, A.foxTrot, A.foxTrotB))
    roam(entity, world, 8)

    // A vixen brings her kits.
    const room = caps.kit - world.count((other) => other.species === 'kit')

    if ((entity.data.noKits ?? 0) === 0 && room > 0 && world.count(isFox) === 0) {
      for (let i = 0; i < Math.min(2, room); i += 1) {
        const kit = world.spawn('kit', {
          facing: entity.facing,
          x: entity.x - entity.facing * world.unit * (1.6 + i * 1.3),
        })

        if (kit) {
          kit.targetId = entity.id
        }
      }
    }
  },
  layer: 'front',
  play: {
    ...steered,
    look: (entity, world, moving) => ({
      asset: moving ? variant(entity, A.foxTrot, A.foxTrotB) : A.fox,
      state: moving ? 'trot' : 'stand',
    }),
    release: foxTrot,
    speed: 5.2,
  },
  rest(entity, world) {
    entity.lift = 0
    entity.tilt = 0
    world.setState(entity, 'stand')
    world.setAsset(entity, A.fox)
  },
  size: [3.9, 4.2],
  state: 'trot',
  strongVs: ['vole', 'hare'],
  tags: ['predator', 'scavenger', 'mammal', 'walker'],
  tick(entity, world, dt) {
    const unit = world.unit
    const data = entity.data

    forest(world)
    fxTick(entity, dt)

    if (entity.state === 'tossed') {
      world.setAsset(entity, A.foxTumble)

      if (fly(entity, world, dt)) {
        if (data.doomed) {
          fall(entity, world)

          return
        }

        world.setState(entity, 'flee')
        foxRun(entity, world)
        data.awayX = data.startleX ?? entity.x - entity.facing * unit
      }

      return
    }

    const committed = entity.state === 'leap' || entity.state === 'dive' || entity.state === 'stuck'

    if (entity.state !== 'leap') {
      shove(entity, world, dt)
    }

    data.hunger = Math.min(1, (data.hunger ?? 0.5) + dt / 35)

    if (entity.hp < entity.maxHp && chance(0.05, dt)) {
      world.heal(entity, 1)
    }

    if (takeStartle(entity) && !committed) {
      world.setState(entity, 'flee')
      foxRun(entity, world)
      data.awayX = data.startleX ?? entity.x
    }

    const boss = committed || entity.state === 'flee' ? null : foxBoss(entity, world)

    if (boss) {
      world.setState(entity, 'flee')
      foxRun(entity, world)
      data.awayX = boss.x
    }

    switch (entity.state) {
      case 'flee': {
        const terror = world.time < (data.terror ?? 0)

        runAway(entity, world, data.awayX ?? entity.x, unit * (terror ? 7.6 : 6), dt)

        if (atEdge(entity, world, entity.facing)) {
          data.awayX = entity.x + entity.facing * unit
        }

        if ((!terror && entity.t > 1.4) || entity.t > 5) {
          data.fullUntil = Math.max(data.fullUntil ?? 0, world.time + between(2, 4))
          foxTrot(entity, world)
        }

        break
      }

      case 'listen': {
        // One: the head cocks, the ears find it.
        const prey = world.byId(entity.targetId)

        if (!prey || hidden(prey) || (prey.species === 'grizzly' && prey.state !== 'den')) {
          foxTrot(entity, world)
          break
        }

        entity.facing = sideOf(prey.x - entity.x)

        if (Math.abs(prey.x - entity.x) > unit * 4.8) {
          runToward(entity, world, prey.x, unit * 2, dt)
        } else if (entity.t > 1.3) {
          world.setState(entity, 'crouch')
          world.setAsset(entity, A.foxCrouch)
        }

        break
      }

      case 'crouch': {
        // The wiggle before the spring.
        if (entity.t > 0.5) {
          const prey = world.byId(entity.targetId)
          const lead =
            prey && prey.species === 'vole' && prey.state === 'tunnel'
              ? prey.facing * unit * 0.8
              : 0

          data.fromX = entity.x
          data.toX = prey
            ? clamp(prey.x + lead, entity.x - unit * 5, entity.x + unit * 5)
            : entity.x + entity.facing * unit * 3
          world.setState(entity, 'leap')
          world.setAsset(entity, A.foxLeap)
          kitsCopy(world, entity)
        }

        break
      }

      case 'leap': {
        // Two: up, high, over the top.
        const k = Math.min(1, entity.t / 0.7)

        entity.x =
          (data.fromX ?? entity.x) + ((data.toX ?? entity.x) - (data.fromX ?? entity.x)) * k
        entity.y = groundLine(entity, world)
        entity.lift = unit * 4.2 * 4 * k * (1 - k)
        entity.tilt = -20 + 110 * k

        if (k >= 1) {
          foxLand(entity, world)
        }

        break
      }

      case 'dive': {
        // Three: nose first into the drift. What comes up depends on what was down there.
        if (entity.t > 0.8) {
          if (data.outcome === 1) {
            world.setState(entity, 'gulp')
            world.setAsset(entity, A.foxGulp)
            data.hunger = Math.max(0, (data.hunger ?? 0) - 0.5)
          } else if (data.outcome === 3) {
            world.setState(entity, 'stuck')
            world.setAsset(entity, A.foxStuck)
            slapstick(world, entity.x)
          } else {
            world.setState(entity, 'snowface')
            world.setAsset(entity, A.foxSnowface)
          }
        }

        break
      }

      case 'stuck': {
        // Wedged. Legs going.
        if (entity.t > 2.2) {
          snowPuff(world, entity.x, 2.4)
          world.setState(entity, 'snowface')
          world.setAsset(entity, A.foxSnowface)
        }

        break
      }

      case 'snowface':
      case 'gulp': {
        if (entity.t > 1.5) {
          foxTrot(entity, world)
        }

        break
      }

      case 'chase': {
        const prey = world.byId(entity.targetId)

        if (!prey || hidden(prey) || entity.t > 4.6) {
          data.chaseAt = world.time + between(6, 10)
          foxTrot(entity, world)
          break
        }

        const stumbling = world.time < (data.stumbleUntil ?? 0)

        if (stumbling && (data.tumbled ?? 0) < world.time) {
          // Wrong-footed by the jink: a face-plant into the snow.
          data.tumbled = world.time + 2
          world.setState(entity, 'snowface')
          world.setAsset(entity, A.foxSnowface)
          snowPuff(world, entity.x + entity.facing * unit, 2)
          slapstick(world, entity.x)
          data.chaseAt = world.time + between(6, 9)
          break
        }

        foxRun(entity, world)
        runToward(entity, world, prey.x, unit * (entity.t < 1 ? 9.6 : 7.6), dt)

        if (Math.abs(prey.x - entity.x) < unit && prey.lift < unit * 1.2) {
          world.damage(entity, prey, 2)

          if (prey.dying) {
            data.hunger = 0
            world.setState(entity, 'gulp')
            world.setAsset(entity, A.foxGulp)
          }
        }

        break
      }

      case 'scavenge': {
        const meal = world.byId(entity.targetId)

        if (!meal || (meal.data.food ?? 0) <= 0.05) {
          foxTrot(entity, world)
          break
        }

        const owner = carcassOwner(world, meal)
        const side = sideOf(entity.x - meal.x)

        if (owner && world.time >= (data.dartAt ?? 0)) {
          // Waiting, just out of reach.
          const holdX = inside(world, meal.x + side * unit * 7)

          if (runToward(entity, world, holdX, unit * 3, dt) < unit * 0.5) {
            entity.facing = sideOf(meal.x - entity.x)
            world.setAsset(entity, A.foxListen)

            // When nobody is looking: dart in.
            if (owner.facing !== sideOf(entity.x - owner.x) && chance(0.4, dt)) {
              data.dartAt = world.time + 3
            }
          } else {
            world.setAsset(entity, variant(entity, A.foxTrot, A.foxTrotB))
          }
        } else {
          foxRun(entity, world)

          if (
            runToward(entity, world, meal.x + side * unit * 1.2, unit * (owner ? 8 : 3.4), dt) <
            unit * 0.4
          ) {
            eatFrom(meal, 0.25)
            data.hunger = Math.max(0, (data.hunger ?? 0) - 0.35)

            if (owner) {
              // Snatched a mouthful from under the nose of whoever owns it.
              setFx(owner, 'snap', 0.4)
              owner.facing = sideOf(entity.x - owner.x)
              world.setState(entity, 'flee')
              data.awayX = meal.x
              data.dartAt = world.time + between(4, 7)
            } else {
              world.setState(entity, 'eat')
              world.setAsset(entity, A.foxCrouch)
            }
          }
        }

        if (entity.t > 30) {
          data.fullUntil = world.time + 12
          foxTrot(entity, world)
        }

        break
      }

      case 'eat': {
        const meal = world.byId(entity.targetId)

        if (!meal || (meal.data.food ?? 0) <= 0.05 || entity.t > 6 || (data.hunger ?? 0) <= 0.02) {
          data.fullUntil = world.time + between(18, 28)
          foxTrot(entity, world)
          break
        }

        eatFrom(meal, 0.05 * dt)
        data.hunger = Math.max(0, (data.hunger ?? 0) - dt / 6)

        break
      }

      default: {
        if (awed(entity, world)) {
          world.setAsset(entity, A.fox)
          break
        }

        world.setAsset(entity, variant(entity, A.foxTrot, A.foxTrotB))

        if (
          runToward(entity, world, data.goalX ?? entity.x, unit * 2.3, dt) < unit * 0.4 ||
          world.time >= (data.goalAt ?? 0)
        ) {
          data.goalAt = world.time + between(4, 7)
          roam(entity, world, 9)
        }

        if (world.time < (data.thinkAt ?? 0)) {
          break
        }

        data.thinkAt = world.time + 0.3

        // Mousing first: a fox can never walk past a vole. Or a snoring snowdrift.
        if (world.time >= (data.mouseAt ?? 0)) {
          const prey =
            (Math.random() < 0.6 ? nearX(world, entity, unit * 24, isDen) : null) ??
            nearX(world, entity, unit * 12, (other) => isVole(other) && !hidden(other))

          if (prey) {
            entity.targetId = prey.id
            world.setState(entity, 'listen')
            world.setAsset(entity, A.foxListen)
            break
          }
        }

        if ((data.hunger ?? 0) > 0.4 && world.time >= (data.chaseAt ?? 0)) {
          const prey = nearX(
            world,
            entity,
            unit * 8,
            (other) =>
              isHare(other) &&
              !hidden(other) &&
              (other.state !== 'flat' || Math.abs(other.x - entity.x) < unit * 3),
          )

          if (prey) {
            entity.targetId = prey.id
            world.setState(entity, 'chase')
            break
          }
        }

        if ((data.hunger ?? 0) > 0.2 && world.time >= (data.fullUntil ?? 0)) {
          const meal = findCarcass(entity, world, unit * 20)

          if (meal) {
            entity.targetId = meal.id
            world.setState(entity, 'scavenge')
          }
        }
      }
    }
  },
}

const kit: EcoSpecies = {
  anchor: 'bottom',
  asset: A.kit,
  countAs: null,
  layer: 'front',
  play: {
    ...steered,
    look: (entity, world, moving) => ({ asset: moving ? A.kitTrot : A.kit }),
    speed: 4.2,
  },
  rest(entity, world) {
    entity.lift = 0
    entity.tilt = 0
    world.setState(entity, 'follow')
    world.setAsset(entity, A.kit)
  },
  size: [2, 2.2],
  state: 'follow',
  tags: ['mammal', 'walker'],
  tick(entity, world, dt) {
    const unit = world.unit
    const data = entity.data

    fxTick(entity, dt)

    if (entity.state === 'tossed') {
      if (fly(entity, world, dt)) {
        world.setState(entity, 'follow')
      }

      return
    }

    if (entity.age > growUp.kit && entity.state === 'follow' && world.canBreed()) {
      const adult = world.spawn('red-fox', {
        data: { noKits: 1 },
        facing: entity.facing,
        x: entity.x,
      })

      if (adult) {
        setFx(adult, 'heart', 1)
      }

      world.remove(entity)

      return
    }

    let mother = world.byId(entity.targetId)

    if (!mother || mother.species !== 'red-fox') {
      mother = nearX(world, entity, unit * 80, isFox)
      entity.targetId = mother ? mother.id : null
    }

    switch (entity.state) {
      case 'leap': {
        // The copy: same arc, half the height, none of the aim.
        const k = Math.min(1, entity.t / 0.5)

        entity.x =
          (data.fromX ?? entity.x) + ((data.copyX ?? entity.x) - (data.fromX ?? entity.x)) * k
        entity.y = groundLine(entity, world)
        entity.lift = unit * 2 * 4 * k * (1 - k)
        entity.tilt = -20 + 80 * k

        if (k >= 1) {
          entity.lift = 0
          entity.tilt = 0
          snowPuff(world, entity.x, 1.4)

          if (Math.random() < 0.55) {
            world.setState(entity, 'flop')
            world.setAsset(entity, A.kitFlop)
            setFx(entity, 'dazed', 1.4)
          } else {
            world.setState(entity, 'dive')
            world.setAsset(entity, A.kitDive)
          }

          slapstick(world, entity.x)
        }

        break
      }

      case 'flop':
      case 'dive': {
        if (entity.t > 1.6) {
          world.setState(entity, 'follow')
        }

        break
      }

      default: {
        if (world.time >= (data.copyAt ?? Number.POSITIVE_INFINITY)) {
          data.copyAt = Number.POSITIVE_INFINITY
          data.fromX = entity.x
          entity.facing = sideOf((data.copyX ?? entity.x) - entity.x)
          world.setState(entity, 'leap')
          world.setAsset(entity, A.kitLeap)
          break
        }

        if (!mother) {
          world.setAsset(entity, A.kit)
          break
        }

        // Keep behind her; hurry when she runs.
        const behind = mother.x - mother.facing * unit * (1.8 + (entity.id % 2) * 1.2)
        const far = Math.abs(behind - entity.x)

        if (far > unit * 0.6) {
          runToward(
            entity,
            world,
            behind,
            unit * (far > unit * 5 || mother.state === 'flee' ? 7 : 2.6),
            dt,
          )
          world.setAsset(entity, A.kitTrot)
        } else {
          entity.facing = mother.facing
          world.setAsset(entity, A.kit)
        }
      }
    }
  },
}

// ---------------------------------------------------------------------------------------
// Raven
// ---------------------------------------------------------------------------------------

const standY = (bird: EcoEntity, world: EcoWorld) =>
  world.groundY + (bird.data.foot ?? 0) - world.heightOf(bird) / 2

function flyTo(
  entity: EcoEntity,
  world: EcoWorld,
  x: number,
  y: number,
  speed: number,
  dt: number,
  agility: number,
) {
  const gap = steer(entity, x, y, speed, dt, agility)

  integrate(entity, dt)
  entity.x = clamp(entity.x, 0, world.width)
  faceTravel(entity)
  entity.tilt = clamp((entity.vy / Math.max(1, speed)) * 22, -18, 18)

  return gap
}

function landBird(entity: EcoEntity, x: number, y: number) {
  entity.x = x
  entity.y = y
  entity.vx = 0
  entity.vy = 0
  entity.tilt = 0
}

// Where a bird sits on a pine: slot 0 is the very top, 1 and 2 are boughs.
function perchSpot(world: EcoWorld, bird: EcoEntity, tree: EcoEntity, slot: number) {
  const width = world.widthOf(tree)
  const height = world.heightOf(tree)
  const half = world.heightOf(bird) / 2

  if (slot === 0) {
    return { x: tree.x, y: tree.y - height * 0.9 - half }
  }

  return slot === 1
    ? { x: tree.x - width * 0.17, y: tree.y - height * 0.5 - half }
    : { x: tree.x + width * 0.22, y: tree.y - height * 0.33 - half }
}

function freeSlot(world: EcoWorld, bird: EcoEntity, tree: EcoEntity) {
  for (const slot of [1, 2, 0]) {
    const taken = world.entities.some(
      (other) =>
        other !== bird &&
        !gone(other) &&
        other.data.perchId === tree.id &&
        other.data.slot === slot,
    )

    if (!taken) {
      return slot
    }
  }

  return -1
}

function ravenFly(entity: EcoEntity, world: EcoWorld) {
  entity.data.perchId = 0
  entity.data.slot = -1
  entity.data.flyFor = between(6, 11)
  entity.data.goalAt = 0
  entity.vy = Math.min(entity.vy, -world.unit * 2.5)
  entity.targetId = null
  world.setState(entity, 'fly')
  world.setAsset(entity, variant(entity, A.ravenFly, A.ravenFlyB))
}

function ravenLand(entity: EcoEntity, world: EcoWorld) {
  const tree = nearX(
    world,
    entity,
    world.unit * 30,
    (other) => isGrownPine(other) && freeSlot(world, entity, other) >= 0,
  )
  const moose =
    Math.random() < 0.3
      ? nearX(
          world,
          entity,
          world.unit * 26,
          (other) => isMoose(other) && (other.state === 'browse' || other.state === 'walk'),
        )
      : null

  if (
    moose &&
    !world.entities.some((other) => other.species === 'raven' && other.data.perchId === moose.id)
  ) {
    // On the moose's antlers. It will not stand for it long.
    entity.data.perchId = moose.id
    entity.data.slot = 9
  } else if (tree) {
    entity.data.perchId = tree.id
    entity.data.slot = freeSlot(world, entity, tree)
  } else {
    entity.data.perchId = -1
    entity.data.slot = -1
    entity.data.goalX = inside(world, entity.x + between(-6, 6) * world.unit)
  }

  world.setState(entity, 'toPerch')
}

function perchPoint(entity: EcoEntity, world: EcoWorld) {
  const id = entity.data.perchId ?? 0

  if (id === -1) {
    return { x: entity.data.goalX ?? entity.x, y: standY(entity, world) }
  }

  const host = world.byId(id)

  if (!host) {
    return null
  }

  if (host.species === 'moose') {
    return {
      x: host.x + host.facing * world.widthOf(host) * 0.24,
      y: host.y - host.lift - world.heightOf(host) * 0.86 - world.heightOf(entity) * 0.3,
    }
  }

  if (!isGrownPine(host)) {
    return null
  }

  return perchSpot(world, entity, host, entity.data.slot ?? 1)
}

// Something worth dropping everything for. Returns true when the raven changed its plan.
function ravenThink(entity: EcoEntity, world: EcoWorld) {
  const unit = world.unit
  const data = entity.data

  if (world.time >= (data.fedUntil ?? 0)) {
    const meal = findCarcass(entity, world, unit * 24)

    if (meal) {
      entity.targetId = meal.id
      data.perchId = 0
      data.slot = -1
      data.landSide = coin()
      world.setState(entity, 'toCarcass')
      world.setAsset(entity, variant(entity, A.ravenFly, A.ravenFlyB))

      return true
    }
  }

  // Show the wolves where the deer are.
  if (world.time >= (data.scoutAt ?? 0) && world.count(isWolf) > 0) {
    data.scoutAt = world.time + between(14, 22)

    const prey = nearX(
      world,
      entity,
      unit * 50,
      (other) => isDeer(other) && (other.data.marked ?? 0) < world.time,
    )

    if (prey && !world.entities.some((other) => isWolf(other) && other.targetId === prey.id)) {
      entity.targetId = prey.id
      data.perchId = 0
      world.setState(entity, 'scout')
      world.setAsset(entity, variant(entity, A.ravenFly, A.ravenFlyB))

      return true
    }
  }

  if (world.time >= (data.mobAt ?? 0)) {
    const owl = nearX(
      world,
      entity,
      unit * 18,
      (other) => other.species === 'grey-owl' && other.state !== 'leave',
    )

    if (owl) {
      entity.targetId = owl.id
      data.perchId = 0
      data.mobUntil = world.time + between(4, 7)
      data.orbit = between(0, 6)
      world.setState(entity, 'mob')
      world.setAsset(entity, variant(entity, A.ravenFly, A.ravenFlyB))

      return true
    }
  }

  // A sleeping bear's nose, poking out of the snow. Peck it.
  if (Math.random() < 0.08) {
    const den = nearX(world, entity, unit * 20, isDen)

    if (den && den.t > 8) {
      entity.targetId = den.id
      data.perchId = 0
      world.setState(entity, 'tease')
      world.setAsset(entity, variant(entity, A.ravenFly, A.ravenFlyB))

      return true
    }
  }

  return false
}

// Where to be when there is nothing to eat: over the wolves, who will fix that.
function ravenGoal(entity: EcoEntity, world: EcoWorld) {
  const unit = world.unit
  const data = entity.data
  const wolf = nearX(world, entity, unit * 70, isWolf)

  if (wolf) {
    data.goalX = inside(world, wolf.x + (data.followDx ?? 0), 1)
    data.goalY = world.groundY - (data.followH ?? unit * 6)

    return
  }

  if (
    Math.hypot((data.goalX ?? entity.x) - entity.x, (data.goalY ?? entity.y) - entity.y) <
      unit * 1.5 ||
    world.time >= (data.goalAt ?? 0)
  ) {
    data.goalAt = world.time + between(3, 6)
    data.goalX = between(world.width * 0.08, world.width * 0.92)
    data.goalY = between(world.skyTop + unit * 3, world.groundY - unit * 6)
  }
}

function ravenHopTo(entity: EcoEntity, world: EcoWorld, toX: number, dt: number) {
  const unit = world.unit
  const dx = toX - entity.x
  const floor = standY(entity, world)

  if (Math.abs(dx) < unit * 0.25) {
    entity.y = floor

    return true
  }

  entity.facing = sideOf(dx)
  entity.x += Math.sign(dx) * Math.min(Math.abs(dx), unit * 3.4 * dt)
  entity.data.hop = (entity.data.hop ?? 0) + dt * 13
  entity.y = floor - Math.abs(Math.sin(entity.data.hop ?? 0)) * unit * 0.35

  return false
}

const raven: EcoSpecies = {
  anchor: 'center',
  asset: A.raven,
  init(entity, world) {
    const unit = world.unit

    entity.data.foot = between(0.15, 0.8) * unit
    entity.data.zBoost = world.height
    entity.data.followDx = between(-3.5, 3.5) * unit
    entity.data.followH = between(5, 8) * unit
    entity.data.flyFor = between(5, 9)
    entity.data.mobAt = world.time + between(3, 8)
    entity.data.scoutAt = world.time + between(4, 9)
    entity.data.perchId = 0
    entity.data.slot = -1

    if (entity.state === 'perch') {
      const tree = nearX(world, entity, unit * 20, isGrownPine)

      if (tree) {
        entity.data.perchId = tree.id
        entity.data.slot = 1
        const spot = perchSpot(world, entity, tree, 1)
        landBird(entity, spot.x, spot.y)
        world.setAsset(entity, A.raven)
        entity.data.perchFor = between(8, 14)

        return
      }
    }

    entity.state = 'fly'
    entity.y = between(world.skyTop + unit * 2, world.groundY - unit * 7)
    world.setAsset(entity, variant(entity, A.ravenFly, A.ravenFlyB))
  },
  layer: 'front',
  play: {
    look: (entity) => ({ asset: variant(entity, A.ravenFly, A.ravenFlyB), state: 'fly' }),
    release: ravenFly,
    speed: 8,
    take(entity) {
      entity.data.perchId = 0
      entity.data.slot = -1
    },
  },
  rest(entity, world) {
    landBird(entity, entity.x, standY(entity, world))
    world.setState(entity, 'stand')
    world.setAsset(entity, A.raven)
  },
  size: [2.6, 2.9],
  state: 'fly',
  tags: ['bird', 'flyer', 'scavenger'],
  tick(entity, world, dt) {
    const unit = world.unit
    const data = entity.data
    const grounded =
      entity.state === 'perch' ||
      entity.state === 'peck' ||
      entity.state === 'wait' ||
      entity.state === 'stand'

    forest(world)
    fxTick(entity, dt)

    // Somebody just fell on their face. Laugh.
    if ((data.laughAt ?? 0) > 0 && world.time >= (data.laughAt ?? 0)) {
      data.laughAt = 0

      if (grounded) {
        data.resume = entity.state === 'perch' ? 1 : 0
        world.setState(entity, 'laugh')
      }

      setFx(entity, 'call', 1.2)
    }

    switch (entity.state) {
      case 'laugh': {
        world.setAsset(entity, A.ravenCaw)

        if (entity.t > 1.3) {
          world.setAsset(entity, A.raven)
          world.setState(entity, data.resume ? 'perch' : 'stand')
        }

        if (data.resume) {
          const spot = perchPoint(entity, world)

          if (spot) {
            landBird(entity, spot.x, spot.y)
          }
        }

        break
      }

      case 'perch': {
        const spot = perchPoint(entity, world)
        const host = world.byId(data.perchId ?? 0)

        if (!spot || (host && host.state === 'dump')) {
          ravenFly(entity, world)
          break
        }

        landBird(entity, spot.x, spot.y)
        world.setAsset(entity, A.raven)

        if (host && host.species === 'moose') {
          entity.facing = host.facing
          host.data.irk = (host.data.irk ?? 0) + dt * 0.45
          host.data.irkX = host.x - host.facing * unit
        }

        if (world.time >= (data.thinkAt ?? 0)) {
          data.thinkAt = world.time + 0.5

          if (ravenThink(entity, world)) {
            break
          }
        }

        if (entity.t > (data.perchFor ?? 9)) {
          ravenFly(entity, world)
        } else if (chance(0.06, dt)) {
          setFx(entity, 'call', 0.7)
        }

        break
      }

      case 'stand': {
        landBird(entity, entity.x, standY(entity, world))

        if (entity.t > 3) {
          ravenFly(entity, world)
        }

        break
      }

      case 'toPerch': {
        const spot = perchPoint(entity, world)

        if (!spot) {
          ravenFly(entity, world)
          break
        }

        if (flyTo(entity, world, spot.x, spot.y, unit * 6, dt, 4) < unit * 0.45) {
          landBird(entity, spot.x, spot.y)
          world.setState(entity, 'perch')
          world.setAsset(entity, A.raven)
          data.perchFor = between(7, 14)
        } else if (entity.t > 9) {
          ravenFly(entity, world)
        }

        break
      }

      case 'scout': {
        // Circling over a deer, calling: here, here.
        const prey = world.byId(entity.targetId)

        if (!prey || !isDeer(prey) || entity.t > 9) {
          ravenFly(entity, world)
          break
        }

        data.orbit = (data.orbit ?? 0) + dt * 2.4
        flyTo(
          entity,
          world,
          prey.x + Math.cos(data.orbit ?? 0) * unit * 2.4,
          prey.y - world.heightOf(prey) - unit * 3.4,
          unit * 7,
          dt,
          4,
        )

        if (entity.t > 1.6) {
          prey.data.marked = world.time + 14

          if (entity.fx === '') {
            setFx(entity, 'call', 0.6)
          }
        }

        // Ravens are no help in a stalk. A loud call at the wrong moment and the deer is off.
        if (
          entity.fx === 'call' &&
          prey.state === 'browse' &&
          world.entities.some(
            (other) =>
              isWolf(other) &&
              other.targetId === prey.id &&
              (other.state === 'stalk' || other.state === 'freeze'),
          ) &&
          chance(0.18, dt)
        ) {
          startle(prey, entity.x - entity.facing * unit * 4)
        }

        break
      }

      case 'tease': {
        // Hop up to the snoring nose and give it a peck.
        const den = world.byId(entity.targetId)

        if (!den || den.state !== 'den') {
          ravenFly(entity, world)
          break
        }

        const noseX = den.x + den.facing * world.widthOf(den) * 0.34

        if (entity.y < standY(entity, world) - unit * 0.3) {
          flyTo(
            entity,
            world,
            noseX + den.facing * unit * 1.6,
            standY(entity, world),
            unit * 6,
            dt,
            4,
          )
          break
        }

        if (ravenHopTo(entity, world, noseX + den.facing * unit * 1.2, dt)) {
          entity.facing = den.facing === 1 ? -1 : 1
          world.setAsset(entity, A.ravenPeck)

          if (entity.t > 2.4) {
            den.data.waker = entity.id
            wakeBear(den, world, true)
            ravenFly(entity, world)
            data.laughAt = world.time + 0.4
          }
        }

        break
      }

      case 'toCarcass': {
        const meal = world.byId(entity.targetId)

        if (!meal || (meal.data.food ?? 0) <= 0.05) {
          ravenFly(entity, world)
          break
        }

        const busy = carcassOwner(world, meal) !== null
        const toX = inside(
          world,
          meal.x + sideOf(data.landSide ?? 1) * unit * (busy ? 3.6 : 1.6),
          1,
        )
        const toY = standY(entity, world)

        if (flyTo(entity, world, toX, toY, unit * 6.4, dt, 4) < unit * 0.45) {
          landBird(entity, toX, toY)
          entity.facing = sideOf(meal.x - entity.x)
          world.setAsset(entity, A.raven)

          if ((meal.data.called ?? 0) === 0) {
            // First one down tells the whole forest.
            meal.data.called = world.time + 25
            setFx(entity, 'call', 1.3)
          }

          data.peckFor = between(5, 9)
          data.stealAt = world.time + between(1.5, 3)
          world.setState(entity, busy ? 'wait' : 'peck')
        } else if (entity.t > 12) {
          ravenFly(entity, world)
        }

        break
      }

      case 'peck': {
        const meal = world.byId(entity.targetId)

        if (!meal || (meal.data.food ?? 0) <= 0.05) {
          data.fedUntil = world.time + 8
          ravenFly(entity, world)
          break
        }

        if (carcassOwner(world, meal)) {
          world.setState(entity, 'wait')
          data.stealAt = world.time + between(1.5, 3)
          break
        }

        const side = sideOf(entity.x - meal.x)

        if (ravenHopTo(entity, world, meal.x + side * unit * 1.5, dt)) {
          entity.facing = side === 1 ? -1 : 1
          world.setAsset(entity, A.ravenPeck)
          eatFrom(meal, 0.03 * dt)
        } else {
          world.setAsset(entity, A.raven)
        }

        if (entity.t > (data.peckFor ?? 7)) {
          data.fedUntil = world.time + between(14, 24)
          ravenFly(entity, world)
        }

        break
      }

      case 'wait': {
        const meal = world.byId(entity.targetId)

        if (!meal || (meal.data.food ?? 0) <= 0.05 || entity.t > 24) {
          data.fedUntil = world.time + 10
          ravenFly(entity, world)
          break
        }

        const owner = carcassOwner(world, meal)

        if (!owner) {
          world.setState(entity, 'peck')
          break
        }

        const side = sideOf(entity.x - meal.x)

        world.setAsset(entity, A.raven)

        if (ravenHopTo(entity, world, inside(world, meal.x + side * unit * 3.8, 1), dt)) {
          entity.facing = side === 1 ? -1 : 1
        }

        if (world.time >= (data.stealAt ?? 0)) {
          data.stealAt = world.time + between(2.5, 4.5)
          data.fromX = entity.x

          // Two ravens work it together: one pulls the tail, the other takes the meat.
          const partner = world.entities.find(
            (other) =>
              other !== entity &&
              other.species === 'raven' &&
              other.state === 'wait' &&
              other.targetId === meal.id,
          )

          if (partner && owner.species !== 'wolverine') {
            world.setState(entity, 'tug')
            data.ownerId = owner.id
            partner.data.stealAt = world.time + 0.9
          } else {
            world.setState(entity, 'steal')
            data.stole = 0
          }
        }

        break
      }

      case 'tug': {
        const owner = world.byId(data.ownerId ?? 0)

        if (!owner) {
          world.setState(entity, 'wait')
          break
        }

        // Round behind it, beak on the tail, pull.
        const tailX = owner.x - owner.facing * world.widthOf(owner) * 0.46

        if (ravenHopTo(entity, world, inside(world, tailX - owner.facing * unit * 0.6, 1), dt)) {
          entity.facing = owner.facing
          world.setAsset(entity, A.ravenTug)

          if (entity.t > 0.7 && (data.tugged ?? 0) === 0) {
            data.tugged = 1
            setFx(owner, 'snap', 0.5)
            owner.facing = sideOf(entity.x - owner.x)
            owner.data.turnedUntil = world.time + 1.2
          }
        }

        if (entity.t > 1.6) {
          data.tugged = 0
          world.setAsset(entity, A.raven)
          world.setState(entity, 'wait')
          data.laughAt = world.time + 0.2
        }

        break
      }

      case 'steal': {
        const meal = world.byId(entity.targetId)

        if (!meal) {
          ravenFly(entity, world)
          break
        }

        // In under their noses, one beakful, out again.
        const outX = data.fromX ?? entity.x
        const side = sideOf(outX - meal.x)
        const inX = meal.x + side * unit * 1.2
        const floor = standY(entity, world)

        if (entity.t < 0.35) {
          const k = entity.t / 0.35

          world.setAsset(entity, variant(entity, A.ravenFly, A.ravenFlyB))
          entity.facing = side === 1 ? -1 : 1
          entity.x = outX + (inX - outX) * k
          entity.y = floor - Math.sin(k * Math.PI) * unit * 0.9
        } else if (entity.t < 0.8) {
          world.setAsset(entity, A.ravenPeck)
          entity.x = inX
          entity.y = floor

          if (!data.stole) {
            data.stole = 1
            eatFrom(meal, 0.05)
            const owner = carcassOwner(world, meal)

            if (owner && (owner.data.turnedUntil ?? 0) < world.time) {
              setFx(owner, 'snap', 0.4)
              owner.facing = sideOf(entity.x - owner.x)
            }
          }
        } else if (entity.t < 1.2) {
          const k = (entity.t - 0.8) / 0.4

          world.setAsset(entity, variant(entity, A.ravenFly, A.ravenFlyB))
          entity.facing = side
          entity.x = inX + (outX - inX) * k
          entity.y = floor - Math.sin(k * Math.PI) * unit * 1.1
        } else {
          entity.y = floor
          world.setAsset(entity, A.raven)
          world.setState(entity, 'wait')
        }

        break
      }

      case 'mob': {
        const owl = world.byId(entity.targetId)

        if (!owl || world.time >= (data.mobUntil ?? 0) || owl.state === 'leave') {
          data.mobAt = world.time + between(18, 30)
          ravenFly(entity, world)
          break
        }

        data.orbit = (data.orbit ?? 0) + dt * 4.2
        flyTo(
          entity,
          world,
          owl.x + Math.cos(data.orbit ?? 0) * unit * 2.6,
          owl.y - unit * 0.9 + Math.sin((data.orbit ?? 0) * 1.7) * unit * 1.1,
          unit * 7.5,
          dt,
          6,
        )

        if (Math.hypot(owl.x - entity.x, owl.y - entity.y) < unit * 4.2) {
          owl.data.mobbed = (owl.data.mobbed ?? 0) + dt
        }

        if (entity.fx === '' && chance(1.1, dt)) {
          setFx(entity, 'call', 0.45)
        }

        break
      }

      default: {
        world.setAsset(entity, variant(entity, A.ravenFly, A.ravenFlyB))

        if (world.time >= (data.thinkAt ?? 0)) {
          data.thinkAt = world.time + 0.45

          if (ravenThink(entity, world)) {
            break
          }

          ravenGoal(entity, world)
        }

        flyTo(entity, world, data.goalX ?? entity.x, data.goalY ?? entity.y, unit * 5.2, dt, 2.2)
        entity.y = clamp(entity.y, world.skyTop, world.groundY - unit * 2.5)

        if (entity.t > (data.flyFor ?? 9)) {
          ravenLand(entity, world)
        }
      }
    }
  },
}

// ---------------------------------------------------------------------------------------
// The great grey owl (a secret: leave the forest alone and it comes)
// ---------------------------------------------------------------------------------------

const greyOwl: EcoSpecies = {
  anchor: 'center',
  asset: A.owlGlide,
  countAs: null,
  init(entity, world) {
    entity.data.zBoost = world.height
    entity.data.foot = world.unit * 0.3
    entity.y = -world.unit * 3
    entity.state = 'arrive'
    entity.facing = coin()
  },
  layer: 'front',
  play: {
    look: () => ({ asset: A.owlGlide, state: 'glide' }),
    // Only visiting: let go, it flies home.
    release: (entity, world) => world.setState(entity, 'leave'),
    speed: 8,
  },
  rest(entity, world) {
    world.remove(entity)
  },
  size: [3.8, 4.2],
  state: 'arrive',
  strongVs: ['vole', 'hare'],
  tags: ['predator', 'bird', 'flyer'],
  tick(entity, world, dt) {
    const unit = world.unit
    const data = entity.data

    fxTick(entity, dt)

    // Mobbed by ravens long enough, it gives up and goes.
    if ((data.mobbed ?? 0) > 2.6 && entity.state !== 'leave') {
      world.setState(entity, 'leave')
      world.setAsset(entity, A.owlGlide)
    }

    switch (entity.state) {
      case 'arrive': {
        // Down out of the white sky without a sound, onto the tallest pine.
        const tree = nearX(world, entity, world.width, isGrownPine)
        const toX = tree ? tree.x : inside(world, world.width * 0.5)
        const toY = tree ? perchSpot(world, entity, tree, 0).y : world.groundY - unit * 9

        entity.targetId = tree ? tree.id : null

        if (flyTo(entity, world, toX, toY, unit * 5, dt, 2) < unit * 0.5 || entity.t > 9) {
          landBird(entity, toX, toY)
          world.setState(entity, 'perch')
          world.setAsset(entity, tree ? A.owl : A.owlGlide)
        }

        break
      }

      case 'perch': {
        const tree = world.byId(entity.targetId)

        if (tree && isGrownPine(tree)) {
          const spot = perchSpot(world, entity, tree, 0)

          landBird(entity, spot.x, spot.y)

          if (tree.state === 'dump') {
            world.setState(entity, 'leave')
            break
          }
        } else {
          entity.y += Math.sin(entity.t * 2) * unit * 0.2 * dt
        }

        // The stare. When it finds a vole, the drop.
        const prey =
          entity.t > 2.5
            ? nearX(world, entity, unit * 16, (other) => isVole(other) && !hidden(other))
            : null

        if (prey) {
          data.preyId = prey.id
          world.setState(entity, 'stoop')
          world.setAsset(entity, A.owlGlide)
        } else if (entity.t > 22) {
          world.setState(entity, 'leave')
          world.setAsset(entity, A.owlGlide)
        }

        break
      }

      case 'stoop': {
        // A silent glide to a point over the sound, then the drop.
        const prey = world.byId(data.preyId ?? 0)
        const floor = standY(entity, world)

        if (!prey || hidden(prey) || entity.t > 6) {
          world.setState(entity, 'leave')
          break
        }

        if (
          flyTo(entity, world, prey.x, floor - unit * 3.4, unit * 9, dt, 5) < unit * 1.2 ||
          (Math.abs(prey.x - entity.x) < unit && entity.y > floor - unit * 5)
        ) {
          entity.vx = 0
          entity.vy = 0
          entity.tilt = 0
          world.setState(entity, 'plunge')
          world.setAsset(entity, A.owlPlunge)
        }

        break
      }

      case 'plunge': {
        const prey = world.byId(data.preyId ?? 0)
        const floor = standY(entity, world)

        if (prey) {
          entity.x += clamp(prey.x - entity.x, -unit * 7 * dt, unit * 7 * dt)
        }

        entity.y = Math.min(floor, entity.y + unit * 18 * dt)

        if (entity.y >= floor) {
          snowPuff(world, entity.x, 3.4)

          if (prey && Math.abs(prey.x - entity.x) < unit * 2) {
            world.remove(prey)
            world.setState(entity, 'gulp')
            world.setAsset(entity, A.owlGulp)
          } else {
            world.setState(entity, 'leave')
            world.setAsset(entity, A.owlGlide)
          }
        }

        break
      }

      case 'gulp': {
        // Swallowed whole, the tail last.
        landBird(entity, entity.x, standY(entity, world))

        if (entity.t > 1.8) {
          world.setState(entity, 'leave')
          world.setAsset(entity, A.owlGlide)
        }

        break
      }

      default: {
        // Back up into the snow-sky, gone.
        entity.vy = -unit * 7
        entity.vx = entity.facing * unit * 3
        integrate(entity, dt)

        if (entity.y < -unit * 5 || entity.x < -unit * 6 || entity.x > world.width + unit * 6) {
          world.remove(entity)
        }
      }
    }
  },
}

// ---------------------------------------------------------------------------------------
// Moose: nothing should have provoked it. Something always does.
// ---------------------------------------------------------------------------------------

// Who annoys a moose, and how much per second when close.
function mooseNuisance(moose: EcoEntity, world: EcoWorld, dt: number) {
  const unit = world.unit
  let worst: EcoEntity | null = null
  let worstScore = 0

  for (const other of world.entities) {
    if (gone(other) || hidden(other) || other.lift > unit * 3) {
      continue
    }

    const gap = Math.abs(other.x - moose.x)
    let rate = 0

    if (
      other.species === 'wolf' &&
      other.state !== 'brawl' &&
      (gap < unit * 4.4 || (other.targetId === moose.id && gap < unit * 8))
    ) {
      rate = 1.3
    } else if (other.species === 'grizzly' && other.state !== 'den' && gap < unit * 6) {
      rate = 0.9
    } else if (other.species === 'red-fox' && gap < unit * 3.2) {
      rate = 0.6
    } else if (other.species === 'wolverine' && gap < unit * 4) {
      rate = 1
    } else if (other.species === 'hare' && gap < unit * 2.6) {
      rate = 0.45
    }

    if (rate > 0) {
      moose.data.irk = (moose.data.irk ?? 0) + rate * dt

      if (rate > worstScore) {
        worst = other
        worstScore = rate
      }
    }
  }

  return worst
}

const moose: EcoSpecies = {
  anchor: 'bottom',
  asset: A.mooseWalk,
  hp: 16,
  init(entity, world) {
    entity.data.irk = 0
    roam(entity, world, 6)
  },
  layer: 'front',
  play: {
    ...steered,
    look: (entity, world, moving) => ({
      asset: moving ? A.mooseWalk : A.moose,
      state: moving ? 'walk' : 'browse',
    }),
    release(entity, world) {
      entity.data.irk = 0
      entity.targetId = null
      roam(entity, world, 6)
      world.setState(entity, 'walk')
      world.setAsset(entity, A.mooseWalk)
    },
    speed: 3.4,
  },
  rest(entity, world) {
    world.setState(entity, 'browse')
    world.setAsset(entity, A.moose)
  },
  size: [8.2, 8.8],
  state: 'walk',
  strongVs: ['wolf', 'red-fox', 'grizzly'],
  tags: ['mammal', 'walker'],
  tick(entity, world, dt) {
    const unit = world.unit
    const data = entity.data

    forest(world)
    fxTick(entity, dt)
    shove(entity, world, dt)

    if (takeStartle(entity) && entity.state !== 'charge') {
      setFx(entity, 'steam', 0.8)
    }

    const offender = mooseNuisance(entity, world, dt)

    if (!offender) {
      data.irk = Math.max(0, (data.irk ?? 0) - dt * 0.22)
    } else {
      data.irkX = offender.x
      entity.targetId = offender.id
    }

    if (entity.hp < entity.maxHp && !offender && chance(0.05, dt)) {
      world.heal(entity, 1)
    }

    const irk = data.irk ?? 0

    // A pack ringing it: kick at whatever comes in behind.
    const behind = nearX(
      world,
      entity,
      unit * 3.2,
      (other) =>
        isWolf(other) && sideOf(other.x - entity.x) !== entity.facing && other.state === 'lunge',
    )

    if (behind && world.time >= (data.kickAt ?? 0) && entity.state !== 'charge') {
      data.kickAt = world.time + 1.6
      world.setState(entity, 'kick')
      world.setAsset(entity, A.mooseKick)

      if (strike(world, entity, behind, 2.4)) {
        world.shake(0.6)
      }

      toss(behind, world, entity.x, 4)
      setFx(behind, 'dazed', 1.4)
    }

    switch (entity.state) {
      case 'kick': {
        if (entity.t > 0.5) {
          world.setState(entity, 'threat')
          world.setAsset(entity, A.mooseThreat)
        }

        break
      }

      case 'glare': {
        // Ears back, a snort. That was the first warning.
        entity.facing = sideOf((data.irkX ?? entity.x) - entity.x)

        if (irk >= 2) {
          world.setState(entity, 'threat')
          world.setAsset(entity, A.mooseThreat)
          setFx(entity, 'steam', 1)
        } else if (irk < 0.6 && entity.t > 1.4) {
          world.setState(entity, 'browse')
          world.setAsset(entity, A.mooseBrowse)
        }

        break
      }

      case 'threat': {
        // Head down, hackles up, a hoof pawing the snow. The second.
        entity.facing = sideOf((data.irkX ?? entity.x) - entity.x)

        if (irk >= 3 && entity.t > 0.9) {
          data.chargeDir = entity.facing
          data.chargeFrom = entity.x
          data.hit = 0
          world.setState(entity, 'charge')
          world.setAsset(entity, A.mooseCharge)
          setFx(entity, 'steam', 0.6)
        } else if (irk < 1.2 && entity.t > 1.6) {
          world.setState(entity, 'glare')
          world.setAsset(entity, A.moose)
        }

        break
      }

      case 'charge': {
        // There is no third warning.
        const dir = sideOf(data.chargeDir ?? 1)

        entity.facing = dir
        entity.x += dir * unit * 9.4 * dt
        entity.y = groundLine(entity, world)

        const front = entity.x + dir * world.widthOf(entity) * 0.4

        for (const other of world.entities) {
          if (
            gone(other) ||
            other === entity ||
            other.anchor !== 'bottom' ||
            other.lift > unit * 2.5
          ) {
            continue
          }

          if (
            Math.abs(other.x - front) > unit * 1.8 ||
            other.state === 'tossed' ||
            hidden(other) ||
            (other.data.chargedAt ?? -9) > world.time - 1.5
          ) {
            continue
          }

          other.data.chargedAt = world.time

          if (
            other.species === 'wolf' ||
            other.species === 'red-fox' ||
            other.species === 'wolverine'
          ) {
            strike(world, entity, other, other.species === 'wolf' ? 2.4 : 1)
            toss(other, world, entity.x, 4.6)
            setFx(other, 'dazed', 1.4)
            data.hit = 1
          } else if (other.species === 'grizzly' && other.state !== 'flipped') {
            // Even the bear goes over.
            world.damage(entity, other, 2)
            flipBear(other, world)
            data.hit = 1
          } else if (
            other.species === 'hare' ||
            other.species === 'kit' ||
            other.species === 'cub' ||
            other.species === 'leveret' ||
            other.species === 'pup'
          ) {
            // The little ones are only bowled aside.
            toss(other, world, entity.x, 2.2)
            data.hit = 1
          } else if (other.species === 'pine' && isGrownPine(other)) {
            shed(other, world)
          }
        }

        if (data.hit && (data.hitAt ?? 0) < world.time) {
          data.hitAt = world.time + 1
          world.shake(0.8)
          slapstick(world, entity.x)
        }

        if (
          atEdge(entity, world, dir) ||
          Math.abs(entity.x - (data.chargeFrom ?? entity.x)) > unit * 16 ||
          entity.t > 2.6
        ) {
          keepOnScene(entity, world)
          data.irk = 0
          world.setState(entity, 'recover')
          world.setAsset(entity, A.moose)
        }

        break
      }

      case 'recover': {
        // And just like that, it is calm again.
        if (entity.t > 1.4) {
          world.setState(entity, 'browse')
          world.setAsset(entity, A.mooseBrowse)
        }

        break
      }

      case 'rub': {
        // Antlers against a trunk: the pine shakes, and whatever it was holding comes down.
        const tree = world.byId(entity.targetId)

        if (!tree || !isGrownPine(tree) || entity.t > 2.6) {
          world.setState(entity, 'browse')
          world.setAsset(entity, A.mooseBrowse)
          break
        }

        if (entity.t > 1.2 && (data.rubbed ?? 0) === 0) {
          data.rubbed = 1
          shed(tree, world)
        }

        break
      }

      case 'browse': {
        if (irk >= 1) {
          world.setState(entity, 'glare')
          world.setAsset(entity, A.moose)
          setFx(entity, 'steam', 0.8)
          break
        }

        if (entity.t > (data.waitFor ?? 6)) {
          data.waitFor = between(5, 9)
          world.setState(entity, 'walk')
          world.setAsset(entity, A.mooseWalk)
          roam(entity, world, 8)
          data.goalX = inside(world, data.goalX ?? entity.x, 4)
        }

        break
      }

      default: {
        if (irk >= 1) {
          world.setState(entity, 'glare')
          world.setAsset(entity, A.moose)
          setFx(entity, 'steam', 0.8)
          break
        }

        world.setAsset(entity, A.mooseWalk)

        if (
          runToward(entity, world, data.goalX ?? entity.x, unit * 1.3, dt) < unit * 0.4 ||
          entity.t > 14
        ) {
          const tree = nearX(world, entity, unit * 4, isGrownPine)

          if (tree && Math.random() < 0.5) {
            entity.targetId = tree.id
            entity.facing = sideOf(tree.x - entity.x)
            data.rubbed = 0
            world.setState(entity, 'rub')
            world.setAsset(entity, A.mooseBrowse)
          } else {
            world.setState(entity, 'browse')
            world.setAsset(entity, A.mooseBrowse)
            data.waitFor = between(5, 9)
          }
        }
      }
    }
  },
}

// ---------------------------------------------------------------------------------------
// Grizzly and cubs
// ---------------------------------------------------------------------------------------

const isCub: Test = (other) => other.species === 'cub'
const cubsOf = (world: EcoWorld, mother: EcoEntity) =>
  world.entities.filter((other) => isCub(other) && !gone(other) && other.targetId === mother.id)

function bearWalk(entity: EcoEntity, world: EcoWorld) {
  world.setState(entity, 'walk')
  world.setAsset(entity, A.bearWalk)
  entity.tilt = 0
  roam(entity, world, 10)
  entity.data.goalX = inside(world, entity.data.goalX ?? entity.x, 4)
}

/** Up out of the snow. `furious` decides between a yawn and a rampage. */
function wakeBear(entity: EcoEntity, world: EcoWorld, furious: boolean) {
  if (entity.state !== 'den') {
    return
  }

  const unit = world.unit

  entity.data.hidden = 0
  entity.data.nuisance = 0
  entity.data.awakeUntil = world.time + 40
  snowPuff(world, entity.x, 6)

  // The cubs tumble out after her.
  for (const cub of cubsOf(world, entity)) {
    cub.data.hidden = 0
    cub.x = entity.x + coin() * unit * 1.5
    toss(cub, world, entity.x, 1.6)
  }

  if (!furious) {
    world.setState(entity, 'stretch')
    world.setAsset(entity, A.bearSniff)

    return
  }

  // One: up she comes, all of her.
  world.setState(entity, 'erupt')
  world.setAsset(entity, A.bearStand)
  world.shake(0.9)

  for (const other of world.entities) {
    if (
      other !== entity &&
      !gone(other) &&
      other.anchor === 'bottom' &&
      Math.abs(other.x - entity.x) < unit * 5 &&
      other.species !== 'pine' &&
      other.species !== 'cub'
    ) {
      startle(other, entity.x)
    }
  }
}

// Two: the roar. Three: every pine in earshot lets go of its snow.
function bearRoar(entity: EcoEntity, world: EcoWorld) {
  const unit = world.unit

  world.setState(entity, 'roar')
  world.setAsset(entity, A.bearStand)
  setFx(entity, 'roar', 1.3)
  world.shake(1)

  for (const other of world.entities) {
    if (gone(other) || Math.abs(other.x - entity.x) > unit * 14) {
      continue
    }

    if (isGrownPine(other)) {
      shed(other, world)
    } else if (
      other !== entity &&
      other.anchor === 'bottom' &&
      (other.species === 'wolf' || other.species === 'red-fox' || other.species === 'hare') &&
      Math.abs(other.x - entity.x) < unit * 7
    ) {
      startle(other, entity.x)
    }
  }
}

function flipBear(entity: EcoEntity, world: EcoWorld) {
  entity.data.hidden = 0
  world.setState(entity, 'flipped')
  world.setAsset(entity, A.bearFlip)
  setFx(entity, 'dazed', 2.2)
  entity.lift = 0
}

// A cub in danger: who is threatening it?
function cubThreat(entity: EcoEntity, world: EcoWorld) {
  const unit = world.unit

  for (const cub of cubsOf(world, entity)) {
    const threat = nearX(
      world,
      cub,
      unit * 4.5,
      (other) =>
        (other.species === 'wolf' ||
          other.species === 'red-fox' ||
          other.species === 'wolverine') &&
        !hidden(other) &&
        other.state !== 'tossed',
    )

    if (threat) {
      cub.data.scared = world.time + 4

      return threat
    }
  }

  return null
}

const grizzly: EcoSpecies = {
  anchor: 'bottom',
  asset: A.bear,
  hp: 18,
  init(entity, world) {
    const unit = world.unit

    entity.data.digAt = world.time + between(6, 12)
    entity.data.bedAt = world.time + between(45, 70)
    world.setAsset(entity, A.bearWalk)
    roam(entity, world, 8)

    // She comes with cubs, if the forest has room for them.
    const room = caps.cub - world.count(isCub)
    const cubs: EcoEntity[] = []

    if ((entity.data.noCubs ?? 0) === 0) {
      for (let i = 0; i < Math.min(2, room); i += 1) {
        const cub = world.spawn('cub', {
          facing: entity.facing,
          x: entity.x - entity.facing * unit * (3.6 + i * 1.6),
        })

        if (cub) {
          cub.targetId = entity.id
          cubs.push(cub)
        }
      }
    }

    // In a quiet forest she is found asleep: a snow mound with a nose.
    const quiet = !world.entities.some(
      (other) => other.species === 'carcass' || other.species === 'wolf',
    )

    if (quiet && Math.random() < 0.7) {
      entity.state = 'den'
      entity.data.hidden = 1
      entity.data.sleepFor = between(45, 70)
      world.setAsset(entity, A.bearDen)

      for (const cub of cubs) {
        cub.state = 'den'
        cub.data.hidden = 1
      }
    }
  },
  layer: 'front',
  play: {
    ...steered,
    look: (entity, world, moving) => ({
      asset: moving ? A.bearWalk : A.bear,
      state: moving ? 'walk' : 'stand',
    }),
    release(entity, world) {
      entity.targetId = null
      bearWalk(entity, world)
    },
    speed: 3.6,
    take(entity, world) {
      // Asleep under the snow she gets up first, and the cubs with her.
      wakeBear(entity, world, false)
      onItsFeet(entity)
    },
  },
  rest(entity, world) {
    entity.tilt = 0

    if (entity.state !== 'den') {
      world.setState(entity, 'stand')
      world.setAsset(entity, A.bear)
    }

    for (const cub of cubsOf(world, entity)) {
      cub.lift = 0
      cub.tilt = 0
      world.setState(cub, entity.state === 'den' ? 'den' : 'sit')
      world.setAsset(cub, A.cubSit)
    }
  },
  size: [7.4, 7.8],
  state: 'walk',
  strongVs: ['wolf', 'red-fox'],
  weakTo: ['moose'],
  tags: ['bear', 'predator', 'mammal', 'walker'],
  tick(entity, world, dt) {
    const unit = world.unit
    const data = entity.data

    forest(world)
    meltSnowed(entity, dt)
    fxTick(entity, dt)

    if (entity.state === 'den') {
      // Asleep. Every visitor to the mound leaves a mark; enough of them, and she is up.
      const bump =
        entity.t > 3
          ? nearX(
              world,
              entity,
              unit * 2.2,
              (other) =>
                other.species === 'moose' ||
                (other.species === 'wolf' && other.state !== 'feed') ||
                other.species === 'wolverine',
            )
          : null
      const startled = takeStartle(entity)
      const smell = findCarcass(entity, world, unit * 40)

      if (
        bump ||
        startled ||
        (data.nuisance ?? 0) >= 4 ||
        nearX(world, entity, unit * 9, (other) => other.species === 'brawl')
      ) {
        if (bump) {
          data.waker = bump.id
        }

        wakeBear(entity, world, true)
      } else if ((smell && entity.t > 4) || entity.t > (data.sleepFor ?? 60)) {
        wakeBear(entity, world, false)
      }

      return
    }

    shove(entity, world, dt)

    if (entity.hp < entity.maxHp && entity.state !== 'rage' && chance(0.05, dt)) {
      world.heal(entity, 1)
    }

    // A mother bear whose cub is threatened is the most dangerous thing in the forest.
    const danger =
      entity.state === 'flipped' || entity.state === 'cower' ? null : cubThreat(entity, world)

    if (danger && entity.state !== 'rage') {
      entity.targetId = danger.id
      world.setState(entity, 'rage')
      world.setAsset(entity, A.bearRun)
      setFx(entity, 'roar', 1)
      world.shake(0.7)

      for (const other of world.entities) {
        if (isWolf(other) && Math.abs(other.x - entity.x) < unit * 14) {
          other.data.fearUntil = world.time + 5
          other.data.fearX = entity.x
        }
      }
    }

    switch (entity.state) {
      case 'erupt': {
        if (entity.t > 0.5) {
          bearRoar(entity, world)
        }

        break
      }

      case 'roar': {
        if (entity.t > 1.3) {
          const waker = world.byId(data.waker ?? 0)

          data.waker = 0

          if (
            waker &&
            waker.anchor === 'bottom' &&
            Math.abs(waker.x - entity.x) < unit * 18 &&
            waker.species !== 'moose'
          ) {
            entity.targetId = waker.id
            world.setState(entity, 'rampage')
            world.setAsset(entity, A.bearRun)
          } else {
            const meal = world.byId(entity.targetId)

            if (meal && meal.species === 'carcass') {
              world.setState(entity, 'claim')
              world.setAsset(entity, A.bearWalk)
            } else {
              bearWalk(entity, world)
            }
          }
        }

        break
      }

      case 'stretch': {
        // A yawn, a sniff of the air.
        if (entity.t > 1.6) {
          bearWalk(entity, world)
        }

        break
      }

      case 'rampage':
      case 'rage': {
        const foe = world.byId(entity.targetId)
        const limit = entity.state === 'rage' ? 5 : 4

        if (!foe || foe.state === 'tossed' || hidden(foe) || entity.t > limit) {
          world.setState(entity, entity.state === 'rage' ? 'guard' : 'grumble')
          world.setAsset(entity, A.bear)
          break
        }

        const gap = runToward(
          entity,
          world,
          foe.x,
          unit * (entity.state === 'rage' ? 8.2 : 7.2),
          dt,
        )

        if (gap < unit * 2.6 && world.time >= (data.swatAt ?? 0)) {
          data.swatAt = world.time + 0.9
          world.setAsset(entity, A.bearSwat)
          data.swatUntil = world.time + 0.35

          const lethal = strike(world, entity, foe, entity.state === 'rage' ? 3.8 : 2.4)

          toss(foe, world, entity.x, lethal ? 5 : 4)
          setFx(foe, 'dazed', 1.4)
          world.shake(0.7)
        } else if (world.time >= (data.swatUntil ?? 0)) {
          world.setAsset(entity, A.bearRun)
        }

        break
      }

      case 'guard':
      case 'grumble': {
        // Stands over her cubs, or stomps about muttering.
        world.setAsset(entity, A.bear)

        if (entity.t > 2.5) {
          bearWalk(entity, world)
        }

        break
      }

      case 'flipped': {
        // On her back in the snow, legs in the air. A moment for her dignity.
        if (entity.t > 2.6) {
          entity.data.sulkUntil = world.time + 8
          world.setState(entity, 'retreat')
          world.setAsset(entity, A.bearWalk)
          data.awayX = data.awayX ?? entity.x
        }

        break
      }

      case 'cower': {
        // Faced down by something a tenth of her size.
        const bully = world.byId(entity.targetId)

        world.setAsset(entity, A.bearSniff)

        if (!bully || entity.t > 2) {
          world.setState(entity, 'retreat')
          world.setAsset(entity, A.bearWalk)
          data.awayX = bully ? bully.x : entity.x
        }

        break
      }

      case 'retreat': {
        runAway(entity, world, data.awayX ?? entity.x, unit * 3, dt)
        world.setAsset(entity, A.bearWalk)

        if (entity.t > 3.5) {
          data.fullUntil = world.time + 20
          bearWalk(entity, world)
        }

        break
      }

      case 'claim': {
        const meal = world.byId(entity.targetId)

        if (!meal || meal.species !== 'carcass' || (meal.data.food ?? 0) <= 0.05) {
          bearWalk(entity, world)
          break
        }

        const side = sideOf(entity.x - meal.x)
        const left = runToward(entity, world, meal.x + side * unit * 2.6, unit * 2.6, dt)

        world.setAsset(entity, A.bearWalk)

        // Wolves on the kill get one roar.
        if (
          left < unit * 5 &&
          data.warned !== meal.id &&
          countNear(world, meal.x, unit * 5, isWolf) > 0
        ) {
          data.warned = meal.id
          bearRoar(entity, world)
          entity.targetId = meal.id
          break
        }

        if (left < unit * 0.4) {
          entity.facing = side === 1 ? -1 : 1
          world.setState(entity, 'eat')
          world.setAsset(entity, A.bearEat)
          data.ate = 0
        }

        break
      }

      case 'eat': {
        const meal = world.byId(entity.targetId)

        if (!meal || (meal.data.food ?? 0) <= 0.05 || (data.ate ?? 0) > 2) {
          data.ate = 0
          data.fullUntil = world.time + between(40, 60)
          data.bedAt = Math.min(data.bedAt ?? 0, world.time + between(6, 12))
          bearWalk(entity, world)
          break
        }

        if ((data.turnedUntil ?? 0) < world.time) {
          world.setAsset(entity, A.bearEat)
          entity.facing = sideOf(meal.x - entity.x) || entity.facing
          eatFrom(meal, 0.1 * dt)
          data.ate = (data.ate ?? 0) + 0.1 * dt
        }

        // The pack harrying her: a nip at the back, and a paw for whoever is in front.
        const pest = nearX(
          world,
          entity,
          unit * 3.4,
          (other) => (isWolf(other) || isFox(other)) && other.state !== 'tossed',
        )

        if (pest && world.time >= (data.swatAt ?? 0)) {
          data.swatAt = world.time + 1.5
          entity.facing = sideOf(pest.x - entity.x)
          world.setAsset(entity, A.bearSwat)
          data.turnedUntil = world.time + 0.6
          strike(world, entity, pest, isWolf(pest) ? 2 : 1.2)
          toss(pest, world, entity.x, 3.6)
          setFx(pest, 'dazed', 1.2)
        }

        // Bitten often enough, she gives the kill up to the pack.
        if (entity.hp < entity.maxHp * 0.6) {
          data.awayX = meal.x
          world.setState(entity, 'retreat')
          world.setAsset(entity, A.bearWalk)
        }

        break
      }

      case 'dig': {
        // Paws at the snow for voles. Whatever was tunnelling there leaves.
        if (world.time >= (data.puffAt ?? 0)) {
          const noseX = entity.x + entity.facing * world.widthOf(entity) * 0.42

          data.puffAt = world.time + 0.55
          snowPuff(world, noseX, 2)

          for (const other of world.entities) {
            if (isVole(other) && Math.abs(other.x - noseX) < unit * 2.4) {
              startle(other, noseX)
            }
          }
        }

        if (entity.t > 2.8) {
          bearWalk(entity, world)
        }

        break
      }

      case 'bed': {
        const left = runToward(entity, world, data.bedX ?? entity.x, unit * 1.8, dt)

        world.setAsset(entity, A.bearWalk)

        if (left < unit * 0.4 || entity.t > 12) {
          world.setState(entity, 'den')
          world.setAsset(entity, A.bearDen)
          data.hidden = 1
          data.sleepFor = between(45, 70)
          snowPuff(world, entity.x, 5)

          for (const cub of cubsOf(world, entity)) {
            cub.data.hidden = 1
            cub.x = entity.x
            cub.lift = 0
            world.setState(cub, 'den')
          }
        }

        break
      }

      default: {
        if (data.sulkUntil && world.time < data.sulkUntil) {
          // Still sore. No hunting, just walking.
        }

        // Snowed on long enough, or full and tired: find a pine and sleep it out.
        if ((isSnowedOn(entity) && chance(0.08, dt)) || world.time >= (data.bedAt ?? 0)) {
          const tree = nearX(world, entity, unit * 30, isGrownPine)

          data.bedAt = world.time + between(60, 90)
          data.bedX = tree
            ? inside(world, tree.x + sideOf(entity.x - tree.x) * unit * 3, 4)
            : entity.x
          world.setState(entity, 'bed')
          break
        }

        if (runToward(entity, world, data.goalX ?? entity.x, unit * 1.6, dt) < unit * 0.4) {
          roam(entity, world, 10)
          data.goalX = inside(world, data.goalX ?? entity.x, 4)
        }

        world.setAsset(entity, A.bearWalk)

        if (world.time >= (data.thinkAt ?? 0)) {
          data.thinkAt = world.time + 0.5

          if (world.time >= (data.fullUntil ?? 0)) {
            const meal = findCarcass(entity, world, unit * 50)

            if (meal) {
              entity.targetId = meal.id
              world.setState(entity, 'sniff')
              world.setAsset(entity, A.bearSniff)
              setFx(entity, 'sniff', 1)
              break
            }
          }

          if (world.time >= (data.digAt ?? 0)) {
            data.digAt = world.time + between(10, 16)
            data.puffAt = world.time + 0.3
            world.setState(entity, 'dig')
            world.setAsset(entity, A.bearDig)
          }
        }

        if (entity.state === 'sniff' && entity.t > 1.2) {
          world.setState(entity, 'claim')
        }
      }
    }

    if (entity.state === 'sniff' && entity.t > 1.2) {
      world.setState(entity, 'claim')
      world.setAsset(entity, A.bearWalk)
    }
  },
}

const cub: EcoSpecies = {
  anchor: 'bottom',
  asset: A.cubWalk,
  countAs: null,
  layer: 'front',
  play: {
    ...steered,
    look: (entity, world, moving) => ({ asset: moving ? A.cubWalk : A.cubSit }),
    speed: 4.2,
  },
  rest(entity, world) {
    entity.lift = 0
    entity.tilt = 0

    if (entity.state !== 'den') {
      world.setState(entity, 'sit')
      world.setAsset(entity, A.cubSit)
    }
  },
  size: [2.7, 2.9],
  state: 'follow',
  tags: ['bear', 'mammal', 'walker'],
  tick(entity, world, dt) {
    const unit = world.unit
    const data = entity.data

    fxTick(entity, dt)

    if (entity.state === 'den') {
      return
    }

    if (entity.state === 'tossed') {
      world.setAsset(entity, A.cubTumble)

      if (fly(entity, world, dt)) {
        world.setState(entity, 'follow')
      }

      return
    }

    let mother = world.byId(entity.targetId)

    if (!mother || mother.species !== 'grizzly') {
      mother = nearX(world, entity, unit * 80, (other) => other.species === 'grizzly')
      entity.targetId = mother ? mother.id : null
    }

    if (entity.age > growUp.cub && entity.state === 'follow' && world.canBreed()) {
      const adult = world.spawn('grizzly', {
        data: { noCubs: 1 },
        facing: entity.facing,
        x: entity.x,
      })

      if (adult) {
        setFx(adult, 'heart', 1)
      }

      world.remove(entity)

      return
    }

    // Trouble: up the nearest pine, fast, and look down at it from there.
    if ((data.scared ?? 0) > world.time && entity.state !== 'climb') {
      const tree = nearX(world, entity, unit * 12, isGrownPine)

      if (tree) {
        data.treeId = tree.id
        world.setState(entity, 'climb')
      }
    }

    switch (entity.state) {
      case 'climb': {
        const tree = world.byId(data.treeId ?? 0)

        if (!tree || !isGrownPine(tree) || tree.state === 'dump') {
          toss(entity, world, entity.x - unit, 1)
          break
        }

        const trunk = tree.x - sideOf(tree.x - entity.x || 1) * world.widthOf(tree) * 0.08

        if (Math.abs(trunk - entity.x) > unit * 0.3 && entity.lift < unit * 0.5) {
          runToward(entity, world, trunk, unit * 6, dt)
          world.setAsset(entity, A.cubWalk)
          break
        }

        world.setAsset(entity, A.cubClimb)
        entity.facing = sideOf(tree.x - entity.x) || 1
        entity.lift = Math.min(world.heightOf(tree) * 0.34, entity.lift + unit * 5 * dt)

        if ((data.scared ?? 0) < world.time && entity.t > 3) {
          entity.lift = Math.max(0, entity.lift - unit * 6 * dt)

          if (entity.lift <= 0) {
            world.setState(entity, 'follow')
          }
        }

        break
      }

      case 'play': {
        // Up on its hind legs, batting at a sibling, then a roll in the snow.
        const sib = world.byId(data.sibId ?? 0)

        world.setAsset(entity, entity.t < 1.8 ? A.cubPlay : A.cubTumble)

        if (entity.t >= 1.8) {
          entity.tilt += entity.facing * 360 * dt
          entity.x += entity.facing * unit * 1.6 * dt
          keepOnScene(entity, world)
        } else if (sib) {
          entity.facing = sideOf(sib.x - entity.x) || entity.facing
        }

        if (entity.t > 2.8) {
          entity.tilt = 0
          world.setState(entity, 'follow')
          data.playAt = world.time + between(6, 12)
        }

        break
      }

      case 'sit': {
        world.setAsset(entity, A.cubSit)

        if (entity.t > 2.2) {
          world.setState(entity, 'follow')
        }

        break
      }

      default: {
        if (!mother) {
          world.setAsset(entity, A.cubSit)
          break
        }

        const behind = mother.x - mother.facing * unit * (3.6 + (entity.id % 2) * 1.6)
        const far = Math.abs(behind - entity.x)

        if (far > unit * 0.6) {
          runToward(entity, world, behind, unit * (far > unit * 6 ? 6 : 2.2), dt)
          world.setAsset(entity, A.cubWalk)
        } else {
          entity.facing = mother.facing
          world.setAsset(entity, A.cub)

          if (
            world.time >= (data.playAt ?? 0) &&
            mother.state !== 'rage' &&
            mother.state !== 'rampage'
          ) {
            const sib = nearX(
              world,
              entity,
              unit * 3,
              (other) => isCub(other) && other.state === 'follow',
            )

            data.playAt = world.time + between(5, 10)

            if (sib) {
              data.sibId = sib.id
              world.setState(entity, 'play')
            } else if (Math.random() < 0.5) {
              world.setState(entity, 'sit')
            }
          }
        }
      }
    }
  },
}

// ---------------------------------------------------------------------------------------
// Wolverine (a secret: fight a bear over a kill and see who comes)
// ---------------------------------------------------------------------------------------

const wolverine: EcoSpecies = {
  anchor: 'bottom',
  asset: A.wolverine,
  countAs: null,
  hp: 9,
  init(entity) {
    entity.data.fromX = entity.x
  },
  layer: 'front',
  play: {
    ...steered,
    hop: { height: 0.1, rate: 3.4 },
    look: () => ({ asset: A.wolverine }),
    release(entity, world) {
      world.setState(entity, world.byId(entity.targetId) ? 'come' : 'leave')
    },
    speed: 4.8,
  },
  rest(entity, world) {
    world.remove(entity)
  },
  size: [3.5, 3.7],
  state: 'come',
  strongVs: ['grizzly', 'wolf', 'red-fox'],
  tags: ['predator', 'scavenger', 'mammal', 'walker'],
  tick(entity, world, dt) {
    const unit = world.unit
    const data = entity.data
    const meal = world.byId(entity.targetId)

    fxTick(entity, dt)

    if (entity.state === 'tossed') {
      if (fly(entity, world, dt)) {
        world.setState(entity, 'leave')
      }

      return
    }

    shove(entity, world, dt)

    switch (entity.state) {
      case 'come': {
        if (!meal) {
          world.setState(entity, 'leave')
          break
        }

        world.setAsset(entity, A.wolverine)

        if (
          runToward(
            entity,
            world,
            meal.x - sideOf(meal.x - (data.fromX ?? 0)) * unit * 2.4,
            unit * 5,
            dt,
          ) <
          unit * 0.5
        ) {
          world.setState(entity, 'snarl')
          world.setAsset(entity, A.wolverineSnarl)
          setFx(entity, 'alert', 0.8)
        }

        break
      }

      case 'snarl': {
        // Arched, every tooth showing. The bear looks at it, and leaves.
        const bear = meal ? bearOn(world, meal) : null

        if (bear) {
          bear.targetId = entity.id
          world.setState(bear, 'cower')
          slapstick(world, bear.x)
        }

        for (const other of world.entities) {
          if ((isWolf(other) || isFox(other)) && meal && Math.abs(other.x - meal.x) < unit * 6) {
            startle(other, entity.x)
          }
        }

        if (entity.t > 1.4) {
          world.setState(entity, 'eat')
          world.setAsset(entity, A.wolverine)
        }

        break
      }

      case 'eat': {
        if (!meal || (meal.data.food ?? 0) <= 0.05 || entity.t > 12) {
          world.setState(entity, 'leave')
          break
        }

        eatFrom(meal, 0.12 * dt)
        entity.facing = sideOf(meal.x - entity.x) || entity.facing

        // Anything that comes for the meat gets the snarl again.
        const pest = nearX(
          world,
          entity,
          unit * 4,
          (other) => isWolf(other) || isFox(other) || other.species === 'grizzly',
        )

        if (pest && world.time >= (data.snapAt ?? 0)) {
          data.snapAt = world.time + 1.5
          world.setAsset(entity, A.wolverineSnarl)
          startle(pest, entity.x)
        } else if (world.time >= (data.snapAt ?? 0) - 0.9) {
          world.setAsset(entity, A.wolverine)
        }

        break
      }

      default: {
        // Off the way it came, without a backward look.
        world.setAsset(entity, A.wolverine)
        entity.facing = sideOf((data.fromX ?? 0) - entity.x) || 1
        entity.x += entity.facing * unit * 4.6 * dt
        entity.y = groundLine(entity, world)

        if (entity.x < -unit * 3 || entity.x > world.width + unit * 3) {
          world.remove(entity)
        }
      }
    }
  },
}

// A bear holding a kill against wolves or a crowd of ravens may draw the one animal that
// fears nothing. Once per carcass, half the time.
function wolverineCheck(world: EcoWorld, bear: EcoEntity, meal: EcoEntity) {
  if (
    (meal.data.rolled ?? 0) > 0 ||
    bear.state !== 'eat' ||
    bear.t < 5 ||
    !world.hasSpecies('wolverine')
  ) {
    return
  }

  const crowd =
    countNear(world, meal.x, world.unit * 10, (other) => isWolf(other) && other.state === 'snarl') +
    countNear(
      world,
      meal.x,
      world.unit * 8,
      (other) => other.species === 'raven' && other.state === 'wait',
    ) /
      2

  if (crowd < 1) {
    return
  }

  meal.data.rolled = 1

  const F = forest(world)

  if (
    Math.random() > 0.4 ||
    world.time < F.wolverineAt ||
    world.entities.some((other) => other.species === 'wolverine')
  ) {
    return
  }

  F.wolverineAt = world.time + 150

  const side = meal.x < world.width / 2 ? -1 : 1
  const visitor = world.spawn('wolverine', {
    facing: side > 0 ? -1 : 1,
    x: side > 0 ? world.width + world.unit * 2 : -world.unit * 2,
  })

  if (visitor) {
    visitor.targetId = meal.id
    visitor.data.fromX = visitor.x
  }
}

// ---------------------------------------------------------------------------------------
// Wolf and pups
// ---------------------------------------------------------------------------------------

const isAdultWolf: Test = (other) =>
  other.species === 'wolf' && other.state !== 'brawl' && other.hp > 1.5

// The oldest wolf alive leads. Nobody is told; the others go where it goes.
function packLeader(world: EcoWorld) {
  let leader: EcoEntity | null = null

  for (const other of world.entities) {
    if (!gone(other) && other.species === 'wolf' && (!leader || other.id < leader.id)) {
      leader = other
    }
  }

  return leader
}

function wolfTrot(entity: EcoEntity, world: EcoWorld) {
  world.setState(entity, 'trot')
  world.setAsset(entity, variant(entity, A.wolfTrot, A.wolfTrotB))
  entity.tilt = 0
  entity.lift = 0
  entity.data.goalAt = 0
}

/** A howl. `calling` gathers the pack; answers come back staggered. */
function wolfHowl(entity: EcoEntity, world: EcoWorld, calling: boolean, quiet = false) {
  world.setState(entity, 'howl')
  world.setAsset(entity, A.wolfHowl)
  entity.lift = 0
  entity.tilt = 0
  setFx(entity, 'howl', 2.2)
  entity.data.howlAt = world.time + between(16, 26)
  entity.data.howled = 1

  // Pups at the den join in, badly.
  for (const other of world.entities) {
    if (
      other.species === 'pup' &&
      !gone(other) &&
      Math.abs(other.x - entity.x) < world.unit * 20 &&
      other.state !== 'hide'
    ) {
      world.setState(other, 'howl')
    }
  }

  if (!quiet && !huntRunning(world)) {
    if (world.tally('howl') >= wildHuntHowls) {
      callTheHunt(world)
    }
  }

  if (!calling) {
    return
  }

  for (const other of world.entities) {
    if (other !== entity && !gone(other) && other.species === 'wolf') {
      other.data.answerAt = world.time + between(0.9, 2.4)
      other.data.rallyX = entity.x
      other.data.rallyUntil = world.time + 10
      other.data.howlAt = Math.max(other.data.howlAt ?? 0, world.time + 12)
    }
  }
}

// A packmate is down: the others stand and howl for it.
function mourn(world: EcoWorld, x: number) {
  for (const other of world.entities) {
    if (other.species === 'wolf' && !gone(other) && Math.abs(other.x - x) < world.unit * 24) {
      other.data.mournAt = world.time + between(1.5, 3)
    }
  }
}

// Which prey the pack goes for.
function choosePrey(entity: EcoEntity, world: EcoWorld) {
  const unit = world.unit
  const hunger = entity.data.hunger ?? 0
  let best: EcoEntity | null = null
  let bestCost = Number.POSITIVE_INFINITY

  for (const other of world.entities) {
    if (gone(other) || hidden(other) || !isDeer(other) || other.state === 'fade') {
      continue
    }

    // A deer the ravens have shown them is worth any walk.
    const cost = Math.abs(other.x - entity.x) * ((other.data.marked ?? 0) > world.time ? 0.3 : 1)

    if (cost < bestCost && cost < unit * 70) {
      best = other
      bestCost = cost
    }
  }

  if (best) {
    return best
  }

  if (hunger > 0.6 && countNear(world, entity.x, unit * 16, isAdultWolf) >= 3) {
    const big = nearX(world, entity, unit * 30, isMoose)

    if (big) {
      return big
    }
  }

  return null
}

// The leader picks; the pack follows.
function startHunt(leader: EcoEntity, world: EcoWorld, prey: EcoEntity) {
  let order = 0

  for (const other of world.entities) {
    if (!isAdultWolf(other) || gone(other) || Math.abs(other.x - leader.x) > world.unit * 30) {
      continue
    }

    if (other.state !== 'trot' && other.state !== 'pant' && other !== leader) {
      continue
    }

    other.targetId = prey.id
    other.data.role = order % 2
    other.data.offset = (order - 1) * world.unit * 1.6
    other.data.stamina = 1
    other.data.lungeAt = world.time + between(0.6, 1.4) + order * 0.4
    order += 1

    // Up wind of it first, at a trot; the stalk starts once they are close.
    world.setState(other, 'approach')
    world.setAsset(other, variant(other, A.wolfTrot, A.wolfTrotB))
  }
}

function wolfGiveUp(entity: EcoEntity, world: EcoWorld, seconds: number) {
  entity.data.fullUntil = world.time + seconds
  entity.targetId = null
  entity.lift = 0
  entity.tilt = 0
  world.setState(entity, 'pant')
  world.setAsset(entity, A.wolfPant)
}

const preyKind = (prey: EcoEntity) => (prey.species === 'moose' ? 1 : 0)

function wolfLunge(entity: EcoEntity, world: EcoWorld, prey: EcoEntity) {
  // Aimed where the prey will be, not where it is.
  const running = prey.state === 'bound' || prey.state === 'run'
  const lead = running ? prey.facing * world.unit * 3 : 0

  entity.data.fromX = entity.x
  entity.data.toX = clamp(prey.x + lead, entity.x - world.unit * 5, entity.x + world.unit * 5)
  entity.data.preyId = prey.id
  world.setState(entity, 'lunge')
  world.setAsset(entity, A.wolfLunge)
}

function wolfLand(entity: EcoEntity, world: EcoWorld) {
  const unit = world.unit
  const data = entity.data
  const prey = world.byId(data.preyId ?? 0)

  entity.lift = 0
  entity.tilt = 0

  if (!prey || prey.state === 'away' || prey.state === 'fade' || prey.state === 'tossed') {
    wolfTrot(entity, world)

    return
  }

  const close = Math.abs(prey.x - entity.x) < unit * 2.4 && prey.lift < unit * 2.4
  const pack = world.count((other) => isWolf(other) && other.targetId === prey.id)
  const bear = prey.species === 'grizzly'
  const odds =
    prey.species === 'moose' || bear
      ? 0.6
      : prey.species === 'fawn' || white(prey)
        ? 0
        : 0.3 + 0.12 * (pack - 1) + 0.35 * (prey.data.tired ?? 0)

  if (close && Math.random() < odds) {
    setFx(entity, 'snap', 0.3)
    prey.data.stumbleUntil = world.time + 0.6
    prey.data.irk = (prey.data.irk ?? 0) + 3

    if (bear) {
      // A nip at her flank. She turns on whoever did it.
      world.damage(null, prey, 1.2)
      prey.facing = sideOf(entity.x - prey.x)
      world.setState(entity, 'snarl')
      world.setAsset(entity, A.wolfSnarl)

      return
    }

    if (prey.species === 'moose') {
      world.damage(null, prey, 1)

      if (prey.hp < prey.maxHp * 0.25) {
        takedown(world, prey, 1)

        return
      }
    } else if (strike(world, entity, prey, 1)) {
      takedown(world, prey, preyKind(prey))

      return
    }

    entity.targetId = prey.id
    world.setState(entity, 'chase')
    world.setAsset(entity, variant(entity, A.wolfRun, A.wolfRunB))
  } else if (bear) {
    world.setState(entity, 'snarl')
    world.setAsset(entity, A.wolfSnarl)
  } else {
    // The near miss: jaws on air, face in the snow. The deer finds another gear.
    world.setState(entity, 'faceplant')
    world.setAsset(entity, A.wolfTumble)
    setFx(entity, 'dazed', 0.9)
    snowPuff(world, entity.x + entity.facing * unit, 2.6)
    prey.data.burstUntil = world.time + 1.2
    slapstick(world, entity.x)
  }
}

const wolf: EcoSpecies = {
  anchor: 'bottom',
  asset: A.wolf,
  hp: 10,
  init(entity, world) {
    entity.data.stamina = 1
    entity.data.hunger = between(0.5, 0.7)
    // A wolf on its own calls for company almost at once.
    entity.data.howlAt = world.time + between(0.8, 2)
    entity.data.denAt = world.time + between(12, 20)
    world.setAsset(entity, variant(entity, A.wolfTrot, A.wolfTrotB))
  },
  layer: 'front',
  play: {
    ...steered,
    look: (entity, world, moving) => ({
      asset: moving ? variant(entity, A.wolfTrot, A.wolfTrotB) : A.wolf,
      state: moving ? 'trot' : 'stand',
    }),
    release(entity, world) {
      entity.targetId = null
      wolfTrot(entity, world)
    },
    speed: 5.4,
  },
  rest(entity, world) {
    entity.lift = 0
    entity.tilt = 0
    world.setState(entity, 'stand')
    world.setAsset(entity, A.wolf)
  },
  size: [5.4, 5.8],
  state: 'trot',
  strongVs: ['deer', 'hare'],
  weakTo: ['moose', 'grizzly'],
  tags: ['wolf', 'predator', 'mammal', 'walker'],
  tick(entity, world, dt) {
    const unit = world.unit
    const data = entity.data

    forest(world)
    fxTick(entity, dt)

    if (entity.state === 'brawl') {
      // Somewhere in the cloud.
      const cloud = world.byId(entity.targetId)

      if (cloud) {
        entity.x = cloud.x + Math.sin(world.time * 23 + entity.id) * unit * 0.4
      } else {
        wolfTrot(entity, world)
      }

      return
    }

    if (entity.state === 'away') {
      // Off in the trees. Back when it has its nerve again.
      if (entity.t > (data.awayFor ?? 12)) {
        data.hidden = 0
        data.fearUntil = 0
        entity.x = (data.edge ?? 1) > 0 ? world.width - unit * 2 : unit * 2
        entity.facing = (data.edge ?? 1) > 0 ? -1 : 1
        wolfTrot(entity, world)
      }

      return
    }

    if (entity.state === 'tossed') {
      world.setAsset(entity, A.wolfTumble)

      if (fly(entity, world, dt)) {
        if (data.doomed) {
          fall(entity, world)

          return
        }

        world.setState(entity, 'dazed')
        world.setAsset(entity, A.wolfTumble)
        setFx(entity, 'dazed', 1.4)
        slapstick(world, entity.x)
      }

      return
    }

    shove(entity, world, dt)

    data.hunger = Math.min(1, (data.hunger ?? 0.6) + dt / 55)

    if (!(entity.state === 'chase' || entity.state === 'lunge')) {
      data.stamina = Math.min(1, (data.stamina ?? 1) + dt / 5)
    }

    if (entity.hp < entity.maxHp && entity.state !== 'chase' && chance(0.12, dt)) {
      world.heal(entity, 1)
    }

    // A roar, a charge, a load of snow: back off first, think later.
    if (takeStartle(entity) && entity.state !== 'lunge' && entity.state !== 'faceplant') {
      data.fearUntil = Math.max(data.fearUntil ?? 0, world.time + 1.4)
      data.fearX = data.startleX ?? entity.x
    }

    // A moose with its head down, a bear on its hind legs: the whole pack reads it.
    if (world.time >= (data.lookAt ?? 0)) {
      data.lookAt = world.time + 0.25

      const ringing = world.byId(entity.targetId)?.species === 'moose' && entity.state === 'chase'
      const menace = nearX(
        world,
        entity,
        unit * 10,
        (other) =>
          (other.species === 'moose' &&
            (other.state === 'charge' ||
              (!ringing && (other.state === 'threat' || other.state === 'glare'))) &&
            Math.abs(other.x - entity.x) < unit * (other.state === 'charge' ? 10 : 6.5)) ||
          (other.species === 'grizzly' &&
            (other.state === 'rage' || other.state === 'rampage' || other.state === 'roar')),
      )

      if (menace && entity.state !== 'lunge') {
        data.fearUntil = Math.max(data.fearUntil ?? 0, world.time + 1.6)
        data.fearX = menace.x
      }
    }

    const afraid = world.time < (data.fearUntil ?? 0)

    if (
      afraid &&
      entity.state !== 'flee' &&
      entity.state !== 'dazed' &&
      entity.state !== 'faceplant' &&
      entity.state !== 'lunge'
    ) {
      world.setState(entity, 'flee')
      world.setAsset(entity, variant(entity, A.wolfRun, A.wolfRunB))
    }

    if ((data.answerAt ?? 0) > 0 && world.time >= (data.answerAt ?? 0)) {
      data.answerAt = 0

      if (entity.state === 'trot' || entity.state === 'pant' || entity.state === 'guard') {
        wolfHowl(entity, world, false)
      }
    }

    if ((data.mournAt ?? 0) > 0 && world.time >= (data.mournAt ?? 0)) {
      data.mournAt = 0

      if (entity.state !== 'chase' && entity.state !== 'flee') {
        wolfHowl(entity, world, false)
      }
    }

    switch (entity.state) {
      case 'flee': {
        runAway(entity, world, data.fearX ?? entity.x, unit * 8.4, dt)

        // Cornered at the edge of the clearing: gone into the trees for a while.
        if (atEdge(entity, world, entity.facing)) {
          data.awayFor = between(9, 15)
          data.hidden = 1
          data.edge = entity.facing
          entity.x = entity.facing > 0 ? world.width + unit * 4 : -unit * 4
          world.setState(entity, 'away')
          break
        }

        if (!afraid) {
          wolfTrot(entity, world)
        }

        break
      }

      case 'dazed':
      case 'faceplant': {
        // Seeing stars.
        if (entity.t > (entity.state === 'dazed' ? 1.4 : 0.9)) {
          const prey = world.byId(entity.targetId)

          if (entity.state === 'faceplant' && prey && (data.stamina ?? 0) > 0.3) {
            world.setState(entity, 'chase')
            world.setAsset(entity, variant(entity, A.wolfRun, A.wolfRunB))
          } else if (entity.state === 'dazed') {
            // Up, shaken, and away from whatever did that.
            data.fearUntil = world.time + 2.4
            data.fearX = data.tossedBy ?? entity.x
            world.setState(entity, 'flee')
            world.setAsset(entity, variant(entity, A.wolfRun, A.wolfRunB))
          } else {
            wolfTrot(entity, world)
          }
        }

        break
      }

      case 'howl': {
        if (entity.t > 2.3) {
          wolfTrot(entity, world)
        }

        break
      }

      case 'pant':
      case 'lost': {
        // Tongue out, sides heaving. The ravens think it is hilarious.
        if (entity.state === 'lost') {
          world.setAsset(entity, A.wolfSniff)
        }

        if (entity.t > 2.6) {
          wolfTrot(entity, world)
        }

        break
      }

      case 'nose': {
        if (entity.t > 1.7) {
          wolfTrot(entity, world)
        }

        break
      }

      case 'gulp': {
        // A hare, swallowed whole. The lump goes down slowly.
        if (entity.t > 2.4) {
          wolfTrot(entity, world)
        }

        break
      }

      case 'dig': {
        // Digging the den.
        if (world.time >= (data.puffAt ?? 0)) {
          data.puffAt = world.time + 0.4
          snowPuff(world, entity.x + entity.facing * unit * 2, 1.8)
        }

        if (entity.t > 2) {
          const den = world.spawn('wolf-den', {
            x: inside(world, entity.x + entity.facing * unit * 2.4, 3),
          })

          if (den) {
            for (
              let i = 0;
              i < Math.min(3, caps.pup - world.count((other) => other.species === 'pup'));
              i += 1
            ) {
              const pup = world.spawn('pup', { x: den.x + between(-1.4, 1.4) * unit })

              if (pup) {
                pup.targetId = den.id
                setFx(pup, 'heart', 1.4)
              }
            }
          }

          wolfTrot(entity, world)
        }

        break
      }

      case 'approach': {
        // Downwind, at an easy trot, until the stalk can begin.
        const prey = world.byId(entity.targetId)

        if (!prey || hidden(prey) || prey.state === 'away' || entity.t > 20) {
          wolfTrot(entity, world)
          break
        }

        const gap = Math.abs(prey.x - entity.x)

        if (prey.species === 'moose' || prey.state === 'bound') {
          world.setState(entity, 'chase')
          world.setAsset(entity, variant(entity, A.wolfRun, A.wolfRunB))
        } else if (gap < Math.min(unit * 18, world.width * 0.45)) {
          const leading = !world.entities.some(
            (other) =>
              isWolf(other) &&
              other !== entity &&
              other.targetId === prey.id &&
              other.state === 'sniff',
          )

          world.setState(entity, leading ? 'sniff' : 'stalk')
          world.setAsset(entity, leading ? A.wolfSniff : variant(entity, A.wolfStalk, A.wolfStalkB))

          if (leading) {
            setFx(entity, 'sniff', 1.2)
          }
        } else {
          runToward(
            entity,
            world,
            prey.x - sideOf(prey.x - entity.x) * unit * 4 + (data.offset ?? 0),
            unit * 4,
            dt,
          )
        }

        break
      }

      case 'sniff': {
        // Nose into the wind: the leader has it.
        const prey = world.byId(entity.targetId)

        entity.lift = 0

        if (!prey) {
          wolfTrot(entity, world)
          break
        }

        entity.facing = sideOf(prey.x - entity.x)

        if (entity.t > 1.4) {
          world.setState(entity, 'stalk')
          world.setAsset(entity, variant(entity, A.wolfStalk, A.wolfStalkB))
        }

        break
      }

      case 'stalk':
      case 'freeze': {
        // Low, slow, a foot at a time; and stone-still whenever the deer looks up.
        const prey = world.byId(entity.targetId)

        if (!prey || hidden(prey) || prey.state === 'away') {
          wolfTrot(entity, world)
          break
        }

        const gap = Math.abs(prey.x - entity.x)

        if (prey.species === 'moose') {
          world.setState(entity, 'chase')
          break
        }

        if (prey.state === 'bound' || prey.state === 'alert' || gap < unit * 5.5 || entity.t > 16) {
          // The break.
          for (const other of world.entities) {
            if (
              isWolf(other) &&
              other.targetId === prey.id &&
              (other.state === 'stalk' || other.state === 'freeze' || other.state === 'sniff')
            ) {
              world.setState(other, 'chase')
              world.setAsset(other, variant(other, A.wolfRun, A.wolfRunB))
              other.data.lungeAt = world.time + between(0.8, 2.2)
            }
          }

          break
        }

        const looking = prey.state === 'look'

        if (looking) {
          if (entity.state !== 'freeze') {
            data.unfreezeAt = 0
            world.setState(entity, 'freeze')
            world.setAsset(entity, A.wolfCrouch)
          }
        } else if (entity.state === 'freeze') {
          if (!data.unfreezeAt) {
            data.unfreezeAt = world.time + between(0.2, 0.5)
          } else if (world.time >= (data.unfreezeAt ?? 0)) {
            world.setState(entity, 'stalk')
            world.setAsset(entity, variant(entity, A.wolfStalk, A.wolfStalkB))
          }
        } else {
          runToward(
            entity,
            world,
            prey.x - sideOf(prey.x - entity.x) * unit * 2 + (data.offset ?? 0),
            unit * 2.2,
            dt,
          )
        }

        break
      }

      case 'lunge': {
        // A short, flat leap, jaws open.
        const k = Math.min(1, entity.t / 0.4)

        entity.x =
          (data.fromX ?? entity.x) + ((data.toX ?? entity.x) - (data.fromX ?? entity.x)) * k
        entity.y = groundLine(entity, world)
        entity.lift = unit * 1.4 * 4 * k * (1 - k)
        entity.tilt = -12 + 20 * k

        if (k >= 1) {
          wolfLand(entity, world)
        }

        break
      }

      case 'chase': {
        const prey = world.byId(entity.targetId)

        if (!prey || prey.state === 'away' || prey.state === 'fade' || hidden(prey)) {
          wolfGiveUp(entity, world, between(10, 18))
          break
        }

        const gap = Math.abs(prey.x - entity.x)
        const big = prey.species === 'moose'

        // Blown, or left behind: the hunt is over.
        if ((data.stamina ?? 0) <= 0.02 || gap > unit * (big ? 24 : 18)) {
          wolfGiveUp(entity, world, between(14, 24))
          slapstick(world, entity.x)
          break
        }

        // A moose is ringed, not chased: in and out, one at a time.
        if (big) {
          const side = data.role ? -1 : 1
          const ringX = inside(world, prey.x + side * unit * (4.6 + (entity.id % 3) * 0.8), 1.5)

          if (world.time >= (data.lungeAt ?? 0) && gap < unit * 7) {
            data.lungeAt = world.time + between(2.4, 4)
            wolfLunge(entity, world, prey)
            break
          }

          if (Math.abs(ringX - entity.x) > unit * 0.6) {
            runToward(entity, world, ringX, unit * 5, dt)
            world.setAsset(entity, variant(entity, A.wolfTrot, A.wolfTrotB))
          } else {
            entity.facing = sideOf(prey.x - entity.x)
            world.setAsset(entity, A.wolfSnarl)
          }

          if (entity.t > 26 || entity.hp < 3) {
            wolfGiveUp(entity, world, 40)
          }

          break
        }

        const stumbling = world.time < (data.stumbleUntil ?? 0)
        const wind = 0.6 + 0.4 * (data.stamina ?? 1)

        data.stamina = Math.max(0, (data.stamina ?? 1) - dt / 8)
        world.setAsset(entity, variant(entity, A.wolfRun, A.wolfRunB))

        // The driver runs straight at it; the flanker cuts across in front.
        const aimX = data.role ? prey.x + prey.facing * unit * 4 : prey.x

        runToward(entity, world, aimX, unit * 8.2 * wind * (stumbling ? 0.35 : 1), dt)

        if (gap < unit * 2.4 && world.time >= (data.lungeAt ?? 0) && prey.lift < unit * 1.8) {
          data.lungeAt = world.time + between(1, 1.6)
          wolfLunge(entity, world, prey)
        }

        break
      }

      case 'feed': {
        const meal = world.byId(entity.targetId)

        if (!meal || meal.species !== 'carcass' || (meal.data.food ?? 0) <= 0.05) {
          wolfTrot(entity, world)
          break
        }

        const bear = bearOn(world, meal)

        if (bear) {
          world.setState(entity, 'snarl')
          world.setAsset(entity, A.wolfSnarl)
          break
        }

        // Each has its own place round the kill, so the pack reads as a pack.
        const side = entity.id % 2 === 0 ? 1 : -1
        const left = runToward(
          entity,
          world,
          meal.x + side * unit * (2.2 + (Math.floor(entity.id / 2) % 2) * 1.7),
          unit * 4,
          dt,
        )

        if (left < unit * 0.3) {
          if ((data.turnedUntil ?? 0) < world.time) {
            entity.facing = side === 1 ? -1 : 1
            world.setAsset(entity, A.wolfEat)
            eatFrom(meal, 0.05 * dt)
            data.hunger = Math.max(0, (data.hunger ?? 0) - dt / 7)
          } else {
            world.setAsset(entity, A.wolfSnarl)
          }

          if ((data.hunger ?? 0) <= 0.02) {
            data.fullUntil = world.time + between(60, 90)

            // One of them carries a share home to the pups.
            const den = denOf(world)

            if (den && Math.random() < 0.6) {
              entity.targetId = den.id
              world.setState(entity, 'carry')
              world.setAsset(entity, variant(entity, A.wolfTrot, A.wolfTrotB))
            } else {
              wolfTrot(entity, world)
            }
          }
        } else {
          world.setAsset(entity, variant(entity, A.wolfTrot, A.wolfTrotB))
        }

        break
      }

      case 'carry': {
        const den = world.byId(entity.targetId)

        if (!den) {
          wolfTrot(entity, world)
          break
        }

        if (runToward(entity, world, den.x + unit * 2.6, unit * 3.6, dt) < unit * 0.4) {
          // Pups come tumbling out for it.
          for (const other of world.entities) {
            if (other.species === 'pup' && !gone(other) && other.targetId === den.id) {
              world.setState(other, 'eat')
              setFx(other, 'heart', 1.4)
            }
          }

          setFx(entity, 'heart', 1)
          wolfTrot(entity, world)
        }

        break
      }

      case 'snarl': {
        // A bear on their kill. Fewer than three: pace and wait. Three or more: harry her.
        const meal = world.byId(entity.targetId)
        const bear = meal ? bearOn(world, meal) : null

        if (!meal || !bear) {
          if (meal && (meal.data.food ?? 0) > 0.05) {
            world.setState(entity, 'feed')
          } else {
            wolfTrot(entity, world)
          }

          break
        }

        wolverineCheck(world, bear, meal)

        const pack = countNear(
          world,
          meal.x,
          unit * 12,
          (other) => isAdultWolf(other) && other.state === 'snarl',
        )
        // Half the pack works round behind her.
        const side = entity.id % 2 === 0 ? 1 : -1

        if (
          pack >= 3 &&
          world.time >= (data.lungeAt ?? 0) &&
          sideOf(entity.x - bear.x) !== bear.facing
        ) {
          // In from behind while she faces another.
          data.lungeAt = world.time + between(2.4, 3.6)
          wolfLunge(entity, world, bear)
          data.preyId = bear.id
          break
        }

        const holdX = inside(
          world,
          bear.x + side * unit * (pack >= 3 ? 4 : 6 + (entity.id % 3) * 0.6),
          1.5,
        )

        if (runToward(entity, world, holdX, unit * 4.4, dt) < unit * 0.4) {
          entity.facing = side === 1 ? -1 : 1
          world.setAsset(entity, A.wolfSnarl)
        } else {
          world.setAsset(entity, variant(entity, A.wolfTrot, A.wolfTrotB))
        }

        if (entity.t > 30) {
          wolfGiveUp(entity, world, 20)
        }

        break
      }

      case 'guard': {
        // Between the den and whatever came near it.
        const den = denOf(world)
        const threat = den
          ? nearX(
              world,
              den,
              unit * 10,
              (other) =>
                (other.species === 'grizzly' && other.state !== 'den') ||
                isFox(other) ||
                other.species === 'wolverine',
            )
          : null

        if (!den || !threat || entity.t > 12) {
          wolfTrot(entity, world)
          break
        }

        const holdX = inside(world, den.x + sideOf(threat.x - den.x) * unit * 2.6)

        if (runToward(entity, world, holdX, unit * 6, dt) < unit * 0.4) {
          entity.facing = sideOf(threat.x - entity.x)
          world.setAsset(entity, A.wolfSnarl)

          if (Math.abs(threat.x - entity.x) < unit * 4 && world.time >= (data.lungeAt ?? 0)) {
            data.lungeAt = world.time + 2.4
            startle(threat, entity.x)
          }
        } else {
          world.setAsset(entity, variant(entity, A.wolfRun, A.wolfRunB))
        }

        break
      }

      case 'hare': {
        const prey = world.byId(entity.targetId)

        if (!prey || hidden(prey) || entity.t > 4) {
          wolfTrot(entity, world)
          break
        }

        world.setAsset(entity, variant(entity, A.wolfRun, A.wolfRunB))

        const stumbling = world.time < (data.stumbleUntil ?? 0)

        runToward(entity, world, prey.x, unit * (stumbling ? 2.6 : 8.4), dt)

        if (Math.abs(prey.x - entity.x) < unit && prey.lift < unit * 1.2) {
          // Swallowed whole. The feet go last.
          world.remove(prey)
          data.hunger = Math.max(0, (data.hunger ?? 0) - 0.35)
          world.setState(entity, 'gulp')
          world.setAsset(entity, A.wolfGulp)
        }

        break
      }

      default: {
        const leader = packLeader(world)
        const rallying = world.time < (data.rallyUntil ?? 0)

        if (awed(entity, world)) {
          break
        }

        world.setAsset(entity, variant(entity, A.wolfTrot, A.wolfTrotB))
        entity.lift = 0

        if (
          Math.abs((data.goalX ?? entity.x) - entity.x) < unit * 0.5 ||
          world.time >= (data.goalAt ?? 0)
        ) {
          data.goalAt = world.time + between(3, 6)

          const den = denOf(world)

          if (rallying) {
            data.goalX = (data.rallyX ?? entity.x) + between(-6, 6) * unit
          } else if (leader && leader !== entity) {
            data.goalX = leader.x + between(-7, 7) * unit
          } else if (den && Math.random() < 0.5) {
            data.goalX = den.x + between(-6, 6) * unit
          } else {
            roam(entity, world, 12)
          }

          data.goalX = inside(world, data.goalX ?? entity.x)
        }

        if (Math.abs((data.goalX ?? entity.x) - entity.x) > unit * 0.5) {
          runToward(entity, world, data.goalX ?? entity.x, unit * (rallying ? 3.8 : 2.6), dt)
        } else {
          world.setAsset(entity, A.wolf)
        }

        if (world.time >= (data.howlAt ?? 0) && entity.age > 0.6) {
          wolfHowl(entity, world, true)
          break
        }

        // Right over a fawn pressed flat in the snow. The nose goes down... and on.
        const fawnBelow = nearX(
          world,
          entity,
          unit * 1.4,
          (other) =>
            other.species === 'fawn' && hidden(other) && (other.data.nosedAt ?? 0) < world.time,
        )

        if (fawnBelow) {
          fawnBelow.data.nosedAt = world.time + 20
          entity.facing = sideOf(fawnBelow.x - entity.x) || entity.facing
          setFx(entity, 'sniff', 1.4)
          world.setState(entity, 'nose')
          world.setAsset(entity, A.wolfEat)
          break
        }

        if (world.time < (data.thinkAt ?? 0)) {
          break
        }

        data.thinkAt = world.time + 0.4

        // Something near the den: go and stand over it.
        const den = denOf(world)

        if (den) {
          const intruder = nearX(
            world,
            den,
            unit * 9,
            (other) =>
              (other.species === 'grizzly' && other.state !== 'den') ||
              isFox(other) ||
              other.species === 'wolverine',
          )

          if (intruder && Math.abs(entity.x - den.x) < unit * 30) {
            world.setState(entity, 'guard')
            break
          }
        }

        // Give a moose or a bear its room, unless the pack means business.
        // A mother with cubs gets the widest berth of all.
        const big = nearX(
          world,
          entity,
          unit * 13,
          (other) =>
            other.targetId !== entity.id &&
            ((isMoose(other) && Math.abs(other.x - entity.x) < unit * 6) ||
              (other.species === 'grizzly' &&
                other.state !== 'den' &&
                (Math.abs(other.x - entity.x) < unit * 6 || cubsOf(world, other).length > 0))),
        )

        if (big && ((data.hunger ?? 0) < 0.6 || big.species === 'grizzly')) {
          data.goalAt = world.time + 2
          data.goalX = inside(world, entity.x + sideOf(entity.x - big.x) * unit * 6)
        }

        if (world.time >= (data.fullUntil ?? 0) && entity.hp > 3) {
          // Whatever the leader is after, the rest are after.
          if (
            leader &&
            leader !== entity &&
            leader.targetId &&
            (leader.state === 'stalk' ||
              leader.state === 'chase' ||
              leader.state === 'sniff' ||
              leader.state === 'approach')
          ) {
            const prey = world.byId(leader.targetId)

            if (
              prey &&
              (isDeer(prey) || isMoose(prey)) &&
              Math.abs(leader.x - entity.x) < unit * 30
            ) {
              entity.targetId = prey.id
              data.role = entity.id % 2
              data.stamina = 1
              world.setState(
                entity,
                leader.state === 'chase'
                  ? 'chase'
                  : leader.state === 'approach'
                    ? 'approach'
                    : 'stalk',
              )
              break
            }
          }

          if (leader === entity && (data.hunger ?? 0) > 0.35 && entity.age > 5) {
            const prey = choosePrey(entity, world)

            if (prey) {
              startHunt(entity, world, prey)
              break
            }
          }

          if ((data.hunger ?? 0) > 0.55) {
            const prey = nearX(
              world,
              entity,
              unit * 7,
              (other) => isHare(other) && !hidden(other) && other.state !== 'flat',
            )

            if (prey) {
              entity.targetId = prey.id
              world.setState(entity, 'hare')
              break
            }
          }
        }

        if ((data.hunger ?? 0) > 0.15 && world.time >= (data.fullUntil ?? 0) - 40) {
          const meal = findCarcass(entity, world, unit * 36)

          if (meal) {
            entity.targetId = meal.id
            world.setState(entity, 'feed')
            break
          }
        }

        // Two or more, settled, no den yet: the leader digs one, and there are pups.
        if (
          leader === entity &&
          world.time >= (data.denAt ?? 0) &&
          !denOf(world) &&
          world.count(isAdultWolf) >= 2 &&
          !nearX(
            world,
            entity,
            unit * 20,
            (other) => other.species === 'grizzly' && other.state !== 'den',
          ) &&
          world.canBreed()
        ) {
          data.denAt = world.time + 60
          world.setState(entity, 'dig')
          world.setAsset(entity, A.wolfEat)
        }
      }
    }
  },
}

const pup: EcoSpecies = {
  anchor: 'bottom',
  asset: A.pup,
  countAs: null,
  layer: 'front',
  play: {
    ...steered,
    look: (entity, world, moving) => ({ asset: moving ? A.pupTrot : A.pup }),
    speed: 4.4,
  },
  rest(entity, world) {
    entity.lift = 0
    entity.tilt = 0
    world.setState(entity, 'sleep')
    world.setAsset(entity, A.pupSleep)
  },
  size: [2.4, 2.6],
  state: 'play',
  tags: ['wolf', 'mammal', 'walker'],
  tick(entity, world, dt) {
    const unit = world.unit
    const data = entity.data
    const den = world.byId(entity.targetId) ?? denOf(world)

    fxTick(entity, dt)

    if (entity.state === 'tossed') {
      world.setAsset(entity, A.pupTumble)

      if (fly(entity, world, dt)) {
        world.setState(entity, 'play')
      }

      return
    }

    if (entity.age > growUp.pup && entity.state !== 'hide' && world.canBreed()) {
      const adult = world.spawn('wolf', { facing: entity.facing, x: entity.x })

      if (adult) {
        adult.data.howlAt = world.time + 0.5
        setFx(adult, 'heart', 1)
      }

      world.remove(entity)

      return
    }

    if (den) {
      entity.targetId = den.id
    }

    const homeX = den ? den.x : entity.x

    // Anything big near the den and they are down the hole in a blink.
    const danger = den
      ? nearX(
          world,
          den,
          unit * 9,
          (other) =>
            (other.species === 'grizzly' && other.state !== 'den') ||
            isFox(other) ||
            other.species === 'wolverine' ||
            isMoose(other),
        )
      : null

    if (danger && entity.state !== 'hide') {
      world.setState(entity, 'hide')
    }

    switch (entity.state) {
      case 'hide': {
        entity.x += clamp(homeX - entity.x, -unit * 7 * dt, unit * 7 * dt)
        world.setAsset(entity, A.pupTrot)

        if (Math.abs(homeX - entity.x) < unit * 0.4) {
          data.hidden = 1
        }

        if (!danger && entity.t > 3) {
          data.hidden = 0
          world.setState(entity, 'play')
        }

        break
      }

      case 'howl': {
        world.setAsset(entity, A.pupHowl)

        if (entity.t > 2.2) {
          world.setState(entity, 'play')
        }

        break
      }

      case 'eat': {
        world.setAsset(entity, A.pupEat)

        if (entity.t > 3) {
          world.setState(entity, 'sleep')
        }

        break
      }

      case 'sleep': {
        // A pile of pups, asleep by the den.
        world.setAsset(entity, A.pupSleep)

        if (entity.t > (data.sleepFor ?? 8)) {
          world.setState(entity, 'play')
        }

        break
      }

      case 'tumble': {
        world.setAsset(entity, A.pupTumble)
        entity.tilt += entity.facing * 400 * dt
        entity.x += entity.facing * unit * 2 * dt
        keepOnScene(entity, world)

        if (entity.t > 0.9) {
          entity.tilt = 0
          world.setState(entity, 'play')
        }

        break
      }

      default: {
        // Play: chase a sibling, pounce, bow, roll, never far from the den.
        const sib = nearX(
          world,
          entity,
          unit * 6,
          (other) => other.species === 'pup' && other.state === 'play',
        )
        const adult = nearX(world, entity, unit * 5, isWolf)

        if (adult && adult.state === 'trot' && (data.greetAt ?? 0) < world.time) {
          data.greetAt = world.time + 12
          setFx(entity, 'heart', 1)
        }

        if (world.time >= (data.moveAt ?? 0)) {
          data.moveAt = world.time + between(0.8, 2)
          data.goalX = inside(
            world,
            (sib && Math.random() < 0.6 ? sib.x : homeX) + between(-3, 3) * unit,
          )
          data.bow = Math.random() < 0.3 ? 1 : 0
        }

        if (data.bow) {
          world.setAsset(entity, A.pupPlay)
        } else if (runToward(entity, world, data.goalX ?? entity.x, unit * 3.4, dt) > unit * 0.3) {
          world.setAsset(entity, A.pupTrot)
        } else {
          world.setAsset(entity, A.pup)
        }

        if (chance(0.05, dt)) {
          world.setState(entity, 'tumble')
        } else if (entity.t > 14 && chance(0.08, dt)) {
          data.sleepFor = between(6, 10)
          world.setState(entity, 'sleep')
        }
      }
    }
  },
}

// ---------------------------------------------------------------------------------------

export const timberForestSpecies: EcoSpeciesMap = {
  brawl,
  carcass,
  cub,
  deer,
  dusk,
  fawn,
  'grey-owl': greyOwl,
  grizzly,
  hare,
  kit,
  leveret,
  moon,
  moose,
  pine,
  pup,
  raven,
  'red-fox': redFox,
  ridge,
  'snow-dump': snowDump,
  'snow-puff': snowPuffSpecies,
  'spirit-wolf': spiritWolf,
  vole,
  wolf,
  'wolf-den': wolfDen,
  wolverine,
}

// The forest as the visitor finds it: two old pines, a raven in one of them, a hare.
export const timberForestSeeds: readonly EcoSeed[] = [
  { options: { size: 6.9, state: 'stand' }, species: 'pine', x: 0.22 },
  { options: { size: 6.3, state: 'stand' }, species: 'pine', x: 0.78 },
  { options: { state: 'perch' }, species: 'raven', x: 0.78 },
  { species: 'hare', x: 0.42 },
]
