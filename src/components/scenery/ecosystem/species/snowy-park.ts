import { ecoAsset, registerViewBoxes } from '../assets'
import { backdropFrame } from '../backdropLines'
import { ballistic, between, clamp, faceTravel, groundLine, pick, steer } from '../behaviors'
import type {
  EcoControls,
  EcoEntity,
  EcoPlay,
  EcoSeed,
  EcoSpecies,
  EcoSpeciesMap,
  EcoWorld,
} from '../types'
import { isSnowedOn, meltSnowed } from './winter'

/*
 * Snow Day: a lamp-lit park, a snowball fight, and a lot of snowmen that will not stay up.
 *
 * Kids and grown-ups split into a red-scarf team and a blue-scarf team (`data.team` 1 or 2).
 * Each of the four looks per kind has one trait (see `traitOf`) that tilts what they choose.
 * They scoop, wind up and throw real snowballs (a helper that flies on an arc and can miss);
 * being hit is different each time (a splat, a hat knocked off, a spin, a face-plant, a
 * grown-up "dying" theatrically). Kids hide behind hedges, benches and snowmen to ambush
 * grown-ups, roll snowballs that grow as they go, stack them, cannot reach to put the head on,
 * and watch it roll off again. A toddler falls over like a starfish and everyone stops to stand
 * it back up; a puppy sinks in the snow and has to be carried. Kids who run out of puff fall
 * asleep on a bench and get carried home. Something lives in the hedge.
 */

// ------------------------------------------------------------------ art

const lookKeys = ['r1', 'r2', 'b1', 'b2'] as const
const poseKeys = [
  'bare',
  'bareRun',
  'bring',
  'build',
  'cheer',
  'doze',
  'duck',
  'flat',
  'give',
  'haul',
  'hit',
  'lift',
  'perch',
  'plant',
  'proud',
  'run',
  'scoop',
  'shiver',
  'shock',
  'sip',
  'sit',
  'stand',
  'sulk',
  'throw',
  'tongue',
  'walk',
  'windup',
] as const

type PoseName = (typeof poseKeys)[number]

// Poses one kind never uses, so they have no art.
const unusedPoses: readonly (readonly PoseName[])[] = [
  ['bring', 'flat', 'give', 'perch'],
  ['doze', 'haul', 'sulk'],
]

const whoKeys = ['kid', 'grown-up'] as const
const whoBoxes = [
  [80, 92],
  [96, 124],
] as const
const snowmanTeams = ['n', 'r', 'b'] as const

const boxes: Record<string, readonly [number, number]> = {
  'park-bench': [132, 72],
  'park-big-snowball': [96, 96],
  'park-cardinal': [60, 56],
  'park-cardinal-fly': [60, 56],
  'park-cocoa-cart': [144, 136],
  'park-feather': [22, 28],
  'park-hat-b': [32, 28],
  'park-hat-r': [32, 28],
  'park-snow-fort': [150, 108],
  'park-snow-head': [40, 46],
  'park-snow-pile': [96, 40],
  'park-snow-puff': [64, 48],
  'park-snowball': [24, 24],
  'park-snowman': [84, 112],
  'park-snowman-1': [84, 112],
  'park-snowman-2': [84, 112],
  'park-snowman-3': [84, 112],
  'park-snowman-b': [84, 112],
  'park-snowman-r': [84, 112],
}

// The dog and its puppy come in these breeds. The golden retriever is the hand-drawn art and
// has no breed in its file names. `scripts/generate-park-dog-breeds.mjs` redraws every pose
// for the others, so a breed added here has to be added there too.
export const dogBreeds = [
  'golden',
  'husky',
  'corgi',
  'dalmatian',
  'lab',
  'shiba',
  'collie',
  'pug',
] as const
const breedNames = dogBreeds.map((breed) => (breed === 'golden' ? '' : `-${breed}`))

for (const breed of breedNames) {
  for (const pose of [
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
  ]) {
    boxes[`park-dog${breed}${pose}`] = [104, 72]
  }

  // Carrying has one picture for every dog and puppy pair.
  for (const pup of breedNames) {
    boxes[`park-dog${breed}-carry${pup}`] = [104, 72]
  }

  for (const pose of ['', '-flop', '-push', '-run', '-sit', '-sleep', '-stuck']) {
    boxes[`park-puppy${breed}${pose}`] = [64, 52]
  }
}

export const snowyParkViewBoxes: Readonly<Record<string, readonly [number, number]>> = boxes

for (const name of ['', '-held', '-sit', '-star', '-throw', '-walk']) {
  boxes[`park-toddler${name}`] = [64, 64]
}

for (const name of ['', '-arm', '-eyes', '-gulp', '-rustle']) {
  boxes[`park-hedge${name}`] = [160, 72]
}

for (const team of snowmanTeams) {
  for (const part of ['nonose', 'noarm', 'wrong', 'headless']) {
    boxes[`park-snowman-${team}-${part}`] = [84, 112]
  }
}

for (const [index, who] of whoKeys.entries()) {
  boxes[`park-${who}`] = whoBoxes[index]

  for (const look of lookKeys) {
    for (const name of poseKeys) {
      if (!unusedPoses[index]?.includes(name)) {
        boxes[`park-${who}-${look}-${name}`] = whoBoxes[index]
      }
    }
  }
}

for (const grown of lookKeys) {
  for (const kid of lookKeys) {
    if (grown[0] === kid[0]) {
      boxes[`park-grown-up-${grown}-carry-${kid}`] = whoBoxes[1]
    }
  }
}

for (const team of ['n', 'r', 'b']) {
  for (const stage of ['whole', 'cracked', 'crumbled']) {
    boxes[`park-snow-fort-${team}-${stage}`] = [150, 108]
  }
}

registerViewBoxes(boxes)

// personArt[kid 0 | grown-up 1][look 0..3][pose]
const personArt = whoKeys.map((who, index) =>
  lookKeys.map((look) => {
    const set = {} as Record<PoseName, string>

    for (const name of poseKeys) {
      set[name] = unusedPoses[index]?.includes(name)
        ? ecoAsset(`park-${who}-${look}-stand`)
        : ecoAsset(`park-${who}-${look}-${name}`)
    }

    return set
  }),
)
// carryArt[grown-up look][kid look] (same team only)
const carryArt = lookKeys.map((grown) =>
  lookKeys.map((kid) =>
    grown[0] === kid[0] ? ecoAsset(`park-grown-up-${grown}-carry-${kid}`) : '',
  ),
)
const fortStates = ['whole', 'cracked', 'crumbled'] as const
const fortArt = ['n', 'r', 'b'].map((team) =>
  fortStates.map((stage) => ecoAsset(`park-snow-fort-${team}-${stage}`)),
)
const snowmanDone = [
  ecoAsset('park-snowman'),
  ecoAsset('park-snowman-r'),
  ecoAsset('park-snowman-b'),
]
const snowmanPart = (team: number, part: 'headless' | 'noarm' | 'nonose' | 'wrong') =>
  ecoAsset(`park-snowman-${snowmanTeams[team] ?? 'n'}-${part}`)
const art = {
  bench: ecoAsset('park-bench'),
  cardinal: ecoAsset('park-cardinal'),
  cardinalFly: ecoAsset('park-cardinal-fly'),
  dog: ecoAsset('park-dog'),
  dogBark: ecoAsset('park-dog-bark'),
  dogCarrot: ecoAsset('park-dog-carrot'),
  dogDig: ecoAsset('park-dog-dig'),
  dogFlop: ecoAsset('park-dog-flop'),
  dogHat: [ecoAsset('park-dog-hat-r'), ecoAsset('park-dog-hat-b')],
  dogJump: ecoAsset('park-dog-jump'),
  dogMitten: [ecoAsset('park-dog-mitten-r'), ecoAsset('park-dog-mitten-b')],
  dogRun: ecoAsset('park-dog-run'),
  dogShake: ecoAsset('park-dog-shake'),
  dogSit: ecoAsset('park-dog-sit'),
  dogStick: ecoAsset('park-dog-stick'),
  hat: [ecoAsset('park-hat-r'), ecoAsset('park-hat-b')],
  hedge: ecoAsset('park-hedge'),
  hedgeArm: ecoAsset('park-hedge-arm'),
  hedgeEyes: ecoAsset('park-hedge-eyes'),
  hedgeGulp: ecoAsset('park-hedge-gulp'),
  hedgeRustle: ecoAsset('park-hedge-rustle'),
  puppy: ecoAsset('park-puppy'),
  puppyFlop: ecoAsset('park-puppy-flop'),
  puppyPush: ecoAsset('park-puppy-push'),
  puppyRun: ecoAsset('park-puppy-run'),
  puppySit: ecoAsset('park-puppy-sit'),
  puppySleep: ecoAsset('park-puppy-sleep'),
  puppyStuck: ecoAsset('park-puppy-stuck'),
  snowmanBase: ecoAsset('park-snowman-1'),
  snowmanBody: ecoAsset('park-snowman-2'),
  snowmanStacked: ecoAsset('park-snowman-3'),
  toddler: ecoAsset('park-toddler'),
  toddlerHeld: ecoAsset('park-toddler-held'),
  toddlerSit: ecoAsset('park-toddler-sit'),
  toddlerStar: ecoAsset('park-toddler-star'),
  toddlerThrow: ecoAsset('park-toddler-throw'),
  toddlerWalk: ecoAsset('park-toddler-walk'),
}

// ------------------------------------------------------------------ shared rules

// Gravity for snowballs, in units per second squared.
const gravity = 20
// How high the bench seat is, as a share of the bench picture, and how high a sitter's hips
// are in their own picture (kid, grown-up). Lifting a sitter by the difference seats them.
const seatShare = 0.47
const hipShare = [0.196, 0.228] as const

const isPerson = (entity: EcoEntity) => entity.species === 'kid' || entity.species === 'grown-up'
const isKid = (entity: EcoEntity) => entity.species === 'kid'
const teamOf = (entity: EcoEntity) => entity.data.team ?? 0
const lookIndex = (entity: EcoEntity) =>
  clamp((teamOf(entity) - 1) * 2 + ((entity.data.look ?? 1) - 1), 0, 3)

// One word per look, which tilts what they choose to do.
type Trait = 'builder' | 'champ' | 'fearless' | 'ham' | 'kind' | 'showoff' | 'sneaky' | 'softie'

const kidTraits: readonly Trait[] = ['fearless', 'sneaky', 'builder', 'showoff']
const grownUpTraits: readonly Trait[] = ['ham', 'kind', 'champ', 'softie']
const traitOf = (entity: EcoEntity) =>
  (isKid(entity) ? kidTraits : grownUpTraits)[lookIndex(entity)] ?? 'fearless'

// Sitting it out: nobody throws at someone who is down, and they cannot throw either.
const downStates = new Set([
  'carry',
  'away',
  'daze',
  'doze',
  'flat',
  'hatoff',
  'plant',
  'shake',
  'shiver',
  'sit',
  'spin',
  'sulk',
  'tumble',
])
const isDown = (entity: EcoEntity) => downStates.has(entity.state)
// Crouched poses, which a snowball aimed at the chest flies over.
const lowStates = new Set(['build', 'cover', 'duck', 'hide', 'push', 'scoop'])
const isLow = (entity: EcoEntity) => lowStates.has(entity.state)
// Fair game for the other team. Cocoa, a bench, a hiding place and a toddler on the ground
// are all off limits (until somebody breaks the truce).
const truceStates = new Set([
  'buy',
  'bring',
  'give',
  'helpUp',
  'hide',
  'perch',
  'proud',
  'sip',
  'toBench',
  'toHelp',
  'watch',
])
const isFair = (entity: EcoEntity) => !isDown(entity) && !truceStates.has(entity.state)
// Being steered by a visitor: the species tick (which stamps `ticked`) is not running.
const isSteered = (entity: EcoEntity, world: EcoWorld) =>
  isKid(entity) && world.time - (entity.data.ticked ?? world.time) > 0.25

const margin = (world: EcoWorld) => world.unit * 1.6
const keepIn = (world: EcoWorld, x: number) => clamp(x, margin(world), world.width - margin(world))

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

const helperCount = (world: EcoWorld, species: string) =>
  world.count((entity) => entity.species === species)

function puff(world: EcoWorld, x: number, y: number, size = 2.2) {
  if (world.canBreed() && helperCount(world, 'snow-puff') < 14) {
    world.spawn('snow-puff', { size, x, y })
  }
}

function pile(world: EcoWorld, x: number, size = 3.6) {
  if (world.canBreed() && helperCount(world, 'snow-pile') < 6) {
    world.spawn('snow-pile', { size, x: keepIn(world, x) })
  }
}

function banner(world: EcoWorld, text: string, x: number, y: number) {
  world.effect({ text, type: 'banner', x, y })
}

function setGoal(entity: EcoEntity, world: EcoWorld, x: number) {
  entity.data.goalX = keepIn(world, x)
}

// Walks toward `data.goalX`; true once there.
function stride(entity: EcoEntity, world: EcoWorld, dt: number, speed: number) {
  const dx = (entity.data.goalX ?? entity.x) - entity.x
  const step = speed * world.unit * dt

  if (Math.abs(dx) <= step) {
    entity.x += dx
    return true
  }

  entity.facing = dx > 0 ? 1 : -1
  entity.x += Math.sign(dx) * step

  return false
}

const gapX = (a: EcoEntity, b: EcoEntity) => Math.abs(a.x - b.x)
const faceTo = (entity: EcoEntity, other: { x: number }) => {
  if (Math.abs(other.x - entity.x) > 1) {
    entity.facing = other.x > entity.x ? 1 : -1
  }
}

// The painted lamp posts, in backdrop coordinates (desktop and phone paintings).
const lampsDesktop = [152, 452, 748, 1048]
const lampsMobile = [112, 318]

/** The nearest painted lamp on this screen, or null when the backdrop is not known. */
function nearestLamp(world: EcoWorld, x: number) {
  const frame = backdropFrame('snowy-park', world)

  if (!frame) {
    return null
  }

  let best: number | null = null

  for (const lamp of frame.mobile ? lampsMobile : lampsDesktop) {
    const at = frame.left + lamp * frame.scale

    if (at > world.unit * 2 && at < world.width - world.unit * 2) {
      if (best === null || Math.abs(at - x) < Math.abs(best - x)) {
        best = at
      }
    }
  }

  return best
}

// ------------------------------------------------------------------ snowmen

// A snowman goes base (one ball), body (two), stacked (three, no face), then done (dressed).
// `data.headless` is a done snowman whose head has been knocked off; `nose` and `arm` are 0
// while the dog has them. `wrongFor` shows the face it makes when nobody is looking.
function dressSnowman(snowman: EcoEntity, world: EcoWorld) {
  const data = snowman.data
  const stage = data.stage ?? 4
  const team = teamOf(snowman)

  if (stage <= 1) {
    world.setState(snowman, 'base')
    world.setAsset(snowman, art.snowmanBase)
  } else if (stage === 2) {
    world.setState(snowman, 'body')
    world.setAsset(snowman, art.snowmanBody)
  } else if (stage === 3) {
    if (snowman.state !== 'wobble') {
      world.setState(snowman, 'stacked')
    }

    world.setAsset(snowman, art.snowmanStacked)
  } else if (data.headless) {
    world.setState(snowman, 'headless')
    world.setAsset(snowman, snowmanPart(team, 'headless'))
  } else {
    world.setState(snowman, (data.awakeFor ?? 0) > 0 ? 'awake' : 'done')
    world.setAsset(
      snowman,
      (data.awakeFor ?? 0) > 0 || (data.wrongFor ?? 0) > 0
        ? snowmanPart(team, 'wrong')
        : !data.nose
          ? snowmanPart(team, 'nonose')
          : !data.arm
            ? snowmanPart(team, 'noarm')
            : (snowmanDone[team] ?? snowmanDone[0]!),
    )
  }
}

const isDone = (snowman: EcoEntity) => (snowman.data.stage ?? 4) >= 4 && !snowman.data.headless
// What a kid could do for it: add a ball, dress it, put its head back or fix its face.
const snowmanNeedsWork = (snowman: EcoEntity) =>
  snowman.state !== 'wobble' &&
  snowman.state !== 'awake' &&
  ((snowman.data.stage ?? 4) < 4 ||
    !!snowman.data.headless ||
    ((!snowman.data.nose || !snowman.data.arm) && !snowman.data.stolen))

// Where the top of a snowman is, as a share of its picture, for cover and for a perching bird.
const snowmanTop = (snowman: EcoEntity) => {
  const stage = snowman.data.stage ?? 4

  return stage <= 1 ? 0.47 : stage === 2 ? 0.75 : snowman.data.headless ? 0.68 : 0.96
}

// The finished snowman gets its face, nose, arms and a scarf in the builders' colour.
function finishSnowman(snowman: EcoEntity, world: EcoWorld) {
  const data = snowman.data

  data.stage = 4
  data.headless = 0
  data.nose = 1
  data.arm = 1
  data.stolen = 0
  data.headHits = 3
  dressSnowman(snowman, world)
  flash(snowman, 'grow', 0.5)
  puff(world, snowman.x, snowman.y - world.heightOf(snowman) * 0.8, 2.4)

  if (!data.counted) {
    data.counted = 1

    // Every seventh one ever built comes out... not quite right.
    if (world.tally('park-snowmen-ever') % 7 === 0) {
      data.odd = 1
    }

    if (world.tally(snowmanTally) >= snowmanMilestone) {
      wakeTheSnowmen(world)
    }
  }
}

function addBall(snowman: EcoEntity, world: EcoWorld) {
  snowman.data.stage = Math.min(3, (snowman.data.stage ?? 1) + 1)
  dressSnowman(snowman, world)
  flash(snowman, 'grow', 0.5)
  puff(world, snowman.x, snowman.y - world.heightOf(snowman) * snowmanTop(snowman), 2)
}

// The head comes off: the dressed head flies (or rolls) away and the body feels about for it.
function popHead(snowman: EcoEntity, world: EcoWorld, fromX: number) {
  const unit = world.unit
  const away = snowman.x >= fromX ? 1 : -1
  const top = snowman.y - world.heightOf(snowman) * 0.84

  snowman.data.headless = 1
  snowman.data.headHits = 3
  dressSnowman(snowman, world)
  flash(snowman, 'wobble', 0.5)
  puff(world, snowman.x, top, 2.6)

  if (world.canBreed()) {
    const head = world.spawn('snow-head', {
      data: { body: snowman.id, team: teamOf(snowman) },
      state: 'fly',
      vx: away * unit * between(5, 8),
      vy: -unit * between(7, 10),
      x: snowman.x,
      y: top,
    })

    if (head) {
      snowman.targetId = head.id
    }
  }
}

// A plain ball (no face yet) falls off the top and rolls away; it goes back to two balls.
function dropBall(snowman: EcoEntity, world: EcoWorld, part: number) {
  const unit = world.unit
  const dir = Math.random() < 0.5 ? -1 : 1

  snowman.data.stage = part - 1
  dressSnowman(snowman, world)
  flash(snowman, 'wobble', 0.5)

  if (world.canBreed()) {
    world.spawn('big-snowball', {
      data: { job: snowman.id, part },
      state: 'loose',
      vx: dir * unit * between(4.5, 6.5),
      x: snowman.x + dir * unit,
    })
  }
}

// ------------------------------------------------------------------ the snowmen strike back

// "Something big happens at 6 snowmen built": every snowman in the park wakes up, turns on
// the people and pelts them. Both teams stop fighting each other to fight back together.
const snowmanTally = 'park-snowman-built'
const snowmanMilestone = 6

function wakeTheSnowmen(world: EcoWorld) {
  const unit = world.unit
  let awake = 0

  world.resetTally(snowmanTally)

  for (const other of world.entities) {
    if (other.species === 'snowman' && !other.dying && (other.data.stage ?? 4) >= 2) {
      other.data.stage = 4
      other.data.headless = 0
      other.data.nose = 1
      other.data.arm = 1
      other.data.awakeFor = between(16, 20)
      other.data.awakeHits = 3
      other.data.throwIn = between(0.6, 1.6)
      dressSnowman(other, world)
      flash(other, 'wake', 1)
      awake += 1
    }
  }

  // Not enough of them left standing: more come up out of the snow.
  for (let index = awake; index < 3 && world.canBreed(); index += 1) {
    world.spawn('snowman', {
      data: { awakeFor: between(16, 20), awakeHits: 3, rise: 1, stage: 4, throwIn: 1.8 },
      x: between(unit * 4, world.width - unit * 4),
    })
  }

  world.shake(0.8)
  banner(world, 'The snowmen woke up!', world.width / 2, world.groundY - unit * 9)
}

function snowmanThrow(snowman: EcoEntity, world: EcoWorld, target: EcoEntity, power = 1) {
  const unit = world.unit
  const fromX = snowman.x + (target.x >= snowman.x ? 1 : -1) * unit
  const fromY = snowman.y - world.heightOf(snowman) * 0.62
  const toY = target.y - world.heightOf(target) * 0.55
  const seconds = clamp(Math.abs(target.x - fromX) / (unit * 15), 0.45, 1.3)
  const launch = ballistic(fromX, fromY, target.x, toY, seconds, unit * gravity)

  faceTo(snowman, target)

  if (world.canBreed()) {
    const ball = world.spawn('snowball', {
      data: { lane: target.data.depth ?? 0, owner: snowman.id, power, team: 3 },
      size: 0.8,
      vx: launch.vx,
      vy: launch.vy,
      x: fromX,
      y: fromY,
    })

    if (ball) {
      ball.targetId = target.id
    }
  }
}

// ------------------------------------------------------------------ forts

const fortMax = 12
const fortStage = (fort: EcoEntity) => {
  const ratio = (fort.data.wall ?? fortMax) / fortMax

  return ratio > 0.62 ? 0 : ratio > 0.3 ? 1 : 2
}
// The wall's height as a share of the picture (the flag pole takes the rest).
const fortWall = (fort: EcoEntity) => [0.5, 0.46, 0.24][fortStage(fort)] ?? 0.5
const fortShelters = (fort: EcoEntity, team: number) =>
  fortStage(fort) < 2 && (teamOf(fort) === 0 || teamOf(fort) === team)

