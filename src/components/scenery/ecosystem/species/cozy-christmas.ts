import { ecoAsset, registerAssetScales, registerViewBoxes } from '../assets'
import { backdropFrame } from '../backdropLines'
import { between, clamp, groundLine, pick } from '../behaviors'
import type { EcoEntity, EcoPlay, EcoSeed, EcoSpecies, EcoSpeciesMap, EcoWorld } from '../types'

/*
 * Cozy Christmas: a firelit living room at dusk, and the cats who live in it.
 *
 * The room is painted (the window, the couch, the coffee table, the fireplace), so the cast
 * asks `roomOf` where those things are on this screen. Everything a visitor can add is
 * something for a cat to get into: a tree to climb and strip of its ornaments, a box or a
 * present to sit in, yarn and a clockwork mouse to chase, a mug to push off the table, a
 * candle to stare at, a bed to ignore. Nobody has health and nothing gets hurt: a knocked
 * ornament rolls away, spilt cocoa is lapped up by a kitten, a candle that is batted out
 * lights itself again, and a felled tree is stood back up and trimmed again.
 *
 * Kittens are the cats' smaller, clumsier copies. They follow the nearest cat, try whatever
 * it is doing, and mostly fall off it.
 */

// ------------------------------------------------------------------ art

const coatKeys = ['orange', 'black', 'white', 'grey', 'calico', 'tuxedo', 'siamese'] as const
const poseKeys = [
  'back',
  'bat',
  'climb',
  'crouch',
  'loaf',
  'peek',
  'puff',
  'run',
  'sit',
  'sleep',
  'swat',
  'tumble',
  'walk',
] as const

type PoseName = (typeof poseKeys)[number]

const kindKeys = ['cat', 'kitten'] as const
const kindBoxes = [
  [100, 84],
  [76, 66],
] as const
// Poses one kind never strikes, so they have no art: a cat does not roll over, and a kitten
// never settles into a loaf or gets as far as an ornament.
const unusedPoses: readonly (readonly PoseName[])[] = [['tumble'], ['loaf', 'swat']]
const baubleKeys = ['red', 'gold', 'blue', 'pink'] as const
const presentKeys = ['', '-green', '-cream'] as const
const yarnKeys = ['', '-teal', '-mustard'] as const

const candleKeys = ['cream', 'red', 'green'] as const

const boxes: Record<string, readonly [number, number]> = {
  'cozy-box': [68, 52],
  'cozy-cat-bed': [92, 44],
  'cozy-fir': [120, 192],
  'cozy-mug': [36, 44],
  'cozy-mug-spilt': [60, 40],
  'cozy-puff': [64, 48],
  'cozy-toy-mouse': [46, 28],
}

for (const name of baubleKeys) {
  boxes[`cozy-bauble-${name}`] = [20, 24]
}

for (const name of presentKeys) {
  boxes[`cozy-present${name}`] = [60, 54]
}

for (const name of candleKeys) {
  boxes[`cozy-candle-${name}`] = [36, 60]
}

for (const name of yarnKeys) {
  boxes[`cozy-yarn${name}`] = [40, 40]
}

for (const [index, kind] of kindKeys.entries()) {
  for (const coat of coatKeys) {
    for (const name of poseKeys) {
      if (!unusedPoses[index]?.includes(name)) {
        boxes[`cozy-${kind}-${coat}-${name}`] = kindBoxes[index]
      }
    }
  }
}

registerViewBoxes(boxes)

// Every picture the cast can wear, with its size. The pictures are written by
// scripts/generate-cozy-christmas-art.mjs, and a test checks the two lists against each other.
export const cozyChristmasViewBoxes: Readonly<Record<string, readonly [number, number]>> = boxes

// A mug on its side is a wider picture of the same mug.
registerAssetScales({ 'cozy-mug-spilt': 60 / 36 })

// felineArt[cat 0 | kitten 1][coat][pose]
const felineArt = kindKeys.map((kind, index) =>
  coatKeys.map((coat) => {
    const set = {} as Record<PoseName, string>

    for (const name of poseKeys) {
      set[name] = ecoAsset(
        `cozy-${kind}-${coat}-${unusedPoses[index]?.includes(name) ? 'sit' : name}`,
      )
    }

    return set
  }),
)
const art = {
  baubles: baubleKeys.map((name) => ecoAsset(`cozy-bauble-${name}`)),
  bed: ecoAsset('cozy-cat-bed'),
  box: ecoAsset('cozy-box'),
  candles: candleKeys.map((name) => ecoAsset(`cozy-candle-${name}`)),
  fir: ecoAsset('cozy-fir'),
  mouse: ecoAsset('cozy-toy-mouse'),
  mug: ecoAsset('cozy-mug'),
  mugSpilt: ecoAsset('cozy-mug-spilt'),
  presents: presentKeys.map((name) => ecoAsset(`cozy-present${name}`)),
  puff: ecoAsset('cozy-puff'),
  yarns: yarnKeys.map((name) => ecoAsset(`cozy-yarn${name}`)),
}

// How far up each picture its landmarks are, as a share of the picture's height:
// the middle of a climbing cat, the seat line of a cat or a kitten seen from behind, the rim
// line in the peeking pictures (cat, kitten), a box's rim, a present's lid and a bed's pad.
const climbMiddle = 0.42
const backSeat = [0.214, 0.182] as const
const peekRim = [0.143, 0.182] as const
// How far the paws hang below that rim line in the peeking pictures.
const pawHang = 0.07
// Where the flame sits in each candle picture (cream, red, green), up from its bottom edge.
const candleWick = [0.54, 0.773, 0.373] as const
const boxRim = 0.55
const presentLid = 0.7
const bedPad = 0.3

// ------------------------------------------------------------------ the room

// Where the painted furniture is, in the backdrop's own coordinates. The two paintings are
// different rooms, so each has its own numbers (public/sceneries/cozy-christmas*.svg).
type Room = {
  /** In front of the fire: from x, to x, and the floor line a sleeper lies on. */
  hearth: readonly [number, number, number]
  /** The gaps on the mantel shelf where a candle can stand (x), between the painted things. */
  mantel: readonly number[]
  mantelY: number
  /** The couch seat, a step up on the way to the sill: from x, to x, y. Phones have no couch. */
  seat?: readonly [number, number, number]
  /** The windowsill between the curtains, where cats sit in a row: from x, to x. */
  sill: readonly [number, number]
  /** The stretch of sill the big cookie covers on the home page (from x, to x): taken last. */
  sillBehindCookie?: readonly [number, number]
  sillY: number
  /** The coffee table: from x, to x, the y things stand at, and the y of its feet. */
  table: readonly [number, number, number, number]
  /** The corner the room's own tree stands in: x and floor line. */
  tree: readonly [number, number]
  /** The floor line along the wall, where a cat stands to jump up at the window. */
  wallY: number
}

const roomDesktop: Room = {
  hearth: [874, 998, 453],
  mantel: [906, 990],
  mantelY: 258,
  seat: [448, 752, 401],
  sill: [410, 790],
  sillBehindCookie: [505, 695],
  sillY: 336,
  table: [384, 480, 456, 488],
  tree: [262, 470],
  wallY: 447,
}

const roomMobile: Room = {
  hearth: [306, 394, 690],
  mantel: [329, 380],
  mantelY: 470,
  // The phone's cookie sits below the sill, so the whole row can be seen.
  sill: [98, 332],
  sillY: 386,
  table: [190, 276, 677, 712],
  tree: [84, 702],
  wallY: 666,
}

function measureRoom(world: EcoWorld) {
  const frame = backdropFrame('cozy-christmas', world)

  if (!frame) {
    return null
  }

  return {
    // How far a painted floor line is from the walk line: the `depth` of whatever stands on it.
    depth: (painted: number) => frame.top + painted * frame.scale - world.groundY,
    room: frame.mobile ? roomMobile : roomDesktop,
    scale: frame.scale,
    x: (painted: number) => frame.left + painted * frame.scale,
  }
}

// Every cat asks where the furniture is several times a frame, so the answer is kept for
// the rest of that frame.
let measured: {
  at: number
  ground: number
  height: number
  room: ReturnType<typeof measureRoom>
  width: number
  world: EcoWorld
} | null = null

function roomOf(world: EcoWorld) {
  if (
    !measured ||
    measured.world !== world ||
    measured.at !== world.time ||
    measured.width !== world.width ||
    measured.height !== world.height ||
    measured.ground !== world.groundY
  ) {
    measured = {
      at: world.time,
      ground: world.groundY,
      height: world.height,
      room: measureRoom(world),
      width: world.width,
      world,
    }
  }

  return measured.room
}

const inView = (world: EcoWorld, x: number, pad = world.unit) => x > pad && x < world.width - pad

/** The coffee table on this screen, or null when the picture is cropped past it. */
function tableOf(world: EcoWorld) {
  const here = roomOf(world)

  if (!here) {
    return null
  }

  const [from, to, top, feet] = here.room.table
  const left = here.x(from)
  const right = here.x(to)

  if (!inView(world, left) || !inView(world, right)) {
    return null
  }

  return { depth: here.depth(feet), left, right, rise: (feet - top) * here.scale }
}

const hearthSpots = 3

/** One of the places in front of the fire (1 to 3), or null when the fire is off screen. */
function hearthSpot(world: EcoWorld, spot: number) {
  const here = roomOf(world)

  if (!here) {
    return null
  }

  const [from, to, line] = here.room.hearth
  const x = here.x(from + ((to - from) * (spot - 0.5)) / hearthSpots)

  return inView(world, x, world.unit * 2) ? { depth: here.depth(line), x } : null
}

// How far apart cats sit on the sill, in units: shoulder to shoulder, tails clear.
const sillSpacing = 3

/** The windowsill: the row of places to sit on it, and how to get up there. */
function sillOf(world: EcoWorld) {
  const here = roomOf(world)

  if (!here) {
    return null
  }

  const pad = world.unit * 2
  const left = Math.max(here.x(here.room.sill[0]), pad)
  const right = Math.min(here.x(here.room.sill[1]), world.width - pad)
  const count = right < left ? 0 : Math.floor((right - left) / (world.unit * sillSpacing)) + 1
  const places = Array.from({ length: count }, (_, index) =>
    count === 1 ? (left + right) / 2 : left + ((right - left) * index) / (count - 1),
  )
  const cookie = here.room.sillBehindCookie
  const couch = here.room.seat

  return {
    // Places the home page's cookie hides. Cats take the ones either side of it first.
    behindCookie: places.map((x) =>
      Boolean(cookie && x > here.x(cookie[0]) && x < here.x(cookie[1])),
    ),
    depth: here.depth(here.room.wallY),
    places,
    rise: (here.room.wallY - here.room.sillY) * here.scale,
    seat: couch
      ? {
          left: here.x(couch[0]),
          right: here.x(couch[1]),
          rise: (here.room.wallY - couch[2]) * here.scale,
        }
      : null,
  }
}

// ------------------------------------------------------------------ shared rules

// Gravity for anything that falls, in units per second squared.
const gravity = 30

const isKitten = (entity: EcoEntity) => entity.species === 'kitten'
const isFeline = (entity: EcoEntity) => entity.species === 'house-cat' || isKitten(entity)
const kindOf = (entity: EcoEntity) => (isKitten(entity) ? 1 : 0)
const coatOf = (entity: EcoEntity) =>
  clamp(Math.round(entity.data.coat ?? 0), 0, coatKeys.length - 1)

// What a candle is standing on.
const Stand = { floor: 0, mantel: 1, sill: 2, table: 3 } as const
const isCandleOn = (entity: EcoEntity, stand: number) =>
  entity.species === 'candle' && entity.data.stand === stand

const margin = (world: EcoWorld) => world.unit * 2
const keepIn = (world: EcoWorld, x: number) => clamp(x, margin(world), world.width - margin(world))
// The strip of floor the cats walk about on, either side of the walk line.
const bandDepth = (world: EcoWorld) => world.unit * between(-0.5, 0.9)
const inBand = (world: EcoWorld, depth: number) => clamp(depth, -world.unit * 0.5, world.unit * 0.9)
const gapX = (a: { x: number }, b: { x: number }) => Math.abs(a.x - b.x)
const faceTo = (entity: EcoEntity, x: number) => {
  if (Math.abs(x - entity.x) > 1) {
    entity.facing = x > entity.x ? 1 : -1
  }
}

function flash(entity: EcoEntity, fx: string, seconds: number) {
  entity.fx = fx
  entity.data.fx = seconds
}

// Runs a timed `fx` out.
function fadeFx(entity: EcoEntity, dt: number) {
  const left = entity.data.fx ?? 0

  if (left > 0) {
    entity.data.fx = left - dt

    if (left - dt <= 0) {
      entity.fx = ''
    }
  }
}

/** Counts a `data` timer down; true once it has run out (and it was set). */
function expired(entity: EcoEntity, key: string, dt: number) {
  const left = entity.data[key]

  if (left === undefined) {
    return false
  }

  entity.data[key] = left - dt

  return left - dt <= 0
}

function puff(world: EcoWorld, x: number, y: number, size = 2) {
  if (world.canBreed() && world.count((entity) => entity.species === 'dust-puff') < 10) {
    world.spawn('dust-puff', { size, x, y })
  }
}

