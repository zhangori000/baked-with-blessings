'use client'

import { ArrowDown, ArrowRight, LoaderCircle, Send } from 'lucide-react'
import Link from 'next/link'
import React, {
  createContext,
  use,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import {
  FLAVOR_WALL_IDEA_MAX,
  FLAVOR_WALL_NAME_MAX,
  FLAVOR_WALL_SIZE,
  type FlavorIdeaSlip,
  type FlavorWall as Wall,
} from '@/features/flavor-ideas/constants'
import { oldFlavorsHref } from '@/utilities/routes'

const WALL_ID = 'flavor-wall'
const CHECK_EVERY_MS = 5000
/** Once nothing new has come in for a while, a page left open asks less often. */
const QUIET_CHECKS = 36
const CHECK_WHEN_QUIET_MS = 20000
/** Lets the page start gliding down before the new ticket drops in. */
const DROP_AFTER_MS = 450
const couldNotSave = 'That did not save. Please try again.'

const timeAgo = (createdAt: string, now: number) => {
  const minutes = Math.floor((now - Date.parse(createdAt)) / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} hr ago`
  const days = Math.floor(hours / 24)
  return days === 1 ? 'yesterday' : `${days} days ago`
}

const prefersCalm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

const glideToWall = () =>
  document
    .getElementById(WALL_ID)
    ?.scrollIntoView({ behavior: prefersCalm() ? 'auto' : 'smooth', block: 'start' })

type WallState = Wall & {
  /** The ticket to swing: one just sent, or one somebody else just sent. */
  arrived: ReadonlySet<number>
  pin: (slip: FlavorIdeaSlip) => void
}

const WallContext = createContext<null | WallState>(null)

const useWall = () => {
  const wall = use(WallContext)
  if (!wall) throw new Error('useWall needs FlavorWallProvider')
  return wall
}

/** Keeps the wall fresh while the page is on screen, for the form and the tickets. */
export function FlavorWallProvider({
  children,
  initialWall,
}: {
  children: React.ReactNode
  initialWall: Wall
}) {
  const [wall, setWall] = useState(initialWall)
  // Tickets sent from this page. The shared copy can be a few seconds behind them.
  const [mine, setMine] = useState<FlavorIdeaSlip[]>([])
  const [arrived, setArrived] = useState<ReadonlySet<number>>(new Set())
  const newestRef = useRef(initialWall.ideas[0]?.id ?? 0)

  useEffect(() => {
    let timer = 0
    let quiet = 0
    let stopped = false

    const check = async () => {
      window.clearTimeout(timer)
      if (document.visibilityState === 'visible') {
        const response = await fetch('/api/flavor-wall').catch(() => null)
        const next = response?.ok
          ? ((await response.json().catch(() => null)) as null | Wall)
          : null
        if (stopped) return
        if (next) {
          const fresh = next.ideas.filter((slip) => slip.id > newestRef.current)
          quiet = fresh.length ? 0 : quiet + 1
          if (fresh.length) {
            newestRef.current = fresh[0]!.id
            setArrived(new Set(fresh.map((slip) => slip.id)))
          }
          setWall(next)
        }
      }
      window.clearTimeout(timer)
      timer = window.setTimeout(check, quiet > QUIET_CHECKS ? CHECK_WHEN_QUIET_MS : CHECK_EVERY_MS)
    }
    const checkWhenBack = () => {
      if (document.visibilityState !== 'visible') return
      quiet = 0
      void check()
    }

    timer = window.setTimeout(check, CHECK_EVERY_MS)
    document.addEventListener('visibilitychange', checkWhenBack)
    return () => {
      stopped = true
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', checkWhenBack)
    }
  }, [])

  const pin = useCallback((slip: FlavorIdeaSlip) => {
    newestRef.current = Math.max(newestRef.current, slip.id)
    setMine((slips) => [slip, ...slips.filter(({ id }) => id !== slip.id)])
    setArrived(new Set([slip.id]))
  }, [])

  const value = useMemo(() => {
    const listed = new Set(wall.ideas.map(({ id }) => id))
    const oldestListed = wall.ideas.length < FLAVOR_WALL_SIZE ? 0 : (wall.ideas.at(-1)?.id ?? 0)
    const missing = mine.filter(({ id }) => !listed.has(id) && id > oldestListed)

    return {
      arrived,
      ideas: [...missing, ...wall.ideas]
        .sort((left, right) => right.id - left.id)
        .slice(0, FLAVOR_WALL_SIZE),
      loadedAt: wall.loadedAt,
      pin,
      total: wall.total + missing.length,
    }
  }, [arrived, mine, pin, wall])

  return <WallContext value={value}>{children}</WallContext>
}

const countIdeas = (total: number) => `${total} ${total === 1 ? 'idea' : 'ideas'}`

const LiveDot = () => <span aria-hidden="true" className="ideaLiveDot" />

/** The card on the first screen: type a flavor, pick how to sign it, send it. */
export function FlavorIdeaForm() {
  const { pin, total } = useWall()
  const [idea, setIdea] = useState('')
  const [name, setName] = useState('')
  const [signed, setSigned] = useState(false)
  const [sending, setSending] = useState(false)
  const [message, setMessage] = useState<{ isError: boolean; text: string } | null>(null)
  const ideaRef = useRef<HTMLInputElement>(null)
  const nameRef = useRef<HTMLInputElement>(null)

  const send = async () => {
    if (sending) return
    if (!idea.trim()) {
      setMessage({ isError: true, text: 'Type a flavor first.' })
      ideaRef.current?.focus()
      return
    }
    if (signed && !name.trim()) {
      setMessage({ isError: true, text: 'Type a name to show, or stay anonymous.' })
      nameRef.current?.focus()
      return
    }

    setSending(true)
    setMessage(null)
    const response = await fetch('/api/flavor-wall', {
      body: JSON.stringify({ anonymous: !signed, idea, name }),
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
    }).catch(() => null)
    const result = (await response?.json().catch(() => null)) as {
      error?: string
      slip?: FlavorIdeaSlip | null
      success?: boolean
    } | null
    setSending(false)

    if (!result?.success) {
      setMessage({ isError: true, text: result?.error ?? couldNotSave })
      return
    }

    setIdea('')
    const { slip } = result
    if (!slip) {
      setMessage({ isError: false, text: 'Got it! The baker reads this one before it goes up.' })
      return
    }

    setMessage({ isError: false, text: 'It’s up! Got another one?' })
    // Puts a phone's keyboard away first, so the glide ends in the right place.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    glideToWall()
    window.setTimeout(() => pin(slip), DROP_AFTER_MS)
  }

  return (
    <div className="heroCard">
      <form
        className="ideaForm"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          void send()
        }}
      >
        <label className="heroCardRowLabel" htmlFor="flavor-idea">
          Your flavor idea
        </label>
        <input
          autoComplete="off"
          className="heroCardInput ideaInput"
          enterKeyHint="send"
          id="flavor-idea"
          maxLength={FLAVOR_WALL_IDEA_MAX}
          onChange={(event) => setIdea(event.target.value)}
          placeholder="Peach cobbler"
          ref={ideaRef}
          type="text"
          value={idea}
        />

        <fieldset className="ideaSigning">
          <legend className="sr-only">How should we sign it?</legend>
          <label className="ideaSign">
            <input
              checked={!signed}
              name="flavor-idea-signing"
              onChange={() => setSigned(false)}
              type="radio"
            />
            <span>Anonymous</span>
          </label>
          <div className="ideaSign">
            <input
              aria-label="Show my name"
              checked={signed}
              name="flavor-idea-signing"
              onChange={() => {
                setSigned(true)
                nameRef.current?.focus()
              }}
              type="radio"
            />
            <input
              aria-label="Name to show"
              autoComplete="given-name"
              className="ideaName"
              enterKeyHint="send"
              maxLength={FLAVOR_WALL_NAME_MAX}
              onChange={(event) => setName(event.target.value)}
              onFocus={() => setSigned(true)}
              placeholder="Your name"
              ref={nameRef}
              type="text"
              value={name}
            />
          </div>
        </fieldset>

        <button
          aria-busy={sending}
          className="bakeryPressButton ideaSend"
          data-tone="sun"
          type="submit"
        >
          {sending ? (
            <LoaderCircle aria-hidden="true" className="animate-spin" size={18} strokeWidth={2.6} />
          ) : (
            <Send aria-hidden="true" size={18} strokeWidth={2.6} />
          )}
          Send it to the kitchen
        </button>
        <p className="ideaMessage" data-error={message?.isError || undefined} role="status">
          {message?.text ?? 'Everyone can see what you send.'}
        </p>
      </form>

      <button className="heroCardRow ideaJump" onClick={glideToWall} type="button">
        <LiveDot />
        <span className="heroCardRowLabel">
          {total ? `See ${countIdeas(total)} so far` : 'Be the first one up'}
        </span>
        <ArrowDown aria-hidden="true" className="heroCardRowMore" />
      </button>
    </div>
  )
}

/** Everyone's ideas as order tickets on the kitchen rail, newest first. */
export function FlavorTickets() {
  const { arrived, ideas, loadedAt, total } = useWall()
  const listRef = useRef<HTMLUListElement>(null)
  const placesRef = useRef(new Map<string, { left: number; top: number }>())

  // Slides the tickets already up along the rail when a new one takes the first spot.
  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return

    const places = new Map<string, { left: number; top: number }>()
    const calm = prefersCalm()
    for (const ticket of list.querySelectorAll<HTMLElement>('[data-ticket]')) {
      const id = ticket.dataset.ticket!
      const place = { left: ticket.offsetLeft, top: ticket.offsetTop }
      const before = placesRef.current.get(id)
      places.set(id, place)
      if (calm || !before || (before.left === place.left && before.top === place.top)) continue
      ticket.animate(
        [
          { transform: `translate(${before.left - place.left}px, ${before.top - place.top}px)` },
          { transform: 'none' },
        ],
        { duration: 460, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      )
    }
    placesRef.current = places
  }, [ideas])

  return (
    <section aria-labelledby="flavor-wall-title" className="ideaWall" id={WALL_ID}>
      <div className="container ideaWallBody">
        <header className="ideaWallHeader">
          <h2 className="ideaWallTitle" id="flavor-wall-title">
            What people want us to bake
          </h2>
          <p className="ideaLive">
            <LiveDot />
            Live{total ? `, ${countIdeas(total)}` : ''}
          </p>
        </header>

        {ideas.length ? (
          <ul className="ideaRail" ref={listRef}>
            {ideas.map((slip) => (
              <li
                className="ideaTicket"
                data-arrived={arrived.has(slip.id) || undefined}
                data-ticket={slip.id}
                key={slip.id}
              >
                <div className="ideaPaper">
                  <p className="ideaText">{slip.idea}</p>
                  <p className="ideaSigned">
                    <span data-anonymous={slip.name ? undefined : ''}>
                      {slip.name ?? 'Anonymous'}
                    </span>
                    <time dateTime={slip.createdAt}>{timeAgo(slip.createdAt, loadedAt)}</time>
                  </p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="ideaRail">
            <button
              className="ideaTicket ideaTicketBlank"
              onClick={() => document.getElementById('flavor-idea')?.focus()}
              type="button"
            >
              <span className="ideaPaper">
                <span className="ideaText">Your idea could be the first one up.</span>
              </span>
            </button>
          </div>
        )}

        <Link className="ideaOldFlavors" href={oldFlavorsHref}>
          Miss an old flavor? Ask for it back
          <ArrowRight aria-hidden="true" size={18} strokeWidth={2.6} />
        </Link>
      </div>
    </section>
  )
}
