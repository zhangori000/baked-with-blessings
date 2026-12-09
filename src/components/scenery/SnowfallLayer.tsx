'use client'

import { useEffect, useRef } from 'react'

import { cn } from '@/utilities/cn'

import { sceneBackdropLines } from './ecosystem/backdropLines'
import { snowfallToneOf, type SceneTone } from './menuHeroScenery'
import './snowfall.css'

type SnowfallDepth = 'back' | 'front'
type SnowfallTone = ReturnType<typeof snowfallToneOf>

type Flake = {
  alpha: number
  /** How much of the wind this flake takes: light flakes are carried further. */
  drift: number
  fall: number
  /** A flurry flake melts at this height. Ambient flakes never melt: they wrap around. */
  floor: number
  flutterPhase: number
  flutterRate: number
  life: number
  radius: number
  /** Its own sideways speed, so a flurry fans out as it falls instead of staying a column. */
  slide: number
  sprite: number
  swayPhase: number
  swayRate: number
  swayReach: number
  x: number
  y: number
}

type Column = { height: number; left: number; top: number; width: number }

const between = (min: number, max: number) => min + Math.random() * (max - min)

/*
 * One wind for the whole page, so the snow behind the creatures and the snow in front of
 * them lean the same way. It is a slow sum of three waves: the snow leans, straightens,
 * leans the other way, and never repeats in a way the eye can follow.
 */
const wind = {
  lean: (Math.random() < 0.5 ? -1 : 1) * between(0.2, 0.42),
  phases: [between(0, 6.28), between(0, 6.28), between(0, 6.28)],
}

const windAt = (time: number) =>
  wind.lean +
  0.55 * Math.sin(time * 0.13 + wind.phases[0]) +
  0.3 * Math.sin(time * 0.057 + wind.phases[1]) +
  0.15 * Math.sin(time * 0.37 + wind.phases[2])

// A gust is a soft wave that crosses the scene: flakes on one side lean before the other side
// does, which is what makes falling snow look like it is carried by air.
const gustAt = (time: number, x: number) =>
  0.34 * Math.sin(x * 0.0046 - time * 0.42 + wind.phases[1]) +
  0.16 * Math.sin(x * 0.011 + time * 0.71 + wind.phases[2])

const tuningByDepth = {
  back: {
    ambientMax: 340,
    ambientMin: 84,
    areaPerFlake: 3800,
    flurryCap: 520,
    flurryPerPixel: 0.15,
    windSpeed: 30,
  },
  front: {
    ambientMax: 54,
    ambientMin: 13,
    areaPerFlake: 22000,
    flurryCap: 110,
    flurryPerPixel: 0.028,
    windSpeed: 48,
  },
} as const

const spriteSize = 64
const flurrySelector = ".ecoThing[data-species='cloud'][data-state='rain'] .ecoRain"

/**
 * Three flakes at three distances from the lens: in focus, soft, and a blurred disc for the
 * ones that pass close by. On a pale daytime backdrop a white flake would vanish, so the day
 * set carries a cool shadow around its edge.
 */
