'use client'

import { ChevronLeft, ChevronRight, Play, RotateCcw, Square } from 'lucide-react'
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'

import { BakeryAction, useBakeryAnnouncer } from '@/design-system/bakery'
import { countCustomers, countOfKind, formatCents, listOf } from '@/features/giving-pots/describe'
import { nextGifts, potBalance, shareOf, splitEvenly } from '@/features/giving-pots/ledger'
import {
  buildSampleWorld,
  sampleProducts,
  sampleDropOffIdeas,
  type SampleCustomer,
} from '@/features/giving-pots/sampleWorld'

import { bringIntoView, coinsFor, dropIntoPots, dropTime } from './flyTokens'
import { PitchGuide, type Guide } from './PitchGuide'
import {
  dropAmounts,
  headlineOf,
  ledgerOf,
  reducePitch,
  sceneNames,
  sceneOrder,
  previewDropOff,
  startPitch,
  toggledPots,
  type PitchAction,
  type SceneId,
} from './pitchState'
import { PotInside } from './PotInside'
import { pourFor, tipFor, type Take } from './PotPour'
import { DropOffScene, GivingScene, MessageScene, OrderScene } from './scenes'

type PitchStageProps = {
  /** The bakery's calendar day, worked out on the server: "2026-12-20". */
  today: string
}

const sceneTitles: Record<SceneId, string> = {
  'drop-off': 'The volunteer’s page. A volunteer posts what a pot paid for.',
  giving: 'Each customer keeps a record of what their orders did.',
  message: 'Everyone whose money or gift was used gets a message.',
  order: 'Three people order. Part of each order goes into a pot, and pots level up.',
}

/**
 * Play moves this many times slower than a person pressing the buttons, so a
 * room can follow it: coins fly slower and the pot pours slower.
 */
const playPace = 1.5

/**
 * How long Play leaves a finished post standing before it shows the messages,
 * in milliseconds at the usual pace: time to read what was taken out, what is
 * left, and who is told. A post made by hand stays until the next step is chosen.
 */
const readFor = 2400

/** The cause Play's second customer adds, so the story shows one order split between two pots. */
const splitWith = 'hunger'

/** A button Play is about to press dips, so the press is seen. */
const pressDown = (button: Element | null) => {
  if (!button?.animate) return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  button.animate(
    [{ transform: 'scale(1)' }, { transform: 'scale(0.94)' }, { transform: 'scale(1)' }],
    { duration: 320, easing: 'ease-out' },
  )
}

