import { ecoAsset, registerViewBoxes } from '../assets'
import {
  between,
  chance,
  clamp,
  faceTravel,
  flee,
  integrate,
  keepInSky,
  steer,
  tiltToVelocity,
  wander,
} from '../behaviors'
import { asteroidStarCount } from '../../spawnables'
import type { EcoEntity, EcoPlayInput, EcoSpecies, EcoWorld } from '../types'

registerViewBoxes({
  asteroid: [170, 96],
  bat: [112, 70],
  boat: [190, 118],
  impact: [260, 180],
  lantern: [76, 96],
  'lily-frog': [96, 76],
  'lily-pad': [118, 48],
  owl: [112, 84],
  'shooting-star': [200, 40],
  swan: [140, 96],
})

const isLantern = (world: EcoWorld) => (other: EcoEntity) => world.has(other, 'lantern')
const isMoth = (other: EcoEntity) => other.species === 'moth'
const isFirefly = (other: EcoEntity) => other.species === 'firefly'
const isBat = (other: EcoEntity) => other.species === 'bat'
const isOwl = (other: EcoEntity) => other.species === 'owl'
const isBoat = (other: EcoEntity) => other.species === 'boat'
const isFrog = (other: EcoEntity) => other.species === 'lily-frog'
const isSwan = (other: EcoEntity) => other.species === 'swan'
const isPad = (other: EcoEntity) => other.species === 'lily-pad'
const isLowPrey = (world: EcoWorld) => (other: EcoEntity) =>
  (isMoth(other) || isFirefly(other)) && other.y > world.waterY - world.unit * 12
const isBatPrey = (world: EcoWorld) => (other: EcoEntity) =>
  isMoth(other) || isFirefly(other) || isLantern(world)(other)
const isOwlPrey = (other: EcoEntity) => isMoth(other) || isBat(other) || isFrog(other)

const lilyFrogMouth = (entity: EcoEntity, world: EcoWorld) => ({
  x: entity.x + entity.facing * world.unit * 1.05,
  y: entity.y - world.heightOf(entity) * 0.58,
})

function aimLilyTongue(entity: EcoEntity, target: EcoEntity, world: EcoWorld, maxUnits: number) {
  const mouth = lilyFrogMouth(entity, world)
  const targetY = target.anchor === 'bottom' ? target.y - world.heightOf(target) * 0.5 : target.y
  const dx = target.x - mouth.x
  const dy = targetY - mouth.y
  const reach = Math.hypot(dx, dy)

  entity.facing = dx >= 0 ? 1 : -1
  entity.data.tongue = clamp((reach + world.widthOf(target) * 0.28) / world.unit, 1.8, maxUnits)
  entity.data.tongueAngle = clamp((Math.atan2(dy, Math.abs(dx)) * 180) / Math.PI, -72, 32)

  return { mouth, reach, targetY }
}

function eatIfClose(hunter: EcoEntity, prey: EcoEntity, world: EcoWorld, reach = 1.7) {
  const gap = Math.hypot(prey.x - hunter.x, prey.y - hunter.y)
  const edge = world.edge(hunter, prey)

  if (
    gap < world.unit * reach * Math.max(0.72, Math.min(1.18, edge)) + world.widthOf(prey) * 0.35 &&
    Math.random() < Math.min(0.96, 0.7 * edge)
  ) {
    world.kill(prey)
    hunter.targetId = null
    return true
  }

  return false
}

function starTilt(entity: EcoEntity) {
  entity.tilt = clamp(
    (Math.atan2(entity.vy, Math.max(1, Math.abs(entity.vx))) * 180) / Math.PI,
    -8,
    42,
  )
}

function triggerImpact(entity: EcoEntity, world: EcoWorld) {
  const dinoImpact = world.hasSpecies('dino-impact')
  const impact = world.spawn(dinoImpact ? 'dino-impact' : 'impact', {
    countAs: null,
    data: { siteX: clamp(entity.x, 0, world.width) },
    x: clamp(entity.x, world.unit * 2, world.width - world.unit * 2),
    y: world.waterY + world.unit * 0.5,
  })

  if (impact) {
    impact.data.zBoost = world.height * 4
  }

  for (const other of [...world.entities]) {
    if (other === impact || other === entity || other.dying || other.removed) {
      continue
    }

    if (dinoImpact && other.species === 'dino-nest') {
      other.data.warm = 1
      other.data.hatchAt = Math.min(other.data.hatchAt ?? 36, 12)
      other.fx = 'wobble'
      continue
    }

    world.kill(other)
  }

  world.remove(entity)
}