function wear(entity: EcoEntity, world: EcoWorld, name: PoseName) {
  const look = felineArt[kindOf(entity)]?.[coatOf(entity)]

  if (look) {
    world.setAsset(entity, look[name])
  }
}

function enter(entity: EcoEntity, world: EcoWorld, state: string, name: PoseName) {
  world.setState(entity, state)
  wear(entity, world, name)
}

// ------------------------------------------------------------------ getting about

/**
 * Sets off for a point on the floor. The coffee table is painted, so nothing can pass behind
 * it: a trip that goes past the table and across the line of its feet turns the corner
 * beside the table (`viaX`) instead of cutting through it.
 */
function route(entity: EcoEntity, world: EcoWorld, x: number, depth: number) {
  const data = entity.data
  const from = data.depth ?? 0
  const table = tableOf(world)

  data.goalX = keepIn(world, x)
  data.goalD = depth
  data.via = 0

  if (!table) {
    return
  }

  const line = table.depth - 1
  const goingBack = from >= line && depth < line
  const comingForward = from < line && depth >= line

  if (!goingBack && !comingForward) {
    return
  }

  const pad = world.widthOf(entity) * 0.5 + world.unit * 0.5
  const low = table.left - world.unit - pad
  const high = table.right + world.unit + pad

  // The table is not in the way at all.
  if (Math.max(entity.x, data.goalX) <= low || Math.min(entity.x, data.goalX) >= high) {
    return
  }

  // The end of the trip that is behind the table decides where the corner is turned.
  const behindX = goingBack ? data.goalX : entity.x
  const otherX = goingBack ? entity.x : data.goalX

  data.via = 1

  if (behindX <= low) {
    data.viaX = goingBack ? Math.min(entity.x, low) : entity.x
  } else if (behindX >= high) {
    data.viaX = goingBack ? Math.max(entity.x, high) : entity.x
  } else {
    data.viaX = Math.abs(otherX - low) < Math.abs(otherX - high) ? low : high
  }
}

/** Walks the route; true once there. */
function stride(entity: EcoEntity, world: EcoWorld, dt: number, speed: number) {
  const data = entity.data
  const step = speed * world.unit * dt
  const depth = data.depth ?? 0
  const goalD = data.goalD ?? depth

  if (data.via) {
    const dx = (data.viaX ?? entity.x) - entity.x

    if (Math.abs(dx) > step) {
      entity.facing = dx > 0 ? 1 : -1
      entity.x += Math.sign(dx) * step
      return false
    }

    entity.x += dx

    const dd = goalD - depth

    if (Math.abs(dd) > step * 0.8) {
      data.depth = depth + Math.sign(dd) * step * 0.8
      return false
    }

    data.depth = goalD
    data.via = 0
    return false
  }

  // Otherwise straight there, getting onto the right floor line early in the trip.
  const dx = (data.goalX ?? entity.x) - entity.x
  const dd = goalD - depth

  if (Math.abs(dx) > 1) {
    entity.facing = dx > 0 ? 1 : -1
  }

  entity.x += clamp(dx, -step, step)
  data.depth = depth + clamp(dd, -step * 0.7, step * 0.7)

  return Math.abs(dx) <= step && Math.abs(dd) <= step * 0.7
}

/** Stands something on a different floor line without moving it on the screen. */
function rebase(entity: EcoEntity, world: EcoWorld, depth: number) {
  entity.lift += depth - (entity.data.depth ?? 0)
  entity.data.depth = depth
  entity.y = groundLine(entity, world)
}

// What a jump ends in.
const Then = {
  bed: 1,
  box: 2,
  flop: 3,
  floor: 4,
  gift: 5,
  seat: 6,
  sill: 7,
  table: 8,
  toy: 9,
  wall: 10,
  zoom: 11,
} as const

const hopStates = new Set(['hopDown', 'hopIn', 'hopOut', 'hopUp', 'leap', 'pounce', 'spring'])

// The jump up at the window. A cat stands this far to one side of its place (in units), so
// the jump goes up and across and can be read from the side.
const springRun = 1.3
// How far above where it is going a springing cat rises before it comes down onto it, in
// units, and never more than this share of the height it has to gain.
const springOver = 0.9
const springOverShare = 0.35
// How steeply its body points: nose up as it leaves, a little nose down as the front paws
// land. In degrees.
const springNoseUp = 58
const springNoseDown = 14

/** A jump from where it stands to `toX`, ending `toLift` above its floor line. */
function startHop(
  entity: EcoEntity,
  world: EcoWorld,
  state: string,
  toX: number,
  toLift: number,
  peak: number,
  seconds: number,
  then: number,
) {
  const data = entity.data

  data.hopX = entity.x
  data.hopLift = entity.lift
  data.hopToX = toX
  data.hopToLift = toLift
  data.hopPeak = peak * world.unit
  data.hopFor = seconds
  data.then = then
  faceTo(entity, toX)
  entity.tilt = 0
  enter(entity, world, state, 'run')
}

/**
 * A spring up onto something higher (the couch seat, the windowsill). A hop is drawn as a
 * bump on a straight line, which is fine for a short one, but going up a wall it looks like
 * a lift. This one is thrown: fast off the ground, slowing as it rises, over the top a
 * little above where it is going, and down onto it, with the body pointing the way it goes.
 */
function startSpring(
  entity: EcoEntity,
  world: EcoWorld,
  toX: number,
  toLift: number,
  seconds: number,
  then: number,
) {
  startHop(entity, world, 'spring', toX, toLift, 0, seconds, then)
}

/** Where a springing cat is, `share` of the way through its jump (0 to 1). */
function springAt(entity: EcoEntity, world: EcoWorld, share: number) {
  const data = entity.data
  const from = data.hopLift ?? 0
  const rise = Math.max((data.hopToLift ?? 0) - from, 1)
  const over = Math.min(springOver * world.unit, rise * springOverShare)
  // A thrown thing's height is `push * share - (pull / 2) * share²`. These are the push and
  // the pull that put the top of the throw `over` above the landing and end exactly on it.
  const pull = 2 * (rise + 2 * over) + 4 * Math.sqrt(over * (rise + over))
  const push = rise + pull / 2
  // Nose up almost at once, level as it comes over the top, nose down onto its front paws.
  const levelling = clamp((share - 0.4) / 0.6, 0, 1)
  const eased = levelling * levelling * (3 - 2 * levelling)

  return {
    lift: from + push * share - (pull / 2) * share * share,
    tilt: -(springNoseUp - (springNoseUp + springNoseDown) * eased) * Math.min(1, share / 0.12),
    x: (data.hopX ?? entity.x) + ((data.hopToX ?? entity.x) - (data.hopX ?? entity.x)) * share,
  }
}

// ------------------------------------------------------------------ the tree and its ornaments

// Where the ornaments hang, as shares of the tree picture (across from its left edge, down
// from its top).
const ornamentSlots: readonly (readonly [number, number])[] = [
  [0.5, 0.25],
  [0.36, 0.4],
  [0.64, 0.42],
  [0.5, 0.56],
  [0.27, 0.62],
  [0.73, 0.64],
  [0.4, 0.78],
  [0.62, 0.8],
]
// "Something big happens at 8 ornaments knocked off": the tree goes over.
const ornamentTally = 'cozy-ornament-off'
const ornamentMilestone = 8
// How far over a felled tree lies, in degrees.
const flat = 88

/**
 * A point on a tree that may be leaning: `across` from its trunk and `up` from its base, both
 * in pixels on the upright tree. Returns where that is now.
 */
function leanPoint(tree: EcoEntity, across: number, up: number) {
  const lean = (tree.tilt * Math.PI) / 180

  return {
    lift: up * Math.cos(lean) - across * Math.sin(lean),
    x: tree.x + across * Math.cos(lean) + up * Math.sin(lean),
  }
}

function slotPoint(tree: EcoEntity, world: EcoWorld, slot: number) {
  const [across, down] = ornamentSlots[slot] ?? ornamentSlots[0]!

  return leanPoint(tree, (across - 0.5) * world.widthOf(tree), (1 - down) * world.heightOf(tree))
}

const isHung = (entity: EcoEntity) => entity.state === 'hang' || entity.state === 'swing'

const ornamentsOn = (tree: EcoEntity, world: EcoWorld) =>
  world.entities.filter(
    (entity) =>
      entity.species === 'bauble' &&
      !entity.dying &&
      !entity.removed &&
      entity.data.tree === tree.id &&
      isHung(entity),
  )

function hangOrnament(tree: EcoEntity, world: EcoWorld, slot: number, pop: boolean) {
  const at = slotPoint(tree, world, slot)

  world.spawn('bauble', {
    data: { pop: pop ? 0.3 : 0, slot, tree: tree.id },
    state: 'hang',
    x: at.x,
    y: tree.y - at.lift,
  })
}

/** The first bare place on a tree, or -1 when it is fully trimmed. */
function bareSlot(tree: EcoEntity, world: EcoWorld) {
  const taken = new Set(ornamentsOn(tree, world).map((entity) => entity.data.slot))

  return ornamentSlots.findIndex((_, slot) => !taken.has(slot))
}

function dropOrnament(bauble: EcoEntity, world: EcoWorld, dir: number) {
  const unit = world.unit
  const tree = world.byId(bauble.data.tree ?? null)

  bauble.data.tree = 0
  // Lands just in front of the tree it came off.
  bauble.data.depth = inBand(world, (tree?.data.depth ?? 0) + unit * between(0.2, 0.8))
  bauble.data.life = between(22, 32)
  bauble.data.spin = dir * between(200, 420)
  bauble.vx = dir * unit * between(1.6, 4.4)
  bauble.vy = -unit * between(2, 5)
  world.setState(bauble, 'fall')
}

/** Rolls a toy (a ball of yarn, the clockwork mouse, a fallen ornament) away. */
function kick(toy: EcoEntity, world: EcoWorld, dir: number, power = 1) {
  const unit = world.unit

  if (toy.species === 'toy-mouse') {
    toy.facing = dir > 0 ? 1 : -1
    toy.data.scoot = between(0.5, 0.9) * power
    world.setState(toy, 'scoot')
    return
  }

  toy.vx = dir * unit * between(7, 11) * power

  if (toy.species === 'bauble') {
    toy.data.life = Math.max(toy.data.life ?? 0, 12)
  }

  world.setState(toy, 'roll')
}

/** Everything in the room with fur jumps. Used when something big hits the floor. */
function spook(world: EcoWorld, x: number, reach: number) {
  for (const other of world.entities) {
    if (isFeline(other) && !other.dying && gapX(other, { x }) < reach) {
      startle(other, world, x)
    }
  }
}

function timber(tree: EcoEntity, world: EcoWorld) {
  world.resetTally(ornamentTally)
  // Falls into the room, not into the wall.
  tree.data.fall = tree.x < world.width / 2 ? 1 : -1
  world.setState(tree, 'wobble')
}

function crash(tree: EcoEntity, world: EcoWorld) {
  const unit = world.unit
  const dir = tree.data.fall || 1
  const length = world.heightOf(tree)

  for (const bauble of ornamentsOn(tree, world)) {
    dropOrnament(bauble, world, dir)
  }

  for (const share of [0.3, 0.6, 0.9]) {
    puff(world, keepIn(world, tree.x + dir * length * share), tree.y - unit * 0.8, 2.6)
  }

  // Every other tree gets tidied up while this one is seen to.
  for (const other of world.entities) {
    if (other.species === 'fir-tree' && other !== tree && other.state === 'stand') {
      other.data.trimAt = world.time + between(5, 7)
    }
  }

  world.shake(0.8)
  world.effect({
    text: 'Timber!',
    type: 'banner',
    x: clamp(tree.x + dir * length * 0.5, unit * 5, world.width - unit * 5),
    y: tree.y - unit * 7,
  })
  spook(world, tree.x + dir * length * 0.5, Number.POSITIVE_INFINITY)
  world.setState(tree, 'down')
}

/** Puts the room's own tree in its painted corner, or keeps any other tree on the screen. */
function standTree(tree: EcoEntity, world: EcoWorld) {
  const half = world.widthOf(tree) * 0.5 + world.unit * 0.4
  const here = tree.data.home ? roomOf(world) : null

  if (here) {
    const corner = here.x(here.room.tree[0])

    tree.x = corner
    // On a tall, narrow screen the corner is cropped away. The tree then stands against the
    // wall at the edge of the picture, behind the coffee table rather than on top of it.
    tree.data.depth = here.depth(corner >= half ? here.room.tree[1] : here.room.wallY)
  }

  tree.x = clamp(tree.x, half, Math.max(half, world.width - half))
  tree.y = groundLine(tree, world)
}