export function PitchStage({ today }: PitchStageProps) {
  const world = useMemo(() => buildSampleWorld(today), [today])
  const [state, dispatch] = useReducer(reducePitch(world), world, startPitch)
  const [playing, setPlaying] = useState(false)
  const [postError, setPostError] = useState<null | string>(null)
  /** The pot that is open in a pop-up because someone pressed it on the Order slide, if one is. */
  const [openPot, setOpenPot] = useState<null | string>(null)
  /** A post taking from the big pot on the volunteer's page, from the press until the page moves on. */
  const [take, setTake] = useState<null | Take>(null)
  /** What Play is circling, so the room knows where to look. */
  const [guide, setGuide] = useState<Guide | null>(null)
  const { announce } = useBakeryAnnouncer()

  const root = useRef<HTMLDivElement>(null)
  const timers = useRef<number[]>([])
  /** The beats of a post that is under way: the pot leans over, it pours, the post lands. */
  const posting = useRef<number[]>([])
  /** An order whose coins are still in the air. It lands when they do. */
  const ordering = useRef<null | { land: () => void; timer: number }>(null)
  /** True while the page scrolls to show an order or a post that is about to land. */
  const landing = useRef(false)
  const latest = useRef(state)
  useEffect(() => {
    latest.current = state
  }, [state])

  const ledger = useMemo(() => ledgerOf(world, state), [world, state])
  const giving = useMemo(() => previewDropOff(world, state, ledger), [world, state, ledger])
  const customers = useMemo(
    () => new Map<string, SampleCustomer>(world.customers.map((person) => [person.id, person])),
    [world],
  )

  const stop = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer))
    timers.current = []
    setPlaying(false)
    setGuide(null)
  }, [])

  const stopPosting = useCallback(() => {
    posting.current.forEach((timer) => window.clearTimeout(timer))
    posting.current = []
    setTake(null)
  }, [])

  /** Lands an order now if its coins are still flying (`land`), or forgets it. */
  const settleOrder = useCallback((land: boolean) => {
    const pending = ordering.current
    if (!pending) return
    window.clearTimeout(pending.timer)
    ordering.current = null
    if (land) pending.land()
  }, [])

  useEffect(
    () => () => {
      timers.current.forEach((timer) => window.clearTimeout(timer))
      posting.current.forEach((timer) => window.clearTimeout(timer))
      if (ordering.current) window.clearTimeout(ordering.current.timer)
    },
    [],
  )

  /** Something a person did by hand. It takes over from Play. */
  const act = useCallback(
    (action: PitchAction) => {
      stop()
      stopPosting()
      // An order already on its way still counts, unless the story is started over.
      settleOrder(action.type !== 'reset')
      setOpenPot(null)
      setPostError(null)
      dispatch(action)
    },
    [settleOrder, stop, stopPosting],
  )

  /** A person pressed a pot to see what is in it. */
  const openByHand = useCallback(
    (potId: string) => {
      stop()
      setOpenPot(potId)
    },
    [stop],
  )

  const find = (selector: string) => root.current?.querySelector(selector) ?? null

  /** Shows `target` first when a phone has it off screen, then runs `land`. */
  const landOn = (target: Element | null | (Element | null)[], land: () => void) => {
    const wait = bringIntoView(target)
    if (wait === 0) {
      land()
      return
    }
    landing.current = true
    window.setTimeout(() => {
      landing.current = false
      land()
    }, wait)
  }

  const placeOrder = useCallback(
    (pace = 1) => {
      const now = latest.current
      const draft = now.drafts[now.shopperId]
      const person = world.shoppers.find((shopper) => shopper.id === now.shopperId)
      if (!draft || !person || now.placed[now.shopperId]) return
      if (landing.current || ordering.current) return

      const product = sampleProducts.find((candidate) => candidate.id === draft.productId)
      const share = shareOf(product?.cents ?? 0, world.shareRate)
      // A gift is one thing and goes into one pot. Money is split between every cause chosen.
      const potIds = draft.forSomeone ? draft.potIds.slice(0, 1) : draft.potIds
      const parts = splitEvenly(share, potIds)
      const nameOf = (potId = '') => world.pots.find((pot) => pot.id === potId)?.shortName ?? ''
      const land = () => {
        ordering.current = null
        dispatch({ at: new Date().toISOString(), type: 'order' })
        announce(
          draft.forSomeone
            ? `${person.name} gave a ${product?.inWords ?? 'treat'} to the ${nameOf(potIds[0])} pot.`
            : `${person.name} ordered. ${listOf(parts.map((part) => `${formatCents(part.cents)} went into the ${nameOf(part.potId)} pot`))}.`,
        )
      }

      const artOf = (potId = '') => find(`.pitchPots [data-pot-art="${potId}"]`)
      // On a phone the pots may be rows below the screen: they are shown before anything is thrown.
      landOn(
        potIds.map((potId) => find(`.pitchPots [data-pot="${potId}"]`)),
        () => {
          const picture = find('.pitchProduct:has(input:checked) .pitchProductImage')
          // A gift leaves its own picture and goes in as that picture. Money leaves the
          // words that name the share, as coins that take turns between the chosen pots.
          const drop = draft.forSomeone
            ? dropIntoPots(
                root.current,
                picture,
                [
                  {
                    coins: 1,
                    // The pot's own words for it: "+1 cookie", as in "1 cookie to give away".
                    label: `+${countOfKind(product?.kind ?? 'treat', 1)}`,
                    pot: artOf(potIds[0]),
                  },
                ],
                { pace, picture },
              )
            : dropIntoPots(
                root.current,
                find('[data-token-source="share"]'),
                parts.map((part) => ({
                  coins: coinsFor(part.cents, parts.length),
                  label: `+${formatCents(part.cents)}`,
                  pot: artOf(part.potId),
                })),
                { pace },
              )
          // The order lands as the first coin goes in, so the numbers start to run with it.
          if (!drop) land()
          else ordering.current = { land, timer: window.setTimeout(land, drop.firstIn) }
        },
      )
    },
    [announce, world],
  )

  const post = useCallback(
    /** `thenMessages` is Play's: it moves on to the Message slide by itself. */
    (pace = 1, thenMessages = false) => {
      const now = latest.current
      const nowLedger = ledgerOf(world, now)
      const { balance, cents, gifts } = dropAmounts(nowLedger, now.drop)

      if (!headlineOf(now.drop).trim()) {
        setPostError('Say what the team did first.')
        return false
      }
      if (cents === 0 && gifts === 0) {
        setPostError('Nothing from the pot is used yet. Move the slider up.')
        return false
      }

      if (landing.current || posting.current.length > 0) return false
      const reached = previewDropOff(world, now, nowLedger).size
      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const taken = {
        before: {
          cents: balance.cents,
          gifts: balance.giftsByKind.filter((gift) => gift.count > 0),
        },
        pace,
        potId: now.drop.potId,
        used: { cents, gifts: nextGifts(nowLedger, now.drop.potId, gifts) },
      }
      const tip = still ? 200 : tipFor * pace
      const pour = still ? 0 : pourFor * pace
      setPostError(null)

      landOn(find('.pitchLine'), () => {
        // The big pot leans over and pours what the post uses out beside it.
        setTake({ ...taken, phase: 'tip' })
        posting.current = [
          window.setTimeout(() => setTake({ ...taken, phase: 'pour' }), tip),
          window.setTimeout(() => {
            dispatch({ at: new Date().toISOString(), type: 'post' })
            setTake({ ...taken, phase: 'rest' })
            announce(`Posted. ${countCustomers(reached)} told.`)
            // By hand, the finished post stays on the page until the next step is chosen.
            if (!thenMessages) posting.current = []
          }, tip + pour),
        ]
        if (!thenMessages) return
        // In Play, the finished post stands long enough to be read, then the messages are shown.
        posting.current.push(
          window.setTimeout(
            () => {
              posting.current = []
              setTake(null)
              dispatch({ scene: 'message', type: 'go' })
            },
            tip + pour + readFor * pace,
          ),
        )
      })
      return true
    },
    [announce, world],
  )

  /** Runs the whole story on a timer, pressing the same buttons a person would. */
  const play = useCallback(() => {
    stop()
    stopPosting()
    settleOrder(false)
    setOpenPot(null)
    setPostError(null)
    dispatch({ type: 'reset' })
    setPlaying(true)

    let clock = 0
    const later = (wait: number, run: () => void) => {
      clock += wait
      timers.current.push(window.setTimeout(run, clock))
    }
    /** Moves the ring. Each step names the one thing the room should look at. */
    const look = (wait: number, selector: null | string, shape: Guide['shape'] = 'pill') =>
      later(wait, () => setGuide(selector ? { selector, shape } : null))

    const fresh = startPitch(world)
    const travel = dropTime * playPace

    // Slide 1. Each person in turn: who it is, the button, the pots, then what it says.
    world.shoppers.forEach((shopper, index) => {
      const chosen = fresh.drafts[shopper.id]?.potIds ?? [fresh.drop.potId]
      // The second person adds a second cause, so one order is seen to be split between two pots.
      const added = index === 1 ? splitWith : null
      const potIds = added ? toggledPots(world.pots, chosen, added) : chosen

      later(index === 0 ? 900 : 2300, () => dispatch({ id: shopper.id, type: 'pick-shopper' }))
      look(0, '.pitchOrder .pitchPerson[aria-pressed="true"]')
      if (added) {
        const chip = `.pitchCauses .pitchChoice:has(input[value="${added}"])`
        look(1100, chip, 'box')
        later(900, () => {
          pressDown(find(chip))
          dispatch({ patch: { potIds }, shopperId: shopper.id, type: 'draft' })
        })
        // Both causes, each with its part, then the words that say the share is split.
        look(700, '.pitchCauses .pitchChoice:has(input:checked)', 'box')
        look(1600, '.pitchPromise', 'box')
      }
      look(added ? 1600 : 1100, '[data-token-source="order"]')
      later(1300, () => {
        pressDown(find('[data-token-source="order"]'))
        placeOrder(playPace)
      })
      // The pots, their names and what they hold now, in one ring.
      look(
        160,
        potIds
          .map((potId) => `.pitchPots [data-pot="${potId}"] > :not(.pitchLevel, .pitchSrOnly)`)
          .join(', '),
        'box',
      )
      // The second order takes the pot up a level, which is given a little longer.
      look(travel + (index === 1 ? 3900 : 3300), '.pitchReceipt', 'box')
    })

    later(2600, () => {
      setGuide(null)
      dispatch({ scene: 'drop-off', type: 'go' })
    })

    // Slide 2. The pot, the words, the photos, who will be told, then the post.
    const words = sampleDropOffIdeas[fresh.drop.potId]?.[0] ?? ''
    later(1000, () => dispatch({ patch: { headline: '', photos: 0 }, type: 'drop' }))
    look(0, '.pitchLine .pitchPotStage', 'round')
    look(1500, '.pitchCompose .pitchInput', 'box')
    for (let end = 2; end < words.length; end += 2) {
      const typed = words.slice(0, end)
      later(58, () => dispatch({ patch: { headline: typed }, type: 'drop' }))
    }
    later(58, () => dispatch({ patch: { headline: words }, type: 'drop' }))
    look(600, '.pitchCompose .pitchPhotos', 'box')
    later(450, () => dispatch({ patch: { photos: 1 }, type: 'drop' }))
    later(550, () => dispatch({ patch: { photos: 2 }, type: 'drop' }))
    look(1000, '.pitchLineTitle')
    look(1800, '[data-token-source="post"]')
    later(1300, () => {
      pressDown(find('[data-token-source="post"]'))
      setGuide(null)
      // In Play, the post moves on to the message slide by itself once it has been read.
      post(playPace, true)
    })
    // The ring goes to what was taken out, then what is left, then who is told.
    look(tipFor * playPace + 200, '.pitchPourCol--out > *', 'box')
    look(pourFor * playPace + 500, '.pitchPourCol:first-child > :not(.pitchPotStage)', 'box')
    look(1300, '.pitchLineTitle')
    later(readFor * playPace - 2000, () => setGuide(null))

    // Slide 3. The post, then each person's phone.
    look(1000, '.pitchPost', 'box')
    world.shoppers.forEach((_, index) => {
      look(index === 0 ? 2200 : 1700, `.pitchPhone:nth-child(${index + 1}) .pitchDevice`, 'box')
    })
    later(2100, () => {
      setGuide(null)
      dispatch({ id: world.shoppers[0]?.id ?? '', type: 'profile' })
      dispatch({ scene: 'giving', type: 'go' })
    })

    // Slide 4. What the first person's orders have done, then the newest of them.
    look(1000, '.pitchGiven', 'box')
    look(2400, '.pitchFeed [data-newest] .pitchStory', 'box')
    later(2800, () => {
      timers.current = []
      setPlaying(false)
      setGuide(null)
    })
  }, [placeOrder, post, settleOrder, stop, stopPosting, world])

  const openedPot = openPot ? world.pots.find((pot) => pot.id === openPot) : undefined
  const closePot = useCallback(() => setOpenPot(null), [])

  const index = sceneOrder.indexOf(state.scene)
  const cameFrom = sceneOrder.indexOf(state.from)
  const go = (scene: SceneId | undefined) => {
    if (scene) act({ scene, type: 'go' })
  }

  // Each new slide is read out, for anyone following by ear.
  const firstScene = useRef(true)
  useEffect(() => {
    if (firstScene.current) {
      firstScene.current = false
      return
    }
    announce(`${sceneNames[state.scene]}. ${sceneTitles[state.scene]}`)

    // A phone may be scrolled far down the last slide. Start the new one from its top.
    const head = root.current?.querySelector('.pitchSlideHead')
    const top = head?.getBoundingClientRect().top ?? 0
    if (head && (top < 0 || top > window.innerHeight / 2)) {
      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      head.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' })
    }
  }, [announce, state.scene])

  return (
    <div className="pitchBody" data-playing={playing ? 'true' : 'false'} ref={root}>
      <div className="pitchBar">
        <BakeryAction
          className="pitchPlay"
          onClick={playing ? stop : play}
          size="md"
          start={playing ? <Square aria-hidden="true" /> : <Play aria-hidden="true" />}
        >
          {playing ? 'Stop' : 'Play the story'}
        </BakeryAction>

        <ol className="pitchSteps">
          {sceneOrder.map((scene, position) => (
            <li className="pitchStepItem" key={scene}>
              <button
                aria-current={scene === state.scene ? 'step' : undefined}
                className="pitchStep"
                data-done={position < index ? 'true' : 'false'}
                onClick={() => go(scene)}
                type="button"
              >
                <span className="pitchStepNumber">{position + 1}</span>
                <span className="pitchStepName">{sceneNames[scene]}</span>
              </button>
            </li>
          ))}
        </ol>

        <div className="pitchBarEnd">
          <button
            aria-label="Previous slide"
            className="pitchRound"
            disabled={index === 0}
            onClick={() => go(sceneOrder[index - 1])}
            type="button"
          >
            <ChevronLeft aria-hidden="true" />
          </button>
          <button
            aria-label="Next slide"
            className="pitchRound"
            disabled={index === sceneOrder.length - 1}
            onClick={() => go(sceneOrder[index + 1])}
            type="button"
          >
            <ChevronRight aria-hidden="true" />
          </button>
          <button
            aria-label="Start over"
            className="pitchRound"
            onClick={() => act({ type: 'reset' })}
            type="button"
          >
            <RotateCcw aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        className="pitchSlide"
        data-from={index >= cameFrom ? 'right' : 'left'}
        key={state.scene}
      >
        <div className="pitchSlideHead">
          <h2 className="pitchSlideTitle">{sceneTitles[state.scene]}</h2>
          <p className="pitchSample">Sample data. Every person, amount and photo is made up.</p>
        </div>
        <div className={`pitchScene pitchScene--${state.scene}`}>
          {state.scene === 'order' ? (
            <OrderScene
              ledger={ledger}
              onDraft={(shopperId, patch) => act({ patch, shopperId, type: 'draft' })}
              onNext={() => go('drop-off')}
              onOpenPot={openByHand}
              onOrder={() => {
                stop()
                placeOrder()
              }}
              onPickShopper={(id) => act({ id, type: 'pick-shopper' })}
              state={state}
              world={world}
            />
          ) : null}
          {state.scene === 'drop-off' ? (
            <DropOffScene
              error={postError}
              ledger={ledger}
              onDrop={(patch) => act({ patch, type: 'drop' })}
              onPost={() => {
                stop()
                post()
              }}
              onPostAnother={() => act({ patch: {}, type: 'drop' })}
              onSeeMessages={() => go('message')}
              giving={giving}
              state={state}
              take={take}
              world={world}
            />
          ) : null}
          {state.scene === 'message' ? (
            <MessageScene
              customers={customers}
              ledger={ledger}
              onOpenProfile={(id) => {
                act({ id, type: 'profile' })
                dispatch({ scene: 'giving', type: 'go' })
              }}
              state={state}
              world={world}
            />
          ) : null}
          {state.scene === 'giving' ? (
            <GivingScene
              ledger={ledger}
              onPickProfile={(id) => act({ id, type: 'profile' })}
              onStartOver={() => act({ type: 'reset' })}
              state={state}
              world={world}
            />
          ) : null}
        </div>
      </div>

      <PitchGuide guide={guide} root={root} />

      {openedPot ? (
        <PotInside
          balance={potBalance(ledger, openedPot.id)}
          key={openedPot.id}
          onClose={closePot}
          pot={openedPot}
        />
      ) : null}
    </div>
  )
}