function takeLane(entity: EcoEntity) {
  entity.data.lane ??= between(-1.8, 1)
  entity.scale = 1 + entity.data.lane * 0.06
}

function waterLine(entity: EcoEntity, world: EcoWorld) {
  return world.waterY + (entity.data.lane ?? 0) * world.unit
}

// Left and right on the water, and a little nearer or farther, for whoever lives on it.
function moveOnWater(entity: EcoEntity, world: EcoWorld, input: EcoPlayInput, dt: number) {
  entity.x = clamp(entity.x + input.vx * dt, world.unit, world.width - world.unit)
  entity.data.lane = clamp((entity.data.lane ?? 0) + (input.vy * dt) / world.unit, -1.8, 1)
  entity.scale = 1 + entity.data.lane * 0.06
  entity.y = waterLine(entity, world)
  entity.vx = input.vx
}

function launchStar(entity: EcoEntity, world: EcoWorld) {
  entity.x = between(-world.width * 0.12, world.width * 0.42)
  entity.y = between(world.skyTop + world.unit, Math.min(world.height * 0.24, world.skyBottom))
  entity.vx = world.width * between(0.52, 0.68)
  entity.vy = world.height * between(0.1, 0.17)
  entity.data.life = between(1.15, 1.55)
  entity.data.opacity = 0
  starTilt(entity)
}

function ensurePad(entity: EcoEntity, world: EcoWorld) {
  if (!world.nearest(entity, isPad, world.unit * 2.5)) {
    world.spawn('lily-pad', {
      countAs: null,
      data: { lane: entity.data.lane ?? 0 },
      x: clamp(entity.x + between(-0.4, 0.4) * world.unit, world.unit, world.width - world.unit),
      y: waterLine(entity, world) + world.unit * 0.15,
    })
  }
}

const boat: EcoSpecies = {
  anchor: 'bottom',
  asset: ecoAsset('boat'),
  init(entity, world) {
    entity.data.next = between(1.5, 3)
    takeLane(entity)
    entity.y = waterLine(entity, world)
  },
  layer: 'front',
  size: [5.6, 6.8],
  state: 'row',
  strongVs: ['lantern', 'swan'],
  tags: [],
  weakTo: ['shooting-star', 'frog'],
  tick(entity, world, dt) {
    const unit = world.unit
    const margin = world.width * 0.1

    entity.y = waterLine(entity, world)
    const frog = world.nearest(entity, isFrog, Math.max(unit * 16, world.width * 0.24))

    if (frog && chance(0.8 * world.edge(frog, entity), dt)) {
      entity.facing = frog.x >= entity.x ? -1 : 1
      entity.fx = 'dazed'
      entity.data.startled = 0.8
    }

    entity.data.startled = Math.max(0, (entity.data.startled ?? 0) - dt)

    if ((entity.data.startled ?? 0) <= 0 && entity.fx === 'dazed') {
      entity.fx = ''
    }

    entity.x += entity.facing * unit * 0.38 * dt
    entity.lift = (Math.sin(world.time * 1.4 + entity.id) + 1) * unit * 0.06
    entity.tilt = Math.sin(world.time * 1.1 + entity.id) * 2

    if (entity.x < margin) {
      entity.facing = 1
    } else if (entity.x > world.width - margin) {
      entity.facing = -1
    }

    entity.data.next = (entity.data.next ?? 5) - dt

    if ((entity.data.next ?? 0) > 0) {
      return
    }

    entity.data.next = between(5, 9)

    if (world.count((other) => other.species === 'lantern' && !other.user) < 24) {
      world.spawn('lantern', {
        countAs: null,
        data: { free: 1, fromBoat: 1 },
        x: entity.x + entity.facing * world.widthOf(entity) * 0.34,
        y: entity.y - world.heightOf(entity) * 0.8,
      })
    }
  },
}