const paintSprites = (tone: SnowfallTone) => {
  const cores: [number, number][][] = [
    [
      [0, 1],
      [0.4, 0.96],
      [0.62, 0.34],
      [1, 0],
    ],
    [
      [0, 1],
      [0.3, 0.8],
      [0.66, 0.26],
      [1, 0],
    ],
    [
      [0, 0.92],
      [0.55, 0.78],
      [0.82, 0.28],
      [1, 0],
    ],
  ]

  return cores.map((stops) => {
    const sprite = document.createElement('canvas')

    sprite.width = spriteSize
    sprite.height = spriteSize

    const context = sprite.getContext('2d')

    if (!context) {
      return sprite
    }

    const half = spriteSize / 2

    const day = tone === 'day'

    if (day) {
      // The shadow sits below the flake, not around it: a ring would read as a bubble.
      const shade = context.createRadialGradient(half, half + 7, 0, half, half + 7, half * 0.74)

      shade.addColorStop(0, 'rgba(72, 108, 150, 0.46)')
      shade.addColorStop(0.6, 'rgba(72, 108, 150, 0.24)')
      shade.addColorStop(1, 'rgba(72, 108, 150, 0)')
      context.fillStyle = shade
      context.fillRect(0, 0, spriteSize, spriteSize)
    }

    const centre = day ? half - 3 : half
    const core = context.createRadialGradient(
      half,
      centre,
      0,
      half,
      centre,
      day ? half * 0.7 : half,
    )

    for (const [offset, alpha] of stops) {
      core.addColorStop(offset, `rgba(255, 255, 255, ${alpha})`)
    }

    context.fillStyle = core
    context.fillRect(0, 0, spriteSize, spriteSize)

    return sprite
  })
}

const ambientFlake = (depth: SnowfallDepth, scale: number): Omit<Flake, 'x' | 'y'> => {
  const roll = Math.random()
  const shared = {
    floor: Number.POSITIVE_INFINITY,
    flutterPhase: between(0, 6.28),
    flutterRate: between(0.5, 1.6),
    life: 10,
    slide: 0,
    swayPhase: between(0, 6.28),
    swayRate: between(0.35, 1.05),
  }

  if (depth === 'front') {
    return roll < 0.7
      ? {
          ...shared,
          alpha: between(0.4, 0.74),
          drift: between(0.9, 1.3),
          fall: between(44, 76),
          radius: between(8, 14) * scale,
          sprite: 1,
          swayReach: between(16, 36) * scale,
        }
      : {
          ...shared,
          alpha: between(0.16, 0.34),
          drift: between(1.1, 1.5),
          fall: between(58, 94),
          radius: between(14, 26) * scale,
          sprite: 2,
          swayReach: between(22, 48) * scale,
        }
  }

  if (roll < 0.56) {
    return {
      ...shared,
      alpha: between(0.55, 0.95),
      drift: between(0.55, 0.9),
      fall: between(15, 32),
      radius: between(2, 3.6) * scale,
      sprite: 0,
      swayReach: between(5, 14) * scale,
    }
  }

  return roll < 0.9
    ? {
        ...shared,
        alpha: between(0.5, 0.9),
        drift: between(0.75, 1.1),
        fall: between(24, 46),
        radius: between(3.6, 6) * scale,
        sprite: 1,
        swayReach: between(9, 22) * scale,
      }
    : {
        ...shared,
        alpha: between(0.34, 0.68),
        drift: between(0.9, 1.25),
        fall: between(34, 58),
        radius: between(6, 9.5) * scale,
        sprite: 1,
        swayReach: between(14, 30) * scale,
      }
}

const flurryFlake = (depth: SnowfallDepth, column: Column, scale: number): Flake => {
  const front = depth === 'front'
  const radius = (front ? between(6.5, 11.5) : between(2.4, 5.8)) * scale

  return {
    alpha: front ? between(0.42, 0.72) : between(0.6, 0.95),
    drift: between(0.8, 1.3),
    fall: front ? between(66, 116) : between(46, 92),
    floor: column.top + column.height - between(0, 12),
    flutterPhase: between(0, 6.28),
    flutterRate: between(0.6, 1.8),
    life: 0,
    radius,
    slide: between(-17, 17),
    sprite: front || radius > 3.4 * scale ? 1 : 0,
    swayPhase: between(0, 6.28),
    swayRate: between(0.5, 1.3),
    swayReach: between(6, 18) * scale,
    // Two rolls added together: most flakes leave from the middle of the cloud.
    x: column.left + column.width * (0.5 + (Math.random() + Math.random() - 1) * 0.5),
    // The front sheet is drawn over the cloud, so its flakes start below the cloud's belly.
    y: column.top + (front ? column.width * 0.34 : 6) + between(0, 14),
  }
}