function dressFort(fort: EcoEntity, world: EcoWorld) {
  const stage = fortStage(fort)

  world.setState(fort, fortStates[stage] ?? 'whole')
  world.setAsset(fort, fortArt[teamOf(fort)]?.[stage] ?? fort.asset)
}

function claimFort(fort: EcoEntity, person: EcoEntity, world: EcoWorld, side: number) {
  if (teamOf(fort) !== 0) {
    return
  }

  // The team shelters on the side away from the other team.
  let rivals = 0
  let rivalX = 0

  for (const other of world.entities) {
    if (isPerson(other) && !other.dying && teamOf(other) !== teamOf(person)) {
      rivals += 1
      rivalX += other.x
    }
  }

  fort.data.team = teamOf(person)
  fort.data.side = rivals > 0 ? (fort.x >= rivalX / rivals ? 1 : -1) : side
  dressFort(fort, world)
  flash(fort, 'grow', 0.5)
  banner(
    world,
    teamOf(person) === 1 ? 'Red fort!' : 'Blue fort!',
    fort.x,
    fort.y - world.heightOf(fort),
  )
}

// Knocks chunks off a wall. A wall that is all gone slumps into a heap.
function batter(world: EcoWorld, fort: EcoEntity, amount: number) {
  fort.data.wall = (fort.data.wall ?? fortMax) - amount
  fort.data.hitFlash = world.time
  flash(fort, 'thud', 0.3)

  if ((fort.data.wall ?? 0) <= 0) {
    pile(world, fort.x, 4.6)
    puff(world, fort.x, fort.y - world.unit, 3.4)
    world.shake(0.5)
    world.kill(fort)
  } else {
    dressFort(fort, world)
  }
}

function patchFort(fort: EcoEntity, world: EcoWorld, amount: number) {
  const before = fortStage(fort)

  fort.data.wall = Math.min(fortMax, (fort.data.wall ?? fortMax) + amount)

  if (fortStage(fort) !== before) {
    dressFort(fort, world)
    flash(fort, 'grow', 0.5)
  }
}

// ------------------------------------------------------------------ people

type Profile = {
  ball: number
  cooldown: readonly [number, number]
  dodge: number
  error: number
  kind: 0 | 1
  power: number
  range: number
  scoop: number
  sit: readonly [number, number]
  speed: number
  throwSpeed: number
  tough: number
  windup: number
}

// Kids are quick and slippery; grown-ups are slow, but throw farther and harder.
const kidProfile: Profile = {
  ball: 0.7,
  cooldown: [0.4, 1],
  dodge: 0.4,
  error: 0.1,
  kind: 0,
  power: 1,
  range: 15,
  scoop: 0.5,
  sit: [2.6, 4],
  speed: 5.2,
  throwSpeed: 16,
  tough: 3,
  windup: 0.32,
}
const grownUpProfile: Profile = {
  ball: 0.9,
  cooldown: [1, 1.9],
  dodge: 0.12,
  error: 0.07,
  kind: 1,
  power: 1.5,
  range: 24,
  scoop: 0.75,
  sit: [3, 4.5],
  speed: 3.6,
  throwSpeed: 21,
  tough: 5,
  windup: 0.46,
}
const profileOf = (entity: EcoEntity) => (isKid(entity) ? kidProfile : grownUpProfile)

function poseArt(entity: EcoEntity, name: PoseName) {
  return personArt[isKid(entity) ? 0 : 1]?.[lookIndex(entity)]?.[name] ?? entity.asset
}

function enter(entity: EcoEntity, world: EcoWorld, state: string, name: PoseName) {
  world.setState(entity, state)
  world.setAsset(entity, poseArt(entity, name))
  entity.data.zBoost = 0
}

function idle(entity: EcoEntity, world: EcoWorld, wait = 0) {
  enter(entity, world, 'idle', 'stand')
  entity.data.think = wait
  entity.data.hurry = 0
}

function walkTo(entity: EcoEntity, world: EcoWorld, state: string, x: number, hurry = false) {
  setGoal(entity, world, x)
  entity.data.hurry = hurry ? 1 : 0
  enter(entity, world, state, hurry ? 'run' : 'walk')
}

function aimHeight(target: EcoEntity, world: EcoWorld) {
  const height = world.heightOf(target)

  if (isPerson(target)) {
    return target.y - height * (isLow(target) ? 0.3 : 0.5)
  }

  if (target.species === 'snowman') {
    return target.y - height * (snowmanTop(target) - 0.18)
  }

  if (target.species === 'snow-fort') {
    return target.y - height * 0.25
  }

  return target.y - height * 0.4
}

function throwSnowball(entity: EcoEntity, world: EcoWorld, profile: Profile) {
  if (!world.canBreed() || helperCount(world, 'snowball') > 24) {
    return
  }

  const unit = world.unit
  const target = world.byId(entity.targetId)

  if (target) {
    faceTo(entity, target)
  }

  const fromX = entity.x + entity.facing * unit * 0.9
  const fromY = entity.y - world.heightOf(entity) * 0.66
  let toX = entity.x + entity.facing * unit * profile.range * 0.6
  let toY = world.groundY - unit

  if (target) {
    toX = target.x
    toY = aimHeight(target, world)
  }

  const gap = Math.abs(toX - fromX)
  const champ = traitOf(entity) === 'champ' ? 0.5 : 1

  toX += between(-1, 1) * (unit * 0.45 + gap * profile.error * champ)

  const seconds = clamp(gap / (unit * profile.throwSpeed), 0.42, 1.5)
  const launch = ballistic(fromX, fromY, toX, toY, seconds, unit * gravity)
  const ball = world.spawn('snowball', {
    data: {
      adult: profile.kind,
      betray: entity.data.betray ?? 0,
      lane: entity.data.depth ?? 0,
      low: target && isPerson(target) && isLow(target) ? 1 : 0,
      owner: entity.id,
      power: profile.power,
      practice: entity.data.practice ?? 0,
      team: teamOf(entity),
    },
    size: profile.ball,
    vx: launch.vx,
    vy: launch.vy,
    x: fromX,
    y: fromY,
  })

  entity.data.betray = 0

  if (ball) {
    ball.targetId = target?.id ?? null
  }
}

// ------------------------------------------------------------------ getting hit

// Reactions, so that being hit is different each time.
const React = { flat: 6, hatoff: 2, plant: 4, shiver: 5, spin: 3, splat: 1 } as const

function knockHat(target: EcoEntity, world: EcoWorld, fromX: number) {
  const unit = world.unit
  const away = target.x >= fromX ? 1 : -1

  target.data.bare = 1

  if (!world.canBreed()) {
    return
  }

  const hat = world.spawn('hat', {
    data: { owner: target.id, team: teamOf(target) },
    state: 'fly',
    vx: away * unit * between(3, 6),
    vy: -unit * between(8, 11),
    x: target.x,
    y: target.y - world.heightOf(target) * 0.86,
  })

  target.data.hat = hat?.id ?? 0
}

// A snowball (or the hedge, or a snowman) lands on someone. People are never removed: when
// they have had enough they sit in the snow laughing, then shake it off and come back.
function hitPerson(
  target: EcoEntity,
  world: EcoWorld,
  attacker: EcoEntity | null,
  power: number,
  fromX: number,
  high: boolean,
) {
  const data = target.data
  const unit = world.unit
  const profile = profileOf(target)

  data.dusted = 7
  data.lastHit = target.age
  data.hitFlash = world.time
  target.vx += (target.x >= fromX ? 1 : -1) * unit * 2.2

  if (attacker && isPerson(attacker) && teamOf(attacker) !== teamOf(target)) {
    data.grudge = attacker.id
  }

  leaveBench(target)

  // Woken from a nap by a snowball: furious.
  if (target.state === 'doze') {
    data.energy = 50
    sulk(target, world, between(6, 9))
    return
  }

  data.hits = (data.hits ?? 0) + power

  if ((data.hits ?? 0) >= profile.tough * 0.5) {
    data.noCover = 0
  }

  const out = (data.hits ?? 0) >= profile.tough

  if (isSteered(target, world)) {
    data.out = out ? 1 : 0
    enter(target, world, 'hit', 'hit')
    return
  }

  if (out) {
    data.hits = 0
    data.wasOut = 1

    if (!isKid(target) && (traitOf(target) === 'ham' || Math.random() < 0.4)) {
      // The grown-up "dies", slowly and loudly. The kids think it is the best thing ever.
      data.flatFor = between(2.6, 3.6)
      enter(target, world, 'flat', 'flat')
      data.lastReact = React.flat
      target.lift = unit * 0.2

      for (const kid of world.within(target.x, target.y, unit * 12, isKid)) {
        if (teamOf(kid) !== teamOf(target) && (kid.state === 'idle' || kid.state === 'throw')) {
          kid.data.brag = 1
        }
      }

      return
    }

    data.out = 1
    data.lastReact = React.splat
    enter(target, world, 'hit', 'hit')
    return
  }

  const behind = (target.x - fromX) * target.facing > 0
  const options: number[] = [React.splat]

  if (!data.bare && high) {
    options.push(React.hatoff, React.hatoff)
  }

  if (behind || data.ambushed) {
    options.push(React.plant, React.plant)
  }

  if (target.state === 'walk' || target.state === 'stroll' || target.state === 'run') {
    options.push(React.spin)
  }

  options.push(Math.random() < 0.4 ? React.shiver : React.splat)

  const fresh = options.filter((option) => option !== data.lastReact)
  const react = pick(fresh.length ? fresh : options)

  data.lastReact = react
  data.ambushed = 0

  switch (react) {
    case React.hatoff:
      knockHat(target, world, fromX)
      enter(target, world, 'hatoff', 'bare')
      break
    case React.plant:
      target.vx += (target.x >= fromX ? 1 : -1) * unit * 2
      enter(target, world, 'plant', 'plant')
      break
    case React.spin:
      enter(target, world, 'spin', 'hit')
      break
    case React.shiver:
      enter(target, world, 'shiver', 'shiver')
      break
    default:
      enter(target, world, 'hit', 'hit')
      break
  }
}

// Knocked flying by a runaway snowball: a tumble, then a laugh in the snow.
function bowl(person: EcoEntity, world: EcoWorld, fromX: number) {
  if (isDown(person) || person.state === 'perch') {
    return false
  }

  leaveBench(person)
  enter(person, world, 'tumble', 'sit')
  person.vx = (person.x >= fromX ? 1 : -1) * world.unit * between(5, 8)
  person.data.dusted = 6
  person.data.out = 0
  person.targetId = null
  puff(world, person.x, person.y - world.unit, 2.4)

  return true
}

function sulk(entity: EcoEntity, world: EcoWorld, seconds: number) {
  entity.data.sulkFor = seconds
  entity.data.comforter = 0
  entity.targetId = null
  enter(entity, world, 'sulk', 'sulk')
}

// ------------------------------------------------------------------ benches

function benchSeat(bench: EcoEntity, world: EcoWorld) {
  return world.heightOf(bench) * seatShare
}

function seatsTaken(bench: EcoEntity, world: EcoWorld, except?: EcoEntity) {
  let taken = 0

  for (const other of world.entities) {
    if (other !== except && !other.dying && other.data.bench === bench.id) {
      taken |= 1 << (other.data.seat ?? 0)
    }
  }

  return taken
}

function freeSeat(bench: EcoEntity, world: EcoWorld, except?: EcoEntity) {
  const taken = seatsTaken(bench, world, except)

  return (taken & 1) === 0 ? 0 : (taken & 2) === 0 ? 1 : -1
}

const seatX = (bench: EcoEntity, world: EcoWorld, seat: number) =>
  bench.x + (seat === 0 ? -1 : 1) * world.widthOf(bench) * 0.22

function sitDown(entity: EcoEntity, world: EcoWorld, bench: EcoEntity, state: 'doze' | 'perch') {
  const hip = world.heightOf(entity) * (isKid(entity) ? hipShare[0] : hipShare[1])

  entity.x = seatX(bench, world, entity.data.seat ?? 0)
  entity.y = bench.y
  entity.lift = Math.max(0, benchSeat(bench, world) - hip)
  enter(entity, world, state, state)
  entity.data.zBoost = world.unit * 0.5
  entity.facing = entity.x < bench.x ? 1 : -1
}

function leaveBench(entity: EcoEntity) {
  if (entity.data.bench) {
    entity.data.bench = 0
    entity.lift = 0
  }
}

// ------------------------------------------------------------------ what a person notices

// One shared scratch object, so a decision allocates nothing.
const seen = {
  allyTarget: null as number | null,
  awake: null as EcoEntity | null,
  awakeGap: 0,
  ball: null as EcoEntity | null,
  ballGap: 0,
  bench: null as EcoEntity | null,
  benchGap: 0,
  cart: null as EcoEntity | null,
  cartGap: 0,
  cover: null as EcoEntity | null,
  coverGap: 0,
  dozer: null as EcoEntity | null,
  dozerGap: 0,
  dummy: null as EcoEntity | null,
  dummyGap: 0,
  enemy: null as EcoEntity | null,
  enemyGap: 0,
  enemyGrown: null as EcoEntity | null,
  fort: null as EcoEntity | null,
  fortGap: 0,
  grownUps: 0,
  head: null as EcoEntity | null,
  headGap: 0,
  job: null as EcoEntity | null,
  jobGap: 0,
  mark: null as EcoEntity | null,
  markGap: 0,
  pileNear: false,
  pup: null as EcoEntity | null,
  pupGap: 0,
  snowmen: 0,
  sulker: null as EcoEntity | null,
  sulkerGap: 0,
  toddler: null as EcoEntity | null,
  toddlerGap: 0,
  ward: null as EcoEntity | null,
  wardGap: 0,
}

function look(entity: EcoEntity, world: EcoWorld) {
  const unit = world.unit
  const team = teamOf(entity)

  seen.allyTarget = null
  seen.awake = null
  seen.awakeGap = Infinity
  seen.ball = null
  seen.ballGap = Infinity
  seen.bench = null
  seen.benchGap = Infinity
  seen.cart = null
  seen.cartGap = Infinity
  seen.cover = null
  seen.coverGap = Infinity
  seen.dozer = null
  seen.dozerGap = Infinity
  seen.dummy = null
  seen.dummyGap = Infinity
  seen.enemy = null
  seen.enemyGap = Infinity
  seen.enemyGrown = null
  seen.fort = null
  seen.fortGap = Infinity
  seen.grownUps = 0
  seen.head = null
  seen.headGap = Infinity
  seen.job = null
  seen.jobGap = Infinity
  seen.mark = null
  seen.markGap = Infinity
  seen.pileNear = false
  seen.pup = null
  seen.pupGap = Infinity
  seen.snowmen = 0
  seen.sulker = null
  seen.sulkerGap = Infinity
  seen.toddler = null
  seen.toddlerGap = Infinity
  seen.ward = null
  seen.wardGap = Infinity

  let enemyGrownGap = Infinity

  for (const other of world.entities) {
    if (other === entity || other.dying || other.removed) {
      continue
    }

    const gap = Math.abs(other.x - entity.x)

    switch (other.species) {
      case 'bench':
        if (gap < seen.benchGap && freeSeat(other, world) >= 0) {
          seen.bench = other
          seen.benchGap = gap
        }

        if (gap < seen.coverGap) {
          seen.cover = other
          seen.coverGap = gap
        }
        break
      case 'big-snowball':
        // A loose ball that belongs to a snowman of ours (or to nobody) is worth chasing.
        if ((other.state === 'rest' || other.state === 'loose') && gap < seen.ballGap) {
          const job = world.byId(other.data.job ?? null)

          if (!job || teamOf(job) === 0 || teamOf(job) === team) {
            seen.ball = other
            seen.ballGap = gap
          }
        }
        break
      case 'cocoa-cart':
        if (gap < seen.cartGap) {
          seen.cart = other
          seen.cartGap = gap
        }
        break
      case 'grown-up':
      case 'kid':
        if (other.species === 'grown-up') {
          seen.grownUps += 1
        }

        if (teamOf(other) === team) {
          if (gap < unit * 10 && other.targetId !== null && other.state === 'windup') {
            seen.allyTarget = other.targetId
          }

          if (
            isKid(other) &&
            (other.data.hits ?? 0) >= kidProfile.tough - 1 &&
            isFair(other) &&
            gap < seen.wardGap &&
            gap < unit * 16
          ) {
            seen.ward = other
            seen.wardGap = gap
          }

          if (other.state === 'doze' && other.t > 3 && !other.data.carrier && gap < seen.dozerGap) {
            seen.dozer = other
            seen.dozerGap = gap
          }
        } else if (isFair(other) && gap < seen.enemyGap) {
          seen.enemy = other
          seen.enemyGap = gap
        }

        if (
          teamOf(other) !== team &&
          other.species === 'grown-up' &&
          isFair(other) &&
          gap < enemyGrownGap
        ) {
          seen.enemyGrown = other
          enemyGrownGap = gap
        }

        if (other.state === 'sulk' && !other.data.comforter && gap < seen.sulkerGap) {
          seen.sulker = other
          seen.sulkerGap = gap
        }
        break
      case 'hedge':
        if (gap < seen.coverGap) {
          seen.cover = other
          seen.coverGap = gap
        }
        break
      case 'puppy':
        if (other.state === 'stuck' && !other.data.helper && gap < seen.pupGap) {
          seen.pup = other
          seen.pupGap = gap
        }
        break
      case 'snow-fort':
        if (fortShelters(other, team) && gap < seen.fortGap) {
          seen.fort = other
          seen.fortGap = gap
        }
        break
      case 'snow-head':
        if (other.state !== 'fly' && gap < seen.headGap) {
          const body = world.byId(other.data.body ?? null)

          if (body && body.data.headless && (teamOf(body) === team || teamOf(body) === 0)) {
            seen.head = other
            seen.headGap = gap
          }
        }
        break
      case 'snow-pile':
        if (gap < unit * 2.5) {
          seen.pileNear = true
        }
        break
      case 'snowman': {
        const owner = teamOf(other)

        seen.snowmen += 1

        if (other.state === 'awake') {
          if (gap < seen.awakeGap) {
            seen.awake = other
            seen.awakeGap = gap
          }
          break
        }

        if ((other.data.stage ?? 4) >= 2 && !other.data.odd && gap < seen.coverGap) {
          seen.cover = other
          seen.coverGap = gap
        }

        if (snowmanNeedsWork(other)) {
          if ((owner === 0 || owner === team) && gap < seen.jobGap) {
            seen.job = other
            seen.jobGap = gap
          }
        } else if (isDone(other)) {
          if (gap < seen.dummyGap) {
            seen.dummy = other
            seen.dummyGap = gap
          }

          if (owner !== 0 && owner !== team && gap < seen.markGap) {
            seen.mark = other
            seen.markGap = gap
          }
        }
        break
      }
      case 'toddler':
        if ((other.state === 'star' || other.state === 'held') && gap < seen.toddlerGap) {
          seen.toddler = other
          seen.toddlerGap = gap
        }
        break
      default:
        break
    }
  }
}

// ------------------------------------------------------------------ choosing what to do

function startScoop(entity: EcoEntity, world: EcoWorld, target: EcoEntity | null) {
  entity.targetId = target?.id ?? null

  if (target) {
    faceTo(entity, target)
  }

  entity.data.quick = (seen.pileNear ? 0.6 : 1) * ((entity.data.warm ?? 0) > 0 ? 0.65 : 1)
  enter(entity, world, 'scoop', 'scoop')
}

function startHelp(entity: EcoEntity, world: EcoWorld, target: EcoEntity, kind: number) {
  const side = entity.x >= target.x ? 1 : -1

  target.data.helper = entity.id
  entity.targetId = target.id
  entity.data.helpKind = kind
  walkTo(entity, world, 'toHelp', target.x + side * world.unit * 1.3, true)
}

const slotX = (cover: EcoEntity, entity: EcoEntity, world: EcoWorld) =>
  cover.x +
  (entity.data.side ?? 1) *
    (world.widthOf(cover) * 0.5 + world.unit * (0.6 + (entity.data.slot ?? 0) * 1.5))

function pickTarget(entity: EcoEntity, world: EcoWorld, profile: Profile, nearest: EcoEntity) {
  const team = teamOf(entity)
  const reach = profile.range * world.unit * 1.1

  // Hold a grudge against whoever got them last.
  for (const id of [entity.targetId, entity.data.grudge ?? null]) {
    const current = world.byId(id)

    if (
      current &&
      isPerson(current) &&
      teamOf(current) !== team &&
      isFair(current) &&
      Math.abs(current.x - entity.x) <= reach &&
      Math.random() < 0.7
    ) {
      return current
    }
  }

  // Gang up on whoever a team-mate is winding up at.
  if (seen.allyTarget !== null && Math.random() < 0.55) {
    const shared = world.byId(seen.allyTarget)

    if (
      shared &&
      isPerson(shared) &&
      teamOf(shared) !== team &&
      isFair(shared) &&
      Math.abs(shared.x - entity.x) <= reach
    ) {
      return shared
    }
  }

  return nearest
}

function fight(entity: EcoEntity, world: EcoWorld, profile: Profile, nearest: EcoEntity) {
  const unit = world.unit

  entity.data.practice = 0

  // Now and then a kid goes for the other team's snowman instead.
  if (
    profile.kind === 0 &&
    seen.mark &&
    seen.markGap <= profile.range * unit &&
    seen.markGap > unit * 3 &&
    Math.random() < (traitOf(entity) === 'fearless' ? 0.3 : 0.16)
  ) {
    startScoop(entity, world, seen.mark)
    return
  }

  const target = pickTarget(entity, world, profile, nearest)
  const gap = Math.abs(target.x - entity.x)
  const side = entity.x >= target.x ? 1 : -1

  entity.targetId = target.id

  if (gap > profile.range * unit) {
    walkTo(
      entity,
      world,
      'walk',
      target.x + side * (entity.data.reach ?? profile.range * 0.7) * unit,
      gap > (profile.range + 5) * unit,
    )
    return
  }

  // Too close: a kid backs off a few steps first (the fearless one stands their ground).
  if (
    profile.kind === 0 &&
    gap < unit * 4 &&
    traitOf(entity) !== 'fearless' &&
    Math.random() < 0.6
  ) {
    walkTo(entity, world, 'walk', entity.x + side * unit * between(4, 7), true)
    return
  }

  startScoop(entity, world, target)
}