const lantern: EcoSpecies = {
  anchor: 'center',
  asset: ecoAsset('lantern'),
  idle: 'glow',
  init(entity, world) {
    entity.data.leaveAt = between(42, 58)
    entity.data.hoverY = between(world.skyTop + world.unit * 2, world.height * 0.45)
    entity.data.sway = between(0.65, 1.15)

    if (entity.user) {
      entity.y = world.groundY - world.unit
    } else {
      entity.size *= 0.8
    }
  },
  layer: 'front',
  rest(entity) {
    entity.y = entity.data.hoverY ?? entity.y
  },
  size: [2.2, 2.8],
  state: 'rise',
  strongVs: ['moth'],
  tags: ['lantern'],
  weakTo: ['bat', 'shooting-star'],
  tick(entity, world, dt) {
    const unit = world.unit
    const sway = Math.sin(world.time * (entity.data.sway ?? 0.8) + entity.id) * unit * 0.42

    if ((entity.data.free ?? 0) > 0) {
      const leaving = entity.age > (entity.data.leaveAt ?? 40)
      entity.vy += ((leaving ? -unit * 0.78 : -unit * 0.24) - entity.vy) * Math.min(1, dt)
      entity.vx = world.wind * 0.18 + sway
      integrate(entity, dt)

      if (entity.y < -unit * 4) {
        world.remove(entity)
      }
      return
    }

    const goal = entity.data.hoverY ?? world.height * 0.3
    entity.vy += ((goal - entity.y) * 0.5 - entity.vy) * Math.min(1, dt * 1.5)
    entity.vx = sway
    integrate(entity, dt)
  },
}

export const shootingStar: EcoSpecies = {
  anchor: 'center',
  asset: ecoAsset('shooting-star'),
  countAs: 'shooting-star',
  init(entity, world) {
    const launched = world.tally('shooting-star')
    entity.data.turnAt = between(0.36, 0.62)
    entity.data.asteroid = launched >= asteroidStarCount ? 1 : 0

    if (entity.data.asteroid) {
      world.resetTally('shooting-star')
    }
    entity.size = between(5.4, 7.2)
    entity.facing = 1
    launchStar(entity, world)
  },
  layer: 'front',
  rest(entity) {
    entity.data.opacity = 0.9
  },
  size: [5.4, 7.2],
  state: 'shoot',
  style: (entity) => ({
    '--night-star-opacity': `${entity.data.opacity ?? 1}`,
  }),
  strongVs: ['lantern', 'boat', 'swan', 'frog', 'bat', 'owl', 'insect'],
  tags: ['star'],
  weakTo: ['cloud'],
  tick(entity, world, dt) {
    const unit = world.unit

    if (entity.state === 'asteroid') {
      const impactX =
        entity.data.impactX ?? clamp(entity.x + world.width * 0.22, unit, world.width - unit)
      const impactY = world.waterY + unit * 0.4
      steer(entity, impactX, impactY, unit * 18, dt, 1.6)
      entity.vy += unit * 20 * dt
      integrate(entity, dt)
      const approach = clamp(entity.y / Math.max(1, impactY), 0, 1)
      entity.size = 5.5 + approach * (entity.data.asteroidMax ?? 8)
      entity.scale = 1 + approach * 0.3
      tiltToVelocity(entity, 82)
      entity.data.opacity = 1

      if (entity.y >= impactY || entity.x < -unit * 10 || entity.x > world.width + unit * 10) {
        triggerImpact(entity, world)
      }
      return
    }

    if ((entity.data.asteroid ?? 0) > 0 && entity.t > (entity.data.turnAt ?? 0.5)) {
      world.setAsset(entity, ecoAsset('asteroid'))
      world.setState(entity, 'asteroid')
      entity.data.impactX = clamp(
        entity.x + between(0.16, 0.34) * world.width,
        unit,
        world.width - unit,
      )
      entity.vx *= 0.42
      entity.vy = unit * between(8, 12)
      entity.size = 5
      entity.scale = 1
      entity.data.asteroidMax = between(7, 9)
      entity.data.opacity = 1
      return
    }

    if (entity.state === 'wait') {
      entity.data.opacity = 0

      if (entity.t > (entity.data.waitFor ?? 5)) {
        launchStar(entity, world)
        world.setState(entity, 'shoot')
      }
      return
    }

    integrate(entity, dt)
    starTilt(entity)
    const life = entity.data.life ?? 1.4
    const fadeIn = clamp(entity.t / 0.08, 0, 1)
    const fadeOut = clamp((life - entity.t) / 0.32, 0, 1)
    entity.data.opacity = Math.min(fadeIn, fadeOut)

    if (
      entity.t > life ||
      entity.x > world.width + world.widthOf(entity) ||
      entity.y > world.height * 0.48
    ) {
      entity.data.opacity = 0
      entity.data.waitFor = between(4, 7.5)
      world.setState(entity, 'wait')
    }
  },
}