/**
 * Falling snow for the winter sceneries, drawn on a canvas so that no two flakes behave
 * alike. `back` sits between the painted backdrop and the creatures (many small flakes);
 * `front` sits over the creatures (a few large, out-of-focus ones).
 *
 * Every flake has its own size, speed, sway and shimmer, and all of them ride one slowly
 * shifting wind. A snow cloud that is letting down a flurry (`data-state="rain"`) adds its
 * own flakes under itself: the layer reads the cloud's hidden column element for where.
 */
export function SnowfallLayer({
  className,
  depth = 'back',
  scene,
}: {
  className?: string
  depth?: SnowfallDepth
  /** Decides the flakes' look (day or night) and where open water stops them. */
  scene: SceneTone
}) {
  const rootRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const root = rootRef.current
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')

    if (!root || !canvas || !context) {
      return
    }

    const tuning = tuningByDepth[depth]
    const sprites = paintSprites(snowfallToneOf(scene))
    const stillness = window.matchMedia('(prefers-reduced-motion: reduce)')
    const ambient: Flake[] = []
    let flurries: Flake[] = []
    let columns: Column[] = []
    let width = 0
    let height = 0
    // Ambient snow falls to the bottom of the scene, or to the water surface if there is one.
    let reach = 0
    let melts = false
    let scale = 1
    let time = between(0, 600)
    let frame = 0
    let last = 0
    let sinceColumns = 1
    let onScreen = true

    // The creatures live in sibling layers of the same scene, a level or two up.
    const sceneOf = () => {
      let node: HTMLElement | null = root.parentElement

      for (let step = 0; node && step < 4; step += 1) {
        if (node.querySelector('.ecoLayer')) {
          return node
        }

        node = node.parentElement
      }

      return null
    }

    const readColumns = () => {
      const scene = sceneOf()

      if (!scene) {
        columns = []
        return
      }

      const box = canvas.getBoundingClientRect()

      columns = Array.from(scene.querySelectorAll<HTMLElement>(flurrySelector))
        .map((element) => {
          const rect = element.getBoundingClientRect()

          return {
            height: rect.height,
            left: rect.left - box.left,
            top: rect.top - box.top,
            width: rect.width,
          }
        })
        .filter((column) => column.width > 8 && column.height > 40)
    }

    const draw = (flake: Flake, fade: number) => {
      const sway = Math.sin(time * flake.swayRate + flake.swayPhase) * flake.swayReach
      const shimmer = 0.86 + 0.14 * Math.sin(time * flake.flutterRate * 1.7 + flake.swayPhase)

      context.globalAlpha = flake.alpha * shimmer * fade
      context.drawImage(
        sprites[flake.sprite],
        flake.x + sway - flake.radius,
        flake.y - flake.radius,
        flake.radius * 2,
        flake.radius * 2,
      )
    }

    const paint = () => {
      context.clearRect(0, 0, width, height)

      for (const flake of ambient) {
        draw(flake, melts ? Math.min(1, Math.max(0, (reach - flake.y) / 30)) : 1)
      }

      for (const flake of flurries) {
        const arriving = Math.min(1, flake.life / 0.4)
        const melting = Math.min(1, Math.max(0, (flake.floor - flake.y) / 36))

        draw(flake, arriving * melting)
      }

      context.globalAlpha = 1
    }

    const step = (dt: number) => {
      time += dt

      const breeze = windAt(time)
      const margin = 60

      for (const flake of ambient) {
        const flutter = 1 + 0.24 * Math.sin(time * flake.flutterRate + flake.flutterPhase)
        const push = breeze + gustAt(time, flake.x)

        // A flake caught in a gust is carried sideways and falls a little slower.
        flake.y += flake.fall * flutter * (1 - 0.16 * Math.min(1, Math.abs(push))) * dt
        flake.x += push * tuning.windSpeed * flake.drift * dt

        if (flake.y - (melts ? 0 : flake.radius) > reach) {
          flake.y = -flake.radius - between(0, 50)
          flake.x = between(-margin, width + margin)
        }

        if (flake.x < -margin) {
          flake.x += width + margin * 2
        } else if (flake.x > width + margin) {
          flake.x -= width + margin * 2
        }
      }

      sinceColumns += dt

      if (sinceColumns > 0.14) {
        sinceColumns = 0
        readColumns()
      }

      for (const column of columns) {
        const wanted = tuning.flurryPerPixel * column.width * dt
        const count = Math.floor(wanted) + (Math.random() < wanted % 1 ? 1 : 0)

        for (let index = 0; index < count && flurries.length < tuning.flurryCap; index += 1) {
          flurries.push(flurryFlake(depth, column, scale))
        }
      }

      if (flurries.length > 0) {
        for (const flake of flurries) {
          const flutter = 1 + 0.2 * Math.sin(time * flake.flutterRate + flake.flutterPhase)

          flake.life += dt
          flake.y += flake.fall * flutter * dt
          flake.x +=
            ((breeze + gustAt(time, flake.x)) * tuning.windSpeed * flake.drift + flake.slide) * dt
        }

        flurries = flurries.filter((flake) => flake.y < flake.floor && flake.life < 40)
      }
    }

    const tick = (now: number) => {
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016)

      last = now
      step(dt)
      paint()
      frame = window.requestAnimationFrame(tick)
    }

    const stop = () => {
      window.cancelAnimationFrame(frame)
      frame = 0
      last = 0
    }

    const start = () => {
      stop()

      // Visitors who ask for less motion get the snow hanging in the air, not falling.
      if (stillness.matches) {
        flurries = []
        paint()
        return
      }

      if (onScreen && !document.hidden) {
        frame = window.requestAnimationFrame(tick)
      }
    }

    const resize = () => {
      const rect = root.getBoundingClientRect()
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      const previousWidth = width
      const previousReach = reach

      width = rect.width
      height = rect.height

      if (width === 0 || height === 0) {
        return
      }

      const lines = sceneBackdropLines(scene, rect)

      melts = Boolean(lines?.hasWater)
      reach = lines?.hasWater ? lines.waterY : height

      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      scale = width < 640 ? 0.82 : 1

      // Fewer flakes where they have less sky to fall through.
      const share = reach / height
      const wanted = Math.round(
        Math.min(
          tuning.ambientMax,
          Math.max(tuning.ambientMin * share, (width * reach) / tuning.areaPerFlake),
        ),
      )

      for (const flake of ambient) {
        flake.x *= previousWidth ? width / previousWidth : 1
        flake.y *= previousReach ? reach / previousReach : 1
      }

      while (ambient.length < wanted) {
        ambient.push({
          ...ambientFlake(depth, scale),
          x: between(-40, width + 40),
          y: between(-20, reach),
        })
      }

      ambient.length = wanted
      paint()
    }

    const watcher = new ResizeObserver(() => {
      resize()

      if (!frame) {
        start()
      }
    })
    const viewer = new IntersectionObserver(([entry]) => {
      onScreen = entry?.isIntersecting ?? true
      start()
    })

    resize()
    start()
    watcher.observe(root)
    viewer.observe(root)
    document.addEventListener('visibilitychange', start)
    stillness.addEventListener('change', start)

    return () => {
      stop()
      watcher.disconnect()
      viewer.disconnect()
      document.removeEventListener('visibilitychange', start)
      stillness.removeEventListener('change', start)
    }
  }, [depth, scene])

  return (
    <div
      aria-hidden="true"
      className={cn('snowfallLayer', `snowfallLayer--${depth}`, className)}
      ref={rootRef}
    >
      <canvas className="snowfallCanvas" ref={canvasRef} />
    </div>
  )
}