/** Kids at work on a snowman: roll a ball, carry a head back, or dress it. */
function work(entity: EcoEntity, world: EcoWorld, snowman: EcoEntity | null) {
  const unit = world.unit

  entity.data.practice = 0

  if (!snowman) {
    startRoll(entity, world, null, 1)
    return
  }

  entity.data.job = snowman.id

  const stage = snowman.data.stage ?? 4

  if (stage === 3 || (stage >= 4 && !snowman.data.headless)) {
    const side = snowman.x >= entity.x ? -1 : 1

    entity.targetId = snowman.id
    walkTo(entity, world, 'toBuild', snowman.x + side * unit * 1.6)
    return
  }

  if (snowman.data.headless && seen.head && world.byId(snowman.targetId) === seen.head) {
    entity.targetId = seen.head.id
    walkTo(entity, world, 'toHead', seen.head.x, true)
    return
  }

  startRoll(entity, world, snowman, snowman.data.headless ? 3 : stage + 1)
}

// Starts a new ball by the kid's feet, or goes to one that is already rolling about.
function startRoll(entity: EcoEntity, world: EcoWorld, snowman: EcoEntity | null, part: number) {
  const unit = world.unit
  let ball = seen.ball && (seen.ball.data.job ?? 0) === (snowman?.id ?? 0) ? seen.ball : null

  if (ball && (ball.data.part ?? 1) !== part) {
    ball = null
  }

  if (!ball) {
    if (!world.canBreed() || helperCount(world, 'big-snowball') >= 4) {
      idle(entity, world, 1)
      return
    }

    ball = world.spawn('big-snowball', {
      data: { job: snowman?.id ?? 0, part },
      state: 'rest',
      x: keepIn(world, entity.x + entity.facing * unit * 1.6),
    })

    if (!ball) {
      return
    }
  }

  // Roll toward the middle of the park, away from the nearest edge.
  const dir = ball.x < world.width / 2 ? 1 : -1

  entity.targetId = ball.id
  entity.data.dir = dir
  entity.data.part = part
  entity.data.overdo = 0
  walkTo(entity, world, 'toBall', ball.x - dir * (world.widthOf(ball) * 0.5 + unit * 0.7))
}

function hideBehind(entity: EcoEntity, world: EcoWorld, cover: EcoEntity, enemy: EcoEntity) {
  const side = cover.x >= enemy.x ? 1 : -1

  entity.data.cover = cover.id
  entity.data.side = side
  entity.targetId = null
  walkTo(entity, world, 'toHide', cover.x + side * world.widthOf(cover) * 0.18, true)
}

function decide(entity: EcoEntity, world: EcoWorld, profile: Profile) {
  const unit = world.unit
  const data = entity.data
  const team = teamOf(entity)
  const kid = isKid(entity)
  const trait = traitOf(entity)

  // Hat first.
  if (data.bare) {
    if (world.byId(data.hat ?? null)) {
      enter(entity, world, 'toHat', 'bareRun')
      return
    }

    data.bare = 0
  }

  look(entity, world)

  // The snowmen are awake: forget the teams, everybody fights them.
  if (seen.awake) {
    entity.targetId = seen.awake.id

    if (seen.awakeGap > profile.range * unit * 0.8) {
      walkTo(
        entity,
        world,
        'walk',
        seen.awake.x + (entity.x >= seen.awake.x ? 1 : -1) * unit * 7,
        true,
      )
    } else {
      startScoop(entity, world, seen.awake)
    }
    return
  }

  // A toddler has fallen over. Everyone nearby stops; a grown-up goes to stand it back up.
  if (seen.toddler && seen.toddlerGap < unit * 11) {
    const helper = world.byId(seen.toddler.data.helper ?? null)

    if (!helper && seen.toddler.state === 'star' && (!kid || seen.grownUps === 0)) {
      startHelp(entity, world, seen.toddler, 1)
      return
    }

    if (seen.toddlerGap > unit * 7) {
      // Too far off to stop for.
      seen.toddler = null
    }
  }

  if (seen.toddler) {
    faceTo(entity, seen.toddler)
    data.watching = seen.toddler.id
    enter(entity, world, 'watch', 'stand')
    data.think = between(0.5, 0.9)
    return
  }

  data.watching = 0

  // A puppy stuck in a drift, and no grown dog to dig it out.
  if (
    seen.pup &&
    seen.pupGap < unit * 10 &&
    world.count((other) => other.species === 'dog') === 0
  ) {
    startHelp(entity, world, seen.pup, 3)
    return
  }

  // Run out of puff: a kid goes and has a sit on the bench, and nods off.
  if (kid && (data.energy ?? 99) <= 0) {
    if (seen.bench) {
      const seat = freeSeat(seen.bench, world)

      data.bench = seen.bench.id
      data.seat = seat
      entity.targetId = seen.bench.id
      walkTo(entity, world, 'toBench', seatX(seen.bench, world, seat))
      return
    }

    data.energy = between(30, 50)
  }

  const calm = entity.age - (data.lastHit ?? -99) > 4 && seen.enemyGap > unit * 7

  if (!kid) {
    // Somebody's kid asleep on the bench: time to carry them home.
    if (seen.dozer && (seen.enemyGap > unit * 5 || trait === 'softie')) {
      seen.dozer.data.carrier = entity.id
      entity.targetId = seen.dozer.id
      walkTo(entity, world, 'toCarry', seen.dozer.x + (entity.x >= seen.dozer.x ? 1 : -1) * unit)
      return
    }

    // A kid sulking: cocoa fixes most things.
    if (
      seen.sulker &&
      seen.sulkerGap < unit * 24 &&
      Math.random() < (trait === 'kind' || trait === 'softie' ? 0.9 : 0.4)
    ) {
      seen.sulker.data.comforter = entity.id
      data.errand = seen.sulker.id

      if (seen.cart) {
        entity.targetId = seen.cart.id
        walkTo(
          entity,
          world,
          'toCart',
          seen.cart.x + (entity.x >= seen.cart.x ? 1 : -1) * (world.widthOf(seen.cart) * 0.4),
          true,
        )
      } else {
        entity.targetId = seen.sulker.id
        walkTo(
          entity,
          world,
          'toComfort',
          seen.sulker.x + (entity.x >= seen.sulker.x ? 1 : -1) * unit * 1.2,
          true,
        )
      }
      return
    }
  } else {
    // The dressed head is lying in the snow: go and get it.
    if (seen.head && seen.headGap < unit * 18 && (calm || trait === 'builder')) {
      const body = world.byId(seen.head.data.body ?? null)

      data.job = body?.id ?? 0
      entity.targetId = seen.head.id
      walkTo(entity, world, 'toHead', seen.head.x, true)
      return
    }

    // A snowman to work on. The builder can hardly leave one alone.
    const keen = trait === 'builder' ? 0.85 : seen.job && seen.job.age < 12 ? 0.6 : 0.3

    if (
      seen.job &&
      seen.jobGap < unit * 18 &&
      (calm || trait === 'builder') &&
      Math.random() < keen
    ) {
      work(entity, world, seen.job)
      return
    }
  }

  const enemy = seen.enemy

  if (enemy) {
    let home = world.byId(data.fort ? data.fort : null)

    if (home && (home.species !== 'snow-fort' || !fortShelters(home, team))) {
      home = null
    }

    if (!home) {
      data.fort = 0
    }

    // A sneaky kid would much rather lie in wait behind something for a grown-up to wander past.
    if (
      kid &&
      !home &&
      seen.cover &&
      seen.enemyGrown &&
      seen.coverGap < unit * 14 &&
      Math.abs(seen.enemyGrown.x - seen.cover.x) > unit * 5 &&
      calm &&
      Math.random() < (trait === 'sneaky' ? 0.55 : 0.12)
    ) {
      hideBehind(entity, world, seen.cover, seen.enemyGrown)
      return
    }

    // Make for a fort the team holds, or one nobody has claimed yet.
    if (
      !home &&
      (data.noCover ?? 0) <= 0 &&
      seen.fort &&
      seen.fortGap < unit * 22 &&
      Math.random() < 0.7
    ) {
      const fort = seen.fort
      const mates = world.count((other) => other !== entity && other.data.fort === fort.id)

      if (mates < 3) {
        home = fort
        data.fort = fort.id
        data.slot = mates
        data.side = fort.data.side || (fort.x >= enemy.x ? 1 : -1)
        data.waited = 0
      }
    }

    if (home) {
      if (home.data.side) {
        data.side = home.data.side
      }

      const slot = slotX(home, entity, world)

      if (Math.abs(entity.x - slot) > unit * 1.1) {
        walkTo(entity, world, 'toCover', slot, true)
        return
      }

      // Behind the wall: pop up to throw whenever someone is in range.
      if (seen.enemyGap <= profile.range * unit * 1.1) {
        data.waited = 0
        startScoop(entity, world, pickTarget(entity, world, profile, enemy))
        return
      }

      // Quiet spell: patch the wall.
      if (fortStage(home) > 0 || (home.data.wall ?? fortMax) < fortMax - 1) {
        entity.targetId = home.id
        entity.facing = home.x >= entity.x ? 1 : -1
        data.buildFor = between(1.6, 2.6)
        enter(entity, world, 'patch', 'build')
        return
      }

      data.waited = (data.waited ?? 0) + 1

      if (data.waited <= 9) {
        faceTo(entity, enemy)
        enter(entity, world, 'cover', 'duck')
        return
      }

      // Nobody comes near: leave the wall and take the fight to them.
      data.fort = 0
      data.noCover = 14
      data.waited = 0
    }

    if (!kid && seen.ward && seen.wardGap > unit * 1.5 && Math.random() < 0.35) {
      // A grown-up steps in front of a kid who has had about enough.
      const side = enemy.x >= seen.ward.x ? 1 : -1

      entity.targetId = enemy.id
      walkTo(entity, world, 'toShield', seen.ward.x + side * unit * 1.6, true)
      return
    }

    fight(entity, world, profile, enemy)
    return
  }

  // Nobody to fight.
  data.fort = 0
  data.practice = 0

  if (kid) {
    if (!seen.job && seen.snowmen < 4 && Math.random() < (trait === 'builder' ? 0.7 : 0.35)) {
      work(entity, world, null)
      return
    }

    if (seen.dummy && Math.random() < 0.3) {
      // Target practice on a finished snowman (it only splats).
      const side = entity.x >= seen.dummy.x ? 1 : -1

      data.practice = 1
      entity.targetId = seen.dummy.id

      if (seen.dummyGap > profile.range * unit * 0.8 || seen.dummyGap < unit * 5) {
        walkTo(entity, world, 'walk', seen.dummy.x + side * unit * profile.range * 0.55)
      } else {
        startScoop(entity, world, seen.dummy)
      }
      return
    }
  } else {
    if (seen.cart && Math.random() < 0.35) {
      entity.targetId = seen.cart.id
      walkTo(
        entity,
        world,
        'toCart',
        seen.cart.x +
          (entity.x >= seen.cart.x ? 1 : -1) *
            (world.widthOf(seen.cart) * 0.5 + unit * between(0.8, 2.4)),
      )
      return
    }

    if (seen.bench && Math.random() < 0.25) {
      const seat = freeSeat(seen.bench, world)

      data.bench = seen.bench.id
      data.seat = seat
      entity.targetId = seen.bench.id
      walkTo(entity, world, 'toBench', seatX(seen.bench, world, seat))
      return
    }
  }

  // Under a flurry, with nothing better to do: off to the nearest lamp to catch snowflakes.
  if (isSnowedOn(entity) && (data.tongueWait ?? 0) <= 0 && Math.random() < (kid ? 0.7 : 0.25)) {
    const lamp = nearestLamp(world, entity.x)

    data.tongueWait = between(14, 24)

    if (lamp !== null && Math.abs(lamp - entity.x) < unit * 7) {
      walkTo(entity, world, 'toLamp', lamp + between(-1, 1) * unit)
    } else {
      enter(entity, world, 'tongue', 'tongue')
    }
    return
  }

  if (Math.random() < 0.6) {
    entity.targetId = null
    walkTo(entity, world, 'stroll', entity.x + pick([-1, 1]) * unit * between(3, 9))
  } else {
    idle(entity, world, between(0.8, 2))
  }
}

// ------------------------------------------------------------------ a person, frame by frame

function personFx(entity: EcoEntity, dt: number) {
  const data = entity.data
  const dusted = Math.max(0, (data.dusted ?? 0) - dt)
  const warm = Math.max(0, (data.warm ?? 0) - dt)

  data.dusted = dusted
  data.warm = warm

  if ((data.fx ?? 0) > 0) {
    data.fx = (data.fx ?? 0) - dt
    return
  }

  entity.fx = dusted > 0 ? 'dusted' : warm > 0 ? 'warm' : ''
}

// Snowman parts: the ball being carried goes on the stack (or the dressed head goes back on).
function placeOnSnowman(snowman: EcoEntity, world: EcoWorld, part: number, placer: EcoEntity) {
  if (part === 4) {
    snowman.data.headless = 0
    finishSnowman(snowman, world)
    return
  }

  if (snowman.data.headless) {
    // A new plain head on an old body: it still needs a face.
    snowman.data.headless = 0
    snowman.data.stage = 3
    dressSnowman(snowman, world)
    flash(snowman, 'grow', 0.5)
  } else {
    addBall(snowman, world)
  }

  if ((snowman.data.stage ?? 0) === 3) {
    // Will it stay on? Often not.
    world.setState(snowman, 'wobble')
    snowman.data.wobbleFor = 1.1
    snowman.data.falls = Math.random() < (traitOf(placer) === 'builder' ? 0.22 : 0.38) ? 1 : 0
    snowman.data.builder = placer.id
  }
}

function proudOf(snowman: EcoEntity, world: EcoWorld) {
  for (const other of world.within(snowman.x, snowman.y, world.unit * 6, isPerson)) {
    if (teamOf(other) === teamOf(snowman) && !isDown(other) && other.state !== 'reach') {
      faceTo(other, snowman)
      other.data.proudFor = between(1.8, 2.6)
      enter(other, world, 'proud', 'proud')
    }
  }
}

function endTruce(toddler: EcoEntity, world: EcoWorld) {
  // Somebody who was watching cannot resist, and throws at the grown-up who helped.
  const helper = world.byId(toddler.data.helper ?? null)
  const breaker = world.nearest(
    toddler,
    (other) =>
      isKid(other) &&
      other.state === 'watch' &&
      !!helper &&
      teamOf(other) !== teamOf(helper) &&
      Math.random() < 0.6,
    world.unit * 12,
  )

  toddler.data.helper = 0

  if (helper && breaker && Math.random() < 0.45) {
    banner(world, 'Truce broken!', breaker.x, breaker.y - world.heightOf(breaker) * 1.3)
    breaker.data.betray = 1
    breaker.data.watching = 0
    startScoop(breaker, world, helper)
  }
}