const impact: EcoSpecies = {
  anchor: 'center',
  asset: ecoAsset('impact'),
  countAs: null,
  init(entity, world) {
    entity.data.life = 4.8
    entity.data.flash = 1
    entity.size = clamp(world.width / world.unit / 8, 14, 24)
    entity.data.zBoost = world.height * 4
  },
  layer: 'front',
  size: [14, 24],
  state: 'flash',
  style: (entity, world) => ({
    '--impact-flash-size': `${Math.max(world.width, world.height) * 2.7}px`,
    '--impact-ring-size': `${Math.max(world.width, world.height) * 1.7}px`,
    '--impact-shake': `${Math.max(7, world.unit * 0.7)}px`,
  }),
  tags: ['asteroid'],
  tick(entity, world) {
    entity.y = world.waterY + world.unit * 0.6

    if (entity.t > 0.62 && entity.state === 'flash') {
      world.setState(entity, 'crater')
    }

    if (entity.t > (entity.data.life ?? 4.8)) {
      world.remove(entity)
    }
  },
}

const moth: EcoSpecies = {
  anchor: 'center',
  asset: ecoAsset('moth'),
  idle: 'flap',
  init(entity) {
    entity.data.angle = between(0, Math.PI * 2)
    entity.data.radius = between(1.4, 2.6)
    entity.data.spin = (Math.random() < 0.5 ? -1 : 1) * between(1.8, 2.8)
  },
  layer: 'front',
  play: { speed: 6 },
  size: [1.9, 2.4],
  state: 'orbit',
  strongVs: ['lantern'],
  tags: ['insect', 'prey'],
  weakTo: ['firefly', 'bat', 'owl', 'frog'],
  tick(entity, world, dt) {
    const unit = world.unit
    const firefly = world.nearest(entity, isFirefly, unit * 12)

    if (firefly && chance(0.65 * world.edge(firefly, entity), dt)) {
      entity.fx = 'dazed'
      entity.targetId = null
      flee(entity, firefly, unit * 3.6, dt, 4)
      integrate(entity, dt)
      faceTravel(entity)
      keepInSky(entity, world, 0, world.groundY - unit)
      return
    }

    if (entity.fx === 'dazed') {
      entity.fx = ''
    }

    let light = world.byId(entity.targetId)

    if (!light || entity.t > (entity.data.switchAt ?? 8)) {
      light = world.nearest(entity, isLantern(world), unit * 40)
      entity.targetId = light?.id ?? null
      entity.data.switchAt = between(6, 12)
      entity.t = 0
    }

    if (light) {
      entity.data.angle = (entity.data.angle ?? 0) + dt * (entity.data.spin ?? 2)
      const radius = (entity.data.radius ?? 2) * unit
      const angle = entity.data.angle ?? 0

      steer(
        entity,
        light.x + Math.cos(angle) * radius,
        light.y + Math.sin(angle) * radius * 0.7,
        unit * 5,
        dt,
        6,
      )
    } else {
      wander(entity, world, dt, unit * 2.2, world.skyTop, world.groundY - unit * 2)
    }

    integrate(entity, dt)
    faceTravel(entity)
    keepInSky(entity, world, 0, world.groundY - unit)
  },
}

const coupling = 1.5

const firefly: EcoSpecies = {
  anchor: 'center',
  asset: ecoAsset('firefly'),
  init(entity, world) {
    entity.data.phase = between(0, Math.PI * 2)
    entity.data.frequency = (Math.PI * 2) / between(1.7, 2.1)
    entity.y = between(world.groundY - world.unit * 9, world.groundY - world.unit)
  },
  layer: 'front',
  play: {
    // Its light keeps pulsing while it is steered.
    keep(entity, world, dt) {
      entity.data.phase =
        ((entity.data.phase ?? 0) + (entity.data.frequency ?? 3) * dt) % (Math.PI * 2)
    },
    speed: 5.5,
  },
  size: [1.2, 1.6],
  state: 'drift',
  style: (entity) => ({
    '--eco-glow': Math.pow(Math.max(0, Math.cos(entity.data.phase ?? 0)), 3).toFixed(2),
  }),
  strongVs: ['moth'],
  tags: ['firefly', 'insect', 'prey'],
  weakTo: ['bat', 'frog'],
  tick(entity, world, dt) {
    const unit = world.unit
    const phase = entity.data.phase ?? 0
    let pull = 0
    let neighbours = 0

    entity.data.croak = Math.max(0, (entity.data.croak ?? 0) - dt)
    entity.fx = (entity.data.croak ?? 0) > 0 ? 'chorus' : ''

    for (const other of world.entities) {
      if (other === entity || other.species !== 'firefly' || other.dying) {
        continue
      }

      if (Math.hypot(other.x - entity.x, other.y - entity.y) < unit * 16) {
        pull += Math.sin((other.data.phase ?? 0) - phase)
        neighbours += 1
      }
    }

    const drift = neighbours > 0 ? (coupling * pull) / neighbours : 0
    const croakBoost = (entity.data.croak ?? 0) > 0 ? 2.2 : 1
    entity.data.phase =
      (phase + ((entity.data.frequency ?? 3) * croakBoost + drift) * dt) % (Math.PI * 2)

    wander(entity, world, dt, unit * 0.8, world.groundY - unit * 9, world.groundY - unit, 1)
    integrate(entity, dt)
    faceTravel(entity, 2)
    keepInSky(entity, world, world.skyTop, world.groundY - unit * 0.5)
  },
}

