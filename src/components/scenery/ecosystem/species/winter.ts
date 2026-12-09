import { between, pick } from '../behaviors'
import type { EcoSpecies } from '../types'

type CloudDesign = { maxWidth: number; minWidth: number; src: string }

// How long something stays "snowed on" after a flurry passes over it. A winter species reads
// `entity.data.snowed` (seconds left, counts down by itself here) to react: a snowman grows,
// a pine sags under fresh snow, a kid looks up and catches flakes.
export const snowedSeconds = 3

export const isSnowedOn = (entity: { data: Record<string, number> }) =>
  (entity.data.snowed ?? 0) > 0

/**
 * The cloud every winter scenery shares. It drifts like the ordinary cloud, but instead of
 * rain it lets down a flurry: everything standing under it is marked as snowed on, and any
 * fire under it goes out. It keeps the `rain` state name because the cloud's falling column
 * (`.ecoRain`) is shown by that state; `winter.css` repaints the column as snowflakes.
 */
export const snowCloudSpecies = (designs: readonly CloudDesign[]): EcoSpecies => ({
  anchor: 'center',
  asset: () => pick(designs).src,
  countAs: 'cloud',
  init(entity, world) {
    const design = designs.find((entry) => entry.src === entity.asset) ?? designs[0]

    entity.size = design ? between(design.minWidth, design.maxWidth) * 0.8 : 12
    entity.facing = 1
    entity.data.direction = Math.random() < 0.5 ? -1 : 1
    entity.data.speed = between(0.2, 0.44)
    entity.data.nextRain = between(2.5, 6)
    entity.y = between(world.skyTop, world.height * 0.22)
  },
  layer: 'back',
  size: [10, 14],
  state: 'drift',
  style: (entity, world) => ({
    // Snow stops at the water surface in a scenery that has one.
    '--eco-rain': `${Math.max(0, Math.round(Math.min(world.groundY, world.waterY) - entity.y))}px`,
  }),
  tags: ['cloud', 'snow'],
  tick(entity, world, dt) {
    const half = world.widthOf(entity) / 2

    entity.x += (entity.data.direction ?? 1) * (entity.data.speed ?? 0.3) * world.unit * dt

    if (entity.x > world.width + half) {
      entity.x = -half
    } else if (entity.x < -half) {
      entity.x = world.width + half
    }

    if (entity.state === 'drift' && entity.t > (entity.data.nextRain ?? 8)) {
      world.setState(entity, 'rain')
      entity.data.rainFor = between(7, 11)
      return
    }

    if (entity.state !== 'rain') {
      return
    }

    const reach = half * 0.62

    for (const other of world.entities) {
      if (other === entity || other.dying || Math.abs(other.x - entity.x) > reach) {
        continue
      }

      if (other.y < entity.y || world.has(other, 'cloud')) {
        continue
      }

      other.data.snowed = snowedSeconds

      if ((other.data.burn ?? 0) > 0) {
        other.data.burn = 0
      }

      if (world.has(other, 'fire')) {
        world.kill(other)
      }
    }

    if (entity.t > (entity.data.rainFor ?? 8)) {
      world.setState(entity, 'drift')
      entity.data.nextRain = between(9, 18)
    }
  },
})

/** Counts `data.snowed` down. Call it once at the top of a species tick that reads it. */
export function meltSnowed(entity: { data: Record<string, number> }, dt: number) {
  if ((entity.data.snowed ?? 0) > 0) {
    entity.data.snowed = Math.max(0, (entity.data.snowed ?? 0) - dt)
  }
}