function tickPerson(entity: EcoEntity, world: EcoWorld, dt: number, profile: Profile) {
  const unit = world.unit
  const data = entity.data
  const kid = profile.kind === 0

  meltSnowed(entity, dt)
  personFx(entity, dt)
  // A kid a visitor is steering is not ticked; snowballs use this to leave the ducking to them.
  data.ticked = world.time
  expired(entity, 'noCover', dt)
  expired(entity, 'tongueWait', dt)

  if (kid && entity.state !== 'doze' && entity.state !== 'perch' && entity.state !== 'sip') {
    data.energy = (data.energy ?? 100) - dt
  }

  const seated = entity.state === 'perch' || entity.state === 'doze'
  const travelling =
    entity.state === 'carry' || entity.state === 'away' || entity.state === 'return'

  // Knock-back from a hit slides them a little and dies away.
  if (entity.vx !== 0 && !seated) {
    entity.x += entity.vx * dt
    entity.vx *= Math.max(0, 1 - dt * 7)

    if (Math.abs(entity.vx) < unit * 0.3) {
      entity.vx = 0
    }
  }

  if (!seated) {
    if (!travelling) {
      entity.x = keepIn(world, entity.x)
    }

    entity.y = groundLine(entity, world)

    if (entity.state !== 'tumble' && entity.state !== 'reach') {
      entity.lift = Math.max(0, entity.lift - dt * unit * 6)
    }
  }

  switch (entity.state) {
    case 'away':
      // Off-screen, tucking a kid into bed. Then back for more.
      if (entity.t > (data.awayFor ?? 7)) {
        const left = entity.x < world.width / 2

        entity.x = left ? -unit * 1.5 : world.width + unit * 1.5
        setGoal(entity, world, left ? unit * between(3, 6) : world.width - unit * between(3, 6))
        enter(entity, world, 'return', 'walk')
      }
      break
    case 'bring': {
      // Carrying a cocoa over to the kid who is sulking.
      const kidThere = world.byId(data.errand ?? null)

      if (!kidThere || kidThere.state !== 'sulk') {
        data.errand = 0
        data.sipFor = between(3, 5)
        enter(entity, world, 'sip', 'sip')
        break
      }

      setGoal(entity, world, kidThere.x + (entity.x >= kidThere.x ? 1 : -1) * unit * 1.3)

      if (stride(entity, world, dt, profile.speed * 0.9)) {
        faceTo(entity, kidThere)
        enter(entity, world, 'give', 'give')
      }
      break
    }
    case 'buy':
      if (entity.t > 1.2) {
        enter(entity, world, 'bring', 'bring')
      }
      break
    case 'carry': {
      // A sleeping kid, carried home.
      const dir = data.dir === -1 ? -1 : 1

      entity.facing = dir
      entity.x += dir * unit * 2.4 * dt

      if (entity.x < -unit * 1.5 || entity.x > world.width + unit * 1.5) {
        data.awayFor = between(6, 9)
        world.setState(entity, 'away')
      }
      break
    }
    case 'cheer':
      if (entity.t > 0.9) {
        idle(entity, world, 0.2)
      }
      break
    case 'chase': {
      const thief = world.byId(entity.targetId)

      if (!thief || thief.state !== 'keepaway' || entity.t > 8) {
        idle(entity, world, between(0.2, 0.6))
        break
      }

      world.setAsset(entity, poseArt(entity, data.bare ? 'bareRun' : 'run'))
      setGoal(entity, world, thief.x)
      stride(entity, world, dt, profile.speed * 1.3)
      break
    }
    case 'cover':
    case 'idle':
    case 'watch':
      data.think = (data.think ?? 0) - dt

      if (data.think <= 0) {
        data.think = between(0.35, 0.6)
        decide(entity, world, profile)
      }
      break
    case 'daze':
      if (entity.t > 0.9) {
        idle(entity, world, 0.1)
      }
      break
    case 'doze':
      // Fast asleep. Wakes up on its own eventually, if nobody comes.
      if (entity.t > 30) {
        data.energy = between(60, 90)
        leaveBench(entity)
        idle(entity, world, 0.4)
      }
      break
    case 'duck':
      if (entity.t > 0.55) {
        idle(entity, world, 0.1)
      }
      break
    case 'flat':
      // Lies there with a hand on the heart. Then sits up laughing.
      if (entity.t > (data.flatFor ?? 3)) {
        entity.lift = 0
        data.sitFor = between(1.2, 1.8)
        enter(entity, world, 'sit', 'sit')
      }
      break
    case 'give': {
      // Hands over the cocoa; then they drink theirs side by side.
      if (entity.t > 0.8) {
        const kidThere = world.byId(data.errand ?? null)

        if (kidThere && kidThere.state === 'sulk') {
          kidThere.data.sipFor = between(5, 7)
          kidThere.data.sulkFor = 0
          kidThere.data.comforter = 0
          faceTo(kidThere, entity)
          enter(kidThere, world, 'sip', 'sip')
          flash(kidThere, 'cheer', 0.6)
        }

        data.errand = 0
        data.sipFor = between(5, 7)
        enter(entity, world, 'sip', 'sip')
      }
      break
    }
    case 'hatOn':
      if (entity.t > 0.4) {
        idle(entity, world, 0.1)
      }
      break
    case 'hatoff':
      if (entity.t > 0.7) {
        enter(entity, world, 'toHat', 'bareRun')
      }
      break
    case 'haul': {
      // Carrying a ball (or a head) over to the snowman, held up high.
      const snowman = world.byId(data.job ?? null)

      if (!snowman || snowman.species !== 'snowman' || snowman.state === 'awake') {
        dropCarried(entity, world)
        idle(entity, world, 0.3)
        break
      }

      setGoal(entity, world, snowman.x + (entity.x >= snowman.x ? 1 : -1) * unit * 1.2)

      if (stride(entity, world, dt, profile.speed * 0.62)) {
        faceTo(entity, snowman)
        data.tries = 0
        data.waitHelp = 0
        enter(entity, world, 'reach', 'lift')
      }
      break
    }
    case 'helpUp': {
      const target = world.byId(entity.targetId)
      const kind = data.helpKind ?? 1

      if (!target) {
        idle(entity, world, 0.2)
        break
      }

      if (kind === 2 && entity.t > 0.7) {
        // Lifts the head up for the kid who could not reach.
        const asker = world.byId(data.helpFor ?? null)
        const part = asker?.data.carry ?? 3

        if (asker && asker.state === 'reach') {
          asker.data.carry = 0
          placeOnSnowman(target, world, part, entity)
          enter(asker, world, 'cheer', 'cheer')
        }

        target.data.helper = 0
        idle(entity, world, 0.5)
      } else if (kind === 1 && entity.t > 0.5) {
        target.data.helper = entity.id
        world.setState(target, 'held')
        idle(entity, world, 0.9)
        entity.data.think = 1
      } else if (kind === 3 && entity.t > 0.8) {
        target.data.helper = 0
        freePuppy(target, world)
        enter(entity, world, 'cheer', 'cheer')
      }
      break
    }
    case 'hide': {
      // Ducked down behind something, waiting for a grown-up to wander past.
      const cover = world.byId(data.cover ?? null)

      entity.data.zBoost = -unit * 3

      if (!cover || entity.t > 14) {
        data.cover = 0
        idle(entity, world, 0.2)
        break
      }

      data.think = (data.think ?? 0) - dt

      if (data.think > 0) {
        break
      }

      data.think = 0.25

      const mark = world.nearest(
        entity,
        (other) =>
          isPerson(other) &&
          teamOf(other) !== teamOf(entity) &&
          isFair(other) &&
          Math.abs(other.x - entity.x) < unit * 5.5,
        unit * 6,
      )

      if (mark) {
        ambush(entity, world, mark)
      }
      break
    }
    case 'hit':
      if (entity.t > 0.42) {
        if (data.out) {
          data.out = 0
          data.sitFor = between(profile.sit[0], profile.sit[1])
          entity.targetId = null
          enter(entity, world, 'sit', 'sit')
        } else {
          idle(entity, world, 0.12)
        }
      }
      break
    case 'kneel':
      // Crouches down to the sulking kid's level for a word. Works every time.
      if (entity.t > 1.3) {
        const kidThere = world.byId(data.errand ?? null)

        if (kidThere && kidThere.state === 'sulk') {
          kidThere.data.comforter = 0
          enter(kidThere, world, 'cheer', 'cheer')
        }

        data.errand = 0
        idle(entity, world, 0.4)
      }
      break
    case 'patch': {
      const fort = world.byId(entity.targetId)

      if (!fort || fort.species !== 'snow-fort') {
        idle(entity, world, 0.2)
        break
      }

      patchFort(fort, world, dt * 2.6)

      if (entity.t > (data.buildFor ?? 2)) {
        enter(entity, world, 'cover', 'duck')
        data.think = 0.2
      }
      break
    }
    case 'perch':
      if (entity.t > (data.perchFor ?? 6)) {
        leaveBench(entity)
        idle(entity, world, 0.3)
      }
      break
    case 'plant':
      if (entity.t > 1.4) {
        idle(entity, world, 0.2)
      }
      break
    case 'proud':
      if (entity.t > (data.proudFor ?? 2)) {
        if (data.brief) {
          data.brief = 0
          idle(entity, world, 0.2)
        } else {
          enter(entity, world, 'cheer', 'cheer')
        }
      }
      break
    case 'push':
      tickPush(entity, world, dt)
      break
    case 'reach':
      tickReach(entity, world, dt, profile)
      break
    case 'return':
      entity.x += Math.sign((data.goalX ?? entity.x) - entity.x) * unit * profile.speed * 0.8 * dt
      faceTo(entity, { x: data.goalX ?? entity.x })

      if (Math.abs((data.goalX ?? entity.x) - entity.x) < unit * 0.3) {
        idle(entity, world, 0.5)
      }
      break
    case 'scoop':
      if (entity.t >= profile.scoop * (data.quick ?? 1)) {
        enter(entity, world, 'windup', 'windup')
      }
      break
    case 'shake':
      if (entity.t > 0.7) {
        data.hits = 0
        data.dusted = 0

        const wasOut = data.wasOut === 1

        data.wasOut = 0
        look(entity, world)

        if (wasOut && kid && Math.random() < 0.3) {
          sulk(entity, world, between(7, 11))
        } else if (wasOut && seen.cart && Math.random() < (kid ? 0.5 : 0.85)) {
          // Off to the cocoa cart to warm up before going back in.
          entity.targetId = seen.cart.id
          walkTo(
            entity,
            world,
            'toCart',
            seen.cart.x +
              (entity.x >= seen.cart.x ? 1 : -1) *
                (world.widthOf(seen.cart) * 0.5 + unit * between(0.8, 2.4)),
          )
        } else {
          idle(entity, world, 0.2)
        }
      }
      break
    case 'shield':
      if (entity.t > (data.shieldFor ?? 4)) {
        idle(entity, world, 0)
      }
      break
    case 'shiver':
      if (entity.t > 1.2) {
        idle(entity, world, 0.2)
      }
      break
    case 'shock':
      if (entity.t > 0.9) {
        idle(entity, world, 0.1)
      }
      break
    case 'sip':
      if (entity.t > (data.sipFor ?? 3)) {
        data.warm = 24
        sipped(entity, world)
      }
      break
    case 'sit':
      if (entity.t > (data.sitFor ?? 3)) {
        enter(entity, world, 'shake', 'stand')
        puff(world, entity.x, entity.y - world.heightOf(entity) * 0.6, 2.4)
      }
      break
    case 'spin':
      // Spun right round by a hit on the shoulder, then a moment of seeing stars.
      if (Math.floor(entity.t / 0.11) !== Math.floor((entity.t - dt) / 0.11)) {
        entity.facing = entity.facing === 1 ? -1 : 1
      }

      if (entity.t > 0.6) {
        enter(entity, world, 'daze', 'shock')
      }
      break
    case 'stroll':
      if (stride(entity, world, dt, profile.speed * 0.7)) {
        idle(entity, world, between(0.3, 1.2))
      }
      break
    case 'sulk': {
      // Back to everyone, arms folded.
      const near = world.nearest(entity, isPerson, unit * 8)

      if (near) {
        entity.facing = near.x > entity.x ? -1 : 1
      }

      if (entity.t > (data.sulkFor ?? 8) && !world.byId(data.comforter ?? null)) {
        idle(entity, world, 0.3)
      }
      break
    }
    case 'throw':
      if (entity.t > 0.3) {
        const home = world.byId(data.fort ? data.fort : null)
        const wait =
          between(profile.cooldown[0], profile.cooldown[1]) * ((data.warm ?? 0) > 0 ? 0.55 : 1)

        if (data.brag) {
          // Showing off after a good hit.
          data.brag = 0
          enter(entity, world, kid ? 'cheer' : 'proud', kid ? 'cheer' : 'proud')
          data.proudFor = 0.9
          data.brief = 1
        } else if (home && Math.abs(entity.x - slotX(home, entity, world)) < unit) {
          enter(entity, world, 'cover', 'duck')
          data.think = wait
        } else {
          idle(entity, world, wait)
        }
      }
      break
    case 'toBall': {
      const ball = world.byId(entity.targetId)

      if (
        !ball ||
        ball.species !== 'big-snowball' ||
        (ball.state !== 'rest' && ball.state !== 'loose')
      ) {
        idle(entity, world, 0.2)
        break
      }

      const dir = data.dir === -1 ? -1 : 1

      setGoal(entity, world, ball.x - dir * (world.widthOf(ball) * 0.5 + unit * 0.6))

      if (stride(entity, world, dt, profile.speed)) {
        world.setState(ball, 'pushed')
        ball.vx = 0
        ball.targetId = entity.id
        entity.facing = dir
        enter(entity, world, 'push', 'build')
      }
      break
    }
    case 'toBench': {
      const bench = world.byId(entity.targetId)

      if (!bench || bench.species !== 'bench') {
        leaveBench(entity)
        idle(entity, world, 0.2)
        break
      }

      const seat = freeSeat(bench, world, entity)

      if (seat < 0) {
        leaveBench(entity)
        idle(entity, world, 0.2)
        break
      }

      data.seat = seat
      setGoal(entity, world, seatX(bench, world, seat))

      if (stride(entity, world, dt, profile.speed * 0.8)) {
        data.bench = bench.id

        if (kid) {
          sitDown(entity, world, bench, 'doze')
        } else {
          data.perchFor = between(5, 9)
          sitDown(entity, world, bench, 'perch')
        }
      }
      break
    }
    case 'toBuild': {
      const snowman = world.byId(entity.targetId)

      if (!snowman || snowman.species !== 'snowman' || !snowmanNeedsWork(snowman)) {
        idle(entity, world, 0.2)
        break
      }

      if (stride(entity, world, dt, profile.speed)) {
        faceTo(entity, snowman)
        data.buildFor = between(1.4, 2)
        enter(entity, world, 'build', 'build')
      }
      break
    }
    case 'build': {
      // Patting on a face, a carrot nose and two stick arms.
      const snowman = world.byId(entity.targetId)

      if (!snowman || snowman.species !== 'snowman') {
        idle(entity, world, 0.2)
        break
      }

      if (entity.t > (data.buildFor ?? 1.6)) {
        if (snowmanNeedsWork(snowman) && (snowman.data.stage ?? 4) >= 3 && !snowman.data.headless) {
          snowman.data.team = teamOf(entity)
          finishSnowman(snowman, world)
          proudOf(snowman, world)
        } else {
          idle(entity, world, 0.3)
        }
      }
      break
    }
    case 'toCarry': {
      const sleeper = world.byId(entity.targetId)

      if (!sleeper || sleeper.state !== 'doze') {
        idle(entity, world, 0.2)
        break
      }

      setGoal(entity, world, sleeper.x + (entity.x >= sleeper.x ? 1 : -1) * unit * 0.8)

      if (stride(entity, world, dt, profile.speed * 0.8)) {
        const asset = carryArt[lookIndex(entity)]?.[lookIndex(sleeper)]

        if (!asset) {
          sleeper.data.carrier = 0
          idle(entity, world, 0.5)
          break
        }

        // Scooped up without waking; off home.
        world.remove(sleeper)
        world.setState(entity, 'carry')
        world.setAsset(entity, asset)
        data.dir = entity.x < world.width / 2 ? -1 : 1
      }
      break
    }
    case 'toCart': {
      const cart = world.byId(entity.targetId)

      if (!cart) {
        data.errand = 0
        idle(entity, world, 0.2)
        break
      }

      if (stride(entity, world, dt, profile.speed)) {
        faceTo(entity, cart)

        if (data.errand) {
          enter(entity, world, 'buy', 'give')
        } else {
          data.sipFor = kid ? between(2.4, 3.6) : between(5, 8)
          enter(entity, world, 'sip', 'sip')
        }
      }
      break
    }
    case 'toComfort': {
      const kidThere = world.byId(entity.targetId)

      if (!kidThere || kidThere.state !== 'sulk') {
        data.errand = 0
        idle(entity, world, 0.2)
        break
      }

      if (stride(entity, world, dt, profile.speed)) {
        faceTo(entity, kidThere)
        enter(entity, world, 'kneel', 'build')
      }
      break
    }
    case 'toCover': {
      const cover = world.byId(data.fort ? data.fort : null)

      if (!cover || !fortShelters(cover, teamOf(entity))) {
        data.fort = 0
        idle(entity, world, 0)
        break
      }

      if (cover.data.side) {
        data.side = cover.data.side
      }

      setGoal(entity, world, slotX(cover, entity, world))

      if (stride(entity, world, dt, profile.speed * 1.4)) {
        claimFort(cover, entity, world, data.side ?? 1)
        entity.facing = (data.side ?? 1) > 0 ? -1 : 1
        enter(entity, world, 'cover', 'duck')
        data.think = between(0.2, 0.5)
      }
      break
    }
    case 'toHat': {
      // Chasing their own hat across the snow (or into the dog's mouth).
      const hat = world.byId(data.hat ?? null)

      if (!hat) {
        if (entity.t > 6) {
          // Gone for good: a spare one comes out of a pocket.
          data.bare = 0
          enter(entity, world, 'hatOn', 'scoop')
        }
        break
      }

      const carrier = world.byId(hat.data.carrier ?? null)

      setGoal(entity, world, carrier ? carrier.x : hat.x)
      stride(entity, world, dt, profile.speed * 1.2)

      if (!carrier && hat.state === 'rest' && Math.abs(hat.x - entity.x) < unit * 0.7) {
        world.remove(hat)
        data.bare = 0
        data.hat = 0
        enter(entity, world, 'hatOn', 'scoop')
      }
      break
    }
    case 'toHead': {
      const head = world.byId(entity.targetId)

      if (!head || head.species !== 'snow-head' || head.state === 'fly' || head.data.carrier) {
        idle(entity, world, 0.2)
        break
      }

      setGoal(entity, world, head.x)

      if (stride(entity, world, dt, profile.speed * 1.2)) {
        data.job = head.data.body ?? 0
        data.carry = 4
        world.remove(head)
        enter(entity, world, 'haul', 'haul')
      }
      break
    }
    case 'toHelp': {
      const target = world.byId(entity.targetId)
      const kind = data.helpKind ?? 1
      const still =
        !!target &&
        (kind === 1
          ? target.state === 'star'
          : kind === 3
            ? target.state === 'stuck'
            : world.byId(data.helpFor ?? null)?.state === 'reach')

      if (!target || !still) {
        if (target && target.data.helper === entity.id) {
          target.data.helper = 0
        }

        idle(entity, world, 0.2)
        break
      }

      setGoal(
        entity,
        world,
        target.x + (entity.x >= target.x ? 1 : -1) * unit * (kind === 2 ? 1.2 : 0.9),
      )

      if (stride(entity, world, dt, profile.speed * 1.3)) {
        faceTo(entity, target)
        enter(entity, world, 'helpUp', kind === 2 ? 'lift' : 'build')
      }
      break
    }
    case 'toHide': {
      const cover = world.byId(data.cover ?? null)

      if (!cover) {
        idle(entity, world, 0.2)
        break
      }

      if (stride(entity, world, dt, profile.speed * 1.2)) {
        entity.facing = (data.side ?? 1) > 0 ? -1 : 1
        enter(entity, world, 'hide', 'duck')
        entity.data.zBoost = -unit * 3
        data.think = 0.3
      }
      break
    }
    case 'toLamp':
      if (stride(entity, world, dt, profile.speed * 0.8)) {
        enter(entity, world, 'tongue', 'tongue')
      }
      break
    case 'tongue':
      // Head back, tongue out, under the lamp.
      if (entity.t > 2.6) {
        idle(entity, world, 0.3)
      }
      break
    case 'toShield':
      if (stride(entity, world, dt, profile.speed * 1.4)) {
        const enemy = world.byId(entity.targetId)

        if (enemy) {
          faceTo(entity, enemy)
        }

        data.shieldFor = between(3.5, 5)
        enter(entity, world, 'shield', 'stand')
      }
      break
    case 'tumble': {
      const span = 0.8

      entity.lift = Math.sin(Math.min(1, entity.t / span) * Math.PI) * unit * 1.4

      if (entity.t > span) {
        entity.lift = 0
        data.sitFor = between(1.6, 2.6)
        enter(entity, world, 'sit', 'sit')
      }
      break
    }
    case 'walk':
      // Closing in on someone: look again now and then, because the fight moves.
      data.think = (data.think ?? 0) - dt

      if (stride(entity, world, dt, profile.speed * (data.hurry ? 1.55 : 1)) || data.think <= 0) {
        data.think = 0.6

        if (data.practice) {
          const dummy = world.byId(entity.targetId)

          look(entity, world)

          if (seen.enemy || !dummy) {
            idle(entity, world, 0)
          } else if (Math.abs((data.goalX ?? entity.x) - entity.x) < unit * 0.3) {
            startScoop(entity, world, dummy)
          }
        } else {
          decide(entity, world, profile)
        }
      }
      break
    case 'windup': {
      const target = world.byId(entity.targetId)

      if (target) {
        faceTo(entity, target)
      }

      if (entity.t >= profile.windup * (data.ambushing ? 0.5 : 1)) {
        data.ambushing = 0
        enter(entity, world, 'throw', 'throw')
        throwSnowball(entity, world, profile)
      }
      break
    }
    default:
      idle(entity, world, 0.2)
      break
  }
}

// Pushing a snowball along the ground: it picks up snow and grows as it goes.
const partSize = [0, 0.66, 0.48, 0.37] as const

function tickPush(entity: EcoEntity, world: EcoWorld, dt: number) {
  const unit = world.unit
  const data = entity.data
  const ball = world.byId(entity.targetId)
  const dir = data.dir === -1 ? -1 : 1
  const part = data.part ?? 1

  if (!ball || ball.species !== 'big-snowball' || ball.state !== 'pushed') {
    idle(entity, world, 0.3)
    return
  }

  entity.facing = dir
  entity.x += dir * unit * 2.2 * dt
  ball.scale += dt * 0.055
  ball.x = entity.x + dir * (world.widthOf(ball) * 0.5 + unit * 0.6)

  const want = partSize[part] ?? 0.6

  // Ran out of park: walk round to the other side of the ball and push it back.
  if (ball.x <= margin(world) * 1.6 || ball.x >= world.width - margin(world) * 1.6) {
    data.dir = -dir
    world.setState(ball, 'rest')
    ball.targetId = null
    walkTo(entity, world, 'toBall', ball.x + dir * (world.widthOf(ball) * 0.5 + unit * 0.6))
    return
  }

  // Getting a bit carried away with the bottom ball.
  if (part === 1 && data.overdo) {
    if (ball.scale >= 1.3) {
      data.overdo = 0
      world.setState(ball, 'runaway')
      ball.targetId = null
      ball.vx = dir * unit * 10
      banner(world, 'It got away!', ball.x, ball.y - world.heightOf(ball) * 1.4)
      enter(entity, world, 'shock', 'shock')
    }
    return
  }

  if (ball.scale < want) {
    return
  }

  if (part === 1) {
    if (Math.random() < (traitOf(entity) === 'showoff' ? 0.2 : 0.08)) {
      // "Bigger!"
      data.overdo = 1
      return
    }

    world.remove(ball)

    if (!world.canBreed() || helperCount(world, 'snowman') >= 6) {
      idle(entity, world, 0.4)
      return
    }

    const snowman = world.spawn('snowman', {
      data: { stage: 1, team: teamOf(entity) },
      x: keepIn(world, ball.x),
    })

    if (snowman) {
      data.job = snowman.id
      entity.targetId = snowman.id
      data.buildFor = 0.8
      enter(entity, world, 'build', 'build')
    }
    return
  }

  // Big enough: pick it up and carry it over.
  const snowman = world.byId(ball.data.job ?? null)

  if (!snowman || snowman.species !== 'snowman') {
    world.setState(ball, 'rest')
    ball.targetId = null
    ball.data.job = 0
    idle(entity, world, 0.3)
    return
  }

  world.remove(ball)
  data.job = snowman.id
  data.carry = part
  enter(entity, world, 'haul', 'haul')
}

function dropCarried(entity: EcoEntity, world: EcoWorld) {
  const carry = entity.data.carry ?? 0

  entity.data.carry = 0

  if (carry && world.canBreed()) {
    world.spawn(carry === 4 ? 'snow-head' : 'big-snowball', {
      data: { body: 0, job: 0, part: Math.min(3, carry) },
      state: 'rest',
      x: keepIn(world, entity.x + entity.facing * world.unit),
    })
  }
}

function tickReach(entity: EcoEntity, world: EcoWorld, dt: number, profile: Profile) {
  const unit = world.unit
  const data = entity.data
  const snowman = world.byId(data.job ?? null)
  const part = data.carry ?? 2

  if (!snowman || snowman.species !== 'snowman' || snowman.state === 'awake') {
    entity.lift = 0
    dropCarried(entity, world)
    idle(entity, world, 0.2)
    return
  }

  faceTo(entity, snowman)

  // Somebody else got there first: put it down.
  const wanted = snowman.data.headless ? part >= 3 : (snowman.data.stage ?? 4) === part - 1

  if (!wanted) {
    entity.lift = 0
    dropCarried(entity, world)
    idle(entity, world, 0.3)
    return
  }

  // The body goes on easily, and grown-ups can reach anything.
  if (part === 2 || profile.kind === 1) {
    if (entity.t > 0.6) {
      data.carry = 0
      placeOnSnowman(snowman, world, part, entity)
      idle(entity, world, 0.4)
    }
    return
  }

  // The head: on tiptoe, then jumping, and still not quite tall enough.
  if (data.waitHelp !== 1) {
    entity.lift = Math.abs(Math.sin(entity.t * 5.4)) * unit * 0.6
  } else {
    entity.lift = Math.max(0, entity.lift - dt * unit * 4)
  }

  if (entity.t > 0.5 && !data.waitHelp) {
    data.waitHelp = 2

    const helper = world.nearest(
      entity,
      (other) =>
        other.species === 'grown-up' &&
        (other.state === 'idle' ||
          other.state === 'stroll' ||
          other.state === 'sip' ||
          other.state === 'perch' ||
          other.state === 'watch'),
      unit * 20,
    )

    if (helper) {
      // A grown-up sees the struggle and comes over.
      leaveBench(helper)
      helper.data.helpFor = entity.id
      startHelp(helper, world, snowman, 2)
      data.waitHelp = 1
    }
  }

  if (data.waitHelp === 1) {
    // Waiting for the grown-up; give up if they never come.
    if (entity.t > 7) {
      data.waitHelp = 2
    }
    return
  }

  if (entity.t > 1.9) {
    entity.lift = 0

    if (Math.random() < (traitOf(entity) === 'builder' ? 0.65 : 0.5)) {
      // One last jump, and it lands on top.
      data.carry = 0
      placeOnSnowman(snowman, world, part, entity)
      enter(entity, world, 'cheer', 'cheer')
    } else {
      // It bounces off the top and rolls away.
      data.carry = 0
      dropBall(snowman, world, 3)
      snowman.data.stage = Math.min(snowman.data.stage ?? 2, 2)
      dressSnowman(snowman, world)
      enter(entity, world, 'shock', 'shock')
    }
  }
}

function sipped(entity: EcoEntity, world: EcoWorld) {
  const unit = world.unit

  // Truce at the cocoa cart... until somebody finishes first.
  const rival = world.nearest(
    entity,
    (other) => isPerson(other) && other.state === 'sip' && teamOf(other) !== teamOf(entity),
    unit * 6,
  )
  const trait = traitOf(entity)

  if (rival && Math.random() < (trait === 'sneaky' || trait === 'showoff' ? 0.6 : 0.3)) {
    banner(world, 'Truce broken!', entity.x, entity.y - world.heightOf(entity) * 1.3)
    entity.data.betray = 1
    entity.data.quick = 0.5
    startScoop(entity, world, rival)
    return
  }

  idle(entity, world, 0.2)
}