const owl: EcoSpecies = {
  anchor: 'center',
  asset: ecoAsset('owl'),
  idle: 'flap',
  init(entity, world) {
    entity.y = between(world.skyTop + world.unit * 2, world.height * 0.32)
    entity.data.cool = between(1.4, 3)
  },
  layer: 'front',
  play: { speed: 7.5 },
  size: [3.4, 4.4],
  state: 'glide',
  strongVs: ['bat', 'moth', 'frog'],
  tags: ['owl', 'predator'],
  weakTo: ['swan', 'shooting-star'],
  tick(entity, world, dt) {
    const unit = world.unit
    const swanThreat = world.nearest(entity, isSwan, Math.max(unit * 28, world.height * 0.55))

    if (swanThreat) {
      entity.targetId = null
      entity.fx = 'dazed'
      flee(entity, swanThreat, unit * 5.8, dt, 4)
      integrate(entity, dt)
      faceTravel(entity)
      tiltToVelocity(entity, 30)
      keepInSky(entity, world, world.skyTop, world.height * 0.42)
      world.setState(entity, 'glide')
      return
    }

    if (entity.fx === 'dazed') {
      entity.fx = ''
    }

    if (entity.state === 'hoot') {
      entity.vx *= 0.9
      entity.vy *= 0.9
      entity.lift = Math.sin(entity.t * 7) * unit * 0.16
      integrate(entity, dt)

      if (entity.t > 1.35) {
        entity.lift = 0
        world.setState(entity, 'glide')
      }
      return
    }

    if (entity.state === 'swoop') {
      const target = world.byId(entity.targetId)

      if (!target || !isOwlPrey(target)) {
        world.setState(entity, 'glide')
        return
      }

      const targetY =
        target.anchor === 'bottom' ? target.y - world.heightOf(target) * 0.45 : target.y

      steer(entity, target.x, targetY, unit * 10, dt, 3.2)
      integrate(entity, dt)
      faceTravel(entity)
      tiltToVelocity(entity, 38)

      if (
        eatIfClose(entity, target, world, isBat(target) || isFrog(target) ? 1.9 : 1.55) ||
        entity.t > 3.2
      ) {
        entity.data.cool = between(2.5, 4.5)
        entity.data.goalX = clamp(entity.x + entity.facing * unit * 8, 0, world.width)
        entity.data.goalY = between(world.skyTop + unit, world.height * 0.34)
        entity.data.goalAt = world.time + between(3, 5)
        world.setState(entity, 'glide')
      }
      return
    }

    const ceiling = world.height * 0.42
    const climbing = entity.y > ceiling

    wander(
      entity,
      world,
      dt,
      unit * (climbing ? 4.5 : 2),
      world.skyTop + unit,
      world.height * 0.38,
      climbing ? 2.4 : 1.2,
    )
    integrate(entity, dt)
    faceTravel(entity)
    tiltToVelocity(entity, climbing ? 30 : 14)
    keepInSky(entity, world, world.skyTop, Math.max(ceiling, Math.min(entity.y, world.groundY)))
    entity.lift = Math.sin(world.time * 2 + entity.id) * unit * 0.1
    entity.data.cool = (entity.data.cool ?? 0) - dt

    if (chance(0.03, dt)) {
      world.setState(entity, 'hoot')
      return
    }

    if ((entity.data.cool ?? 0) > 0) {
      return
    }

    const mothTarget = world.nearest(entity, isMoth, Math.max(world.width, world.height) * 0.7)
    const batTarget = world.nearest(entity, isBat, unit * 24)
    const frogTarget = world.nearest(entity, isFrog, unit * 34)
    const target =
      frogTarget && Math.random() < 0.38
        ? frogTarget
        : batTarget && Math.random() < 0.24
          ? batTarget
          : (mothTarget ?? batTarget ?? frogTarget)

    if (target) {
      entity.targetId = target.id
      world.setState(entity, 'swoop')
    } else {
      entity.data.cool = between(1, 2)
    }
  },
}

