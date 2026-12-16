'use client'

import Image from 'next/image'
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'

import { Media } from '@/components/Media'
import type { Media as MediaType } from '@/payload-types'

const HOP_MS = 720
/** How long the cookie rests on each step when all three are side by side. */
const REST_MS = 1150

const line = {
  fill: 'none',
  stroke: 'currentColor',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  strokeWidth: 3,
} as const

/** Where the cookie lands in a drawing. */
const Spot = ({ x, y }: { x: number; y: number }) => (
  <circle className="aboutSpot" cx={x} cy={y} data-spot="" r={18} />
)

const Ground = () => <line className="aboutGround" x1={6} x2={154} y1={101} y2={101} />

const OrderDrawing = () => (
  <>
    <path {...line} d="M46 73 L36 100 M46 73 L56 100" />
    <g className="aboutPerson">
      <g {...line}>
        <circle cx={46} cy={30} r={11} />
        <path d="M46 41 V73 M46 50 L66 55" />
      </g>
      <rect className="aboutPaperFill aboutPhone" height={21} rx={3.5} width={14} x={66} y={44} />
      <path {...line} className="aboutTapArm" d="M46 50 L32 64" />
    </g>
    <path className="aboutDots" d="M85 52 H96" />
    <Spot x={118} y={50} />
  </>
)

const BakeDrawing = () => (
  <>
    <path {...line} d="M46 74 L36 100 M46 74 L56 100 M46 53 L78 74 M78 76 H154" />
    <g className="aboutPerson">
      <g className="aboutHat">
        <ellipse className="aboutPaperFill" cx={46} cy={12} rx={14} ry={8} />
        <rect className="aboutPaperFill" height={7} rx={2} width={26} x={33} y={16} />
      </g>
      <g {...line}>
        <circle cx={46} cy={33} r={11} />
        <path d="M46 44 V74" />
      </g>
      <path {...line} className="aboutCheerArm" d="M46 53 L32 66" />
    </g>
    <path className="aboutSteam" d="M106 24 q-4 -5 0 -10 q4 -5 0 -10" />
    <path className="aboutSteam" d="M118 26 q-4 -5 0 -10 q4 -5 0 -10" />
    <path className="aboutSteam" d="M130 24 q-4 -5 0 -10 q4 -5 0 -10" />
    <Spot x={118} y={55} />
  </>
)

const MeetDrawing = () => (
  <>
    <g {...line}>
      <path d="M28 74 L18 100 M28 74 L38 100 M132 74 L122 100 M132 74 L142 100" />
      <g className="aboutPerson" style={{ ['--hips' as string]: '28px' }}>
        <circle cx={28} cy={32} r={11} />
        <path d="M28 43 V74" />
        <path className="aboutGiveArm" d="M28 53 L56 62" />
      </g>
      <g className="aboutPerson aboutPersonGlad" style={{ ['--hips' as string]: '132px' }}>
        <circle cx={132} cy={32} r={11} />
        <path d="M132 43 V74" />
        <path className="aboutTakeArm" d="M132 53 L104 62" />
      </g>
    </g>
    <path
      className="aboutHeart"
      d="M80 14 C 77 8, 67 9, 67 17 C 67 24, 76 29, 80 33 C 84 29, 93 24, 93 17 C 93 9, 83 8, 80 14 Z"
    />
    <Spot x={80} y={60} />
  </>
)

type AboutStepsProps = {
  cookie: { fallbackSrc: string; image?: MediaType | null } | null
  /** Ends the first step, so it always says how people pay right now. */
  payingText: string
}

/**
 * Order, bake, meet up. One real cookie from the menu hops through the three
 * drawings: down the page as a phone scrolls, or across once on a wide screen.
 * The people in each drawing do their part once the cookie reaches them.
 */