function ambush(entity: EcoEntity, world: EcoWorld, mark: EcoEntity) {
  const unit = world.unit

  banner(world, 'Ambush!', entity.x, entity.y - world.heightOf(entity) * 1.4)
  mark.data.ambushed = 1

  // Everyone else lying in wait nearby jumps up too.
  for (const other of world.entities) {
    if (
      isPerson(other) &&
      other.state === 'hide' &&
      teamOf(other) === teamOf(entity) &&
      Math.abs(other.x - entity.x) < unit * 10
    ) {
      other.data.cover = 0
      other.data.ambushing = 1
      other.targetId = mark.id
      faceTo(other, mark)
      other.lift = unit * 0.5
      enter(other, world, 'windup', 'windup')
    }
  }
}

// ------------------------------------------------------------------ steering a kid

// Holds a pose for a moment while a visitor is steering (the engine resets it otherwise).
function hold(entity: EcoEntity, world: EcoWorld, state: string, seconds: number, name: PoseName) {
  entity.data.controlActionUntil = world.time + seconds
  enter(entity, world, state, name)
}

// The species tick is skipped while a visitor steers a kid, so the engine's pose hook carries
// the few things that still have to happen to them: the stagger, sitting out, getting up.
function steeredPose(entity: EcoEntity, world: EcoWorld, moving: boolean) {
  const data = entity.data

  data.bare = 0
  leaveBench(entity)

  if (entity.state === 'hit') {
    if (entity.t < 0.42) {
      return { asset: poseArt(entity, 'hit'), state: 'hit' }
    }

    if (data.out) {
      data.out = 0
      data.sitFor = 3
      data.pinX = entity.x

      return { asset: poseArt(entity, 'sit'), state: 'sit' }
    }
  }

  if (entity.state === 'tumble') {
    if (entity.t < 0.8) {
      entity.lift = Math.sin((entity.t / 0.8) * Math.PI) * world.unit * 1.4

      return { asset: poseArt(entity, 'sit'), state: 'tumble' }
    }

    entity.lift = 0
    data.sitFor = 1.6
    data.pinX = entity.x

    return { asset: poseArt(entity, 'sit'), state: 'sit' }
  }

  if (entity.state === 'sit') {
    if (entity.t < (data.sitFor ?? 3)) {
      // Sitting it out: no scooting about on your bottom.
      entity.x = data.pinX ?? entity.x

      return { asset: poseArt(entity, 'sit'), state: 'sit' }
    }

    data.hits = 0
    data.dusted = 0
  }

  if (entity.controlCast?.key === 'q') {
    return { asset: poseArt(entity, 'windup'), state: 'windup' }
  }

  if (entity.controlCast?.key === 'w') {
    return { asset: poseArt(entity, 'duck'), state: 'duck' }
  }

  return moving
    ? { asset: poseArt(entity, 'run'), state: 'walk' }
    : { asset: poseArt(entity, 'stand'), state: 'idle' }
}

const kidControls: EcoControls = {
  abilities: [
    {
      active: 0.1,
      archetype: 'Throw',
      cooldown: 0.5,
      description: 'Scoop up a snowball and throw it the way you are facing.',
      icon: 'frost',
      key: 'q',
      name: 'Snowball',
      recovery: 0.22,
      run(entity, world) {
        if (isDown(entity) || entity.state === 'hit') {
          return
        }

        // A little help with the aim: the nearest rival (or snowman) in front, if one is in range.
        let target: EcoEntity | null = null
        let nearest = kidProfile.range * world.unit

        for (const other of world.entities) {
          if (other.dying) {
            continue
          }

          const rival = isPerson(other) && teamOf(other) !== teamOf(entity) && isFair(other)
          const snowman = other.species === 'snowman' && (other.data.stage ?? 4) >= 4

          if (!rival && !snowman) {
            continue
          }

          const ahead = (other.x - entity.x) * entity.facing

          if (ahead > world.unit && ahead < nearest) {
            nearest = ahead
            target = other
          }
        }

        entity.targetId = target?.id ?? null
        entity.data.practice = 0
        hold(entity, world, 'throw', 0.3, 'throw')
        throwSnowball(entity, world, kidProfile)
      },
      windup: 0.24,
    },
    {
      active: 0.55,
      archetype: 'Dodge',
      cooldown: 0.4,
      description: 'Duck, and let a snowball sail over your head.',
      icon: 'guard',
      key: 'w',
      name: 'Duck',
      recovery: 0.1,
      run(entity, world) {
        if (isDown(entity) || entity.state === 'hit') {
          return
        }

        hold(entity, world, 'duck', 0.62, 'duck')
      },
      windup: 0.04,
    },
  ],
  idleState: 'idle',
  move: 'ground',
  moveState: 'walk',
  pose: steeredPose,
  speed: 5.6,
}

// A grown-up only walks about when a visitor steers one.
const grownUpPlay: EcoPlay = {
  look: (entity, world, moving) => ({
    asset: poseArt(entity, moving ? 'walk' : 'stand'),
    state: moving ? 'walk' : 'idle',
  }),
  // Off home with a sleeping kid, or not back yet.
  ready: (entity) => entity.state !== 'away' && entity.state !== 'carry',
  release: (entity, world) => idle(entity, world, 1),
  speed: 4.2,
  take(entity, world) {
    leaveBench(entity)
    dropCarried(entity, world)
    entity.targetId = null
    entity.data.zBoost = 0
  },
}

function initPerson(entity: EcoEntity, world: EcoWorld, profile: Profile) {
  const data = entity.data

  // A newcomer joins the smaller team.
  if (data.team !== 1 && data.team !== 2) {
    const red = world.count((other) => isPerson(other) && teamOf(other) === 1)
    const blue = world.count((other) => isPerson(other) && teamOf(other) === 2)

    data.team = red === blue ? (Math.random() < 0.5 ? 1 : 2) : red < blue ? 1 : 2
  }

  data.look = data.look === 1 || data.look === 2 ? data.look : Math.random() < 0.5 ? 1 : 2
  data.reach = profile.range * between(0.55, 0.82)
  data.think = between(0.25, 0.6)
  data.lastHit = -99
  data.energy = between(80, 140)
  data.tongueWait = between(4, 10)
  entity.facing = entity.x < world.width / 2 ? 1 : -1
  enter(entity, world, 'idle', 'stand')
}

const person = (
  id: 'grown-up' | 'kid',
  profile: Profile,
  extra: Pick<EcoSpecies, 'controls' | 'play' | 'size' | 'strongVs' | 'tags' | 'weakTo'>,
): EcoSpecies => ({
  anchor: 'bottom',
  asset: ecoAsset(`park-${id}`),
  idle: 'none',
  init: (entity, world) => initPerson(entity, world, profile),
  layer: 'front',
  rest(entity, world) {
    entity.lift = 0
    leaveBench(entity)
    idle(entity, world, 1)
  },
  state: 'idle',
  tick: (entity, world, dt) => tickPerson(entity, world, dt, profile),
  ...extra,
})

// ------------------------------------------------------------------ toddler

// Waddles after whatever looks interesting, falls over stiff as a starfish every few steps and
// cannot get up again. Nobody throws anywhere near a toddler.
function toddlerGoal(entity: EcoEntity, world: EcoWorld) {
  const unit = world.unit
  const friend =
    world.nearest(
      entity,
      (other) =>
        other.species === 'puppy' &&
        other.state !== 'carried' &&
        entity.age > (entity.data.hugAfter ?? 0),
      unit * 30,
    ) ?? world.nearest(entity, (other) => other.species === 'snowman' || isPerson(other), unit * 30)

  entity.targetId = friend?.id ?? null
  entity.data.goalX = keepIn(
    world,
    friend ? friend.x + between(-1.5, 1.5) * unit : entity.x + pick([-1, 1]) * unit * between(3, 7),
  )
}

function topple(toddler: EcoEntity, world: EcoWorld) {
  toddler.data.helper = 0
  world.setState(toddler, 'star')
  world.setAsset(toddler, art.toddlerStar)
  puff(world, toddler.x, toddler.y - world.unit * 0.4, 1.8)
}

const toddler: EcoSpecies = {
  anchor: 'bottom',
  asset: art.toddler,
  idle: 'none',
  init(entity, world) {
    entity.data.tripIn = between(5, 9)
    entity.data.think = between(0.4, 1)
    toddlerGoal(entity, world)
  },
  layer: 'front',
  play: {
    look: (entity, world, moving) => ({
      asset: moving ? art.toddlerWalk : art.toddler,
      state: moving ? 'waddle' : 'stand',
    }),
    release(entity, world) {
      entity.data.helper = 0
      entity.data.think = between(0.6, 1.4)
      entity.data.tripIn = between(5, 9)
      world.setState(entity, 'stand')
    },
    speed: 2.8,
  },
  rest(entity, world) {
    world.setState(entity, 'sit')
    world.setAsset(entity, art.toddlerSit)
  },
  size: [2.5, 2.7],
  state: 'waddle',
  tags: ['child', 'person', 'walker'],
  tick(entity, world, dt) {
    const unit = world.unit
    const data = entity.data

    meltSnowed(entity, dt)
    fadeFx(entity, dt)
    entity.x = keepIn(world, entity.x)
    entity.y = groundLine(entity, world)
    entity.lift = Math.max(0, entity.lift - dt * unit * 5)

    switch (entity.state) {
      case 'held':
        // Up she comes, stiff as a plank, and is set back on her feet.
        world.setAsset(entity, art.toddlerHeld)
        entity.lift = Math.sin(Math.min(1, entity.t / 0.7) * Math.PI) * unit * 0.8

        if (entity.t > 0.7) {
          entity.lift = 0
          endTruce(entity, world)
          data.tripIn = between(6, 11)
          world.setState(entity, 'stand')
          world.setAsset(entity, art.toddler)
          flash(entity, 'cheer', 0.6)
        }
        break
      case 'hug': {
        // Has caught the puppy. Both go over.
        if (entity.t > 0.5) {
          world.setState(entity, 'sit')
          world.setAsset(entity, art.toddlerSit)
        }
        break
      }
      case 'sit':
        if (entity.t > 2.4) {
          world.setState(entity, 'stand')
          world.setAsset(entity, art.toddler)
        }
        break
      case 'star':
        world.setAsset(entity, art.toddlerStar)

        // Nobody came: rolls over and gets up the hard way.
        if (entity.t > 9 && !world.byId(data.helper ?? null)) {
          world.setState(entity, 'sit')
          world.setAsset(entity, art.toddlerSit)
        }
        break
      case 'stand':
        world.setAsset(entity, art.toddler)

        if (expired(entity, 'think', dt)) {
          data.think = between(0.8, 2)
          toddlerGoal(entity, world)

          // Joins in the snowball fight, after a fashion.
          const fight = world.nearest(
            entity,
            (other) => isPerson(other) && other.state === 'throw',
            unit * 10,
          )

          if (fight && Math.random() < 0.35) {
            world.setState(entity, 'throw')
            world.setAsset(entity, art.toddlerThrow)
          } else {
            world.setState(entity, 'waddle')
          }
        }
        break
      case 'throw':
        // The ball goes straight up and comes down behind; the toddler goes over backwards.
        if (entity.t > 0.7) {
          puff(world, entity.x - entity.facing * unit * 1.2, world.groundY - unit * 0.3, 1.6)
          topple(entity, world)
        }
        break
      default: {
        // Waddling.
        world.setAsset(entity, art.toddlerWalk)

        const friend = world.byId(entity.targetId)

        if (friend && friend.species === 'puppy') {
          data.goalX = keepIn(world, friend.x - (friend.x >= entity.x ? 1 : -1) * unit * 0.6)
        }

        if (stride(entity, world, dt, 1.5)) {
          if (
            friend &&
            friend.species === 'puppy' &&
            gapX(friend, entity) < unit * 1.4 &&
            entity.age > (data.hugAfter ?? 0)
          ) {
            data.hugAfter = entity.age + between(14, 22)
            hugPuppy(friend, entity, world)
            world.setState(entity, 'hug')
            break
          }

          data.think = between(0.6, 1.4)
          world.setState(entity, 'stand')
        }

        if (expired(entity, 'tripIn', dt)) {
          topple(entity, world)
        }
      }
    }
  },
}

// ------------------------------------------------------------------ breeds

const breedOf = (entity: EcoEntity) => breedNames[entity.data.breed ?? 0] ?? ''

// The same pose, drawn in this dog's or puppy's own breed.
const inBreed = (entity: EcoEntity, asset: string) => {
  const breed = breedOf(entity)

  return breed ? asset.replace(/park-(dog|puppy)/, `park-$1${breed}`) : asset
}

// Whichever breed the park has fewest of, so that a handful of dogs is a mix of them.
function rarestBreed(world: EcoWorld, species: string) {
  const counts = dogBreeds.map((_, breed) =>
    world.count((other) => other.species === species && (other.data.breed ?? 0) === breed),
  )
  const fewest = Math.min(...counts)
  const choices = counts.flatMap((count, breed) => (count === fewest ? [breed] : []))

  return choices[Math.floor(Math.random() * choices.length)] ?? 0
}

// A new puppy takes after a dog that has no puppy of its own breed yet.
function puppyBreed(world: EcoWorld) {
  const waiting = dogBreeds.flatMap((_, breed) =>
    world.count((other) => other.species === 'dog' && (other.data.breed ?? 0) === breed) > 0 &&
    world.count((other) => other.species === 'puppy' && (other.data.breed ?? 0) === breed) === 0
      ? [breed]
      : [],
  )

  return waiting[Math.floor(Math.random() * waiting.length)] ?? rarestBreed(world, 'puppy')
}

// ------------------------------------------------------------------ puppy

function pupPose(pup: EcoEntity, world: EcoWorld, asset: string) {
  world.setAsset(pup, inBreed(pup, asset))
}

// Follows the grown dog everywhere, copies it badly, sinks in the deep snow, and takes on
// snowballs much bigger than itself.
function freePuppy(pup: EcoEntity, world: EcoWorld) {
  pup.data.helper = 0
  pup.data.sinkIn = between(7, 13)
  pup.lift = world.unit * 0.9
  world.setState(pup, 'bound')
  pupPose(pup, world, art.puppyRun)
  puff(world, pup.x, pup.y - world.unit * 0.4, 2)
}

function hugPuppy(pup: EcoEntity, toddlerThere: EcoEntity, world: EcoWorld) {
  if (pup.state === 'stuck' || pup.state === 'carried') {
    return
  }

  faceTo(pup, toddlerThere)
  pup.data.flopFor = between(1.6, 2.4)
  world.setState(pup, 'flop')
  pupPose(pup, world, art.puppyFlop)
  flash(toddlerThere, 'cheer', 0.6)
}

const puppy: EcoSpecies = {
  anchor: 'bottom',
  asset: art.puppy,
  idle: 'none',
  init(entity, world) {
    entity.data.breed ??= puppyBreed(world)
    pupPose(entity, world, art.puppy)
    entity.data.sinkIn = between(5, 9)
    entity.data.think = between(0.3, 0.8)
    entity.data.energy = between(50, 80)
  },
  layer: 'front',
  play: {
    look: (entity, world, moving) => ({
      asset: inBreed(entity, moving ? art.puppyRun : art.puppySit),
      state: moving ? 'bound' : 'sit',
    }),
    release(entity, world) {
      entity.targetId = null
      entity.data.think = between(0.5, 1.2)
      world.setState(entity, 'sit')
      pupPose(entity, world, art.puppySit)
    },
    speed: 5,
    take(entity) {
      // Out of the drift, off the bench, or down from the grown dog's mouth.
      entity.data.bench = 0
      entity.data.carrier = 0
      entity.data.helper = 0
      entity.data.zBoost = 0
    },
  },
  rest(entity, world) {
    world.setState(entity, 'sleep')
    pupPose(entity, world, art.puppySleep)
  },
  size: [2.2, 2.4],
  state: 'sit',
  tags: ['mammal', 'walker'],
  weakTo: ['hedge'],
  tick(entity, world, dt) {
    const unit = world.unit
    const data = entity.data

    meltSnowed(entity, dt)
    fadeFx(entity, dt)

    if (entity.state === 'carried') {
      // Dangling from the grown dog's mouth, out of sight inside the dog's picture.
      const carrier = world.byId(data.carrier ?? null)

      if (!carrier || carrier.state !== 'carryPup') {
        data.carrier = 0
        world.setState(entity, 'sit')
        pupPose(entity, world, art.puppySit)
      } else {
        entity.x = carrier.x + carrier.facing * unit * 1.6
      }
      return
    }

    if (entity.state !== 'nap') {
      entity.x = keepIn(world, entity.x)
      entity.y = groundLine(entity, world)
      entity.lift = Math.max(0, entity.lift - dt * unit * 5)
    }

    data.energy = (data.energy ?? 60) - dt

    switch (entity.state) {
      case 'bound': {
        pupPose(entity, world, art.puppyRun)

        if (stride(entity, world, dt, data.hurry ? 6.4 : 4.2)) {
          data.think = between(0.3, 1)
          world.setState(entity, 'sit')
          pupPose(entity, world, art.puppySit)
          break
        }

        // Every so often it bounds straight into a drift and vanishes up to the ears.
        if (expired(entity, 'sinkIn', dt)) {
          data.sinkIn = between(9, 16)
          world.setState(entity, 'stuck')
          pupPose(entity, world, art.puppyStuck)
          puff(world, entity.x, entity.y - unit * 0.5, 2.2)
        }
        break
      }
      case 'flop':
        if (entity.t > (data.flopFor ?? 2)) {
          data.think = 0.5
          world.setState(entity, 'sit')
          pupPose(entity, world, art.puppySit)
        }
        break
      case 'nap': {
        // Curled up on a bench next to a sleeping kid.
        const bench = world.byId(data.bench ?? null)

        if (!bench || entity.t > 20) {
          data.bench = 0
          data.energy = between(50, 80)
          entity.y = groundLine(entity, world)
          entity.lift = 0
          world.setState(entity, 'sit')
          pupPose(entity, world, art.puppySit)
        }
        break
      }
      case 'push': {
        // Shoving a snowball (or a snowman's head) far too big for it.
        const ball = world.byId(entity.targetId)

        if (!ball || entity.t > 3.2) {
          data.flopFor = between(1.2, 2)
          world.setState(entity, 'flop')
          pupPose(entity, world, art.puppyFlop)
          puff(world, entity.x + entity.facing * unit, entity.y - unit * 0.6, 1.4)
          break
        }

        const dir = entity.facing

        entity.x += dir * unit * 0.7 * dt

        if (ball.state !== 'pushed') {
          ball.x = entity.x + dir * (world.widthOf(ball) * 0.5 + unit * 0.7)
        }
        break
      }
      case 'sleep':
        if (entity.t > 10) {
          data.energy = between(50, 80)
          world.setState(entity, 'sit')
          pupPose(entity, world, art.puppySit)
        }
        break
      case 'stuck':
        // Only the ears and a wagging tail showing. It waits to be dug out.
        if (entity.t > 14 && !world.byId(data.helper ?? null)) {
          freePuppy(entity, world)
        }
        break
      default: {
        // Sitting, head on one side, deciding what to do next.
        if (!expired(entity, 'think', dt)) {
          break
        }

        data.think = between(0.5, 1.2)

        // Tired: off to sleep, on the bench beside a sleeping kid if there is one.
        if ((data.energy ?? 0) <= 0) {
          const dozer = world.nearest(entity, (other) => other.state === 'doze', unit * 20)
          const bench = dozer ? world.byId(dozer.data.bench ?? null) : null

          if (dozer && bench) {
            const seat = freeSeat(bench, world)

            if (seat >= 0) {
              data.bench = bench.id
              data.seat = seat
              entity.x = seatX(bench, world, seat)
              entity.y = bench.y
              entity.lift = benchSeat(bench, world)
              entity.data.zBoost = unit * 0.5
              world.setState(entity, 'nap')
              pupPose(entity, world, art.puppySleep)
              break
            }
          }

          world.setState(entity, 'sleep')
          pupPose(entity, world, art.puppySleep)
          break
        }

        // Something to shove about.
        const ball = world.nearest(
          entity,
          (other) =>
            (other.species === 'big-snowball' && other.state !== 'runaway' && other.scale > 0.4) ||
            (other.species === 'snow-head' && other.state === 'rest'),
          unit * 10,
        )

        if (ball && Math.random() < 0.3) {
          faceTo(entity, ball)
          entity.x = ball.x - entity.facing * (world.widthOf(ball) * 0.5 + unit * 0.7)
          entity.targetId = ball.id
          world.setState(entity, 'push')
          pupPose(entity, world, art.puppyPush)
          break
        }

        // Otherwise: wherever the grown dog is, or wherever the people are.
        const mum =
          world.nearest(entity, (other) => other.species === 'dog', unit * 40) ??
          world.nearest(entity, isPerson, unit * 30)

        data.hurry = mum && gapX(mum, entity) > unit * 6 ? 1 : 0
        setGoal(
          entity,
          world,
          mum ? mum.x - mum.facing * unit * between(1.6, 2.6) : entity.x + pick([-1, 1]) * unit * 4,
        )

        if (Math.abs((data.goalX ?? entity.x) - entity.x) > unit * 0.8) {
          world.setState(entity, 'bound')
          pupPose(entity, world, art.puppyRun)
        } else {
          pupPose(entity, world, art.puppySit)
        }
      }
    }
  },
}

// ------------------------------------------------------------------ dog

// All appetite: fetches snowballs out of the air, begs at the cart, steals mittens, hats and
// carrot noses, and digs its puppy out of the drifts.
const Loot = { carrot: 2, hat: 4, mitten: 1, stick: 3 } as const

function dogRun(entity: EcoEntity, world: EcoWorld, state: string, asset = art.dogRun) {
  world.setState(entity, state)
  world.setAsset(entity, inBreed(entity, asset))
}