const firTree: EcoSpecies = {
  anchor: 'bottom',
  asset: art.fir,
  idle: 'none',
  init(entity, world) {
    entity.facing = 1
    // A tree a visitor adds stands at the back of the floor, so the cats pass in front of it.
    entity.data.depth = -world.unit * 0.5
    standTree(entity, world)

    for (let slot = 0; slot < ornamentSlots.length; slot += 1) {
      hangOrnament(entity, world, slot, false)
    }
  },
  layer: 'front',
  rest(entity, world) {
    world.setState(entity, 'stand')
  },
  size: [11.6, 12.4],
  state: 'stand',
  tags: ['tree'],
  tick(entity, world, dt) {
    const data = entity.data
    const dir = data.fall || 1

    standTree(entity, world)

    switch (entity.state) {
      case 'wobble':
        // Going, going: each sway is bigger than the last.
        entity.tilt = Math.sin(entity.t * 9) * (1.5 + entity.t * 5) + dir * entity.t * 3

        if (entity.t > 1.5) {
          data.from = entity.tilt * dir
          world.setState(entity, 'fall')
        }
        break
      case 'fall': {
        const share = clamp(entity.t / 0.7, 0, 1)
        const from = data.from ?? 0

        entity.tilt = dir * (from + (flat - from) * share * share)

        if (share >= 1) {
          crash(entity, world)
        }
        break
      }
      case 'down':
        // One small bounce, then it lies there.
        entity.tilt =
          dir * (flat - Math.max(0, 1 - entity.t / 0.4) * Math.abs(Math.sin(entity.t * 16)) * 5)

        if (entity.t > 4.4) {
          world.setState(entity, 'rise')
        }
        break
      case 'rise': {
        // Stood back up, a little too far, and settled.
        const share = clamp(entity.t / 1.3, 0, 1)
        const eased = 1 + 2.4 * (share - 1) ** 3 + 1.4 * (share - 1) ** 2

        entity.tilt = dir * flat * (1 - eased)

        if (share >= 1) {
          entity.tilt = 0
          data.trimIn = 0.35
          world.setState(entity, 'trim')
        }
        break
      }
      case 'trim': {
        entity.tilt = 0

        if (!expired(entity, 'trimIn', dt)) {
          break
        }

        // The ornaments go back on one at a time.
        const slot = bareSlot(entity, world)

        if (slot < 0) {
          world.setState(entity, 'stand')
        } else {
          hangOrnament(entity, world, slot, true)
          data.trimIn = 0.22
        }
        break
      }
      default: {
        // Standing. A cat on its way up makes it shiver.
        const shake = data.shake ?? 0

        if (shake > 0) {
          data.shake = shake - dt
          entity.tilt = Math.sin(world.time * 26) * 1.3
        } else {
          entity.tilt *= 0.8
        }

        if (data.trimAt && world.time > data.trimAt) {
          data.trimAt = 0
          data.trimIn = 0.2
          world.setState(entity, 'trim')
        }
      }
    }
  },
}

const bauble: EcoSpecies = {
  anchor: 'center',
  asset: () => pick(art.baubles),
  countAs: null,
  idle: 'none',
  init(entity) {
    entity.facing = 1
    entity.data.zBoost = 1

    if ((entity.data.pop ?? 0) > 0) {
      entity.scale = 0.1
    }
  },
  layer: 'front',
  size: [1.2, 1.35],
  state: 'hang',
  tags: [],
  tick(entity, world, dt) {
    const unit = world.unit
    const data = entity.data
    const half = world.heightOf(entity) * 0.5

    if ((data.pop ?? 0) > 0) {
      data.pop = (data.pop ?? 0) - dt
      entity.scale = clamp(1 - (data.pop ?? 0) / 0.3, 0.1, 1)
    }

    if (isHung(entity)) {
      const tree = world.byId(data.tree ?? null)

      if (!tree) {
        dropOrnament(entity, world, pick([-1, 1]))
        return
      }

      const at = slotPoint(tree, world, data.slot ?? 0)

      entity.x = at.x
      entity.y = tree.y - at.lift
      // Drawn in front of its tree, behind a cat that is up there with it.
      data.zBoost = tree.y - entity.y - half + 1
      entity.tilt =
        entity.state === 'swing'
          ? Math.sin(entity.t * 18) * 26 * Math.max(0, 1 - entity.t / 0.9)
          : tree.tilt * 0.4

      if (entity.state === 'swing' && entity.t > 0.9) {
        world.setState(entity, 'hang')
      }
      return
    }

    const floor = world.groundY + (data.depth ?? 0) - half

    if (entity.state === 'fall') {
      entity.vy += unit * gravity * dt
      entity.x = keepIn(world, entity.x + entity.vx * dt)
      entity.y += entity.vy * dt
      entity.tilt += (data.spin ?? 0) * dt

      if (entity.y >= floor) {
        entity.y = floor
        data.zBoost = 0

        if (entity.vy > unit * 6) {
          // One bounce.
          entity.vy *= -0.36
        } else {
          entity.vy = 0
          world.setState(entity, 'roll')
        }
      }
      return
    }

    // On the floor: rolls to a stop, and is swept up in the end.
    entity.y = floor
    entity.x += entity.vx * dt

    if (entity.x < margin(world) || entity.x > world.width - margin(world)) {
      entity.x = keepIn(world, entity.x)
      entity.vx *= -0.6
    }

    entity.tilt += ((entity.vx * dt) / Math.max(1, half)) * (180 / Math.PI)
    entity.vx *= Math.exp(-1.5 * dt)

    if (Math.abs(entity.vx) < unit * 0.3) {
      entity.vx = 0
      world.setState(entity, 'rest')
    }

    data.life = (data.life ?? 20) - dt

    if (data.life < 1) {
      entity.scale = clamp(data.life, 0.05, 1)
    }

    if (data.life <= 0) {
      world.remove(entity)
    }
  },
}

// ------------------------------------------------------------------ things to sit in

// Stands a thing still on the floor: a present, a box, a bed.
function settle(entity: EcoEntity, world: EcoWorld) {
  const half = world.widthOf(entity) * 0.5 + world.unit * 0.3

  entity.x = clamp(entity.x, half, Math.max(half, world.width - half))
  entity.y = groundLine(entity, world)
}

const furniture = (asset: EcoSpecies['asset'], size: readonly [number, number]): EcoSpecies => ({
  anchor: 'bottom',
  asset,
  idle: 'none',
  init(entity, world) {
    entity.facing = 1
    entity.data.depth = world.unit * between(-0.45, 0.35)
    // Something new in the room: the cats will want a look.
    entity.data.fresh = world.time
    settle(entity, world)
  },
  layer: 'front',
  rest(entity, world) {
    world.setState(entity, 'still')
  },
  size,
  state: 'still',
  tags: [],
  tick(entity, world, dt) {
    fadeFx(entity, dt)
    settle(entity, world)
  },
})

const giftBox: EcoSpecies = {
  ...furniture(() => pick(art.presents), [4, 4.4]),
  init(entity, world) {
    const here = entity.data.byTree ? roomOf(world) : null

    entity.facing = 1
    entity.data.depth = world.unit * between(-0.45, 0.35)
    entity.data.fresh = world.time

    // The present the room starts with is under the tree's lowest boughs, unless the screen
    // crops that corner away (see `standTree`); then it is out on the floor like any other.
    if (here && here.x(here.room.tree[0]) >= world.unit * 6.5) {
      entity.x = here.x(here.room.tree[0]) + world.unit * 3.6
      entity.data.depth = here.depth(here.room.tree[1]) + world.unit * 0.9
    }

    settle(entity, world)
  },
  tags: ['gift'],
}

const cardboardBox = furniture(art.box, [5, 5.4])
const catBed = furniture(art.bed, [7, 7.4])

/** How much room something has left. A box takes one cat or two kittens. */
function roomIn(thing: EcoEntity, world: EcoWorld, capacity: number) {
  let taken = 0

  for (const other of world.entities) {
    if (isFeline(other) && !other.dying && other.targetId === thing.id) {
      taken += isKitten(other) ? 1 : 2
    }
  }

  return capacity - taken
}

// ------------------------------------------------------------------ toys

const isToy = (entity: EcoEntity) =>
  entity.species === 'yarn-ball' ||
  entity.species === 'toy-mouse' ||
  (entity.species === 'bauble' && (entity.state === 'rest' || entity.state === 'roll'))

const yarnBall: EcoSpecies = {
  anchor: 'center',
  asset: () => pick(art.yarns),
  idle: 'none',
  init(entity, world) {
    entity.facing = 1
    entity.data.depth = bandDepth(world)
    entity.y = world.groundY + entity.data.depth - world.heightOf(entity) * 0.5
  },
  layer: 'front',
  rest(entity, world) {
    world.setState(entity, 'rest')
  },
  size: [2, 2.2],
  state: 'rest',
  tags: [],
  tick(entity, world, dt) {
    const unit = world.unit
    const half = world.heightOf(entity) * 0.5

    entity.y = world.groundY + (entity.data.depth ?? 0) - half
    entity.x += entity.vx * dt

    if (entity.x < margin(world) || entity.x > world.width - margin(world)) {
      entity.x = keepIn(world, entity.x)
      entity.vx *= -0.7
    }

    entity.tilt += ((entity.vx * dt) / Math.max(1, half)) * (180 / Math.PI)
    entity.vx *= Math.exp(-1.1 * dt)

    if (Math.abs(entity.vx) < unit * 0.3) {
      entity.vx = 0
      world.setState(entity, 'rest')
    }
  },
}

const toyMouse: EcoSpecies = {
  anchor: 'bottom',
  asset: art.mouse,
  idle: 'none',
  init(entity, world) {
    entity.data.depth = bandDepth(world)
    entity.data.windIn = between(6, 14)
    entity.y = groundLine(entity, world)
  },
  layer: 'front',
  rest(entity, world) {
    world.setState(entity, 'rest')
  },
  size: [2.4, 2.6],
  state: 'rest',
  tags: [],
  tick(entity, world, dt) {
    const unit = world.unit
    const data = entity.data

    entity.y = groundLine(entity, world)

    if (entity.state === 'scoot') {
      // Clockwork: off it goes in a straight line until the spring runs down.
      entity.x += entity.facing * unit * 11 * dt

      if (entity.x < margin(world) || entity.x > world.width - margin(world)) {
        entity.x = keepIn(world, entity.x)
        entity.facing = entity.facing === 1 ? -1 : 1
      }

      if (expired(entity, 'scoot', dt)) {
        world.setState(entity, 'rest')
      }
      return
    }

    // Left alone, it still has a turn or two of spring in it.
    if (expired(entity, 'windIn', dt)) {
      data.windIn = between(9, 18)
      kick(entity, world, pick([-1, 1]), 0.7)
    }
  },
}

// ------------------------------------------------------------------ mugs

const mugSlots = [0.2, 0.5, 0.8] as const

/** Whatever stands in a place on the coffee table: a full mug, or a candle. */
const tableThing = (world: EcoWorld, slot: number, except?: EcoEntity) =>
  world.entities.find(
    (other) =>
      other !== except &&
      !other.dying &&
      other.data.slot === slot &&
      ((other.species === 'cocoa-mug' && other.state === 'full') || isCandleOn(other, Stand.table)),
  )

/** Where a mug stands: on the coffee table if it has a place there, else on the floor. */
function placeMug(mug: EcoEntity, world: EcoWorld) {
  const table = mug.data.slot ? tableOf(world) : null

  if (table) {
    const share = mugSlots[(mug.data.slot ?? 1) - 1] ?? 0.5

    mug.data.depth = table.depth
    mug.x = table.left + (table.right - table.left) * share + (mug.data.slid ?? 0)
    mug.lift = table.rise
  } else if (mug.data.slot) {
    // The table has gone off the screen: down onto the floor it goes.
    mug.data.slot = 0
    mug.data.depth = bandDepth(world)
    mug.lift = 0
  }

  mug.y = groundLine(mug, world)
}

function spill(mug: EcoEntity, world: EcoWorld) {
  mug.lift = 0
  mug.tilt = 0
  mug.data.life = between(14, 18)
  mug.data.slot = 0
  world.setState(mug, 'spilt')
  world.setAsset(mug, art.mugSpilt)
  puff(world, mug.x, mug.y - world.unit * 0.5, 1.8)
  spook(world, mug.x, world.unit * 7)
}

const cocoaMug: EcoSpecies = {
  anchor: 'bottom',
  asset: art.mug,
  idle: 'none',
  init(entity, world) {
    const table = tableOf(world)

    entity.facing = 1
    entity.data.slot = 0
    entity.data.depth = bandDepth(world)

    if (table) {
      // The first free place on the table.
      for (let slot = 1; slot <= mugSlots.length; slot += 1) {
        const free = !tableThing(world, slot)

        if (free) {
          entity.data.slot = slot
          break
        }
      }
    }

    placeMug(entity, world)
  },
  layer: 'front',
  rest(entity, world) {
    world.setState(entity, 'full')
  },
  size: [1.7, 1.85],
  state: 'full',
  tags: [],
  tick(entity, world, dt) {
    const unit = world.unit
    const data = entity.data

    fadeFx(entity, dt)

    if (entity.state === 'full') {
      placeMug(entity, world)
      return
    }

    entity.y = groundLine(entity, world)

    if (entity.state === 'fall') {
      // Off the edge: it turns over once on the way down.
      data.drop = (data.drop ?? 0) - unit * gravity * dt
      entity.lift += (data.drop ?? 0) * dt
      entity.x = keepIn(world, entity.x + entity.vx * dt)
      entity.tilt += (data.spin ?? 0) * dt

      if (entity.lift <= 0) {
        spill(entity, world)
      }
      return
    }

    // Spilt: the puddle is there for a while, then somebody wipes it up.
    data.life = (data.life ?? 14) - dt

    if (data.life < 1) {
      entity.scale = clamp(data.life, 0.05, 1)
    }

    if (data.life <= 0) {
      world.remove(entity)
    }
  },
}