const bat: EcoSpecies = {
  anchor: 'center',
  asset: ecoAsset('bat'),
  idle: 'flap',
  init(entity, world) {
    entity.y = between(world.skyTop + world.unit * 2, world.height * 0.48)
    entity.data.goalAt = 0
  },
  layer: 'front',
  play: { speed: 8 },
  size: [2.2, 3],
  state: 'flutter',
  strongVs: ['moth', 'firefly', 'lantern'],
  tags: ['bat', 'predator'],
  weakTo: ['owl', 'swan'],
  tick(entity, world, dt) {
    const unit = world.unit
    const owlThreat = world.nearest(entity, isOwl, unit * 20)
    const swanThreat = world.nearest(entity, isSwan, Math.max(unit * 28, world.height * 0.55))
    const threat = owlThreat ?? swanThreat

    if (threat) {
      world.setState(entity, 'flee')
      flee(entity, threat, unit * 7.6, dt, 7)
      entity.vy += Math.sin(world.time * 14 + entity.id) * unit * dt * 2
    } else {
      const prey = world.nearest(entity, isBatPrey(world), Math.max(unit * 28, world.width * 0.3))

      if (prey) {
        world.setState(entity, 'hunt')
        entity.targetId = prey.id
        steer(entity, prey.x, prey.y, unit * 6.4, dt, 4.6)
        eatIfClose(entity, prey, world, 1.25)
      } else {
        world.setState(entity, 'flutter')

        if ((entity.data.goalAt ?? 0) < world.time) {
          entity.data.goalX = between(world.width * 0.05, world.width * 0.95)
          entity.data.goalY = between(world.skyTop + unit, world.groundY - unit * 4)
          entity.data.goalAt = world.time + between(0.55, 1.35)
        }

        steer(
          entity,
          entity.data.goalX ?? entity.x,
          entity.data.goalY ?? entity.y,
          unit * between(3.2, 5),
          dt,
          5,
        )
      }
    }

    entity.vx += Math.sin(world.time * 9 + entity.id) * unit * dt * 1.4
    entity.vy += Math.cos(world.time * 11 + entity.id) * unit * dt * 1.1
    integrate(entity, dt)
    faceTravel(entity, 1)
    tiltToVelocity(entity, 26)
    keepInSky(entity, world, world.skyTop, world.groundY - unit * 2)
  },
}