function dogTrot(entity: EcoEntity, world: EcoWorld) {
  // Mostly it hangs about wherever the people are, which is where the snowballs fly.
  const someone = Math.random() < 0.7 ? world.nearest(entity, isPerson, world.unit * 30) : null

  setGoal(
    entity,
    world,
    someone
      ? someone.x + between(-7, 7) * world.unit
      : between(world.width * 0.08, world.width * 0.92),
  )
  entity.targetId = null
  dogRun(entity, world, 'trot', art.dog)
}

// Gives back (or drops, or swallows) whatever it ran off with.
function dropLoot(entity: EcoEntity, world: EcoWorld, caught: boolean) {
  const data = entity.data
  const loot = data.loot ?? 0
  const from = world.byId(data.lootFrom ?? null)

  data.loot = 0
  data.lootFrom = 0

  if (loot === Loot.hat && from) {
    from.data.carrier = 0
    from.x = entity.x + entity.facing * world.unit
    from.y = world.groundY
    world.setState(from, 'rest')
  } else if ((loot === Loot.carrot || loot === Loot.stick) && from && from.species === 'snowman') {
    from.data.stolen = 0

    if (caught) {
      // Snatched back and stuck on again.
      if (loot === Loot.carrot) {
        from.data.nose = 1
      } else {
        from.data.arm = 1
      }

      dressSnowman(from, world)
      flash(from, 'grow', 0.5)
    }
  }

  return loot
}

function dogDecide(entity: EcoEntity, world: EcoWorld) {
  const unit = world.unit
  const data = entity.data
  let ball: EcoEntity | null = null
  let cart: EcoEntity | null = null
  let hat: EcoEntity | null = null
  let hedge: EcoEntity | null = null
  let pup: EcoEntity | null = null
  let snowPile: EcoEntity | null = null
  let snowman: EcoEntity | null = null
  let victim: EcoEntity | null = null
  let victimGap = unit * 16

  for (const other of world.entities) {
    if (other.dying || other.removed) {
      continue
    }

    const gap = Math.abs(other.x - entity.x)

    switch (other.species) {
      case 'cocoa-cart':
        cart = other
        break
      case 'grown-up':
      case 'kid':
        if (
          gap < victimGap &&
          (other.state === 'sit' ||
            other.state === 'sip' ||
            other.state === 'build' ||
            other.state === 'idle')
        ) {
          victim = other
          victimGap = gap
        }
        break
      case 'hat':
        if (other.state === 'rest' && gap < unit * 14) {
          hat = other
        }
        break
      case 'hedge':
        if (other.state === 'eyes' && gap < unit * 12) {
          hedge = other
        }
        break
      case 'puppy':
        if (other.state === 'stuck' && !other.data.helper) {
          pup = other
        }
        break
      case 'snow-pile':
        if (gap < unit * 14) {
          snowPile = other
        }
        break
      case 'snowball':
        if (other.age < 0.5 && !other.data.chased && gap < unit * 15) {
          ball = other
        }
        break
      case 'snowman':
        if (
          isDone(other) &&
          other.data.nose &&
          other.data.arm &&
          !other.data.odd &&
          other.state === 'done' &&
          gap < unit * 18
        ) {
          snowman = other
        }
        break
      default:
        break
    }
  }

  // The puppy first, always.
  if (pup) {
    pup.data.helper = entity.id
    entity.targetId = pup.id
    dogRun(entity, world, 'toPup')
    return
  }

  if (hedge && (data.barked ?? 0) <= 0) {
    data.barked = 14
    faceTo(entity, hedge)
    setGoal(entity, world, hedge.x + (entity.x >= hedge.x ? 1 : -1) * world.widthOf(hedge) * 0.75)
    entity.targetId = hedge.id
    dogRun(entity, world, 'toBark')
    return
  }

  if (ball && Math.random() < 0.6) {
    ball.data.chased = 1
    entity.targetId = ball.id
    dogRun(entity, world, 'fetch')
    return
  }

  if (hat && Math.random() < 0.7) {
    entity.targetId = hat.id
    dogRun(entity, world, 'toHat')
    return
  }

  if ((data.mischief ?? 0) <= 0) {
    if (snowman && Math.random() < 0.45) {
      // That carrot looks delicious.
      entity.targetId = snowman.id
      dogRun(entity, world, 'toSnowman')
      return
    }

    if (victim && Math.random() < 0.3) {
      entity.targetId = victim.id
      dogRun(entity, world, 'sneak')
      return
    }
  }

  if (cart && (data.cartWait ?? 0) <= 0 && Math.random() < 0.3) {
    const side = entity.x >= cart.x ? 1 : -1

    data.cartWait = between(24, 40)
    entity.targetId = cart.id
    setGoal(entity, world, cart.x + side * (world.widthOf(cart) * 0.5 + unit * between(1.6, 2.6)))
    dogRun(entity, world, 'toCart')
    return
  }

  if ((data.digWait ?? 0) <= 0 && (snowPile ? Math.random() < 0.5 : Math.random() < 0.12)) {
    data.digWait = between(12, 22)
    setGoal(
      entity,
      world,
      snowPile ? snowPile.x + pick([-1, 1]) * unit * 1.4 : entity.x + pick([-1, 1]) * unit * 3,
    )
    entity.targetId = snowPile?.id ?? null
    dogRun(entity, world, 'toDig')
    return
  }

  if (entity.state === 'idle' && Math.random() < 0.5) {
    dogTrot(entity, world)
  }
}

function startKeepaway(
  entity: EcoEntity,
  world: EcoWorld,
  owners: readonly EcoEntity[],
  asset: string,
) {
  const data = entity.data

  for (const owner of owners) {
    owner.targetId = entity.id
    owner.data.fort = 0
    leaveBench(owner)
    enter(owner, world, 'chase', owner.data.bare ? 'bareRun' : 'run')
  }

  data.keepFor = between(4.5, 6.5)
  data.dir = owners[0] ? (entity.x >= owners[0].x ? 1 : -1) : entity.facing
  data.dartUntil = 0
  entity.targetId = owners[0]?.id ?? null
  dogRun(entity, world, 'keepaway', asset)
}

const dog: EcoSpecies = {
  anchor: 'bottom',
  asset: art.dog,
  idle: 'none',
  init(entity, world) {
    entity.data.breed ??= rarestBreed(world, 'dog')
    world.setAsset(entity, inBreed(entity, art.dog))
    entity.data.think = between(0.3, 0.8)
    entity.data.mischief = between(6, 12)
    entity.data.cartWait = between(4, 10)
    entity.data.digWait = between(5, 12)
    setGoal(entity, world, between(world.width * 0.1, world.width * 0.9))
  },
  layer: 'front',
  play: {
    look: (entity, world, moving) => ({
      asset: inBreed(entity, moving ? art.dog : art.dogSit),
      state: moving ? 'trot' : 'sit',
    }),
    release(entity, world) {
      entity.targetId = null
      entity.data.sitFor = 1.2
      dogRun(entity, world, 'sit', art.dogSit)
    },
    speed: 5.4,
    take(entity, world) {
      dropLoot(entity, world, false)
      entity.data.zBoost = 0
    },
  },
  rest(entity, world) {
    dogRun(entity, world, 'sit', art.dogSit)
    entity.data.sitFor = 3
  },
  size: [4, 4.4],
  state: 'trot',
  strongVs: ['snowman'],
  tags: ['mammal', 'walker'],
  tick(entity, world, dt) {
    const unit = world.unit
    const data = entity.data

    meltSnowed(entity, dt)
    fadeFx(entity, dt)
    data.mischief = (data.mischief ?? 0) - dt
    data.cartWait = (data.cartWait ?? 0) - dt
    data.digWait = (data.digWait ?? 0) - dt
    data.barked = (data.barked ?? 0) - dt
    entity.x = keepIn(world, entity.x)
    entity.y = groundLine(entity, world)

    if (entity.state !== 'jump') {
      entity.lift = Math.max(0, entity.lift - dt * unit * 6)
    }

    // Snow on the coat gets shaken off as soon as the flurry has passed.
    if (isSnowedOn(entity)) {
      data.wet = 1
    } else if (data.wet && (entity.state === 'trot' || entity.state === 'idle')) {
      data.wet = 0
      dogRun(entity, world, 'shake', art.dogShake)
      puff(world, entity.x, entity.y - unit * 1.4, 2.6)
      return
    }

    // It will not go near the seventh snowman.
    if (entity.state === 'trot' || entity.state === 'idle') {
      const odd = world.nearest(
        entity,
        (other) => other.species === 'snowman' && !!other.data.odd,
        unit * 4,
      )

      if (odd) {
        entity.facing = odd.x > entity.x ? -1 : 1
        setGoal(entity, world, entity.x + entity.facing * unit * 6)
        dogRun(entity, world, 'whine', art.dogSit)
        return
      }
    }

    switch (entity.state) {
      case 'bark':
        if (entity.t > 2.2) {
          dogTrot(entity, world)
        }
        break
      case 'beg':
        if (entity.t > (data.begFor ?? 4)) {
          data.flopFor = between(5, 8)
          dogRun(entity, world, 'flop', art.dogFlop)
        }
        break
      case 'carryPup': {
        // Puppy in its mouth, off to firmer snow.
        if (stride(entity, world, dt, 3.2) || entity.t > 4) {
          const pup = world.byId(entity.targetId)

          if (pup) {
            pup.data.carrier = 0
            pup.x = entity.x + entity.facing * unit * 1.6
            freePuppy(pup, world)
          }

          data.sitFor = between(1.5, 2.5)
          dogRun(entity, world, 'sit', art.dogSit)
        }
        break
      }
      case 'chew':
        // Swallowed the carrot. Not sorry.
        if (entity.t > 2.6) {
          dogTrot(entity, world)
        }
        break
      case 'dig':
        data.spray = (data.spray ?? 0) - dt

        if (data.spray <= 0) {
          data.spray = 0.45
          puff(world, entity.x - entity.facing * unit * 1.3, entity.y - unit * 0.7, 1.7)
        }

        if (entity.t > (data.digFor ?? 2.6)) {
          const dug = world.byId(entity.targetId)

          if (dug && dug.species === 'snow-pile') {
            dug.data.life = Math.min(dug.data.life ?? 0, 2.5)
          } else if (Math.random() < 0.5) {
            pile(world, entity.x + entity.facing * unit * 1.6, 2.8)
          }

          dogRun(entity, world, 'shake', art.dogShake)
          puff(world, entity.x, entity.y - unit * 1.4, 2.6)
        }
        break
      case 'digPup':
        if (entity.t > 0.8) {
          const pup = world.byId(entity.targetId)

          if (!pup || pup.state !== 'stuck') {
            dogTrot(entity, world)
            break
          }

          // Scruff of the neck, and away.
          pup.data.carrier = entity.id
          pup.data.helper = 0
          world.setState(pup, 'carried')
          setGoal(entity, world, entity.x + entity.facing * unit * between(4, 7))
          dogRun(entity, world, 'carryPup', ecoAsset(`park-dog-carry${breedOf(pup)}`))
        }
        break
      case 'fetch': {
        const ball = world.byId(entity.targetId)

        if (!ball) {
          dogTrot(entity, world)
          break
        }

        // Run for where it will come down.
        const pull = unit * gravity
        const drop = Math.max(0, world.groundY - ball.y)
        const seconds = (-ball.vy + Math.sqrt(ball.vy * ball.vy + 2 * pull * drop)) / pull

        setGoal(entity, world, ball.x + ball.vx * seconds)
        stride(entity, world, dt, 13)

        if (
          Math.abs(ball.x - entity.x) < unit * 2.2 &&
          ball.y > world.groundY - unit * 4.4 &&
          ball.vy > 0
        ) {
          entity.facing = ball.vx >= 0 ? -1 : 1
          data.caught = 0
          dogRun(entity, world, 'jump', art.dogJump)
        }
        break
      }
      case 'flop':
        if (entity.t > (data.flopFor ?? 6)) {
          dogTrot(entity, world)
        }
        break
      case 'idle':
      case 'trot':
        if (entity.state === 'trot' && stride(entity, world, dt, 3.4)) {
          dogRun(entity, world, 'idle', art.dog)
          data.think = between(0.6, 1.6)
        }

        data.think = (data.think ?? 0) - dt

        if (data.think <= 0) {
          data.think = between(0.3, 0.5)
          dogDecide(entity, world)
        }
        break
      case 'jump': {
        const span = 0.5
        const ball = world.byId(entity.targetId)

        entity.lift = Math.sin(Math.min(1, entity.t / span) * Math.PI) * unit * 1.6

        // The snap: a good dog catches most of them.
        if (!data.caught && ball && entity.t > 0.1 && Math.abs(ball.x - entity.x) < unit * 1.7) {
          data.caught = 1

          if (ball.species === 'snowball' && Math.random() < 0.78) {
            data.caught = 2
            puff(world, ball.x, ball.y, 1.8)
            world.remove(ball)
          }
        }

        if (entity.t > span) {
          entity.lift = 0

          if (data.caught === 2) {
            dogRun(entity, world, 'shake', art.dogShake)
            puff(world, entity.x, entity.y - unit * 1.4, 2.2)
          } else {
            dogTrot(entity, world)
          }
        }
        break
      }
      case 'keepaway': {
        const chaser = world.byId(entity.targetId)
        const gap = chaser ? Math.abs(chaser.x - entity.x) : 0

        if (!chaser || chaser.state !== 'chase' || entity.t > (data.keepFor ?? 5) || gap < unit) {
          const caught = !!chaser && gap < unit
          const loot = dropLoot(entity, world, caught)

          for (const other of world.entities) {
            if (other.state === 'chase' && other.targetId === entity.id) {
              if (caught && other === chaser) {
                enter(other, world, 'cheer', 'cheer')
              } else {
                idle(other, world, 0.3)
              }
            }
          }

          data.mischief = between(14, 24)
          entity.targetId = null

          if (loot === Loot.carrot && !caught) {
            dogRun(entity, world, 'chew', art.dogFlop)
          } else {
            data.sitFor = between(1, 2)
            dogRun(entity, world, 'sit', art.dogSit)
          }
          break
        }

        if ((data.dartUntil ?? 0) < entity.age) {
          data.dir = entity.x >= chaser.x ? 1 : -1

          // Cornered at the edge of the park: dart back past them.
          if (
            (data.dir > 0 && entity.x > world.width - unit * 4) ||
            (data.dir < 0 && entity.x < unit * 4)
          ) {
            data.dir = -data.dir
            data.dartUntil = entity.age + 1.6
          }
        }

        entity.facing = data.dir === -1 ? -1 : 1
        entity.x += entity.facing * unit * 7.6 * dt

        const hat = data.loot === Loot.hat ? world.byId(data.lootFrom ?? null) : null

        if (hat) {
          hat.x = entity.x
        }
        break
      }
      case 'shake':
        if (entity.t > 0.9) {
          dogTrot(entity, world)
        }
        break
      case 'sit':
        if (entity.t > (data.sitFor ?? 2)) {
          dogTrot(entity, world)
        }
        break
      case 'sneak': {
        const victim = world.byId(entity.targetId)

        if (!victim || !isPerson(victim) || entity.t > 5) {
          dogTrot(entity, world)
          break
        }

        setGoal(entity, world, victim.x)
        stride(entity, world, dt, 9)

        if (Math.abs(victim.x - entity.x) < unit * 1.3) {
          if (
            isDown(victim) ||
            victim.state === 'hit' ||
            victim.state === 'chase' ||
            victim.state === 'perch'
          ) {
            dogTrot(entity, world)
            break
          }

          // Got a mitten. The owner gives chase.
          data.loot = Loot.mitten
          data.lootFrom = 0
          startKeepaway(entity, world, [victim], art.dogMitten[teamOf(victim) === 2 ? 1 : 0]!)
        }
        break
      }
      case 'toBark': {
        const hedge = world.byId(entity.targetId)

        if (!hedge) {
          dogTrot(entity, world)
          break
        }

        if (stride(entity, world, dt, 7)) {
          faceTo(entity, hedge)
          dogRun(entity, world, 'bark', art.dogBark)
        }
        break
      }
      case 'toCart':
        if (!world.byId(entity.targetId)) {
          dogTrot(entity, world)
          break
        }

        if (stride(entity, world, dt, 6)) {
          const cart = world.byId(entity.targetId)

          entity.facing = cart && cart.x < entity.x ? -1 : 1
          data.begFor = between(3, 5)
          dogRun(entity, world, 'beg', art.dogSit)
        }
        break
      case 'toDig':
        if (stride(entity, world, dt, 6)) {
          const target = world.byId(entity.targetId)

          if (target) {
            faceTo(entity, target)
          }

          data.digFor = between(2.2, 3.2)
          data.spray = 0.2
          dogRun(entity, world, 'dig', art.dogDig)
        }
        break
      case 'toHat': {
        const hat = world.byId(entity.targetId)

        if (!hat || hat.state !== 'rest') {
          dogTrot(entity, world)
          break
        }

        setGoal(entity, world, hat.x)

        if (stride(entity, world, dt, 9)) {
          const owner = world.byId(hat.data.owner ?? null)

          hat.data.carrier = entity.id
          world.setState(hat, 'carried')
          data.loot = Loot.hat
          data.lootFrom = hat.id
          startKeepaway(
            entity,
            world,
            owner && isPerson(owner) && owner.state === 'toHat' ? [owner] : [],
            art.dogHat[(hat.data.team ?? 1) === 2 ? 1 : 0]!,
          )
        }
        break
      }
      case 'toPup': {
        const pup = world.byId(entity.targetId)

        if (!pup || pup.state !== 'stuck') {
          if (pup && pup.data.helper === entity.id) {
            pup.data.helper = 0
          }

          dogTrot(entity, world)
          break
        }

        setGoal(entity, world, pup.x - (pup.x >= entity.x ? 1 : -1) * unit * 1.4)

        if (stride(entity, world, dt, 10)) {
          faceTo(entity, pup)
          dogRun(entity, world, 'digPup', art.dogDig)
        }
        break
      }
      case 'toSnowman': {
        const snowman = world.byId(entity.targetId)

        if (!snowman || !isDone(snowman) || !snowman.data.nose || !snowman.data.arm) {
          dogTrot(entity, world)
          break
        }

        setGoal(entity, world, snowman.x - (snowman.x >= entity.x ? 1 : -1) * unit * 1.2)

        if (stride(entity, world, dt, 8)) {
          // A leap, a snap, and the snowman's face (or arm) is gone.
          const carrot = Math.random() < 0.6
          const owners = world
            .within(snowman.x, snowman.y, unit * 16, (other) => isKid(other) && isFair(other))
            .filter((other) => teamOf(snowman) === 0 || teamOf(other) === teamOf(snowman))
            .slice(0, 2)

          faceTo(entity, snowman)
          entity.lift = unit * 0.8

          if (carrot) {
            snowman.data.nose = 0
          } else {
            snowman.data.arm = 0
          }

          snowman.data.stolen = 1
          dressSnowman(snowman, world)
          flash(snowman, 'wobble', 0.5)
          data.loot = carrot ? Loot.carrot : Loot.stick
          data.lootFrom = snowman.id
          startKeepaway(entity, world, owners, carrot ? art.dogCarrot : art.dogStick)
        }
        break
      }
      case 'whine':
        // Backs away from the seventh snowman, tail down.
        stride(entity, world, dt, 4)

        if (entity.t > 1.6) {
          dogTrot(entity, world)
        }
        break
      default:
        dogTrot(entity, world)
        break
    }
  },
}

// ------------------------------------------------------------------ hedge

// Kids hide behind it. Something else lives in it: eyes in the dark when nobody is close, a
// long pale arm for anything that rolls too near, and it eats snowballs. Feed it three and it
// throws one back.
function hedgeLook(hedge: EcoEntity, world: EcoWorld, state: string, asset: string) {
  world.setState(hedge, state)
  world.setAsset(hedge, asset)
}

function hedgeSwallow(hedge: EcoEntity, world: EcoWorld, ball: EcoEntity) {
  hedge.data.fed = (hedge.data.fed ?? 0) + 1
  hedge.data.feeder = ball.data.owner ?? 0
  hedgeLook(hedge, world, 'rustle', art.hedgeRustle)
}