function tipMug(mug: EcoEntity, world: EcoWorld, dir: number) {
  const unit = world.unit

  if (!mug.data.slot) {
    // Already on the floor: it just goes over where it stands.
    spill(mug, world)
    return
  }

  mug.data.slot = 0
  mug.data.drop = unit * 3
  mug.data.spin = dir * 260
  mug.vx = dir * unit * 2.4
  rebase(mug, world, unit * between(0.1, 0.6))
  world.setState(mug, 'fall')
}

// ------------------------------------------------------------------ candles

// A candle takes the right-hand end of the coffee table, out of the mugs' way.
const candleSlot = mugSlots.length

/** How many ends of the windowsill a candle may have. The cats keep most of a short sill. */
const sillEnds = (places: number) => (places >= 9 ? 2 : places >= 5 ? 1 : 0)

/**
 * Somewhere to stand a new candle: the coffee table, then the gaps on the mantel, then an
 * end of the windowsill. With none of those free it goes on the floor.
 */
function candleStand(world: EcoWorld) {
  const here = roomOf(world)
  const sill = sillOf(world)

  if (tableOf(world) && !tableThing(world, candleSlot)) {
    return { slot: candleSlot, stand: Stand.table }
  }

  for (let slot = 1; here && slot <= here.room.mantel.length; slot += 1) {
    const taken = world.entities.some(
      (other) => isCandleOn(other, Stand.mantel) && !other.dying && other.data.slot === slot,
    )

    if (!taken && inView(world, here.x(here.room.mantel[slot - 1] ?? 0))) {
      return { slot, stand: Stand.mantel }
    }
  }

  if (sill) {
    const count = sill.places.length
    const sitters = sillSitters(world, count)

    for (const slot of [1, count].slice(0, sillEnds(count))) {
      if (!sitters[slot - 1]) {
        return { slot, stand: Stand.sill }
      }
    }
  }

  return { slot: 0, stand: Stand.floor }
}

/** Keeps a candle where it stands as the screen changes: the surfaces are painted. */
function placeCandle(candle: EcoEntity, world: EcoWorld) {
  const data = candle.data
  const here = roomOf(world)
  let at: { depth: number; lift: number; x: number } | null = null

  if (data.stand === Stand.table) {
    const table = tableOf(world)

    if (table) {
      at = {
        depth: table.depth,
        lift: table.rise,
        x: table.left + (table.right - table.left) * (mugSlots[candleSlot - 1] ?? 0.5),
      }
    }
  } else if (data.stand === Stand.mantel && here) {
    const x = here.x(here.room.mantel[(data.slot ?? 1) - 1] ?? 0)

    if (inView(world, x)) {
      at = {
        depth: here.depth(here.room.wallY),
        lift: (here.room.wallY - here.room.mantelY) * here.scale,
        x,
      }
    }
  } else if (data.stand === Stand.sill) {
    const sill = sillOf(world)
    const count = sill?.places.length ?? 0

    if (sill && sillEnds(count)) {
      // Its end of the row, however many places the row has on this screen.
      data.slot = (data.end ?? -1) < 0 ? 1 : count
      at = { depth: sill.depth, lift: sill.rise, x: sill.places[data.slot - 1] ?? candle.x }
    }
  }

  if (at) {
    data.depth = at.depth
    candle.lift = at.lift
    candle.x = at.x
  } else if (data.stand !== Stand.floor) {
    // What it stood on has gone off the screen: down onto the floor it goes.
    data.stand = Stand.floor
    data.slot = 0
    data.zBoost = 0
    data.depth = bandDepth(world)
    candle.lift = 0
  }

  candle.y = groundLine(candle, world)
}

// How long a batted candle rocks on its base.
const wobbleFor = 0.7

/** Bats a candle out. It rocks, the flame goes, and it lights itself again in a while. */
function snuff(candle: EcoEntity, world: EcoWorld, dir: number) {
  candle.data.lean = dir
  candle.data.relight = between(4, 7)
  candle.data.wobble = wobbleFor
  world.setState(candle, 'out')
}

/**
 * A candle. Its picture is the candle unlit; the flame, the light round it and the smoke
 * are drawn over it by cozy-christmas.css from its state (`lit`, `out`). Cats come to stare
 * at the flame, and one in three puts it out. It never falls over and nothing catches.
 */
const candle: EcoSpecies = {
  anchor: 'bottom',
  asset: art.candles[0]!,
  idle: 'none',
  init(entity, world) {
    const data = entity.data
    const { slot, stand } = candleStand(world)

    entity.facing = 1
    data.look = Math.floor(Math.random() * candleKeys.length)
    data.stand = stand
    data.slot = slot
    data.end = stand === Stand.sill && slot > 1 ? 1 : -1
    // In front of whoever gets up on the table to look at it.
    data.zBoost = stand === Stand.table ? 1 : 0
    data.depth = world.unit * between(-0.45, 0.35)
    data.fresh = world.time
    world.setAsset(entity, art.candles[data.look] ?? art.candles[0]!)
    settle(entity, world)
    placeCandle(entity, world)
  },
  layer: 'front',
  rest(entity, world) {
    entity.tilt = 0
    world.setState(entity, 'lit')
  },
  size: [2.3, 2.5],
  state: 'lit',
  // Where the flame goes on this candle's picture, and its own beat, so no two flicker
  // together.
  style: (entity) => ({
    '--cozy-beat': `-${((entity.id * 0.37) % 1).toFixed(2)}s`,
    '--cozy-wick': String(candleWick[entity.data.look ?? 0] ?? candleWick[0]),
  }),
  tags: [],
  tick(entity, world, dt) {
    const data = entity.data
    const wobble = Math.max(0, (data.wobble ?? 0) - dt)

    fadeFx(entity, dt)

    if (data.stand === Stand.floor) {
      settle(entity, world)
    } else {
      placeCandle(entity, world)
    }

    data.wobble = wobble
    entity.tilt = (data.lean ?? 1) * 15 * (wobble / wobbleFor) * Math.sin((wobbleFor - wobble) * 20)

    if (entity.state === 'out' && expired(entity, 'relight', dt)) {
      world.setState(entity, 'lit')
      flash(entity, 'relit', 0.5)
    }
  },
}

// ------------------------------------------------------------------ what a cat can see

// Up on something or inside something: not on the floor. (`paw` and `peer` are usually up on
// the coffee table, and so is a cat looking at the candle there.)
const perchStates = new Set([
  'alight',
  'climb',
  'cling',
  'flinch',
  'inBox',
  'onGift',
  'paw',
  'peer',
  'slip',
  'sniff',
  'snuff',
  'stare',
  'swat',
  'watch',
])
const isAsleep = (entity: EcoEntity) => entity.state === 'curl'
const onFloor = (entity: EcoEntity) =>
  !perchStates.has(entity.state) && !hopStates.has(entity.state)

/** A tree a cat could go up now: standing, not crowded, with an ornament nobody is after. */
function treeToClimb(entity: EcoEntity, world: EcoWorld) {
  let best: { bauble: EcoEntity; tree: EcoEntity } | null = null
  let bestGap = Number.POSITIVE_INFINITY

  for (const tree of world.entities) {
    if (tree.species !== 'fir-tree' || tree.dying || tree.state !== 'stand' || tree.data.trimAt) {
      continue
    }

    const climbers = world.count((other) => isFeline(other) && other.data.tree === tree.id)

    if (climbers >= 2) {
      continue
    }

    const free = ornamentsOn(tree, world).filter(
      (ornament) =>
        !world.entities.some(
          (other) => isFeline(other) && !other.dying && other.data.bauble === ornament.id,
        ),
    )
    const gap = gapX(tree, entity)

    if (free.length && gap < bestGap) {
      best = { bauble: pick(free), tree }
      bestGap = gap
    }
  }

  return best
}

const nearestThing = (
  entity: EcoEntity,
  world: EcoWorld,
  species: string,
  capacity: number,
  reach = Number.POSITIVE_INFINITY,
) =>
  world.nearest(
    entity,
    (other) =>
      other.species === species && roomIn(other, world, capacity) >= (isKitten(entity) ? 1 : 2),
    reach,
  )

function freeHearthSpot(entity: EcoEntity, world: EcoWorld) {
  for (let spot = 1; spot <= hearthSpots; spot += 1) {
    const taken = world.entities.some(
      (other) => other !== entity && isFeline(other) && !other.dying && other.data.spot === spot,
    )

    if (!taken && hearthSpot(world, spot)) {
      return spot
    }
  }

  return 0
}

// How far from a candle a cat (or a kitten) sits to look at it: its nose just short of the
// flame.
const candleGap = [1.6, 1.3] as const

/** The side of a candle this one could sit on (-1 is its left), or 0 when there is no room. */
function candleSide(entity: EcoEntity, world: EcoWorld, flame: EcoEntity) {
  const taken = (side: number) =>
    world.entities.some(
      (other) =>
        other !== entity &&
        isFeline(other) &&
        !other.dying &&
        other.targetId === flame.id &&
        other.data.side === side,
    )
  // The candle on the table stands at its right-hand end, so the only room is on its left.
  const sides = isCandleOn(flame, Stand.table) ? [-1] : entity.x < flame.x ? [-1, 1] : [1, -1]

  return sides.find((side) => !taken(side)) ?? 0
}

/** More cats in the room than there are places on the windowsill. */
function isCrowded(world: EcoWorld) {
  const places = sillOf(world)?.places.length ?? 0

  return places > 0 && world.count((other) => other.species === 'house-cat') > places
}

/**
 * Where on the floor to stand to jump up to a place on the sill: a little short of it, on
 * the side the cat is coming from, so the jump goes up and across.
 */
const springFrom = (entity: EcoEntity, world: EcoWorld, placeX: number | undefined) =>
  placeX === undefined ? entity.x : placeX + (entity.x <= placeX ? -1 : 1) * world.unit * springRun

/** Who has each place on the sill: sitting there, or on the way to it. Index 0 is place 1. */
function sillSitters(world: EcoWorld, count: number) {
  const sitters: (EcoEntity | undefined)[] = Array.from({ length: count })

  for (const other of world.entities) {
    // A candle standing on an end of the sill has that place too.
    const place = isCandleOn(other, Stand.sill) ? (other.data.slot ?? 0) : (other.data.perch ?? 0)

    if (
      place > 0 &&
      place <= count &&
      !other.dying &&
      (isFeline(other) || other.species === 'candle')
    ) {
      sitters[place - 1] = other
    }
  }

  return sitters
}

/**
 * A place on the sill for this one (1 is the leftmost), or 0 when there is none. Cats fill
 * the stretches either side of the home page's cookie first, then the middle. A kitten only
 * goes where it can get up by way of the couch, squeezes in beside a cat, and kittens never
 * take more than a third of the row.
 */
function freePerch(entity: EcoEntity, world: EcoWorld) {
  const sill = sillOf(world)

  if (!sill || !sill.places.length) {
    return 0
  }

  const sitters = sillSitters(world, sill.places.length)
  const free = sill.places.map((_, index) => index).filter((index) => !sitters[index])

  if (isKitten(entity)) {
    const couch = sill.seat
    const kittens = sitters.filter((sitter) => sitter && isKitten(sitter)).length
    const beside = (index: number) =>
      [sitters[index - 1], sitters[index + 1]].filter((sitter) => sitter?.species === 'house-cat')
        .length

    if (!couch || kittens >= Math.ceil(sill.places.length / 3)) {
      return 0
    }

    const reachable = free.filter((index) => {
      const x = sill.places[index] ?? 0

      return x > couch.left && x < couch.right && beside(index) > 0
    })
    // Between two cats if it can.
    const snug = reachable.filter((index) => beside(index) === 2)
    const choice = snug.length ? snug : reachable

    return choice.length ? pick(choice) + 1 : 0
  }

  const inSight = free.filter((index) => !sill.behindCookie[index])
  const choice = inSight.length ? inSight : free

  return choice.length ? pick(choice) + 1 : 0
}

// ------------------------------------------------------------------ what a cat does next

type Profile = {
  chase: number
  hurry: number
  walk: number
  zoom: number
}

const catProfile: Profile = { chase: 10.5, hurry: 5.8, walk: 3.6, zoom: 15 }
const kittenProfile: Profile = { chase: 8.5, hurry: 5.4, walk: 3.2, zoom: 11.5 }
const profileOf = (entity: EcoEntity) => (isKitten(entity) ? kittenProfile : catProfile)

function sitDown(entity: EcoEntity, world: EcoWorld, wait = between(0.8, 2.2)) {
  entity.data.think = wait
  entity.lift = 0
  entity.tilt = 0
  entity.data.zBoost = 0
  enter(entity, world, 'sit', 'sit')
}

/** Lets go of whatever it was up, in or after. */
function letGo(entity: EcoEntity) {
  const data = entity.data

  entity.targetId = null
  entity.tilt = 0
  data.bauble = 0
  data.perch = 0
  data.seated = 0
  data.spot = 0
  data.tree = 0
  data.zBoost = 0
}