const swan: EcoSpecies = {
  anchor: 'bottom',
  asset: ecoAsset('swan'),
  idle: 'bob',
  init(entity, world) {
    takeLane(entity)
    entity.y = waterLine(entity, world)
    entity.data.nextDip = between(4, 9)
  },
  layer: 'front',
  play: {
    speed: 3.6,
    steer(entity, world, input, dt) {
      moveOnWater(entity, world, input, dt)
      entity.y += world.unit * 0.12
    },
  },
  size: [4.2, 5.3],
  state: 'glide',
  strongVs: ['bat', 'owl', 'frog'],
  tags: ['swan'],
  weakTo: ['boat', 'shooting-star'],
  tick(entity, world, dt) {
    const unit = world.unit
    const margin = unit * 2
    entity.y = waterLine(entity, world) + unit * 0.12

    if (entity.state === 'takeoff') {
      entity.lift = Math.min(unit * 5.5, entity.lift + unit * 5.2 * dt)
      entity.x += entity.facing * unit * 2.1 * dt
      entity.tilt = -8 * entity.facing

      if (entity.t > 1.1) {
        world.setState(entity, 'circle')
      }
      return
    }

    if (entity.state === 'circle') {
      entity.lift = unit * (4.2 + Math.sin(world.time * 3.2 + entity.id) * 0.8)
      entity.x += entity.facing * unit * 1.9 * dt
      entity.tilt = Math.sin(world.time * 2.4 + entity.id) * 9

      if (entity.x < margin) {
        entity.facing = 1
      } else if (entity.x > world.width - margin) {
        entity.facing = -1
      }

      if (entity.t > 4.3) {
        world.setState(entity, 'land')
      }
      return
    }

    if (entity.state === 'land') {
      entity.lift = Math.max(0, entity.lift - unit * 4.2 * dt)
      entity.tilt *= 0.9

      if (entity.lift <= unit * 0.1) {
        entity.lift = 0
        world.setState(entity, 'glide')
      }
      return
    }

    const jumpingFrog = world.nearest(
      entity,
      (other) => isFrog(other) && other.state === 'hop',
      unit * 9,
    )
    const closeBoat = world.nearest(entity, isBoat, world.widthOf(entity) * 0.8)

    if (jumpingFrog || closeBoat) {
      entity.facing = (jumpingFrog ?? closeBoat)!.x >= entity.x ? -1 : 1
      world.setState(entity, 'takeoff')
      return
    }

    if (entity.state === 'dip') {
      entity.vx *= 0.92
      entity.x += entity.vx * dt
      entity.lift = Math.sin(entity.t * 5) * unit * 0.04

      if (entity.t > 1.5) {
        entity.data.nextDip = between(5, 10)
        world.setState(entity, 'glide')
      }
      return
    }

    const boatFriend = world.nearest(entity, isBoat, Math.max(world.width, unit * 44))

    if (boatFriend) {
      const followX = clamp(
        boatFriend.x - boatFriend.facing * unit * 8,
        margin,
        world.width - margin,
      )
      const gap = followX - entity.x
      entity.facing = gap >= 0 ? 1 : -1
      entity.vx += (clamp(gap, -unit * 2, unit * 2) * 0.35 - entity.vx) * Math.min(1, dt * 1.6)
    } else {
      entity.vx += (entity.facing * unit * 0.28 - entity.vx) * Math.min(1, dt)
    }

    entity.x += entity.vx * dt
    entity.lift = Math.sin(world.time * 1.6 + entity.id) * unit * 0.07
    entity.tilt = Math.sin(world.time * 1.1 + entity.id) * 2

    if (entity.x < margin) {
      entity.x = margin
      entity.facing = 1
    } else if (entity.x > world.width - margin) {
      entity.x = world.width - margin
      entity.facing = -1
    }

    entity.data.nextDip = (entity.data.nextDip ?? 6) - dt

    if ((entity.data.nextDip ?? 0) <= 0) {
      world.setState(entity, 'dip')
    }
  },
}

const lilyPad: EcoSpecies = {
  anchor: 'bottom',
  asset: ecoAsset('lily-pad'),
  countAs: null,
  init(entity, world) {
    takeLane(entity)
    entity.y = waterLine(entity, world) + world.unit * 0.22
    entity.data.life = entity.user ? 80 : between(42, 72)
  },
  layer: 'front',
  size: [3.2, 4.4],
  state: 'float',
  tags: ['plant'],
  tick(entity, world, dt) {
    entity.y = waterLine(entity, world) + world.unit * 0.22
    entity.lift = Math.sin(world.time * 1.1 + entity.id) * world.unit * 0.035
    entity.tilt = Math.sin(world.time * 0.8 + entity.id) * 2
    entity.data.life = (entity.data.life ?? 55) - dt

    if (
      !entity.user &&
      (entity.data.life ?? 0) <= 0 &&
      !world.nearest(entity, isFrog, world.unit * 2.3)
    ) {
      world.remove(entity)
    }
  },
}