const hedge: EcoSpecies = {
  anchor: 'bottom',
  asset: art.hedge,
  idle: 'none',
  init(entity, world) {
    entity.facing = 1
    entity.data.depth = world.unit * 0.1
    entity.y = groundLine(entity, world)
    entity.x = clamp(entity.x, world.unit * 4, world.width - world.unit * 4)
    entity.data.eyesIn = between(6, 12)
    entity.data.birdBack = 0
  },
  layer: 'front',
  rest(entity, world) {
    hedgeLook(entity, world, 'still', art.hedge)
  },
  size: [6.4, 6.8],
  state: 'still',
  strongVs: ['cardinal', 'puppy'],
  tags: ['building', 'snow', 'target'],
  tick(entity, world, dt) {
    const unit = world.unit
    const data = entity.data
    const half = world.widthOf(entity) * 0.5

    meltSnowed(entity, dt)
    fadeFx(entity, dt)
    entity.y = groundLine(entity, world)

    // The cardinal comes back, eventually. It never learns.
    if (
      expired(entity, 'birdBack', dt) &&
      helperCount(world, 'cardinal') === 0 &&
      world.canBreed()
    ) {
      delete data.birdBack
      world.spawn('cardinal', { x: Math.random() < 0.5 ? unit : world.width - unit })
    }

    switch (entity.state) {
      case 'arm': {
        // The arm has something. Back into the hedge it goes.
        if (entity.t > 0.8) {
          const thing = world.byId(entity.targetId)

          if (thing) {
            if (thing.species === 'hat') {
              // Hats come back out later, a bit chewed.
              data.spitHat = thing.data.team ?? 1
              data.spitOwner = thing.data.owner ?? 0
              data.spitIn = between(3, 5)
            }

            world.remove(thing)
          }

          entity.targetId = null
          hedgeLook(entity, world, 'still', art.hedge)
        }
        break
      }
      case 'eyes':
        // Gone the moment anyone comes close.
        if (entity.t > 2.8 || world.nearest(entity, isPerson, half + unit * 2)) {
          data.eyesIn = between(10, 22)
          hedgeLook(entity, world, 'still', art.hedge)
        }
        break
      case 'gulp':
        if (entity.t > 1.4) {
          hedgeLook(entity, world, 'still', art.hedge)
        }
        break
      case 'rustle':
        if (entity.t < 0.6) {
          break
        }

        // Fed three snowballs, it throws back the biggest one anyone has ever seen.
        if ((data.fed ?? 0) >= 3) {
          const target =
            world.byId(data.feeder ?? null) ??
            world.nearest(entity, (other) => isPerson(other) && !isDown(other), unit * 30)

          data.fed = 0

          if (target && isPerson(target) && world.canBreed()) {
            const fromY = entity.y - world.heightOf(entity) * 0.7
            const seconds = clamp(Math.abs(target.x - entity.x) / (unit * 12), 0.6, 1.4)
            const launch = ballistic(
              entity.x,
              fromY,
              target.x,
              target.y - world.heightOf(target) * 0.5,
              seconds,
              unit * gravity,
            )
            const ball = world.spawn('snowball', {
              data: { giant: 1, lane: target.data.depth ?? 0, owner: entity.id, power: 2, team: 3 },
              size: 2.2,
              vx: launch.vx,
              vy: launch.vy,
              x: entity.x,
              y: fromY,
            })

            if (ball) {
              ball.targetId = target.id
            }

            world.shake(0.5)
          }
        }

        hedgeLook(entity, world, 'still', art.hedge)
        break
      default: {
        if (expired(entity, 'spitIn', dt) && world.canBreed()) {
          // Out comes the hat it took.
          const hat = world.spawn('hat', {
            data: { owner: data.spitOwner ?? 0, team: data.spitHat ?? 1 },
            state: 'fly',
            vx: pick([-1, 1]) * unit * 5,
            vy: -unit * 9,
            x: entity.x,
            y: entity.y - world.heightOf(entity) * 0.6,
          })
          const owner = world.byId(data.spitOwner ?? null)

          if (hat && owner) {
            owner.data.hat = hat.id
          }

          delete data.spitIn
          hedgeLook(entity, world, 'rustle', art.hedgeRustle)
          break
        }

        data.watch = (data.watch ?? 0) - dt

        if (data.watch > 0) {
          break
        }

        data.watch = 0.3

        // Anything small that rolls or lands right by it gets taken.
        for (const other of world.entities) {
          if (other.dying || other.removed || Math.abs(other.x - entity.x) > half + unit * 0.6) {
            continue
          }

          const loose =
            (other.species === 'hat' && other.state === 'rest') ||
            (other.species === 'snow-head' && other.state === 'rest') ||
            (other.species === 'big-snowball' && other.state === 'loose' && other.scale < 0.45)

          if (loose && Math.random() < 0.5) {
            entity.targetId = other.id
            entity.facing = other.x >= entity.x ? 1 : -1
            hedgeLook(entity, world, 'arm', art.hedgeArm)
            return
          }

          if (other.species === 'cardinal' && other.state === 'hop' && Math.random() < 0.3) {
            // Snap. A puff of red feathers, and a very still hedge.
            world.remove(other)
            hedgeLook(entity, world, 'gulp', art.hedgeGulp)
            data.birdBack = between(35, 55)

            for (let index = 0; index < 3 && world.canBreed(); index += 1) {
              world.spawn('feather', {
                vx: between(-1, 1) * unit,
                x: entity.x + between(-1, 1) * unit,
                y: entity.y - world.heightOf(entity) * between(0.9, 1.3),
              })
            }
            return
          }
        }

        if (expired(entity, 'eyesIn', dt)) {
          if (world.nearest(entity, isPerson, half + unit * 3)) {
            data.eyesIn = between(3, 6)
          } else {
            hedgeLook(entity, world, 'eyes', art.hedgeEyes)
          }
        }
      }
    }
  },
}

// ------------------------------------------------------------------ bench

const bench: EcoSpecies = {
  anchor: 'bottom',
  asset: art.bench,
  idle: 'none',
  init(entity, world) {
    entity.facing = 1
    entity.data.depth = 0
    entity.y = groundLine(entity, world)
    entity.x = clamp(entity.x, world.unit * 4, world.width - world.unit * 4)
  },
  layer: 'front',
  rest(entity, world) {
    world.setState(entity, 'still')
  },
  size: [5.6, 5.9],
  state: 'still',
  tags: ['building'],
  tick(entity, world, dt) {
    fadeFx(entity, dt)
    entity.y = groundLine(entity, world)
  },
}

// ------------------------------------------------------------------ snowman

const snowman: EcoSpecies = {
  anchor: 'bottom',
  asset: ecoAsset('park-snowman'),
  idle: 'none',
  init(entity, world) {
    const data = entity.data

    // With kids about it arrives as a first ball for them to build on; otherwise finished.
    data.stage =
      data.stage === 1 || data.stage === 2 || data.stage === 3 || data.stage === 4
        ? data.stage
        : world.count((other) => other.species === 'kid') > 0
          ? 1
          : 4
    data.team = data.team === 1 || data.team === 2 ? data.team : 0
    data.nose = 1
    data.arm = 1
    data.headHits = 3
    data.progress = 0
    data.creepIn = between(8, 16)
    entity.x = clamp(entity.x, world.unit * 3, world.width - world.unit * 3)

    if (data.stage === 4) {
      data.counted = 1
    }

    if (data.rise) {
      entity.scale = 0.1
    }

    dressSnowman(entity, world)
  },
  layer: 'front',
  play: {
    // No legs: it shuffles along in little hops, finished or not.
    hop: { height: 0.3, rate: 2.8 },
    look(entity, world) {
      dressSnowman(entity, world)

      return { asset: entity.asset, state: entity.state }
    },
    release: dressSnowman,
    speed: 2.8,
    take(entity) {
      entity.data.awakeFor = 0
      entity.data.wrongFor = 0
    },
  },
  rest(entity, world) {
    entity.data.awakeFor = 0
    entity.data.wrongFor = 0
    entity.scale = Math.max(entity.scale, 1)
    dressSnowman(entity, world)
  },
  size: [3.3, 3.6],
  state: 'done',
  tags: ['snow', 'snowman', 'target'],
  tick(entity, world, dt) {
    const unit = world.unit
    const data = entity.data

    meltSnowed(entity, dt)
    fadeFx(entity, dt)
    entity.y = groundLine(entity, world)

    if (data.rise && entity.scale < 1) {
      // Pushing up out of the snow.
      entity.scale = Math.min(1, entity.scale + dt * 1.4)
    }

    // Fresh snow builds it up a little without anyone's help.
    if (isSnowedOn(entity) && (data.stage ?? 4) < 3) {
      data.progress = (data.progress ?? 0) + dt * 0.08

      if ((data.progress ?? 0) >= 1) {
        data.progress = 0
        addBall(entity, world)
      }
    }

    if (entity.state === 'wobble') {
      if (expired(entity, 'wobbleFor', dt)) {
        const builder = world.byId(data.builder ?? null)

        if (data.falls) {
          // And off it comes again.
          data.falls = 0
          dropBall(entity, world, 3)

          if (builder && isPerson(builder) && !isDown(builder)) {
            enter(builder, world, 'shock', 'shock')
          }
        } else {
          world.setState(entity, 'stacked')
        }
      }
      return
    }

    if (entity.state === 'awake') {
      tickAwake(entity, world, dt)
      return
    }

    if (data.headless) {
      // The body shuffles about after its head, and puts it back on by itself if it gets there.
      const head = world.byId(entity.targetId)

      if (head && head.species === 'snow-head' && head.state === 'rest' && !head.data.carrier) {
        const gap = head.x - entity.x

        if (Math.abs(gap) < unit * 1.1) {
          world.remove(head)
          finishSnowman(entity, world)
        } else if (Math.abs(gap) < unit * 9) {
          entity.x += Math.sign(gap) * unit * 0.45 * dt
          entity.lift = Math.abs(Math.sin(entity.age * 4)) * unit * 0.25
        }
      }
      return
    }

    entity.lift = 0

    if (!isDone(entity)) {
      return
    }

    tickUncanny(entity, world, dt)
  },
  weakTo: ['kid', 'dog'],
}

// When nobody is close, it is not quite right: the face changes, and it is a step nearer to
// whoever it was watching. The seventh one is like that all the time, and turns to follow you.
function tickUncanny(entity: EcoEntity, world: EcoWorld, dt: number) {
  const unit = world.unit
  const data = entity.data

  data.look = (data.look ?? 0) - dt

  if (data.look > 0) {
    return
  }

  data.look = 0.5

  const near = world.nearest(entity, isPerson, unit * 5)
  const watched = world.nearest(entity, isPerson, unit * 30)
  const quiet = quietFor(world)

  if (data.odd) {
    if (watched) {
      faceTo(entity, watched)
    }

    data.wrongFor = near ? 0 : 1
  } else if ((data.wrongFor ?? 0) > 0) {
    data.wrongFor = near ? 0 : (data.wrongFor ?? 0) - 0.5
  } else if (quiet > 45) {
    // Nobody has touched anything for a long while: they all turn to look at you.
    data.wrongFor = 1.2
  } else if (expired(entity, 'creepIn', 0.5) && !near) {
    data.creepIn = between(12, 24)
    data.wrongFor = 1.6

    if (watched) {
      entity.x = clamp(
        entity.x + Math.sign(watched.x - entity.x) * unit * 0.7,
        unit * 3,
        world.width - unit * 3,
      )
    }
  }

  const wrong = (data.wrongFor ?? 0) > 0

  if (wrong !== (entity.asset === snowmanPart(teamOf(entity), 'wrong'))) {
    dressSnowman(entity, world)
  }
}

// Seconds since the visitor last spawned anything (or since the scene began).
function quietFor(world: EcoWorld) {
  let youngest = world.time

  for (const other of world.entities) {
    if (other.user && other.age < youngest) {
      youngest = other.age
    }
  }

  return youngest
}

function tickAwake(entity: EcoEntity, world: EcoWorld, dt: number) {
  const data = entity.data

  if (expired(entity, 'awakeFor', dt)) {
    data.awakeFor = 0
    dressSnowman(entity, world)

    // The last one goes back to sleep: everybody cheers, both teams together.
    if (!world.entities.some((other) => other.state === 'awake' && other !== entity)) {
      for (const other of world.entities) {
        if (isPerson(other) && !isDown(other) && other.state !== 'perch') {
          enter(other, world, 'cheer', 'cheer')
        }
      }

      banner(world, 'Snow day!', world.width / 2, world.groundY - world.unit * 9)
    }
    return
  }

  if (expired(entity, 'throwIn', dt)) {
    data.throwIn = between(1.2, 2.2)

    const target = world.nearest(
      entity,
      (other) => isPerson(other) && !isDown(other),
      world.unit * 24,
    )

    if (target) {
      snowmanThrow(entity, world, target)
    }
  }
}

// ------------------------------------------------------------------ fort and cart

const snowFort: EcoSpecies = {
  anchor: 'bottom',
  asset: ecoAsset('park-snow-fort'),
  idle: 'none',
  init(entity, world) {
    entity.facing = 1
    entity.data.team = entity.data.team === 1 || entity.data.team === 2 ? entity.data.team : 0
    entity.data.side = 0
    entity.data.wall = fortMax
    entity.data.depth = world.unit * 0.12
    entity.y = groundLine(entity, world)
    entity.x = clamp(entity.x, world.unit * 5, world.width - world.unit * 5)
    entity.data.watch = between(0.2, 0.5)
    dressFort(entity, world)
  },
  layer: 'front',
  rest(entity, world) {
    dressFort(entity, world)
  },
  size: [6, 6.4],
  state: 'whole',
  strongVs: ['kid'],
  tags: ['building', 'snow', 'target'],
  tick(entity, world, dt) {
    const data = entity.data

    meltSnowed(entity, dt)
    fadeFx(entity, dt)
    entity.vx = 0
    entity.y = groundLine(entity, world)

    // A flurry patches the wall. A ruin nobody holds slumps into a heap of snow in the end.
    if (isSnowedOn(entity)) {
      patchFort(entity, world, dt * 0.5)
    } else if (entity.state === 'crumbled' && teamOf(entity) === 0 && entity.t > 30) {
      pile(world, entity.x, 4.6)
      puff(world, entity.x, entity.y - world.unit, 3.4)
      world.kill(entity)
      return
    }

    if (teamOf(entity) !== 0) {
      // Abandoned by its team for long enough: up for grabs again.
      if (
        !world.nearest(
          entity,
          (other) => isPerson(other) && teamOf(other) === teamOf(entity),
          world.widthOf(entity) * 2,
        )
      ) {
        data.lonely = (data.lonely ?? 0) + dt

        if ((data.lonely ?? 0) > 25) {
          data.lonely = 0
          data.team = 0
          data.side = 0
          dressFort(entity, world)
        }
      } else {
        data.lonely = 0
      }
      return
    }

    // Unclaimed: it belongs to the first team to reach it.
    data.watch = (data.watch ?? 0) - dt

    if (data.watch > 0) {
      return
    }

    data.watch = 0.4

    const first = world.nearest(entity, isPerson, world.widthOf(entity) * 0.5 + world.unit * 2.2)

    if (first) {
      claimFort(entity, first, world, first.x >= entity.x ? 1 : -1)
    }
  },
  weakTo: ['grown-up'],
}

const cocoaCart: EcoSpecies = {
  anchor: 'bottom',
  asset: ecoAsset('park-cocoa-cart'),
  idle: 'none',
  init(entity, world) {
    entity.facing = 1
    entity.data.depth = 0
    entity.x = clamp(entity.x, world.unit * 5, world.width - world.unit * 5)
    entity.y = groundLine(entity, world)
  },
  layer: 'front',
  rest(entity, world) {
    world.setState(entity, 'open')
  },
  size: [6.2, 6.6],
  state: 'open',
  tags: ['building'],
  tick(entity, world, dt) {
    fadeFx(entity, dt)
    entity.y = groundLine(entity, world)
  },
}

// ------------------------------------------------------------------ snowballs

function strike(ball: EcoEntity, other: EcoEntity, world: EcoWorld) {
  const unit = world.unit
  const gap = Math.abs(other.x - ball.x)
  const team = ball.data.team ?? 0
  const owner = world.byId(ball.data.owner ?? null)

  switch (other.species) {
    case 'grown-up':
    case 'kid': {
      if (teamOf(other) === team && !ball.data.betray) {
        return false
      }

      // Off limits: down, hiding, or under a truce (unless this is the one breaking it).
      if (isDown(other) || (!isFair(other) && !(ball.data.betray && ball.targetId === other.id))) {
        if (other.state !== 'doze') {
          return false
        }
      }

      if (gap > unit * (ball.data.giant ? 1.6 : isKid(other) ? 0.75 : 0.9)) {
        return false
      }

      // A duck works: a snowball thrown at where the head was sails over.
      if (other.state === 'duck' && !ball.data.low) {
        return false
      }

      const tall = world.heightOf(other) * (isLow(other) ? 0.45 : 0.82)
      const top = other.y - other.lift - tall

      if (ball.y < top || ball.y > other.y - other.lift + unit * 0.3) {
        return false
      }

      const high = ball.y < top + tall * 0.3

      if (ball.data.giant) {
        // The hedge's return gift: straight over, face first.
        hitPerson(other, world, null, 0.5, ball.x, false)
        enter(other, world, 'plant', 'plant')
        return true
      }

      hitPerson(other, world, owner, ball.data.power ?? 1, ball.x, high)

      if (
        owner &&
        isPerson(owner) &&
        (traitOf(owner) === 'showoff' || traitOf(owner) === 'champ' || Math.random() < 0.3)
      ) {
        owner.data.brag = 1
      }

      return true
    }
    case 'hedge':
      // It just eats them.
      if (gap > world.widthOf(other) * 0.42 || ball.y < other.y - world.heightOf(other) * 0.8) {
        return false
      }

      if (owner?.species === 'hedge') {
        return false
      }

      hedgeSwallow(other, world, ball)
      return true
    case 'puppy':
    case 'toddler':
      // Nobody aims at the little ones; a near miss just knocks the toddler over.
      if (gap > unit * 0.9 || ball.y < other.y - world.heightOf(other) * 0.9) {
        return false
      }

      if (other.species === 'toddler' && other.state !== 'star' && other.state !== 'held') {
        topple(other, world)
      } else if (other.species === 'puppy' && other.state === 'sit') {
        // Pounces on the splat, and cannot work out where the snowball went.
        other.lift = unit * 0.8
        other.data.think = 1.2
      }

      return true
    case 'snow-fort': {
      const fortTeam = teamOf(other)

      // A team's own wall never stops its own snowballs.
      if ((fortTeam !== 0 && fortTeam === team) || gap > world.widthOf(other) * 0.4) {
        return false
      }

      if (ball.y < other.y - world.heightOf(other) * fortWall(other)) {
        return false
      }

      // A kid's snowball barely marks a wall; a grown-up's takes a bite out of it.
      batter(world, other, (ball.data.power ?? 1) * (ball.data.adult ? 0.55 : 0.25))
      return true
    }
    case 'snowman': {
      const builtBy = teamOf(other)
      const aimedAt = ball.targetId === other.id

      if (team === 3 || (!aimedAt && builtBy !== 0 && builtBy === team)) {
        return false
      }

      if (
        gap > world.widthOf(other) * 0.3 ||
        ball.y < other.y - world.heightOf(other) * snowmanTop(other)
      ) {
        return false
      }

      flash(other, 'wobble', 0.5)

      if (other.state === 'awake') {
        other.data.awakeHits = (other.data.awakeHits ?? 3) - 1

        if ((other.data.awakeHits ?? 0) <= 0) {
          // Knocked flat, back into the snow it came from.
          pile(world, other.x, 3.4)
          puff(world, other.x, other.y - world.heightOf(other) * 0.5, 3.4)
          world.kill(other)
        }

        return true
      }

      // The visitor's kid keeps pelting the same snowman: it has had enough.
      if (owner && isSteered(owner, world) && isDone(other)) {
        other.data.pelted =
          (other.data.lastPelter ?? 0) === owner.id ? (other.data.pelted ?? 0) + 1 : 1
        other.data.lastPelter = owner.id

        if ((other.data.pelted ?? 0) >= 3) {
          other.data.pelted = 0
          other.data.wrongFor = 2
          dressSnowman(other, world)
          snowmanThrow(other, world, owner, 1)
          return true
        }
      }

      // Practice shots only splat; the other team's snowballs knock the head off.
      if (isDone(other) && !ball.data.practice && builtBy !== team) {
        other.data.headHits = (other.data.headHits ?? 3) - 1

        if ((other.data.headHits ?? 0) <= 0) {
          popHead(other, world, ball.x)

          for (const kid of world.within(other.x, other.y, unit * 12, isKid)) {
            if (
              teamOf(kid) === builtBy &&
              isFair(kid) &&
              kid.state !== 'push' &&
              kid.state !== 'haul'
            ) {
              faceTo(kid, other)

              if (Math.random() < 0.5) {
                sulk(kid, world, between(8, 12))
              } else {
                enter(kid, world, 'shock', 'shock')
              }
            }
          }

          if (owner && isPerson(owner)) {
            owner.data.brag = 1
          }
        }
      }

      return true
    }
    default:
      return false
  }
}

const snowball: EcoSpecies = {
  anchor: 'center',
  asset: ecoAsset('park-snowball'),
  countAs: null,
  idle: 'none',
  init(entity) {
    entity.data.zBoost = 300
  },
  layer: 'front',
  rest(entity, world) {
    world.remove(entity)
  },
  size: [0.7, 0.9],
  state: 'fly',
  tags: ['projectile', 'snow', 'snowball'],
  tick(entity, world, dt) {
    const unit = world.unit
    const data = entity.data

    entity.vy += unit * gravity * dt
    entity.x += entity.vx * dt
    entity.y += entity.vy * dt

    if (entity.x < -unit * 4 || entity.x > world.width + unit * 4 || entity.age > 6) {
      world.remove(entity)
      return
    }

    const floor = world.groundY + (data.lane ?? 0)

    // A miss: it bursts on the snow.
    if (entity.y >= floor) {
      puff(world, entity.x, floor - unit * 0.5, data.giant ? 3.6 : 1.9)
      world.remove(entity)
      return
    }

    if (entity.age < 0.08) {
      return
    }

    // The one it was thrown at gets a chance to duck just before it arrives.
    if (!data.rolled) {
      const target = world.byId(entity.targetId)

      if (!target || !isPerson(target)) {
        data.rolled = 1
      } else if (Math.abs(target.x - entity.x) < Math.abs(entity.vx) * 0.3 + unit) {
        data.rolled = 1

        if (
          !isSteered(target, world) &&
          (target.state === 'idle' ||
            target.state === 'walk' ||
            target.state === 'stroll' ||
            target.state === 'windup') &&
          Math.random() < profileOf(target).dodge * (traitOf(target) === 'fearless' ? 0.4 : 1)
        ) {
          enter(target, world, 'duck', 'duck')
        }
      }
    }

    for (const other of world.entities) {
      if (other === entity || other.dying || other.removed) {
        continue
      }

      const dx = other.x - entity.x

      if (dx > unit * 4 || dx < -unit * 4) {
        continue
      }

      if (strike(entity, other, world)) {
        puff(world, entity.x, entity.y, data.giant ? 3.4 : 2)
        world.remove(entity)
        return
      }
    }
  },
}

const snowPuff: EcoSpecies = {
  anchor: 'center',
  asset: ecoAsset('park-snow-puff'),
  countAs: null,
  idle: 'none',
  init(entity) {
    entity.data.zBoost = 300
    entity.facing = Math.random() < 0.5 ? -1 : 1
  },
  layer: 'front',
  rest(entity, world) {
    world.remove(entity)
  },
  size: [1.8, 2.4],
  state: 'burst',
  tags: ['snow'],
  tick(entity, world) {
    if (entity.age > 0.45) {
      world.remove(entity)
    }
  },
}