/** Comes off a perch: from here on it is over the floor the cats walk on. */
function comeDown(entity: EcoEntity, world: EcoWorld) {
  letGo(entity)
  rebase(entity, world, inBand(world, entity.data.depth ?? 0))
}

function startZoom(entity: EcoEntity, world: EcoWorld, awayFrom?: number) {
  const data = entity.data
  const right = awayFrom === undefined ? entity.x < world.width / 2 : entity.x >= awayFrom

  data.laps = Math.round(between(2, 4))
  data.goalX = right ? world.width * 0.93 : world.width * 0.07
  data.goalD = data.depth ?? 0
  data.via = 0
  data.tripIn = between(0.6, 2.4)
  enter(entity, world, 'zoom', 'run')
}

/** Jumps in fright (a mug smashing, a tree coming down), then tears off across the room. */
function startle(entity: EcoEntity, world: EcoWorld, fromX: number) {
  const state = entity.state

  // Already running, already down, or the one who did it and is admiring the result.
  if (
    state === 'startle' ||
    state === 'zoom' ||
    state === 'skid' ||
    state === 'tumble' ||
    state === 'peer'
  ) {
    return
  }

  if (state === 'inBox') {
    // Safe in here.
    entity.data.duck = 1.4
    return
  }

  if (state === 'watch') {
    // Nothing in the room is as interesting as the snow. An ear goes back, and that is all.
    flash(entity, 'twitch', 0.5)
    return
  }

  // Off whatever it was on, in one bound.
  if (onFloor(entity)) {
    letGo(entity)
  } else {
    comeDown(entity, world)
  }

  entity.data.fromX = fromX
  entity.data.jumpFrom = entity.lift
  enter(entity, world, 'startle', 'puff')
}

function tumble(entity: EcoEntity, world: EcoWorld, slide = 0) {
  letGo(entity)
  entity.lift = 0
  entity.vx = slide
  entity.data.down = between(1.1, 1.7)
  enter(entity, world, 'tumble', isKitten(entity) ? 'tumble' : 'crouch')
  puff(world, entity.x, entity.y - world.unit * 0.4, 1.6)
}

function goCurl(entity: EcoEntity, world: EcoWorld, where: number) {
  entity.data.nap = isKitten(entity) ? between(9, 15) : between(14, 24)
  entity.data.where = where
  enter(entity, world, 'curl', 'sleep')
}

// Where a nap is taken.
const Nap = { bed: 2, fire: 1, floor: 0, snug: 3 } as const

function goNap(entity: EcoEntity, world: EcoWorld) {
  const data = entity.data
  const kitten = isKitten(entity)

  // A kitten sleeps against whichever cat is already asleep.
  if (kitten) {
    const sleeper = world.nearest(
      entity,
      (other) => other.species === 'house-cat' && isAsleep(other),
    )

    if (sleeper) {
      entity.targetId = sleeper.id
      data.side = pick([-1, 1])
      route(entity, world, sleeper.x + data.side * world.unit * 1.7, (sleeper.data.depth ?? 0) + 3)
      enter(entity, world, 'toSnug', 'walk')
      return
    }
  }

  const spot = kitten ? 0 : freeHearthSpot(entity, world)
  const at = spot ? hearthSpot(world, spot) : null

  if (at) {
    data.spot = spot
    route(entity, world, at.x, at.depth)
    enter(entity, world, 'toFire', 'walk')
    return
  }

  const bed = nearestThing(entity, world, 'cat-bed', 3)

  if (bed) {
    entity.targetId = bed.id
    route(entity, world, bed.x, (bed.data.depth ?? 0) + 1)
    enter(entity, world, 'toBed', 'walk')
    return
  }

  goCurl(entity, world, Nap.floor)
}

// The things a cat can decide on, so it does not do the same one twice running.
const Want = {
  bed: 1,
  box: 2,
  candle: 14,
  follow: 3,
  gift: 4,
  lap: 5,
  mug: 6,
  pest: 7,
  sill: 8,
  stroll: 9,
  toy: 10,
  tree: 11,
  wash: 12,
  zoom: 13,
} as const

function decide(entity: EcoEntity, world: EcoWorld) {
  const unit = world.unit
  const data = entity.data
  const kitten = isKitten(entity)
  const options: { code: number; run: () => void; weight: number }[] = []
  const want = (code: number, weight: number, run: () => void) => {
    options.push({ code, run, weight: weight * (data.last === code ? 0.3 : 1) })
  }

  if ((data.energy ?? 0) <= 0) {
    goNap(entity, world)
    return
  }

  // A box. Any box. A new one most of all.
  const box = nearestThing(entity, world, 'cardboard-box', 2)

  if (box) {
    const fresh = world.time - (box.data.fresh ?? -99) < 12

    want(Want.box, fresh ? 9 : 3.4, () => {
      entity.targetId = box.id
      data.side = entity.x < box.x ? -1 : 1
      route(entity, world, box.x + data.side * unit * 2.2, (box.data.depth ?? 0) + 2)
      enter(entity, world, 'toBox', 'walk')
    })
  }

  // A present holds one of anything.
  const gift = nearestThing(entity, world, 'gift-box', kitten ? 1 : 2)

  if (gift) {
    want(Want.gift, world.time - (gift.data.fresh ?? -99) < 12 ? 5 : 2, () => {
      entity.targetId = gift.id
      data.side = entity.x < gift.x ? -1 : 1
      route(entity, world, gift.x + data.side * unit * 2.2, (gift.data.depth ?? 0) + 2)
      enter(entity, world, 'toGift', 'walk')
    })
  }

  // Something that rolls or scoots.
  const toy = world.nearest(
    entity,
    (other) => isToy(other) && world.count((cat) => isFeline(cat) && cat.targetId === other.id) < 2,
    unit * 34,
  )

  if (toy) {
    want(Want.toy, kitten ? 4.2 : 2.8, () => {
      entity.targetId = toy.id
      data.rounds = Math.round(between(2, 4))
      data.side = entity.x < toy.x ? -1 : 1
      route(entity, world, toy.x + data.side * unit * 4.4, toy.data.depth ?? 0)
      enter(entity, world, 'creep', 'walk')
    })
  }

  // A flame. One cat at a time looks at the candle on the table; one can sit either side of
  // a candle on the floor. A kitten cannot get up on the table.
  const flame = world.nearest(
    entity,
    (other) =>
      other.species === 'candle' &&
      other.state === 'lit' &&
      (other.data.stand === Stand.floor || (!kitten && other.data.stand === Stand.table)) &&
      candleSide(entity, world, other) !== 0,
  )

  if (flame) {
    want(Want.candle, world.time - (flame.data.fresh ?? -99) < 20 ? 6 : 2.2, () => {
      const table = flame.data.stand === Stand.table ? tableOf(world) : null
      const side = candleSide(entity, world, flame)
      const x = flame.x + side * unit * candleGap[kindOf(entity)]!

      entity.targetId = flame.id
      data.side = side
      route(
        entity,
        world,
        table ? clamp(x, table.left, table.right) : x,
        // Just behind a candle on the floor, so the flame is not hidden by who is watching it.
        table ? unit * between(0, 0.6) : (flame.data.depth ?? 0) - 1,
      )
      enter(entity, world, table ? 'toTable' : 'toCandle', 'walk')
    })
  }

  // The tree. A kitten will have a go as well.
  const climb = treeToClimb(entity, world)

  if (climb) {
    want(Want.tree, kitten ? 1.3 : 3.2, () => {
      const [across] = ornamentSlots[climb.bauble.data.slot ?? 0] ?? ornamentSlots[0]!

      data.tree = climb.tree.id
      data.bauble = kitten ? 0 : climb.bauble.id
      data.slot = climb.bauble.data.slot ?? 0
      route(
        entity,
        world,
        climb.tree.x + (across < 0.5 ? 1 : -1) * unit * 0.8,
        (climb.tree.data.depth ?? 0) + unit * 0.3,
      )
      enter(entity, world, 'toTree', 'walk')
    })
  }

  if (!kitten) {
    // A mug that is still standing.
    const mug = world.nearest(
      entity,
      (other) =>
        other.species === 'cocoa-mug' &&
        other.state === 'full' &&
        !world.entities.some((cat) => isFeline(cat) && cat.targetId === other.id),
    )
    const table = mug?.data.slot ? tableOf(world) : null

    if (mug) {
      want(Want.mug, 2.6, () => {
        // Pushed towards whichever end of the table is nearer, and never into the candle
        // that stands at its right-hand end.
        const middle = table ? (table.left + table.right) / 2 : mug.x
        const dir =
          table && tableThing(world, candleSlot)?.species === 'candle'
            ? -1
            : Math.abs(mug.x - middle) < unit
              ? pick([-1, 1])
              : mug.x < middle
                ? -1
                : 1

        entity.targetId = mug.id
        data.push = dir
        route(
          entity,
          world,
          table
            ? clamp(mug.x - dir * unit * 1.25, table.left, table.right)
            : mug.x - dir * unit * 1.25,
          table ? unit * between(0, 0.6) : (mug.data.depth ?? 0) + 1,
        )
        enter(entity, world, table ? 'toTable' : 'toMug', 'walk')
      })
    }

    const perch = freePerch(entity, world)
    const sill = perch ? sillOf(world) : null

    if (sill) {
      const goToWindow = () => {
        data.perch = perch
        route(entity, world, springFrom(entity, world, sill.places[perch - 1]), sill.depth)
        enter(entity, world, 'toSill', 'walk')
      }

      // The cat the room opens with goes straight to the window.
      if (data.window) {
        data.window = 0
        data.last = Want.sill
        goToWindow()
        return
      }

      // An empty windowsill is the best seat in the house. With more cats in the room than
      // places on it, every free place is wanted, so the row fills up and stays full.
      const taken = sillSitters(world, sill.places.length).filter(Boolean).length

      want(
        Want.sill,
        isCrowded(world) ? 3.4 + (sill.places.length - taken) * 0.9 : taken ? 2.6 : 5,
        goToWindow,
      )
    }

    const bed = nearestThing(entity, world, 'cat-bed', 3)

    // The bed that was bought specially. Occasionally.
    if (bed) {
      want(Want.bed, 0.7, () => {
        entity.targetId = bed.id
        route(entity, world, bed.x, (bed.data.depth ?? 0) + 1)
        enter(entity, world, 'toBed', 'walk')
      })
    }
  } else {
    // Wherever the nearest cat is, the kitten wants to be.
    const mum = world.nearest(entity, (other) => other.species === 'house-cat')

    if (mum && onFloor(mum) && gapX(mum, entity) > unit * 5) {
      want(Want.follow, 3.2, () => {
        entity.targetId = mum.id
        route(
          entity,
          world,
          mum.x - mum.facing * unit * between(1.6, 2.6),
          inBand(world, (mum.data.depth ?? 0) + 3),
        )
        enter(entity, world, 'follow', 'walk')
      })
    }

    // The cats on the windowsill. Where there is a couch to get up by, a kitten squeezes in
    // beside one of them. Where there is not, it jumps, misses, and sits looking up at them.
    const sill = sillOf(world)
    const watchers = world.entities.filter(
      (other) => other.species === 'house-cat' && other.state === 'watch',
    )

    if (sill && watchers.length) {
      const perch = freePerch(entity, world)

      want(Want.sill, perch ? 2.6 : 1.1, () => {
        data.perch = perch
        route(
          entity,
          world,
          perch
            ? springFrom(entity, world, sill.places[perch - 1])
            : pick(watchers).x + pick([-1, 1]) * unit * 0.9,
          sill.depth,
        )
        enter(entity, world, 'toSill', 'walk')
      })
    }

    // A tail that is not moving is asking for it.
    const tail = world.nearest(
      entity,
      (other) =>
        other.species === 'house-cat' &&
        (other.state === 'sit' || other.state === 'wash' || isAsleep(other)),
      unit * 22,
    )

    if (tail) {
      want(Want.pest, 1.3, () => {
        entity.targetId = tail.id
        route(entity, world, tail.x - tail.facing * unit * 1.7, (tail.data.depth ?? 0) + 3)
        enter(entity, world, 'toTail', 'walk')
      })
    }

    const puddle = world.nearest(
      entity,
      (other) =>
        other.species === 'cocoa-mug' && other.state === 'spilt' && (other.data.life ?? 0) > 5,
    )

    if (puddle) {
      want(Want.lap, 3, () => {
        entity.targetId = puddle.id
        data.side = entity.x < puddle.x ? -1 : 1
        route(entity, world, puddle.x + data.side * unit * 1.7, (puddle.data.depth ?? 0) + 2)
        enter(entity, world, 'toLap', 'walk')
      })
    }
  }

  // Zoomies are for a quiet room. The more cats already tearing about, the less the urge.
  const zooming = world.count(
    (other) => isFeline(other) && (other.state === 'zoom' || other.state === 'skid'),
  )

  want(Want.zoom, (kitten ? 1.4 : 1.1) / (1 + zooming * 0.5), () => {
    startZoom(entity, world)

    // It is catching, for the two or three nearest. (In a full room it used to set off
    // everybody at once, and nobody had time for anything else.)
    const idle = world.entities
      .filter(
        (other) =>
          other !== entity &&
          isFeline(other) &&
          (other.state === 'sit' || other.state === 'stroll' || other.state === 'follow') &&
          gapX(other, entity) < unit * 16,
      )
      .sort((a, b) => gapX(a, entity) - gapX(b, entity))
      .slice(0, 3)

    for (const other of idle) {
      if (Math.random() < (isKitten(other) ? 0.7 : 0.35)) {
        startZoom(other, world)
      }
    }
  })
  want(Want.stroll, 1.6, () => {
    route(entity, world, between(world.width * 0.08, world.width * 0.92), bandDepth(world))
    enter(entity, world, 'stroll', 'walk')
  })
  want(Want.wash, 0.9, () => {
    data.stay = between(2, 3.4)
    enter(entity, world, 'wash', 'sit')
  })

  let roll = Math.random() * options.reduce((sum, option) => sum + option.weight, 0)

  for (const option of options) {
    roll -= option.weight

    if (roll <= 0) {
      data.last = option.code
      option.run()
      return
    }
  }
}