export function AboutSteps({ cookie, payingText }: AboutStepsProps) {
  const trailRef = useRef<HTMLDivElement>(null)
  const hopperRef = useRef<HTMLDivElement>(null)
  const landedRef = useRef(false)
  const tourRef = useRef<number[]>([])
  const grabRef = useRef<{ x: number; y: number } | null>(null)
  const carriedRef = useRef(false)
  const [stop, setStop] = useState({ step: 0 })
  const { step } = stop
  const setStep = (next: number) =>
    setStop((current) => (current.step === next ? current : { step: next }))

  const steps = [
    {
      bubble: 'One box of cookies, please!',
      Drawing: OrderDrawing,
      text: `Pick your cookies on the menu. ${payingText}`,
      title: 'You order',
    },
    {
      bubble: 'Fresh batch, coming right up!',
      Drawing: BakeDrawing,
      text: 'A small batch, made from scratch and baked the day it goes out.',
      title: 'We bake',
    },
    {
      bubble: 'See you nearby. Enjoy!',
      Drawing: MeetDrawing,
      text: 'We reach out to pick a time and a spot with you, then hand you your cookies.',
      title: 'We meet up',
    },
  ]

  const endTour = () => {
    tourRef.current.forEach((timer) => window.clearTimeout(timer))
    tourRef.current = []
  }

  // With a mouse the cookie can be picked up and dropped on any of the steps.
  const pickUp = (event: React.PointerEvent<HTMLDivElement>) => {
    carriedRef.current = false
    if (event.pointerType === 'touch' || event.button !== 0) return
    endTour()
    const box = event.currentTarget.getBoundingClientRect()
    grabRef.current = { x: event.clientX - box.left, y: event.clientY - box.top }
    event.currentTarget.getAnimations().forEach((animation) => animation.cancel())
    event.currentTarget.setPointerCapture(event.pointerId)
    event.currentTarget.dataset.held = ''
  }

  const carry = (event: React.PointerEvent<HTMLDivElement>) => {
    const trail = trailRef.current
    const grab = grabRef.current
    if (!trail || !grab) return

    const box = trail.getBoundingClientRect()
    carriedRef.current = true
    event.currentTarget.style.transform = `translate(${event.clientX - grab.x - box.left}px, ${
      event.clientY - grab.y - box.top
    }px)`
  }

  const letGo = (event: React.PointerEvent<HTMLDivElement>) => {
    const trail = trailRef.current
    const grab = grabRef.current
    if (!trail || !grab) return

    grabRef.current = null
    delete event.currentTarget.dataset.held
    if (!carriedRef.current) return

    const cookieBox = event.currentTarget.getBoundingClientRect()
    const distances = Array.from(trail.querySelectorAll('[data-spot]'), (spot) => {
      const box = spot.getBoundingClientRect()
      return Math.hypot(box.left - cookieBox.left, box.top - cookieBox.top)
    })
    setStop({ step: distances.indexOf(Math.min(...distances)) })
  }

  const boing = () => {
    if (carriedRef.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    hopperRef.current?.firstElementChild?.animate(
      [
        { easing: 'ease-out', transform: 'none' },
        { easing: 'ease-out', offset: 0.18, transform: 'translateY(8%) scale(1.2, 0.78)' },
        { easing: 'ease-in', offset: 0.48, transform: 'translateY(-70%) scale(0.92, 1.1)' },
        { offset: 0.76, transform: 'translateY(6%) scale(1.18, 0.82)' },
        { offset: 0.9, transform: 'translateY(-6%) scale(0.96, 1.05)' },
        { transform: 'none' },
      ],
      { duration: 620 },
    )
  }

  useEffect(() => {
    const trail = trailRef.current
    if (!trail) return

    const items = Array.from(trail.querySelectorAll('li'))
    const isSideBySide = () =>
      items[0]!.getBoundingClientRect().top === items.at(-1)!.getBoundingClientRect().top
    let toured = false

    const follow = () => {
      if (isSideBySide()) {
        const { bottom, top } = trail.getBoundingClientRect()
        if (toured || top > window.innerHeight * 0.65 || bottom < 0) return
        toured = true
        tourRef.current = items
          .slice(1)
          .map((_, index) => window.setTimeout(() => setStep(index + 1), REST_MS * (index + 1)))
        return
      }

      const reached = items.filter(
        (item) => item.getBoundingClientRect().top < window.innerHeight * 0.52,
      ).length
      setStep(Math.max(0, reached - 1))
    }

    follow()
    window.addEventListener('scroll', follow, { passive: true })
    window.addEventListener('resize', follow)
    return () => {
      window.removeEventListener('scroll', follow)
      window.removeEventListener('resize', follow)
      endTour()
    }
  }, [])

  useLayoutEffect(() => {
    const trail = trailRef.current
    const hopper = hopperRef.current
    if (!trail || !hopper) return

    const place = (hops: boolean) => {
      const spot = trail.querySelectorAll('[data-spot]')[stop.step]
      const cookieElement = hopper.firstElementChild
      if (!spot || !cookieElement) return

      const box = trail.getBoundingClientRect()
      const from = hopper.getBoundingClientRect()
      const to = spot.getBoundingClientRect()
      const target = `translate(${to.left - box.left}px, ${to.top - box.top}px)`
      hopper.getAnimations().forEach((animation) => animation.cancel())
      hopper.style.width = `${to.width}px`
      hopper.style.transform = target
      hopper.dataset.ready = ''

      if (!hops) return
      hopper.animate(
        [
          { transform: `translate(${from.left - box.left}px, ${from.top - box.top}px)` },
          { transform: target },
        ],
        { duration: HOP_MS, easing: 'cubic-bezier(0.45, 0, 0.45, 1)' },
      )
      cookieElement.animate(
        [
          { easing: 'ease-out', transform: 'none' },
          { easing: 'ease-out', offset: 0.14, transform: 'translateY(8%) scale(1.14, 0.84)' },
          { easing: 'ease-in', offset: 0.5, transform: 'translateY(-95%) rotate(190deg)' },
          { offset: 0.84, transform: 'translateY(6%) rotate(360deg) scale(1.18, 0.8)' },
          { offset: 0.93, transform: 'translateY(-8%) rotate(360deg) scale(0.95, 1.06)' },
          { transform: 'rotate(360deg)' },
        ],
        { duration: HOP_MS },
      )
    }

    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    place(landedRef.current && !calm)
    landedRef.current = true

    const observer = new ResizeObserver(() => {
      if (!hopper.getAnimations().length) place(false)
    })
    observer.observe(trail)
    return () => observer.disconnect()
  }, [stop])

  return (
    <div className="aboutTrail" ref={trailRef}>
      <ol className="aboutSteps">
        {steps.map(({ bubble, Drawing, text, title }, index) => (
          <li
            className="aboutStep"
            data-here={index === step ? '' : undefined}
            key={title}
            onPointerEnter={(event) => {
              if (event.pointerType !== 'mouse') return
              endTour()
              setStep(index)
            }}
          >
            <div aria-hidden="true" className="aboutStepStage" onClick={() => setStep(index)}>
              <p className="aboutBubble">{bubble}</p>
              <svg className="aboutDrawing" viewBox="0 0 160 104">
                <Ground />
                <Drawing />
              </svg>
            </div>
            <div className="aboutStepCopy">
              <h3 className="aboutStepTitle">{title}</h3>
              <p>{text}</p>
            </div>
          </li>
        ))}
      </ol>
      {cookie ? (
        <div
          aria-hidden="true"
          className="aboutHopper"
          onClick={boing}
          onLostPointerCapture={letGo}
          onPointerDown={pickUp}
          onPointerMove={carry}
          ref={hopperRef}
        >
          <span className="aboutHopperCookie">
            {cookie.image ? (
              <Media
                fill
                fullResolution
                htmlElement={null}
                imgClassName="aboutHopperImage"
                resource={cookie.image}
                size="200px"
              />
            ) : (
              <Image
                alt=""
                className="aboutHopperImage"
                fill
                sizes="200px"
                src={cookie.fallbackSrc}
                unoptimized
              />
            )}
          </span>
        </div>
      ) : null}
    </div>
  )
}