const snowPile: EcoSpecies = {
  anchor: 'bottom',
  asset: ecoAsset('park-snow-pile'),
  countAs: null,
  idle: 'none',
  init(entity) {
    entity.data.life = between(22, 30)
  },
  layer: 'front',
  size: [3, 4],
  state: 'heap',
  tags: ['snow'],
  tick(entity, world, dt) {
    const data = entity.data

    meltSnowed(entity, dt)
    entity.y = groundLine(entity, world)

    // Trodden flat in time, unless it keeps snowing on it.
    data.life = (data.life ?? 0) - (isSnowedOn(entity) ? 0 : dt)
    entity.scale = clamp(data.life / 2.5, 0.2, 1)

    if (data.life <= 0) {
      world.remove(entity)
    }
  },
}

// ------------------------------------------------------------------ rolling snowballs

function shatter(ball: EcoEntity, world: EcoWorld) {
  const unit = world.unit
  const height = world.heightOf(ball)

  pile(world, ball.x, clamp(3 * ball.scale + 1, 3, 5.4))
  puff(world, ball.x, ball.y - height * 0.5, 4)
  puff(world, ball.x - unit * 1.4, ball.y - height * 0.25, 2.6)
  puff(world, ball.x + unit * 1.4, ball.y - height * 0.25, 2.6)
  world.shake(0.5)
  world.remove(ball)
}

// The ball a kid rolls to build a snowman. It grows while it is pushed (see `tickPush`), rolls
// free when it falls off the top, and, rolled far too big, gets away and flattens things.
const bigSnowball: EcoSpecies = {
  anchor: 'bottom',
  asset: ecoAsset('park-big-snowball'),
  countAs: null,
  idle: 'none',
  init(entity) {
    entity.scale = entity.data.part === 3 ? 0.37 : 0.22
    entity.data.roll = between(0, 360)
    entity.data.lastX = entity.x
    entity.data.life = 60
  },
  layer: 'front',
  rest(entity, world) {
    entity.vx = 0
    world.setState(entity, 'rest')
  },
  size: [3.4, 3.4],
  state: 'rest',
  style: (entity) => ({ '--park-roll': `${Math.round(entity.data.roll ?? 0)}deg` }),
  tags: ['snow', 'snowball'],
  tick(entity, world, dt) {
    const unit = world.unit
    const data = entity.data
    const radius = Math.max(unit * 0.5, world.widthOf(entity) * 0.48)

    meltSnowed(entity, dt)
    entity.y = groundLine(entity, world)

    if (entity.state === 'runaway') {
      const dir = entity.vx >= 0 ? 1 : -1
      const speed = Math.abs(entity.vx)

      entity.x += entity.vx * dt
      entity.vx = dir * Math.max(0, speed - unit * 1.4 * dt)

      for (const other of world.entities) {
        if (other === entity || other.dying || other.removed) {
          continue
        }

        const gap = Math.abs(other.x - entity.x)

        if (gap > radius + unit * 4) {
          continue
        }

        if (isPerson(other)) {
          if (gap < radius + unit * 0.4) {
            bowl(other, world, entity.x)
          }
        } else if (other.species === 'toddler') {
          if (gap < radius + unit * 0.4 && other.state !== 'star') {
            topple(other, world)
          }
        } else if (other.species === 'snow-fort') {
          if (gap < radius + world.widthOf(other) * 0.38) {
            batter(world, other, 5)
            shatter(entity, world)
            return
          }
        } else if (other.species === 'snowman') {
          if (gap < radius + unit * 0.8 && other.state !== 'awake') {
            pile(world, other.x, 3)
            world.kill(other)
            entity.vx *= 0.75
          }
        } else if (
          other.species === 'cocoa-cart' ||
          other.species === 'bench' ||
          other.species === 'hedge'
        ) {
          if (gap < radius + world.widthOf(other) * 0.4) {
            flash(other, 'wobble', 0.5)
            shatter(entity, world)
            return
          }
        }
      }

      if (speed < unit * 2.5 || entity.x < unit * 2.4 || entity.x > world.width - unit * 2.4) {
        shatter(entity, world)
        return
      }
    } else if (entity.state === 'loose') {
      // Rolling away on its own after falling off the top, slowing down.
      const dir = entity.vx >= 0 ? 1 : -1

      entity.x = clamp(entity.x + entity.vx * dt, unit * 2, world.width - unit * 2)
      entity.vx = dir * Math.max(0, Math.abs(entity.vx) - unit * 3.2 * dt)

      if (entity.vx === 0) {
        world.setState(entity, 'rest')
      }
    } else if (entity.state === 'pushed') {
      const pusher = world.byId(entity.targetId)

      if (!pusher || pusher.state !== 'push' || pusher.targetId !== entity.id) {
        entity.targetId = null
        world.setState(entity, 'rest')
      }
    } else if (!world.nearest(entity, (other) => other.targetId === entity.id, unit * 30)) {
      // Left lying about with nobody coming for it: it melts into the snow.
      data.life = (data.life ?? 60) - dt

      if ((data.life ?? 0) <= 0) {
        pile(world, entity.x, 2.4 + entity.scale * 2)
        world.remove(entity)
      }
    }

    // Turn by exactly as far as it has rolled.
    const moved = entity.x - (data.lastX ?? entity.x)

    data.lastX = entity.x

    if (moved !== 0) {
      data.roll = ((data.roll ?? 0) + (moved / radius) * 57.3 + 3600) % 360
    }
  },
}

// A snowman's head, knocked off: it flies, bounces, rolls to a stop with its face sideways.
const snowHead: EcoSpecies = {
  anchor: 'center',
  asset: ecoAsset('park-snow-head'),
  countAs: null,
  idle: 'none',
  init(entity) {
    entity.data.roll = 0
    entity.data.lastX = entity.x
    entity.data.life = 40
  },
  layer: 'front',
  // Half a snowman.
  play: false,
  rest(entity, world) {
    entity.vx = 0
    entity.vy = 0
    entity.y = world.groundY - world.heightOf(entity) * 0.42
    world.setState(entity, 'rest')
  },
  size: [1.5, 1.6],
  state: 'fly',
  style: (entity) => ({ '--park-roll': `${Math.round(entity.data.roll ?? 0)}deg` }),
  tags: ['snow', 'snowman'],
  tick(entity, world, dt) {
    const unit = world.unit
    const data = entity.data
    const floor = world.groundY + unit * 0.3 - world.heightOf(entity) * 0.42

    if (entity.state === 'fly') {
      entity.vy += unit * gravity * dt
      entity.x += entity.vx * dt
      entity.y += entity.vy * dt

      if (entity.y >= floor) {
        entity.y = floor
        puff(world, entity.x, floor, 1.6)

        if (Math.abs(entity.vy) > unit * 6) {
          entity.vy *= -0.35
        } else {
          entity.vy = 0
          world.setState(entity, 'roll')
        }
      }
    } else if (entity.state === 'roll') {
      entity.x += entity.vx * dt
      entity.vx = Math.sign(entity.vx) * Math.max(0, Math.abs(entity.vx) - unit * 4 * dt)

      if (entity.vx === 0) {
        world.setState(entity, 'rest')
      }
    } else if (!world.byId(data.body ?? null)) {
      // Its body is gone: it melts away too.
      data.life = (data.life ?? 40) - dt * 3
    } else {
      data.life = (data.life ?? 40) - dt
    }

    entity.x = clamp(entity.x, unit, world.width - unit)

    if ((data.life ?? 0) <= 0) {
      puff(world, entity.x, entity.y, 1.8)
      world.remove(entity)
      return
    }

    const moved = entity.x - (data.lastX ?? entity.x)

    data.lastX = entity.x

    if (moved !== 0) {
      data.roll = ((data.roll ?? 0) + (moved / (world.widthOf(entity) * 0.4)) * 57.3 + 3600) % 360
    }
  },
}

// A knocked-off bobble hat: it flies, lands, and waits to be fetched (by its owner, or the dog).
const hat: EcoSpecies = {
  anchor: 'center',
  asset: () => art.hat[0]!,
  countAs: null,
  idle: 'none',
  init(entity) {
    entity.asset = art.hat[(entity.data.team ?? 1) === 2 ? 1 : 0]!
    entity.data.zBoost = 200
    entity.data.spin = between(-1, 1) * 600
  },
  layer: 'front',
  rest(entity, world) {
    world.remove(entity)
  },
  size: [1.1, 1.2],
  state: 'fly',
  tags: [],
  tick(entity, world, dt) {
    const unit = world.unit
    const floor = world.groundY + unit * 0.2 - world.heightOf(entity) * 0.4

    if (entity.state === 'fly') {
      entity.vy += unit * gravity * 0.8 * dt
      entity.x = clamp(entity.x + entity.vx * dt, unit, world.width - unit)
      entity.y += entity.vy * dt
      entity.tilt += (entity.data.spin ?? 0) * dt

      if (entity.y >= floor) {
        entity.y = floor
        entity.tilt = 0
        entity.vx = 0
        world.setState(entity, 'rest')
        puff(world, entity.x, floor, 1.2)
      }
    } else if (entity.state === 'carried') {
      const carrier = world.byId(entity.data.carrier ?? null)

      if (!carrier) {
        entity.data.carrier = 0
        world.setState(entity, 'rest')
      }
    } else {
      entity.y = floor

      // Nobody wants it any more: gone.
      if (!world.byId(entity.data.owner ?? null)) {
        world.remove(entity)
      }
    }
  },
}

const feather: EcoSpecies = {
  anchor: 'center',
  asset: ecoAsset('park-feather'),
  countAs: null,
  idle: 'none',
  init(entity) {
    entity.data.zBoost = 300
    entity.data.sway = between(0, 6)
  },
  layer: 'front',
  rest(entity, world) {
    world.remove(entity)
  },
  size: [0.7, 0.9],
  state: 'fall',
  tags: [],
  tick(entity, world, dt) {
    const unit = world.unit

    // Drifts down, rocking from side to side.
    entity.y += unit * 1.1 * dt
    entity.x += Math.sin(entity.age * 2.6 + (entity.data.sway ?? 0)) * unit * 1.2 * dt
    entity.tilt = Math.sin(entity.age * 2.6 + (entity.data.sway ?? 0)) * 40

    if (entity.y > world.groundY || entity.age > 6) {
      world.remove(entity)
    }
  },
}
// ------------------------------------------------------------------ cardinal

const birdHalf = (entity: EcoEntity, world: EcoWorld) => world.heightOf(entity) * 0.5

// Where a bird can land on something, measured up from that thing's base. Zero: no perch.
function perchTop(target: EcoEntity, world: EcoWorld) {
  const height = world.heightOf(target)

  switch (target.species) {
    case 'bench':
      return height * 0.84
    case 'cocoa-cart':
      return height * 0.94
    case 'snow-fort':
      return height * fortWall(target)
    case 'snow-pile':
      return height * 0.8
    case 'snowman':
      // Never on the seventh one.
      return target.data.odd || target.state === 'wobble' || target.state === 'awake'
        ? 0
        : height * snowmanTop(target)
    default:
      return 0
  }
}

// How many birds a perch holds, and how far out from its middle the end seats are (as a
// share of its width). A flock would otherwise land on one point and look like one bird.
function perchSeats(target: EcoEntity) {
  switch (target.species) {
    case 'bench':
      return { count: 3, spread: 0.3 }
    case 'cocoa-cart':
    case 'snow-fort':
      return { count: 3, spread: 0.28 }
    default:
      return { count: 1, spread: 0 }
  }
}

function seatOffset(target: EcoEntity, world: EcoWorld, seat: number) {
  const { count, spread } = perchSeats(target)

  return count > 1 ? world.widthOf(target) * spread * ((seat / (count - 1)) * 2 - 1) : 0
}

function birdLeave(entity: EcoEntity, world: EcoWorld, scared: boolean) {
  const unit = world.unit

  entity.targetId = null
  entity.data.goalX = clamp(
    entity.x + pick([-1, 1]) * unit * between(6, 14),
    unit * 3,
    world.width - unit * 3,
  )
  entity.data.goalY = world.groundY - unit * between(9, 14)
  entity.data.away = scared ? between(1.6, 3) : between(0.6, 1.2)
  world.setState(entity, scared ? 'flee' : 'fly')
  world.setAsset(entity, art.cardinalFly)
}

function birdChoose(entity: EcoEntity, world: EcoWorld) {
  const unit = world.unit
  let chosen: EcoEntity | null = null
  let cart: EcoEntity | null = null
  let hedgeNear: EcoEntity | null = null
  let options = 0
  let seat = 0
  // Seats other birds are on, or on their way to.
  const taken = new Map<number, Set<number>>()

  for (const bird of world.entities) {
    if (
      bird.species === 'cardinal' &&
      bird.id !== entity.id &&
      bird.targetId !== null &&
      !bird.dying &&
      !bird.removed
    ) {
      taken.set(
        bird.targetId,
        (taken.get(bird.targetId) ?? new Set<number>()).add(bird.data.seat ?? 0),
      )
    }
  }

  // Pick one perch at random out of everything that has a top to sit on and a free seat.
  for (const other of world.entities) {
    if (other.dying || other.removed || other.id === entity.data.lastPerch) {
      continue
    }

    if (other.species === 'cocoa-cart') {
      cart = other
    }

    if (other.species === 'hedge') {
      hedgeNear = other
    }

    if (perchTop(other, world) > 0) {
      const sat = taken.get(other.id)
      const free: number[] = []

      for (let index = 0; index < perchSeats(other).count; index += 1) {
        if (!sat?.has(index)) {
          free.push(index)
        }
      }

      if (free.length === 0) {
        continue
      }

      options += 1

      if (Math.random() < 1 / options) {
        chosen = other
        seat = pick(free)
      }
    }
  }

  world.setAsset(entity, art.cardinalFly)

  // Crumbs under the cocoa cart are worth a hop on the ground.
  if (cart && Math.random() < 0.35) {
    entity.targetId = null
    entity.data.goalX = cart.x + pick([-1, 1]) * (world.widthOf(cart) * 0.5 + unit * between(1, 3))
    entity.data.goalY = world.groundY + unit * 0.5 - birdHalf(entity, world)
    entity.data.crumbs = 1
    world.setState(entity, 'fly')
    return
  }

  // Seeds under the hedge are worth the risk. (They are not.)
  if (hedgeNear && Math.random() < 0.3) {
    entity.targetId = null
    entity.data.goalX = hedgeNear.x + pick([-1, 1]) * world.widthOf(hedgeNear) * between(0.3, 0.5)
    entity.data.goalY = world.groundY + unit * 0.5 - birdHalf(entity, world)
    entity.data.crumbs = 1
    world.setState(entity, 'fly')
    return
  }

  entity.data.crumbs = 0

  if (chosen && Math.random() < 0.85) {
    entity.targetId = chosen.id
    entity.data.lastPerch = chosen.id
    entity.data.seat = seat
    world.setState(entity, 'fly')
    return
  }

  // Nothing to sit on: come down on the snow.
  entity.targetId = null
  entity.data.lastPerch = 0
  entity.data.goalX = between(world.width * 0.1, world.width * 0.9)
  entity.data.goalY = world.groundY + unit * 0.5 - birdHalf(entity, world)
  world.setState(entity, 'fly')
}

function birdScared(entity: EcoEntity, world: EcoWorld) {
  const unit = world.unit

  for (const other of world.entities) {
    if (other.dying || other.removed) {
      continue
    }

    const dx = Math.abs(other.x - entity.x)

    if (dx > unit * 4) {
      continue
    }

    if (other.species === 'snowball' || other.species === 'snow-puff') {
      if (Math.abs(other.y - entity.y) < unit * 3.2 && dx < unit * 3.2) {
        return true
      }
    } else if (
      other.species === 'dog' ||
      other.species === 'puppy' ||
      (other.species === 'big-snowball' && other.state === 'runaway')
    ) {
      if (dx < unit * 2.6 && entity.y > world.groundY - unit * 5) {
        return true
      }
    }
  }

  return false
}

const cardinal: EcoSpecies = {
  anchor: 'center',
  asset: art.cardinal,
  idle: 'none',
  init(entity, world) {
    entity.y = world.groundY - world.unit * between(8, 12)
    entity.data.zBoost = 400
    entity.data.watch = 0.2
    birdChoose(entity, world)
  },
  layer: 'front',
  play: {
    look: () => ({ asset: art.cardinalFly, state: 'fly' }),
    release: (entity, world) => birdLeave(entity, world, false),
    speed: 8,
    take(entity) {
      entity.targetId = null
    },
  },
  rest(entity, world) {
    entity.vx = 0
    entity.vy = 0
    entity.targetId = null
    entity.y = world.groundY + world.unit * 0.5 - birdHalf(entity, world)
    entity.data.stay = 6
    world.setState(entity, 'hop')
    world.setAsset(entity, art.cardinal)
  },
  size: [1.6, 1.8],
  state: 'fly',
  tags: ['bird', 'flyer'],
  tick(entity, world, dt) {
    const unit = world.unit
    const data = entity.data
    const grounded = entity.state === 'perch' || entity.state === 'hop'

    // A snowball landing close, or the dog, sends it up in a burst.
    data.watch = (data.watch ?? 0) - dt

    if (grounded && data.watch <= 0) {
      data.watch = 0.15

      if (birdScared(entity, world)) {
        birdLeave(entity, world, true)
        return
      }
    }

    switch (entity.state) {
      case 'flee':
      case 'fly': {
        const perch = world.byId(entity.targetId)
        let goalX = data.goalX ?? entity.x
        let goalY = data.goalY ?? entity.y

        if (perch) {
          const top = perchTop(perch, world)

          if (top <= 0) {
            birdChoose(entity, world)
            break
          }

          goalX = perch.x + seatOffset(perch, world, data.seat ?? 0)
          goalY = perch.y - top - birdHalf(entity, world) * 0.86
        } else if (entity.targetId !== null) {
          birdChoose(entity, world)
          break
        }

        const gap = Math.hypot(goalX - entity.x, goalY - entity.y)
        // Come in on an arc rather than a straight line.
        const arc = entity.state === 'fly' ? Math.min(unit * 3, gap * 0.3) : 0

        steer(entity, goalX, goalY - arc, unit * (entity.state === 'flee' ? 16 : 12), dt, 5)
        entity.x += entity.vx * dt
        entity.y += entity.vy * dt
        entity.y = Math.max(world.skyTop, entity.y)
        faceTravel(entity)

        if (entity.state === 'flee') {
          data.away = (data.away ?? 0) - dt

          if (data.away <= 0 || gap < unit) {
            birdChoose(entity, world)
          }
          break
        }

        if (gap < unit * 0.5) {
          entity.x = goalX
          entity.y = goalY
          entity.vx = 0
          entity.vy = 0
          world.setAsset(entity, art.cardinal)

          if (perch) {
            data.stay = between(5, 11)
            world.setState(entity, 'perch')
          } else if ((data.away ?? 0) > 0 && goalY < world.groundY - unit * 4) {
            data.away = 0
            birdChoose(entity, world)
          } else {
            data.stay = data.crumbs ? between(5, 9) : between(3, 6)
            data.peck = between(0.4, 1)
            world.setState(entity, 'hop')
          }
        }
        break
      }
      case 'hop':
        // Pecking about on the snow, in short hops.
        data.peck = (data.peck ?? 0) - dt

        if (data.peck <= 0) {
          data.peck = between(0.5, 1.3)
          entity.facing = Math.random() < 0.5 ? -1 : 1
          entity.x = clamp(
            entity.x + entity.facing * unit * between(0.3, 0.8),
            unit * 2,
            world.width - unit * 2,
          )
        }

        if (entity.t > (data.stay ?? 4)) {
          birdLeave(entity, world, false)
        }
        break
      case 'perch': {
        const perch = world.byId(entity.targetId)
        const top = perch ? perchTop(perch, world) : 0

        if (!perch || top <= 0) {
          birdLeave(entity, world, true)
          break
        }

        entity.x = perch.x + seatOffset(perch, world, data.seat ?? 0)
        entity.y = perch.y - top - birdHalf(entity, world) * 0.86

        if (entity.t > (data.stay ?? 5)) {
          birdLeave(entity, world, false)
        }
        break
      }
      default:
        birdChoose(entity, world)
        break
    }
  },
  weakTo: ['dog'],
}

// ------------------------------------------------------------------ the cast

export const snowyParkSpecies: EcoSpeciesMap = {
  bench,
  'big-snowball': bigSnowball,
  cardinal,
  'cocoa-cart': cocoaCart,
  dog,
  feather,
  'grown-up': person('grown-up', grownUpProfile, {
    size: [4.1, 4.35],
    play: grownUpPlay,
    strongVs: ['snow-fort'],
    tags: ['grown-up', 'person', 'walker'],
    weakTo: ['kid'],
  }),
  hat,
  hedge,
  kid: person('kid', kidProfile, {
    controls: kidControls,
    size: [3.2, 3.45],
    strongVs: ['snowman', 'grown-up'],
    tags: ['child', 'person', 'walker'],
    weakTo: ['snow-fort', 'dog'],
  }),
  puppy,
  'snow-fort': snowFort,
  'snow-head': snowHead,
  'snow-pile': snowPile,
  'snow-puff': snowPuff,
  snowball,
  snowman,
  toddler,
}

// On load: a red kid and a blue kid already at it, a half-built snowman, the golden retriever
// and its puppy, a bench, and the cardinal.
export const snowyParkSeeds: readonly EcoSeed[] = [
  { options: { data: { stage: 2, team: 1 } }, species: 'snowman', x: 0.2 },
  { options: { data: { team: 1 } }, species: 'kid', x: 0.32 },
  { options: { data: { team: 2 } }, species: 'kid', x: 0.66 },
  { options: { data: { breed: 0 } }, species: 'dog', x: 0.46 },
  { options: { data: { breed: 0 } }, species: 'puppy', x: 0.52 },
  { species: 'bench', x: 0.6 },
  { species: 'cardinal', x: 0.74 },
]