// ------------------------------------------------------------------ up the tree

/** Where on the tree a cat is headed: beside the ornament it is after. */
function climbGoal(entity: EcoEntity, world: EcoWorld, tree: EcoEntity) {
  const [across, down] = ornamentSlots[entity.data.slot ?? 0] ?? ornamentSlots[0]!
  const side = across >= 0.5 ? 1 : -1

  // A kitten just goes straight up the trunk for as long as its claws hold.
  if (isKitten(entity)) {
    return { across: -side * world.widthOf(tree) * 0.05, side, up: world.heightOf(tree) * 0.8 }
  }

  return {
    across: (across - 0.5) * world.widthOf(tree) - side * world.widthOf(entity) * 0.3,
    side,
    up: (1 - down) * world.heightOf(tree) - world.heightOf(entity) * 0.04,
  }
}

function holdTree(entity: EcoEntity, world: EcoWorld, tree: EcoEntity) {
  const at = leanPoint(tree, entity.data.across ?? 0, entity.data.up ?? 0)

  entity.data.depth = tree.data.depth ?? 0
  entity.y = groundLine(entity, world)
  entity.x = at.x
  entity.lift = at.lift - world.heightOf(entity) * climbMiddle
  entity.tilt = tree.tilt
  // In front of the tree and its ornaments.
  entity.data.zBoost = 3
}

function jumpOff(entity: EcoEntity, world: EcoWorld, dir: number, then: number = Then.floor) {
  const unit = world.unit

  comeDown(entity, world)
  startHop(
    entity,
    world,
    'leap',
    keepIn(world, entity.x + dir * unit * between(2.4, 3.8)),
    0,
    1.3,
    0.5,
    then,
  )
}

function knockOff(entity: EcoEntity, world: EcoWorld, tree: EcoEntity, ornament: EcoEntity) {
  dropOrnament(ornament, world, entity.facing)
  flash(tree, 'shed', 0.4)

  if (world.tally(ornamentTally) >= ornamentMilestone) {
    timber(tree, world)
  }
}

// ------------------------------------------------------------------ at a candle

/** Arrived at a candle: sits down and looks at the flame. What it does about it comes after. */
function meetCandle(entity: EcoEntity, world: EcoWorld, flame: EcoEntity) {
  faceTo(entity, flame.x)
  entity.data.stay = between(2.6, 4.6)
  enter(entity, world, 'stare', 'sit')
}

/**
 * A cat at a candle. It stares at the flame for a while. Then it has seen enough, or it leans
 * in to sniff and gets its nose too close, or (a cat, never a kitten) it puts a paw out and
 * bats the flame out.
 */
function atCandle(entity: EcoEntity, world: EcoWorld, dt: number) {
  const unit = world.unit
  const data = entity.data
  const kitten = isKitten(entity)
  const flame = world.byId(entity.targetId)
  const table = flame && isCandleOn(flame, Stand.table) ? tableOf(world) : null
  const up = entity.lift > unit
  const side = data.side || -1
  const hold = (x: number) => {
    entity.x = table ? clamp(x, table.left, table.right) : keepIn(world, x)
  }
  // Finished with it. `peer` gets a cat down off the table again.
  const done = (stay: number) => {
    entity.tilt = 0
    data.stay = stay
    enter(entity, world, 'peer', up ? 'loaf' : 'sit')
  }

  // The candle was cleared away, or is not on the table any more.
  if (!flame || flame.species !== 'candle' || (up && !table)) {
    done(0.4)
    return
  }

  const home = flame.x + side * unit * candleGap[kindOf(entity)]!

  if (table) {
    entity.lift = table.rise
    data.depth = table.depth
  }

  entity.facing = side < 0 ? 1 : -1

  switch (entity.state) {
    case 'stare': {
      hold(home)

      // Somebody else put it out.
      if (flame.state !== 'lit') {
        done(between(0.8, 1.4))
        break
      }

      if (!expired(entity, 'stay', dt)) {
        break
      }

      const roll = Math.random()

      if (roll < (kitten ? 0.4 : 0.3)) {
        done(between(0.6, 1.2))
      } else if (kitten || roll < 0.62) {
        data.stay = between(0.9, 1.2)
        enter(entity, world, 'sniff', 'sit')
      } else {
        data.hit = 0
        enter(entity, world, 'snuff', 'bat')
      }
      break
    }
    case 'sniff':
      // Closer, and closer, nose first.
      hold(home - side * unit * 0.3 * Math.min(1, entity.t / 0.5))
      entity.tilt = 10 * Math.min(1, entity.t / 0.5)

      if (flame.state !== 'lit') {
        done(between(0.8, 1.4))
      } else if (expired(entity, 'stay', dt)) {
        enter(entity, world, 'flinch', 'puff')
      }
      break
    case 'flinch':
      // Too hot. Back it goes, every hair on end.
      hold(entity.x + side * unit * 5 * Math.max(0, 1 - entity.t / 0.3) * dt)
      entity.tilt = -10 * Math.max(0, 1 - entity.t / 0.5)

      if (entity.t > 0.75) {
        if (kitten) {
          tumble(entity, world, side * unit * 2.5)
        } else {
          done(between(1, 1.6))
        }
      }
      break
    default:
      // One paw. The candle rocks, the flame goes out, and the cat looks at the smoke.
      hold(home)

      if (!data.hit && entity.t > 0.3) {
        data.hit = 1

        if (flame.state === 'lit') {
          snuff(flame, world, -side)
        }
      }

      if (entity.t > 0.75) {
        done(between(1.6, 2.4))
      }
  }
}

// ------------------------------------------------------------------ a cat, frame by frame

const walkStates = new Set([
  'creep',
  'follow',
  'stroll',
  'toBed',
  'toBox',
  'toCandle',
  'toFire',
  'toGift',
  'toLap',
  'toMug',
  'toSill',
  'toSnug',
  'toTable',
  'toTail',
  'toTree',
])

/** Whether what it set off for is still there to be had. */
function stillWorthIt(entity: EcoEntity, world: EcoWorld) {
  const target = world.byId(entity.targetId)

  switch (entity.state) {
    case 'creep':
      return Boolean(target && isToy(target))
    case 'follow':
    case 'toSnug':
      return Boolean(target)
    case 'toTail':
      // The tail has to be still there, on the floor, when the kitten arrives.
      return Boolean(
        target &&
        onFloor(target) &&
        gapX(target, { x: (entity.data.goalX ?? target.x) + target.facing * world.unit * 1.7 }) <
          world.unit * 4,
      )
    case 'toBed':
    case 'toBox':
    case 'toGift':
      return Boolean(target)
    case 'toLap':
      return Boolean(target && target.state === 'spilt')
    case 'toCandle':
      return Boolean(target && target.state === 'lit' && isCandleOn(target, Stand.floor))
    case 'toMug':
      return Boolean(target && target.state === 'full')
    case 'toTable':
      // A mug that is still standing, or the candle while it is still alight.
      return Boolean(
        target &&
        (target.state === 'full' || (target.state === 'lit' && isCandleOn(target, Stand.table))),
      )
    case 'toSill':
      // A kitten with no place up there is only going to look.
      return entity.data.perch
        ? sillOf(world)?.places[entity.data.perch - 1] !== undefined
        : isKitten(entity)
    case 'toTree': {
      const tree = world.byId(entity.data.tree ?? null)

      return Boolean(tree && tree.state === 'stand')
    }
    default:
      return true
  }
}

/**
 * The jump at the window, once the wiggle is done. From the floor it goes to the couch seat
 * where its place is above the couch, and straight to the sill where it is not; from the
 * seat it goes on up to the sill. A kitten with no place up there jumps anyway and misses.
 */
function springUp(entity: EcoEntity, world: EcoWorld) {
  const data = entity.data
  const sill = sillOf(world)
  const at = sill?.places[(data.perch ?? 0) - 1]

  if (!sill || (data.perch && at === undefined)) {
    // The window is not there to jump at any more.
    letGo(entity)
    sitDown(entity, world)
    return
  }

  if (at === undefined) {
    // Much too high for a kitten. It has a go anyway.
    data.gaze = 1
    startHop(entity, world, 'hopUp', entity.x, 0, 3.4, 0.62, Then.flop)
    return
  }

  const seat = sill.seat
  const onSeat = Boolean(data.seated)

  data.seated = 0

  if (!onSeat && seat && at > seat.left && at < seat.right) {
    // Two bounds: half the way across onto the seat, then the rest of the way up.
    startSpring(entity, world, entity.x + (at - entity.x) * 0.5, seat.rise, 0.42, Then.seat)
    return
  }

  startSpring(entity, world, at, sill.rise, onSeat ? 0.5 : 0.66, Then.sill)
}

function arrive(entity: EcoEntity, world: EcoWorld) {
  const unit = world.unit
  const data = entity.data
  const kitten = isKitten(entity)
  const target = world.byId(entity.targetId)

  switch (entity.state) {
    case 'creep':
      // Close enough. Down low, and wait for it.
      if (target) {
        faceTo(entity, target.x)
        data.toyX = target.x
        data.stay = between(0.8, 1.3)
        enter(entity, world, 'stalk', 'crouch')
        return
      }
      break
    case 'toBed':
      if (target) {
        data.side = kitten ? pick([-1, 1]) : 0
        entity.x = target.x + (data.side ?? 0) * unit * 1.3
        goCurl(entity, world, Nap.bed)
        return
      }
      break
    case 'toBox':
      if (target && roomIn(target, world, 2) >= 0) {
        // One in the box already: the second kitten squeezes in beside it.
        const first = world.entities.some(
          (other) => other !== entity && other.targetId === target.id && other.state === 'inBox',
        )

        data.side = kitten ? (first ? 1 : -1) * 0.55 : 0
        rebase(entity, world, target.data.depth ?? 0)
        data.zBoost = 2
        startHop(
          entity,
          world,
          'hopIn',
          target.x + (data.side ?? 0) * unit,
          world.heightOf(target) * boxRim,
          1,
          0.42,
          Then.box,
        )
        return
      }
      break
    case 'toCandle':
      if (target) {
        meetCandle(entity, world, target)
        return
      }
      break
    case 'toFire':
      goCurl(entity, world, Nap.fire)
      return
    case 'toGift':
      if (target) {
        rebase(entity, world, target.data.depth ?? 0)
        data.zBoost = 2

        if (kitten && Math.random() < 0.5) {
          // Not quite tall enough.
          startHop(
            entity,
            world,
            'hopUp',
            entity.x + (target.x - entity.x) * 0.5,
            0,
            1.5,
            0.5,
            Then.flop,
          )
          return
        }

        startHop(
          entity,
          world,
          'hopUp',
          target.x,
          world.heightOf(target) * presentLid,
          1.1,
          0.46,
          Then.gift,
        )
        return
      }
      break
    case 'toLap':
      if (target) {
        faceTo(entity, target.x)
        data.stay = between(2.6, 4)
        enter(entity, world, 'lap', 'sit')
        return
      }
      break
    case 'toMug':
      if (target) {
        faceTo(entity, target.x)
        data.nudges = 2
        data.nudgeIn = 0.6
        enter(entity, world, 'paw', 'bat')
        return
      }
      break
    case 'toSill':
      if (sillOf(world)) {
        // Under the window. Down on its haunches, eyes on the sill, and a wiggle.
        faceTo(entity, sillOf(world)?.places[(data.perch ?? 0) - 1] ?? entity.x)
        data.stay = kitten ? between(0.5, 0.8) : between(0.4, 0.58)
        enter(entity, world, 'coil', 'crouch')
        return
      }
      break
    case 'toSnug':
      if (target && isAsleep(target)) {
        goCurl(entity, world, Nap.snug)
        return
      }
      break
    case 'toTable': {
      const table = tableOf(world)

      if (table && target) {
        rebase(entity, world, table.depth)
        startHop(entity, world, 'hopUp', entity.x, table.rise, 1.1, 0.46, Then.table)
        return
      }
      break
    }
    case 'toTail':
      if (target) {
        faceTo(entity, target.x)
        data.stay = 0.7
        enter(entity, world, 'pester', 'bat')
        return
      }
      break
    case 'toTree': {
      const tree = world.byId(data.tree ?? null)

      if (tree) {
        const goal = climbGoal(entity, world, tree)

        // A kitten gets a little way up and loses its grip.
        data.slipAt = kitten ? world.heightOf(tree) * between(0.2, 0.36) : 0
        data.across = goal.across * 0.25
        data.up = world.heightOf(entity) * climbMiddle
        entity.facing = goal.side === 1 ? 1 : -1
        enter(entity, world, 'climb', 'climb')
        holdTree(entity, world, tree)
        return
      }
      break
    }
    default:
      break
  }

  letGo(entity)
  sitDown(entity, world)
}

