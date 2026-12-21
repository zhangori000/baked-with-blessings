'use client'

import { useEffect, useRef, type RefObject } from 'react'

/**
 * Where Play wants the room to look. The thing is found again on every frame,
 * so the ring follows it when it moves or is drawn afresh. A selector that
 * finds several things gets one ring round all of them.
 */
export type Guide = {
  selector: string
  /** round: an oval, for a pot. pill: for a button or one line. box: for a card. */
  shape: 'box' | 'pill' | 'round'
}

type PitchGuideProps = {
  guide: Guide | null
  /** The page the ring is drawn on. It must be the ring's positioned parent. */
  root: RefObject<HTMLElement | null>
}

type Box = { height: number; left: number; top: number; width: number }

/** The room the ring leaves round what it circles, in pixels. */
const room = { box: 8, pill: 11, round: 5 }

/** The slide controls stay stuck to the top of a phone and cover this much, in pixels. */
const coveredTop = 84

/**
 * A ring that moves to one thing at a time while the story plays, so a room
 * knows where to look. It is only a picture: nothing can be pressed through it
 * or on it, and a screen reader is told what happened by the page itself.
 */
export function PitchGuide({ guide, root }: PitchGuideProps) {
  const ring = useRef<HTMLSpanElement>(null)
  /** Where the ring is drawn now, so it glides from the last thing to the next. */
  const at = useRef<Box | null>(null)

  useEffect(() => {
    const element = ring.current
    const page = root.current
    if (!element || !page) return

    if (!guide) {
      element.dataset.on = 'false'
      at.current = null
      return
    }

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0
    let last = performance.now()
    let shown = false

    const draw = (now: number) => {
      frame = window.requestAnimationFrame(draw)
      const targets = [...page.querySelectorAll(guide.selector)]
      const first = targets[0]
      if (!first) {
        element.dataset.on = 'false'
        at.current = null
        return
      }

      // One box round everything the selector finds.
      const around = { bottom: -Infinity, left: Infinity, right: -Infinity, top: Infinity }
      for (const target of targets) {
        const box = target.getBoundingClientRect()
        if (box.width === 0 && box.height === 0) continue
        around.bottom = Math.max(around.bottom, box.bottom)
        around.left = Math.min(around.left, box.left)
        around.right = Math.max(around.right, box.right)
        around.top = Math.min(around.top, box.top)
      }
      const size = { height: around.bottom - around.top, width: around.right - around.left }
      // Everything it found is hidden, so there is nothing to go round.
      if (!Number.isFinite(size.width)) {
        element.dataset.on = 'false'
        at.current = null
        return
      }

      // On a phone the thing may be off screen. Bring it to the middle once.
      if (!shown) {
        shown = true
        if (around.top < coveredTop || around.bottom > window.innerHeight) {
          first.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' })
        }
      }

      const origin = page.getBoundingClientRect()
      const pad = room[guide.shape]
      // An oval has to be bigger than a box to go round the same thing.
      const grow = guide.shape === 'round' ? 1.1 : 1
      const width = size.width * grow + pad * 2
      const height = size.height * grow + pad * 2
      const want: Box = {
        height,
        left: around.left - origin.left + size.width / 2 - width / 2,
        top: around.top - origin.top + size.height / 2 - height / 2,
        width,
      }

      const from = at.current
      const ease = from && !still ? 1 - Math.exp(-(now - last) / 110) : 1
      last = now
      const next: Box = from
        ? {
            height: from.height + (want.height - from.height) * ease,
            left: from.left + (want.left - from.left) * ease,
            top: from.top + (want.top - from.top) * ease,
            width: from.width + (want.width - from.width) * ease,
          }
        : want
      at.current = next

      element.style.transform = `translate(${next.left}px, ${next.top}px)`
      element.style.width = `${next.width}px`
      element.style.height = `${next.height}px`
      element.dataset.on = 'true'
    }

    frame = window.requestAnimationFrame(draw)
    return () => window.cancelAnimationFrame(frame)
  }, [guide, root])

  return (
    <span
      aria-hidden="true"
      className="pitchGuide"
      data-on="false"
      data-shape={guide?.shape ?? 'round'}
      ref={ring}
    >
      {/* Drawn afresh for each new thing, so the glow pops once each time the ring lands. */}
      <span className="pitchGuideGlow" key={guide?.selector ?? 'none'} />
    </span>
  )
}