const lilyFrog: EcoSpecies = {
  anchor: 'bottom',
  asset: ecoAsset('lily-frog'),
  idle: 'bob',
  init(entity, world) {
    takeLane(entity)
    entity.y = waterLine(entity, world)
    entity.data.nextHop = between(3.5, 7)
    entity.data.nextCroak = between(1.5, 4.5)
    ensurePad(entity, world)
  },
  layer: 'front',
  play: {
    hop: { height: 1.5, rate: 1.4 },
    look: (entity, world, moving) => ({
      state: moving || entity.lift > 0 ? 'hop' : 'sit',
    }),
    speed: 5,
    steer(entity, world, input, dt) {
      moveOnWater(entity, world, input, dt)
      entity.y -= world.unit * 0.1

      if (!input.moving && !entity.data.playHop) {
        ensurePad(entity, world)
      }
    },
    take(entity) {
      entity.data.tongue = 0
      entity.data.ate = 0
    },
  },
  rest(entity, world) {
    entity.y = waterLine(entity, world)
    entity.lift = 0
  },
  size: [2.6, 3.4],
  state: 'sit',
  style: (entity) => ({
    '--frog-tongue': `${entity.data.tongue ?? 0}rem`,
    '--frog-tongue-angle': `${entity.data.tongueAngle ?? 0}deg`,
  }),
  strongVs: ['moth', 'firefly', 'boat'],
  tags: ['frog', 'predator'],
  weakTo: ['swan', 'owl'],
  tick(entity, world, dt) {
    const unit = world.unit
    entity.y = waterLine(entity, world) - unit * 0.1

    if (entity.state === 'hop') {
      const p = clamp(entity.t / (entity.data.hopFor ?? 0.9), 0, 1)
      const start = entity.data.startX ?? entity.x
      const target = entity.data.targetX ?? entity.x
      entity.x = start + (target - start) * p
      entity.lift = Math.sin(p * Math.PI) * unit * 2.1
      entity.facing = target >= start ? 1 : -1

      if (p >= 1) {
        entity.lift = 0
        ensurePad(entity, world)
        entity.data.nextHop = between(4, 8)
        world.setState(entity, 'sit')
      }
      return
    }

    if (entity.state === 'snap') {
      const prey = world.byId(entity.targetId)

      if (prey) {
        aimLilyTongue(entity, prey, world, 15)

        if (entity.t > 0.12 && (entity.data.ate ?? 0) <= 0) {
          entity.data.ate = 1

          if (isLowPrey(world)(prey)) {
            const aim = aimLilyTongue(entity, prey, world, 15)
            const gap = Math.hypot(prey.x - aim.mouth.x, aim.targetY - aim.mouth.y)

            if (gap <= (entity.data.tongue ?? 0) * unit + world.widthOf(prey) * 0.24) {
              world.kill(prey)
              entity.data.meals = (entity.data.meals ?? 0) + 1
            }
          }
        }
      }

      if (entity.t > 0.44) {
        entity.data.tongue = 0
        entity.data.ate = 0
        world.setState(entity, 'sit')
      }
      return
    }

    if (entity.state === 'croak') {
      entity.fx = 'croak'
      entity.data.tongue = 0
      entity.lift = Math.sin(entity.t * 10) * unit * 0.05

      for (const fireflyEntity of world.within(entity.x, entity.y, unit * 30, isFirefly)) {
        fireflyEntity.data.phase = 0
        fireflyEntity.data.croak = Math.max(fireflyEntity.data.croak ?? 0, 1.2)
      }

      if (entity.t > 1.1) {
        entity.fx = ''
        entity.lift = 0
        entity.data.nextCroak = between(6, 12)
        world.setState(entity, 'sit')
      }
      return
    }

    ensurePad(entity, world)
    entity.data.nextHop = (entity.data.nextHop ?? 5) - dt
    entity.data.nextCroak = (entity.data.nextCroak ?? 4) - dt
    entity.lift = Math.sin(world.time * 1.4 + entity.id) * unit * 0.04

    const prey = world.nearest(lilyFrogMouth(entity, world), isLowPrey(world), unit * 20)

    if (prey && chance(4.8, dt)) {
      entity.targetId = prey.id
      aimLilyTongue(entity, prey, world, 15)
      world.setState(entity, 'snap')
      return
    }

    if ((entity.data.nextCroak ?? 0) <= 0) {
      world.setState(entity, 'croak')
      return
    }

    if ((entity.data.nextHop ?? 0) <= 0) {
      const nearSwan = world.nearest(entity, isSwan, unit * 10)
      const huntPrey = world.nearest(entity, isLowPrey(world), unit * 38)
      const away = nearSwan
        ? nearSwan.x >= entity.x
          ? -1
          : 1
        : huntPrey
          ? huntPrey.x >= entity.x
            ? 1
            : -1
          : Math.random() < 0.5
            ? -1
            : 1
      entity.data.startX = entity.x
      entity.data.targetX = clamp(
        huntPrey
          ? entity.x + clamp(huntPrey.x - entity.x, -unit * 9.5, unit * 9.5)
          : entity.x + away * between(4, 9) * unit,
        unit * 2,
        world.width - unit * 2,
      )
      entity.data.hopFor = between(0.72, 1.05)
      ensurePad({ ...entity, x: entity.data.targetX ?? entity.x } as EcoEntity, world)
      world.setState(entity, 'hop')
    }
  },
}

export const nightSpecies = {
  bat,
  boat,
  firefly,
  impact,
  lantern,
  'lily-frog': lilyFrog,
  'lily-pad': lilyPad,
  moth,
  owl,
  'shooting-star': shootingStar,
  swan,
}