/** Where a jump comes down. */
function land(entity: EcoEntity, world: EcoWorld) {
  const unit = world.unit
  const data = entity.data
  const kitten = isKitten(entity)
  const target = world.byId(entity.targetId)

  switch (data.then) {
    case Then.box:
      if (target) {
        data.stay = between(7, 13)
        data.duckIn = between(2.5, 4.5)
        flash(target, 'bump', 0.3)
        enter(entity, world, 'inBox', 'peek')
        return
      }
      break
    case Then.flop:
      tumble(entity, world)
      return
    case Then.gift:
      if (target) {
        data.stay = between(7, 12)
        flash(target, 'bump', 0.3)
        enter(entity, world, 'onGift', kitten ? 'sit' : 'loaf')
        return
      }
      break
    case Then.seat:
      // On the couch for a moment: gathers itself again and goes on up.
      data.seated = 1
      data.stay = between(0.14, 0.22)
      enter(entity, world, 'coil', 'crouch')
      return
    case Then.sill:
      // Lands on all fours, and only then turns to the window.
      data.stay = 0.26
      enter(entity, world, 'alight', 'crouch')
      return
    case Then.table:
      if (target && target.species === 'candle') {
        meetCandle(entity, world, target)
        return
      }

      if (target && target.state === 'full') {
        faceTo(entity, target.x)
        data.nudges = 0
        data.nudgeIn = 0.8
        enter(entity, world, 'paw', 'bat')
        return
      }

      data.stay = between(2, 3.5)
      enter(entity, world, 'peer', 'loaf')
      return
    case Then.toy:
      if (target && isToy(target) && gapX(target, entity) < unit * 2.2) {
        kick(target, world, entity.facing)
        puff(world, entity.x, entity.y - unit * 0.4, 1.4)

        if (kitten && Math.random() < 0.3) {
          // Tangled up in it already.
          tumble(entity, world, entity.facing * unit * 2)
          return
        }

        data.chaseFor = 8
        enter(entity, world, 'chase', 'run')
        return
      }
      break
    case Then.wall:
      // Back down off the sill, and out from behind the furniture.
      entity.lift = 0
      route(entity, world, entity.x + pick([-1, 1]) * unit * between(2, 5), bandDepth(world))
      enter(entity, world, 'stroll', 'walk')
      return
    case Then.zoom:
      entity.lift = 0
      startZoom(entity, world, data.fromX)
      return
    default:
      break
  }

  letGo(entity)
  puff(world, entity.x, entity.y - unit * 0.3, 1.2)
  sitDown(entity, world, between(0.6, 1.4))
}

function tickFeline(entity: EcoEntity, world: EcoWorld, dt: number) {
  const unit = world.unit
  const data = entity.data
  const kitten = isKitten(entity)
  const profile = profileOf(entity)
  const target = world.byId(entity.targetId)

  fadeFx(entity, dt)
  entity.y = groundLine(entity, world)

  if (!isAsleep(entity)) {
    data.energy = (data.energy ?? 50) - dt
  }

  if (hopStates.has(entity.state)) {
    const share = clamp(entity.t / (data.hopFor ?? 0.5), 0, 1)

    if (entity.state === 'spring') {
      const at = springAt(entity, world, share)

      entity.x = at.x
      entity.lift = at.lift
      entity.tilt = at.tilt
    } else {
      entity.x =
        (data.hopX ?? entity.x) + ((data.hopToX ?? entity.x) - (data.hopX ?? entity.x)) * share
      entity.lift =
        (data.hopLift ?? 0) +
        ((data.hopToLift ?? 0) - (data.hopLift ?? 0)) * share +
        (data.hopPeak ?? 0) * 4 * share * (1 - share)
    }

    if (share >= 1) {
      entity.lift = data.hopToLift ?? 0

      if (entity.state === 'spring') {
        entity.tilt = 0
      }

      land(entity, world)
    }
    return
  }

  if (walkStates.has(entity.state)) {
    if (!stillWorthIt(entity, world)) {
      letGo(entity)
      sitDown(entity, world)
      return
    }

    // The toy moved: after it.
    if (
      entity.state === 'creep' &&
      target &&
      gapX(target, { x: data.goalX ?? target.x }) > unit * 9
    ) {
      data.chaseFor = 8
      enter(entity, world, 'chase', 'run')
      return
    }

    // A box will not wait, nor will a place at the window, nor anything on the far side of
    // the room.
    const hurry =
      entity.state === 'follow' ||
      entity.state === 'toBox' ||
      entity.state === 'toSill' ||
      entity.state === 'toTail' ||
      Math.abs((data.goalX ?? entity.x) - entity.x) > unit * 14

    if (
      stride(
        entity,
        world,
        dt,
        entity.state === 'creep' ? profile.walk * 0.8 : hurry ? profile.hurry : profile.walk,
      )
    ) {
      arrive(entity, world)
    }
    return
  }

  switch (entity.state) {
    case 'bop':
      // A paw on the head for the kitten on its tail.
      if (entity.t > 0.6) {
        sitDown(entity, world)
      }
      break
    case 'chase': {
      if (!target || !isToy(target) || expired(entity, 'chaseFor', dt)) {
        letGo(entity)
        sitDown(entity, world, between(1.2, 2.2))
        break
      }

      const side = entity.x < target.x ? -1 : 1

      data.goalX = keepIn(world, target.x + side * unit * 0.9)
      data.goalD = inBand(world, target.data.depth ?? 0)
      data.via = 0

      // Short legs going too fast.
      if (kitten && expired(entity, 'tripIn', dt)) {
        data.tripIn = between(2, 5)
        tumble(entity, world, entity.facing * unit * 4)
        break
      }

      if (stride(entity, world, dt, profile.chase) || gapX(target, entity) < unit * 1.2) {
        faceTo(entity, target.x)
        data.hit = 0
        enter(entity, world, 'play', 'bat')
      }
      break
    }
    case 'climb': {
      const tree = world.byId(data.tree ?? null)

      if (!tree) {
        jumpOff(entity, world, entity.facing)
        break
      }

      if (tree.state !== 'stand') {
        enter(entity, world, 'cling', kitten ? 'climb' : 'swat')
        break
      }

      const goal = climbGoal(entity, world, tree)
      const step = unit * (kitten ? 2.6 : 3.4) * dt
      const dx = goal.across - (data.across ?? 0)
      const dy = goal.up - (data.up ?? 0)

      data.across = (data.across ?? 0) + clamp(dx, -step * 0.6, step * 0.6)
      data.up = (data.up ?? 0) + clamp(dy, -step, step)
      tree.data.shake = 0.3
      holdTree(entity, world, tree)

      if (kitten && (data.up ?? 0) >= (data.slipAt ?? 0)) {
        enter(entity, world, 'slip', 'climb')
        break
      }

      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) {
        const ornament = world.byId(data.bauble ?? null)

        if (!ornament || !isHung(ornament)) {
          jumpOff(entity, world, goal.side === 1 ? -1 : 1)
          break
        }

        data.stay = between(0.9, 1.3)
        data.hit = 0
        enter(entity, world, 'swat', 'swat')
      }
      break
    }
    case 'cling': {
      // The tree is going over with a cat still on it.
      const tree = world.byId(data.tree ?? null)

      if (!tree || tree.state === 'fall' || tree.state === 'down' || tree.state === 'stand') {
        data.fromX = tree?.x ?? entity.x
        jumpOff(entity, world, tree ? -(tree.data.fall || 1) : entity.facing, Then.zoom)
        break
      }

      holdTree(entity, world, tree)
      break
    }
    case 'curl': {
      // Asleep: by the fire, in the bed, against a bigger cat, or wherever it stopped.
      const spot = data.where === Nap.fire ? hearthSpot(world, data.spot ?? 0) : null

      data.energy = Math.min(80, (data.energy ?? 0) + dt * 4)

      if (spot) {
        entity.x = spot.x
        data.depth = spot.depth
      } else if (data.where === Nap.bed && target) {
        entity.x = target.x + (data.side ?? 0) * unit * 1.3
        data.depth = target.data.depth ?? 0
        entity.lift = world.heightOf(target) * bedPad
        data.zBoost = 2
      } else if (data.where === Nap.snug && target && isAsleep(target)) {
        entity.x = target.x + (data.side ?? 1) * unit * 1.7
        data.depth = (target.data.depth ?? 0) + 3
      } else if (data.where !== Nap.floor && data.where !== Nap.fire) {
        // The bed was taken away, or the big cat got up.
        entity.lift = 0
        data.zBoost = 0
        data.where = Nap.floor
      }

      if (expired(entity, 'nap', dt)) {
        data.energy = between(55, 80)
        letGo(entity)
        sitDown(entity, world, between(1.2, 2.4))
        flash(entity, 'stretch', 1)
      }
      break
    }
    case 'inBox': {
      if (!target || expired(entity, 'stay', dt)) {
        const dir = pick([-1, 1])

        data.zBoost = 0
        entity.targetId = null
        rebase(entity, world, inBand(world, data.depth ?? 0))
        startHop(
          entity,
          world,
          'hopOut',
          keepIn(world, entity.x + dir * unit * 2.6),
          0,
          1,
          0.42,
          Then.floor,
        )
        break
      }

      // Every so often it ducks down until only its ears show, and comes back up.
      if (expired(entity, 'duckIn', dt)) {
        data.duckIn = between(3, 5.5)
        data.duck = 0.8
      }

      const duck = Math.max(0, data.duck ?? 0)

      data.duck = duck - dt
      data.sink = world.heightOf(entity) * 0.42 * Math.min(1, duck * 4)
      entity.x = target.x + (data.side ?? 0) * unit
      data.depth = target.data.depth ?? 0
      data.zBoost = 2
      entity.lift =
        world.heightOf(target) * boxRim -
        world.heightOf(entity) * peekRim[kindOf(entity)]! -
        data.sink
      break
    }
    case 'lap':
      // Cocoa, straight off the floor.
      if (!target || target.state !== 'spilt' || expired(entity, 'stay', dt)) {
        entity.targetId = null
        sitDown(entity, world)
      }
      break
    case 'onGift':
      if (!target || expired(entity, 'stay', dt)) {
        const dir = pick([-1, 1])

        data.zBoost = 0
        entity.targetId = null
        rebase(entity, world, inBand(world, data.depth ?? 0))
        startHop(
          entity,
          world,
          'hopDown',
          keepIn(world, entity.x + dir * unit * 2.4),
          0,
          0.7,
          0.4,
          Then.floor,
        )
        break
      }

      entity.x = target.x
      data.depth = target.data.depth ?? 0
      data.zBoost = 2
      entity.lift = world.heightOf(target) * presentLid - world.heightOf(entity) * 0.04
      break
    case 'paw': {
      // One paw, a little at a time, watching to see what happens.
      const table = target?.data.slot ? tableOf(world) : null
      const dir = data.push || 1

      if (!target || target.state !== 'full') {
        data.stay = 1
        enter(entity, world, 'peer', entity.lift > unit ? 'loaf' : 'sit')
        break
      }

      if (table) {
        entity.lift = table.rise
        data.depth = table.depth
        entity.x = clamp(target.x - dir * unit * 1.25, table.left, table.right)
      }

      entity.facing = dir === 1 ? 1 : -1

      if (!expired(entity, 'nudgeIn', dt)) {
        break
      }

      data.nudges = (data.nudges ?? 0) + 1
      data.nudgeIn = between(0.7, 1.1)
      flash(target, 'nudge', 0.3)

      if ((data.nudges ?? 0) <= 3) {
        if (table) {
          // A third of the way to the edge each time.
          const edge = dir < 0 ? table.left - unit * 1.1 : table.right + unit * 1.1
          const left = edge - target.x

          target.data.slid = (target.data.slid ?? 0) + left / (4 - (data.nudges ?? 1))
        }
        break
      }

      entity.targetId = null
      data.stay = between(1.6, 2.4)
      enter(entity, world, 'peer', table ? 'loaf' : 'sit')
      tipMug(target, world, dir)
      break
    }
    case 'peer':
      // Looking at what it did. Not sorry.
      if (expired(entity, 'stay', dt)) {
        if (entity.lift > unit) {
          const dir = pick([-1, 1])

          rebase(entity, world, bandDepth(world))
          startHop(
            entity,
            world,
            'hopDown',
            keepIn(world, entity.x + dir * unit * 1.5),
            0,
            0.6,
            0.42,
            Then.floor,
          )
        } else {
          letGo(entity)
          sitDown(entity, world)
        }
      }
      break
    case 'pester':
      // Batting at a tail. The cat puts up with it for just so long.
      if (target && (target.state === 'sit' || target.state === 'wash')) {
        target.data.think = Math.max(target.data.think ?? 0, 0.3)
        target.data.stay = Math.max(target.data.stay ?? 0, 0.3)
      }

      if (expired(entity, 'stay', dt)) {
        if (target && target.species === 'house-cat') {
          if (target.state === 'sit' || target.state === 'wash') {
            faceTo(target, entity.x)
            enter(target, world, 'bop', 'bat')
          } else if (isAsleep(target) && Math.random() < 0.35) {
            target.data.nap = 0
          } else {
            flash(target, 'twitch', 0.5)
          }
        }

        entity.facing = entity.facing === 1 ? -1 : 1
        tumble(entity, world, entity.facing * unit * 3)
      }
      break
    case 'play':
      // A swipe, and it is off again.
      if (!data.hit && entity.t > 0.22 && target && isToy(target)) {
        data.hit = 1
        kick(target, world, entity.facing)
      }

      if (entity.t > 0.5) {
        data.rounds = (data.rounds ?? 1) - 1

        if ((data.rounds ?? 0) > 0 && target && isToy(target)) {
          data.chaseFor = 8
          enter(entity, world, 'chase', 'run')
        } else {
          letGo(entity)
          sitDown(entity, world, between(1.4, 2.4))
        }
      }
      break
    case 'skid':
      // Too fast for the corner.
      entity.x = keepIn(
        world,
        entity.x + entity.facing * unit * 3 * Math.max(0, 1 - entity.t / 0.3) * dt,
      )

      if (entity.t > 0.3) {
        data.goalX = entity.x < world.width / 2 ? world.width * 0.93 : world.width * 0.07
        enter(entity, world, 'zoom', 'run')
      }
      break
    case 'slip': {
      // Down again, backwards, faster than it went up.
      const tree = world.byId(data.tree ?? null)

      data.up = (data.up ?? 0) - unit * 9 * dt

      if (!tree || (data.up ?? 0) <= world.heightOf(entity) * climbMiddle) {
        tumble(entity, world)
        break
      }

      holdTree(entity, world, tree)
      break
    }
    case 'stalk':
      if (!target || !isToy(target)) {
        letGo(entity)
        sitDown(entity, world)
        break
      }

      faceTo(entity, target.x)

      if (gapX(target, { x: data.toyX ?? target.x }) > unit * 3) {
        data.chaseFor = 8
        enter(entity, world, 'chase', 'run')
        break
      }

      if (expired(entity, 'stay', dt)) {
        startHop(
          entity,
          world,
          'pounce',
          target.x - entity.facing * unit * 0.5,
          0,
          1.7,
          0.42,
          Then.toy,
        )
      }
      break
    case 'startle': {
      // Straight up in the air, every hair on end.
      const share = clamp(entity.t / 0.5, 0, 1)

      entity.lift = (data.jumpFrom ?? 0) * (1 - share) + unit * 1.7 * 4 * share * (1 - share)

      if (share >= 1) {
        entity.lift = 0
        startZoom(entity, world, data.fromX)
      }
      break
    }
    case 'swat': {
      const tree = world.byId(data.tree ?? null)
      const ornament = world.byId(data.bauble ?? null)

      if (!tree) {
        jumpOff(entity, world, entity.facing)
        break
      }

      if (tree.state !== 'stand') {
        enter(entity, world, 'cling', 'swat')
        break
      }

      tree.data.shake = 0.3
      holdTree(entity, world, tree)

      if (!ornament || !isHung(ornament)) {
        jumpOff(entity, world, entity.facing === 1 ? -1 : 1)
        break
      }

      if (!data.hit && entity.t > 0.3) {
        data.hit = 1
        world.setState(ornament, 'swing')
      }

      if (!expired(entity, 'stay', dt)) {
        break
      }

      knockOff(entity, world, tree, ornament)
      data.bauble = 0

      if (tree.state !== 'stand') {
        enter(entity, world, 'cling', 'swat')
        break
      }

      // Another one, while it is up here?
      const more = Math.random() < 0.5 ? treeToClimb(entity, world) : null

      if (more && more.tree === tree) {
        data.bauble = more.bauble.id
        data.slot = more.bauble.data.slot ?? 0
        entity.facing = climbGoal(entity, world, tree).side === 1 ? 1 : -1
        enter(entity, world, 'climb', 'climb')
      } else {
        jumpOff(entity, world, entity.facing === 1 ? -1 : 1)
      }
      break
    }
    case 'tumble':
      entity.x = keepIn(world, entity.x + entity.vx * dt)
      entity.vx *= Math.exp(-4 * dt)

      if (expired(entity, 'down', dt)) {
        sitDown(entity, world, between(0.5, 1.2))

        // The one that fell short of the windowsill stays to look up at the cats who made it.
        if (data.gaze) {
          data.gaze = 0
          data.stay = between(3, 5.5)
          entity.tilt = -14
          world.setState(entity, 'gaze')
        }
      }
      break
    case 'flinch':
    case 'sniff':
    case 'snuff':
    case 'stare':
      atCandle(entity, world, dt)
      break
    case 'gaze':
      if (expired(entity, 'stay', dt)) {
        sitDown(entity, world, between(0.4, 1))
      }
      break
    case 'wash':
      if (expired(entity, 'stay', dt)) {
        sitDown(entity, world, between(0.4, 1))
      }
      break
    case 'coil':
      // Gathered to jump: nose lifting towards the sill, haunches wiggling.
      entity.tilt = -7 * Math.min(1, entity.t / 0.16) + Math.sin(entity.t * 36) * 1.5

      if (expired(entity, 'stay', dt)) {
        springUp(entity, world)
      }
      break
    case 'alight': {
      // Just landed on the sill, low on all four feet.
      const sill = sillOf(world)
      const at = sill?.places[(data.perch ?? 0) - 1]

      if (sill && at !== undefined) {
        entity.x = at
        data.depth = sill.depth
        entity.lift = sill.rise
      }

      if (expired(entity, 'stay', dt)) {
        // A cat settles in for a good while, and for longer when there are more cats than
        // places (nobody gives one up). A kitten fidgets and is off again sooner.
        data.stay = (kitten ? between(12, 22) : between(22, 50)) * (isCrowded(world) ? 2 : 1)
        enter(entity, world, 'watch', 'back')
        // Seen from behind, the cat's picture sits a little lower: its tail hangs past the sill.
        if (sill) {
          entity.lift = sill.rise - world.heightOf(entity) * backSeat[kindOf(entity)]!
        }
      }
      break
    }
    case 'watch': {
      // On the sill with its back to the room, watching the snow come down.
      const sill = sillOf(world)
      const at = sill?.places[(data.perch ?? 0) - 1]

      if (!sill || at === undefined || expired(entity, 'stay', dt)) {
        data.perch = 0
        startHop(
          entity,
          world,
          'hopDown',
          entity.x + pick([-1, 1]) * unit * 0.6,
          0,
          0.5,
          0.6,
          Then.wall,
        )
        break
      }

      entity.x = at
      data.depth = sill.depth
      entity.lift = sill.rise - world.heightOf(entity) * backSeat[kindOf(entity)]!
      break
    }
    case 'zoom': {
      // The zoomies: flat out from one side of the room to the other, for no reason at all.
      data.goalD = inBand(world, data.depth ?? 0)
      data.via = 0
      entity.lift = Math.max(0, entity.lift - dt * unit * 8)

      if (kitten && expired(entity, 'tripIn', dt)) {
        data.tripIn = between(1.5, 4)
        tumble(entity, world, entity.facing * unit * 5)
        break
      }

      if (!stride(entity, world, dt, profile.zoom)) {
        break
      }

      data.laps = (data.laps ?? 1) - 1
      puff(world, entity.x, entity.y - unit * 0.4, 1.8)

      if ((data.laps ?? 0) <= 0) {
        sitDown(entity, world, between(1.2, 2.4))
        flash(entity, 'pant', 1.2)
      } else {
        enter(entity, world, 'skid', 'crouch')
      }
      break
    }
    default:
      // Sitting, deciding.
      entity.lift = Math.max(0, entity.lift - dt * unit * 8)

      if (expired(entity, 'think', dt)) {
        decide(entity, world)
      }
  }
}

function initFeline(entity: EcoEntity, world: EcoWorld) {
  const data = entity.data
  const spot = data.nap ? freeHearthSpot(entity, world) : 0
  const at = spot ? hearthSpot(world, spot) : null

  data.coat = data.coat ?? Math.floor(Math.random() * coatKeys.length)
  data.depth = bandDepth(world)
  data.energy = between(40, 75)
  data.think = between(0.4, 1.4)
  entity.x = keepIn(world, entity.x)
  wear(entity, world, 'sit')

  // The one the room starts with is already asleep in front of the fire.
  if (data.nap) {
    if (at) {
      data.spot = spot
      entity.x = at.x
      data.depth = at.depth
    }

    entity.facing = -1
    goCurl(entity, world, at ? Nap.fire : Nap.floor)
    data.nap = between(16, 26)
  }

  entity.y = groundLine(entity, world)
}

// Both cats and kittens, when a visitor steers one.
const felinePlay: EcoPlay = {
  keep(entity, world, dt) {
    const data = entity.data
    const table = tableOf(world)
    let depth = data.depth ?? 0

    // The coffee table is painted, so nothing can pass behind it: round the front.
    if (
      table &&
      depth < table.depth &&
      entity.x > table.left - world.unit &&
      entity.x < table.right + world.unit
    ) {
      depth = Math.min(table.depth, depth + world.unit * 6 * dt)
    }

    entity.x = keepIn(world, entity.x)
    data.depth = inBand(world, depth)
    entity.y = groundLine(entity, world)
  },
  look(entity, world, moving) {
    wear(entity, world, moving ? 'walk' : 'sit')

    return { asset: entity.asset, state: moving ? 'stroll' : 'sit' }
  },
  release(entity, world) {
    letGo(entity)
    sitDown(entity, world)
  },
  speed: 4.4,
  take(entity, world) {
    // Down off the tree, the windowsill or the table, or up out of the box.
    if (onFloor(entity)) {
      letGo(entity)
    } else {
      comeDown(entity, world)
    }
  },
}

const feline = (
  size: readonly [number, number],
  extra: Pick<EcoSpecies, 'strongVs' | 'tags' | 'weakTo'>,
): EcoSpecies => ({
  anchor: 'bottom',
  asset: felineArt[0]![0]!.sit,
  idle: 'none',
  init: initFeline,
  layer: 'front',
  play: felinePlay,
  rest(entity, world) {
    if (!isAsleep(entity)) {
      enter(entity, world, 'sit', 'sit')
    }
  },
  size,
  state: 'sit',
  // A cat in a box is drawn in front of the box, so the part of it that has ducked below the
  // rim is cut off: how many pixels of the picture's bottom edge that is.
  style: (entity, world) => {
    const sink = entity.state === 'inBox' ? (entity.data.sink ?? 0) : 0

    return {
      '--cozy-sink':
        sink > 0.5
          ? `${Math.round(sink + world.heightOf(entity) * (peekRim[kindOf(entity)]! - pawHang))}px`
          : '0px',
    }
  },
  tick: tickFeline,
  ...extra,
})

// ------------------------------------------------------------------ dust

const dustPuff: EcoSpecies = {
  anchor: 'center',
  asset: art.puff,
  countAs: null,
  idle: 'none',
  init(entity) {
    entity.data.zBoost = 200
    entity.facing = Math.random() < 0.5 ? -1 : 1
  },
  layer: 'front',
  rest(entity, world) {
    world.remove(entity)
  },
  size: [1.9, 2.5],
  state: 'burst',
  tags: [],
  tick(entity, world) {
    if (entity.age > 0.45) {
      world.remove(entity)
    }
  },
}

// ------------------------------------------------------------------ the cast

export const cozyChristmasSpecies: EcoSpeciesMap = {
  bauble,
  candle,
  'cardboard-box': cardboardBox,
  'cat-bed': catBed,
  'cocoa-mug': cocoaMug,
  'dust-puff': dustPuff,
  'fir-tree': firTree,
  'gift-box': giftBox,
  'house-cat': feline([4.8, 5.2], {
    strongVs: ['fir-tree', 'cocoa-mug', 'candle', 'yarn-ball', 'toy-mouse'],
    tags: ['cat', 'mammal', 'walker'],
    weakTo: ['cardboard-box'],
  }),
  kitten: feline([3.2, 3.5], {
    strongVs: ['yarn-ball', 'toy-mouse'],
    tags: ['cat', 'child', 'mammal', 'walker'],
    weakTo: ['cardboard-box', 'fir-tree', 'candle'],
  }),
  'toy-mouse': toyMouse,
  'yarn-ball': yarnBall,
}

// On load: the trimmed tree in its corner with a present under it, a cat asleep by the fire,
// another one on its way to the windowsill, a kitten, a box, and a mug of cocoa on the table.
export const cozyChristmasSeeds: readonly EcoSeed[] = [
  { options: { data: { home: 1 } }, species: 'fir-tree', x: 0.2 },
  { options: { data: { byTree: 1 } }, species: 'gift-box', x: 0.3 },
  { species: 'cocoa-mug', x: 0.4 },
  { species: 'cardboard-box', x: 0.68 },
  { options: { data: { nap: 1 } }, species: 'house-cat', x: 0.8 },
  { options: { data: { window: 1 } }, species: 'house-cat', x: 0.6 },
  { species: 'kitten', x: 0.52 },
]
