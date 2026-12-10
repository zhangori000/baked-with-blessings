'use client'

import {
  Gamepad2,
  GalleryHorizontal,
  GripHorizontal,
  LayoutGrid,
  PanelRight,
  Swords,
  X,
} from 'lucide-react'
import Image from 'next/image'
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type Ref,
} from 'react'
import { createPortal } from 'react-dom'

import { cn } from '@/utilities/cn'

import { ecosystemSpecies } from './ecosystem/species'
import type { SceneTone } from './menuHeroScenery'
import { sceneSpawnablesByScene, spawnMilestonesByScene, type SceneSpawnable } from './spawnables'

import './scene-spawn.css'

type SpawnTrayTriggerProps = {
  'aria-controls': string
  'aria-expanded': boolean
  children: ReactNode
  onClick: (event: MouseEvent<HTMLElement>) => void
  ref: Ref<HTMLButtonElement>
}

type SpawnTrayProps = {
  align?: 'end' | 'start'
  counts: Readonly<Record<string, number>>
  onClear: () => void
  onOpenChange: (open: boolean) => void
  /** Returns false when the scene is full and the thing was not added. */
  onSpawn: (item: SceneSpawnable) => boolean | void
  open: boolean
  renderTrigger: (props: SpawnTrayTriggerProps) => ReactNode
  sceneTone: SceneTone
  tallies?: Readonly<Record<string, number>>
}

export function SpawnTrayTriggerLabel() {
  return (
    <span className="spawnTrayTriggerLabel">
      <Image
        alt=""
        aria-hidden="true"
        className="spawnTrayTriggerIcon"
        height={20}
        src="/spawnables/tray-icon.svg"
        unoptimized
        width={20}
      />
      <span>Spawn stuff</span>
    </span>
  )
}

const viewportMargin = 8
const triggerGap = 8
// How much of the bottom of a phone screen the ground and its creatures take up.
const phoneGroundBand = 190
const keyboardStep = 24
const prefsKey = 'baked-with-blessings-spawn-tray'

/** Spawned sprites and creatures, and the controls for steering one. Pressing these keeps the tray up. */
const SCENE_PLAY_AREAS = '.ecoLayer, .ecoControlHud, .sceneSpawnLayer'

/** Anything else a visitor can press. Pressing one of these closes the tray. */
const OTHER_CONTROLS = [
  'a[href]',
  'button',
  'input',
  'label',
  'select',
  'summary',
  'textarea',
  '[role="button"]',
  '[role="checkbox"]',
  '[role="link"]',
  '[role="menuitem"]',
  '[role="option"]',
  '[role="switch"]',
  '[role="tab"]',
].join(', ')

type TrayLayout = 'bar' | 'float' | 'side'

type TrayPrefs = {
  layout: TrayLayout | null
  seeThrough: boolean
  side: 'left' | 'right'
}

type TrayPosition = { left: number; top: number }

const defaultPrefs: TrayPrefs = { layout: null, seeThrough: true, side: 'right' }

const layoutOptions: readonly { icon: typeof LayoutGrid; label: string; value: TrayLayout }[] = [
  { icon: LayoutGrid, label: 'Grid', value: 'float' },
  { icon: GalleryHorizontal, label: 'One row', value: 'bar' },
  { icon: PanelRight, label: 'Side panel', value: 'side' },
]

type MatchupChip = {
  icon?: string
  key: string
  label: string
}

type SpawnTrayMatchups = {
  strong: readonly MatchupChip[]
  weak: readonly MatchupChip[]
}

type TileMatchKeys = {
  id: string
  keys: ReadonlySet<string>
}

const matchupLabelByKey: Record<string, string> = {
  asteroid: 'Asteroids',
  archer: 'Archers',
  balloon: 'Balloons',
  bee: 'Bees',
  boulder: 'Boulders',
  bird: 'Birds',
  burnable: 'Burnables',
  building: 'Buildings',
  cloud: 'Clouds',
  'dark-lord': 'Dark lords',
  dragon: 'Dragons',
  fire: 'Fire',
  fireball: 'Fireballs',
  flower: 'Flowers',
  fuel: 'Kindling',
  insect: 'Insects',
  knight: 'Knights',
  predator: 'Predators',
  prey: 'Prey',
  plant: 'Plants',
  projectile: 'Projectiles',
  spirit: 'Spirits',
  target: 'Targets',
  villager: 'Villagers',
  wizard: 'Wizards',
  // Winter sceneries
  carcass: 'Carcasses',
  child: 'Kids',
  deer: 'Deer',
  elf: 'Elves',
  fish: 'Fish',
  flyer: 'Flyers',
  gift: 'Presents',
  'grown-up': 'Grown-ups',
  ice: 'Ice',
  krill: 'Krill',
  mammal: 'Mammals',
  penguin: 'Penguins',
  person: 'People',
  reindeer: 'Reindeer',
  scavenger: 'Scavengers',
  seal: 'Seals',
  snow: 'Snow',
  snowball: 'Snowballs',
  snowman: 'Snowmen',
  swimmer: 'Swimmers',
  'team-blue': 'Blue team',
  'team-red': 'Red team',
  tree: 'Trees',
  walker: 'Walkers',
  whale: 'Whales',
  wolf: 'Wolves',
}

const labelFromKey = (key: string) =>
  matchupLabelByKey[key] ??
  key
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')

const uniqueMatchupChips = (chips: readonly MatchupChip[]) => {
  const seen = new Set<string>()
  const unique: MatchupChip[] = []

  for (const chip of chips) {
    if (seen.has(chip.key)) {
      continue
    }

    seen.add(chip.key)
    unique.push(chip)
  }

  return unique
}

const buildTrayMatchups = (
  sceneTone: SceneTone,
  items: readonly SceneSpawnable[],
): {
  itemKeys: readonly TileMatchKeys[]
  matchups: Map<string, SpawnTrayMatchups>
} => {
  const species = ecosystemSpecies(sceneTone)
  const itemByKey = new Map<string, SceneSpawnable>()
  const itemKeys: TileMatchKeys[] = []

  for (const item of items) {
    itemByKey.set(item.id, item)

    if (item.species) {
      itemByKey.set(item.species, item)
    }
  }

  if (species) {
    for (const item of items) {
      const speciesId = item.species ?? item.id
      const definition = species[speciesId]
      const keys = new Set<string>([item.id, speciesId])

      for (const tag of definition?.tags ?? []) {
        keys.add(tag)
      }

      itemKeys.push({ id: item.id, keys })
    }
  }

  const chipFor = (key: string): MatchupChip => {
    const item = itemByKey.get(key)

    return {
      icon: item?.icon,
      key,
      label: item?.label ?? labelFromKey(key),
    }
  }

  const matchups = new Map<string, SpawnTrayMatchups>()

  if (!species) {
    return { itemKeys, matchups }
  }

  for (const item of items) {
    const speciesId = item.species ?? item.id
    const definition = species[speciesId]
    const strong = uniqueMatchupChips((definition?.strongVs ?? []).map(chipFor))
    const weak = uniqueMatchupChips((definition?.weakTo ?? []).map(chipFor))

    if (strong.length > 0 || weak.length > 0) {
      matchups.set(item.id, { strong, weak })
    }
  }

  return { itemKeys, matchups }
}

const matchupSummary = (chips: readonly MatchupChip[]) =>
  chips.length > 0 ? chips.map((chip) => chip.label).join(', ') : 'nothing yet'

const rememberedPositions: Partial<Record<TrayLayout, TrayPosition>> = {}

// The checkerboard square design apps use for "transparent"; lucide has no equivalent.
const checkerCells = [0, 1, 2, 3].flatMap((row) =>
  [0, 1, 2, 3].filter((col) => (row + col) % 2 === 0).map((col) => ({ col, row })),
)

function SeeThroughIcon({ size = 15 }: { size?: number }) {
  return (
    <svg aria-hidden="true" fill="none" height={size} viewBox="0 0 24 24" width={size}>
      <clipPath id="spawn-tray-checker-clip">
        <rect height="18" rx="2.5" width="18" x="3" y="3" />
      </clipPath>
      <g clipPath="url(#spawn-tray-checker-clip)" fill="currentColor">
        {checkerCells.map(({ col, row }) => (
          <rect
            height="4.5"
            key={`${row}-${col}`}
            width="4.5"
            x={3 + col * 4.5}
            y={3 + row * 4.5}
          />
        ))}
      </g>
      <rect height="18" rx="2.5" stroke="currentColor" strokeWidth="2.2" width="18" x="3" y="3" />
    </svg>
  )
}

const clampNumber = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), Math.max(min, max))

let cachedPrefs: TrayPrefs | null = null
const prefsListeners = new Set<() => void>()

function readPrefs(): TrayPrefs {
  if (cachedPrefs) {
    return cachedPrefs
  }

  try {
    const raw = window.localStorage.getItem(prefsKey)
    const parsed = raw ? (JSON.parse(raw) as Partial<TrayPrefs>) : {}

    cachedPrefs = {
      layout:
        parsed.layout === 'bar' || parsed.layout === 'float' || parsed.layout === 'side'
          ? parsed.layout
          : null,
      seeThrough: parsed.seeThrough !== false,
      side: parsed.side === 'left' ? 'left' : 'right',
    }
  } catch {
    cachedPrefs = defaultPrefs
  }

  return cachedPrefs
}

function writePrefs(next: Partial<TrayPrefs>) {
  cachedPrefs = { ...readPrefs(), ...next }

  try {
    window.localStorage.setItem(prefsKey, JSON.stringify(cachedPrefs))
  } catch {}

  for (const listener of prefsListeners) {
    listener()
  }
}

const subscribePrefs = (listener: () => void) => {
  prefsListeners.add(listener)

  return () => {
    prefsListeners.delete(listener)
  }
}

const narrowQuery = '(max-width: 639px)'

const subscribeNarrow = (listener: () => void) => {
  const query = window.matchMedia(narrowQuery)

  query.addEventListener('change', listener)

  return () => query.removeEventListener('change', listener)
}

const readNarrow = () => window.matchMedia(narrowQuery).matches

export function SpawnTray({
  align = 'end',
  counts,
  onClear,
  onOpenChange,
  onSpawn,
  open,
  renderTrigger,
  sceneTone,
  tallies,
}: SpawnTrayProps) {
  const panelId = useId()
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const panelRef = useRef<HTMLDivElement | null>(null)
  const gridRef = useRef<HTMLDivElement | null>(null)
  const placeRef = useRef<() => void>(() => {})
  const dragRef = useRef<{ dx: number; dy: number; pointerId: number } | null>(null)
  const [pulse, setPulse] = useState<{ id: string; n: number } | null>(null)
  const [announcement, setAnnouncement] = useState('')
  // Set when a press is turned away because the scene is full.
  const [isSceneFull, setIsSceneFull] = useState(false)
  const [panelStyle, setPanelStyle] = useState<CSSProperties>({ visibility: 'hidden' })
  const prefs = useSyncExternalStore(subscribePrefs, readPrefs, () => defaultPrefs)
  const narrow = useSyncExternalStore(subscribeNarrow, readNarrow, () => false)
  const [dragging, setDragging] = useState(false)
  const [edges, setEdges] = useState({ end: false, start: false })
  const [showMatchups, setShowMatchups] = useState(false)
  const [selectedMatchupId, setSelectedMatchupId] = useState<string | null>(null)
  const [playMode, setPlayMode] = useState(false)
  const focusFirstTileRef = useRef(false)
  const items = sceneSpawnablesByScene[sceneTone] ?? sceneSpawnablesByScene.classic
  const matchupData = useMemo(() => buildTrayMatchups(sceneTone, items), [items, sceneTone])
  const tileMatchups = matchupData.matchups
  const tileKeysById = useMemo(
    () => new Map(matchupData.itemKeys.map((entry) => [entry.id, entry.keys])),
    [matchupData.itemKeys],
  )
  const hasMatchups = tileMatchups.size > 0
  const matchupsVisible = hasMatchups && showMatchups
  const firstMatchupId = tileMatchups.keys().next().value as string | undefined
  const selectedMatchup =
    matchupsVisible && selectedMatchupId && tileMatchups.has(selectedMatchupId)
      ? selectedMatchupId
      : matchupsVisible
        ? (firstMatchupId ?? null)
        : null
  const selectedMatchupItem = selectedMatchup
    ? items.find((item) => item.id === selectedMatchup)
    : null
  const selectedMatchups = selectedMatchup ? tileMatchups.get(selectedMatchup) : null
  const selectedStrongKeys = new Set(selectedMatchups?.strong.map((chip) => chip.key) ?? [])
  const selectedWeakKeys = new Set(selectedMatchups?.weak.map((chip) => chip.key) ?? [])
  const total = items.reduce((sum, item) => sum + (counts[item.id] ?? 0), 0)
  const layout: TrayLayout = prefs.layout ?? (narrow ? 'bar' : 'float')
  const milestones = (spawnMilestonesByScene[sceneTone] ?? []).map((milestone) => {
    const progress = Math.min(milestone.at, tallies?.[milestone.tally] ?? 0)

    return {
      ...milestone,
      near: progress >= milestone.at - Math.min(5, Math.ceil(milestone.at * 0.4)),
      progress,
    }
  })

  const updatePrefs = useCallback((next: Partial<TrayPrefs>) => writePrefs(next), [])

  const selectMatchup = useCallback((item: SceneSpawnable, matchups: SpawnTrayMatchups) => {
    setSelectedMatchupId(item.id)
    setAnnouncement(
      `${item.label} matchups. Beats ${matchupSummary(matchups.strong)}. Weak to ${matchupSummary(matchups.weak)}.`,
    )
  }, [])

  const close = useCallback(
    (returnFocus: boolean) => {
      onOpenChange(false)

      if (returnFocus) {
        triggerRef.current?.focus()
      }
    },
    [onOpenChange],
  )

  useLayoutEffect(() => {
    if (!open) {
      return
    }

    const place = () => {
      const trigger = triggerRef.current
      const panel = panelRef.current

      if (!trigger || !panel) {
        return
      }

      const rect = trigger.getBoundingClientRect()
      const viewportWidth = window.innerWidth
      const viewportHeight = window.innerHeight
      const width = panel.offsetWidth
      const remembered = rememberedPositions[layout]

      if (layout === 'side') {
        const top = clampNumber(rect.bottom + triggerGap, viewportMargin, viewportHeight * 0.4)
        const docked =
          prefs.side === 'left' ? viewportMargin : viewportWidth - width - viewportMargin
        const left = dragRef.current && remembered ? remembered.left : docked

        setPanelStyle({
          height: viewportHeight - top - viewportMargin,
          left: clampNumber(left, viewportMargin, viewportWidth - width - viewportMargin),
          maxHeight: viewportHeight - top - viewportMargin,
          top,
        })
        return
      }

      const height = panel.scrollHeight

      if (remembered) {
        const top = clampNumber(
          remembered.top,
          viewportMargin,
          viewportHeight - Math.min(height, 160) - viewportMargin,
        )

        setPanelStyle({
          left: clampNumber(
            remembered.left,
            viewportMargin,
            viewportWidth - width - viewportMargin,
          ),
          maxHeight: Math.max(160, viewportHeight - top - viewportMargin),
          top,
        })
        return
      }

      const preferredLeft =
        viewportWidth < 640
          ? (viewportWidth - width) / 2
          : align === 'end'
            ? rect.right - width
            : rect.left
      const left = clampNumber(
        preferredLeft,
        viewportMargin,
        viewportWidth - width - viewportMargin,
      )
      const below = rect.bottom + triggerGap
      const above = rect.top - triggerGap - height
      const fitsBelow = below + height <= viewportHeight - viewportMargin
      // On a phone the creatures live along the bottom of the scene. A tray that opens
      // downward over them hides what its own tiles spawn, so it opens upward instead
      // whenever there is room above the button.
      const hidesGround = viewportWidth < 640 && below + height > viewportHeight - phoneGroundBand
      const top = (!fitsBelow || hidesGround) && above >= viewportMargin ? above : below

      setPanelStyle({
        left,
        maxHeight: Math.max(160, viewportHeight - top - viewportMargin),
        top,
      })
    }

    placeRef.current = place
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, { capture: true, passive: true })

    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, { capture: true })
      setPanelStyle({ visibility: 'hidden' })
    }
  }, [align, layout, open, prefs.side, sceneTone])

  useLayoutEffect(() => {
    if (!open) {
      return
    }

    const frame = window.requestAnimationFrame(() => placeRef.current())

    return () => window.cancelAnimationFrame(frame)
  }, [matchupsVisible, open, selectedMatchup])

  useEffect(() => {
    if (!playMode) {
      return
    }

    const root = document.documentElement

    root.dataset.ecoPlay = ''

    return () => {
      delete root.dataset.ecoPlay
    }
  }, [playMode])

  // Marks the page while the tray is open, so a page can move its own copy out of the way
  // where the tray would sit on top of it (the menu page does, on phones).
  useEffect(() => {
    if (!open) {
      return
    }

    const root = document.documentElement

    root.dataset.ecoTray = ''

    return () => {
      delete root.dataset.ecoTray
    }
  }, [open])

  useEffect(() => {
    if (!open || !focusFirstTileRef.current || panelStyle.visibility === 'hidden') {
      return
    }

    focusFirstTileRef.current = false
    panelRef.current?.querySelector<HTMLButtonElement>('.spawnTrayTile')?.focus()
  }, [open, panelStyle])

  useEffect(() => {
    if (!open) {
      return
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return
      }

      const active = document.activeElement
      const focusInside =
        active === triggerRef.current || (active && panelRef.current?.contains(active))

      if (focusInside || active === document.body) {
        close(Boolean(focusInside))
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [close, open])

  // The tray is not modal, but only one panel should be up at a time: pressing any other button
  // or link on the page (the header icons, Write a review, Change scenery) closes it. Playing with
  // what was spawned, such as tapping a creature or its steering buttons, keeps it open.
  useEffect(() => {
    if (!open) {
      return
    }

    const closeForOtherControl = (event: Event) => {
      const target = event.target

      if (!(target instanceof Element)) {
        return
      }

      if (panelRef.current?.contains(target) || triggerRef.current?.contains(target)) {
        return
      }

      if (target.closest(SCENE_PLAY_AREAS) || !target.closest(OTHER_CONTROLS)) {
        return
      }

      close(false)
    }

    // Pointer presses close it before the other control opens its own panel. A keyboard press
    // arrives only as a click with no pointer detail.
    const closeForKeyboardClick = (event: globalThis.MouseEvent) => {
      if (event.detail === 0) {
        closeForOtherControl(event)
      }
    }

    document.addEventListener('pointerdown', closeForOtherControl, true)
    document.addEventListener('click', closeForKeyboardClick, true)

    return () => {
      document.removeEventListener('pointerdown', closeForOtherControl, true)
      document.removeEventListener('click', closeForKeyboardClick, true)
    }
  }, [close, open])

  const measureEdges = useCallback(() => {
    const grid = gridRef.current

    if (!grid || layout !== 'bar') {
      setEdges((current) => (current.start || current.end ? { end: false, start: false } : current))
      return
    }

    const start = grid.scrollLeft > 4
    const end = grid.scrollLeft + grid.clientWidth < grid.scrollWidth - 4

    setEdges((current) =>
      current.start === start && current.end === end ? current : { end, start },
    )
  }, [layout])

  useEffect(() => {
    if (!open) {
      return
    }

    const frame = window.requestAnimationFrame(measureEdges)
    window.addEventListener('resize', measureEdges)

    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('resize', measureEdges)
    }
  }, [measureEdges, open, panelStyle, items.length])

  useEffect(() => {
    const grid = gridRef.current

    if (!open || layout !== 'bar' || !grid) {
      return
    }

    const handleWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) {
        return
      }

      event.preventDefault()
      grid.scrollLeft += event.deltaY
    }

    grid.addEventListener('wheel', handleWheel, { passive: false })

    return () => grid.removeEventListener('wheel', handleWheel)
  }, [layout, open, panelStyle])

  const moveTo = useCallback(
    (left: number, top: number) => {
      rememberedPositions[layout] = { left, top }
      placeRef.current()
    },
    [layout],
  )

  const handleDragStart = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || (event.target as HTMLElement).closest('button:not(.spawnTrayGrip)')) {
      return
    }

    const panel = panelRef.current

    if (!panel) {
      return
    }

    const rect = panel.getBoundingClientRect()

    event.preventDefault()
    dragRef.current = {
      dx: event.clientX - rect.left,
      dy: event.clientY - rect.top,
      pointerId: event.pointerId,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    setDragging(true)
  }

  const handleDragMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current

    if (!drag || drag.pointerId !== event.pointerId) {
      return
    }

    moveTo(event.clientX - drag.dx, event.clientY - drag.dy)
  }

  const handleDragEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current

    if (!drag || drag.pointerId !== event.pointerId) {
      return
    }

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }

    setDragging(false)

    if (layout === 'side') {
      const panel = panelRef.current
      const center = panel
        ? panel.getBoundingClientRect().left + panel.offsetWidth / 2
        : window.innerWidth
      dragRef.current = null
      delete rememberedPositions.side
      updatePrefs({ side: center < window.innerWidth / 2 ? 'left' : 'right' })
      placeRef.current()
      return
    }

    dragRef.current = null
  }

  const handleGripKey = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    const panel = panelRef.current

    if (!panel) {
      return
    }

    if (layout === 'side') {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault()
        updatePrefs({ side: event.key === 'ArrowLeft' ? 'left' : 'right' })
      }
      return
    }

    const step = event.shiftKey ? keyboardStep * 4 : keyboardStep
    const offsets: Record<string, readonly [number, number]> = {
      ArrowDown: [0, step],
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
    }
    const offset = offsets[event.key]

    if (event.key === 'Home') {
      event.preventDefault()
      delete rememberedPositions[layout]
      placeRef.current()
      return
    }

    if (!offset) {
      return
    }

    event.preventDefault()
    const rect = panel.getBoundingClientRect()
    moveTo(rect.left + offset[0], rect.top + offset[1])
  }

  return (
    <>
      {renderTrigger({
        'aria-controls': panelId,
        'aria-expanded': open,
        children: <SpawnTrayTriggerLabel />,
        onClick: (event) => {
          focusFirstTileRef.current = !open && event.detail === 0
          onOpenChange(!open)
        },
        ref: triggerRef,
      })}
      {open && typeof document !== 'undefined'
        ? createPortal(
            <div
              aria-label="Spawn stuff"
              aria-modal="false"
              className="spawnTray"
              data-dragging={dragging || undefined}
              data-layout={layout}
              data-matchups={matchupsVisible || undefined}
              data-see-through={prefs.seeThrough || undefined}
              data-side={layout === 'side' ? prefs.side : undefined}
              id={panelId}
              ref={panelRef}
              role="dialog"
              style={panelStyle}
            >
              <div
                className="spawnTrayHeader"
                onPointerCancel={handleDragEnd}
                onPointerDown={handleDragStart}
                onPointerMove={handleDragMove}
                onPointerUp={handleDragEnd}
              >
                <button
                  aria-label={
                    layout === 'side'
                      ? 'Move tray. Drag it, or use the left and right arrow keys to switch sides.'
                      : 'Move tray. Drag it, or use the arrow keys. Home puts it back.'
                  }
                  className="spawnTrayGrip"
                  onKeyDown={handleGripKey}
                  title="Drag to move"
                  type="button"
                >
                  <GripHorizontal aria-hidden="true" size={16} strokeWidth={2.4} />
                </button>
                <p className="spawnTrayTitle">Spawn stuff</p>
                <div className="spawnTrayTools">
                  {hasMatchups ? (
                    <button
                      aria-label={matchupsVisible ? 'Hide matchups' : 'Show matchups'}
                      aria-pressed={matchupsVisible}
                      className="spawnTrayTool"
                      onClick={() => {
                        const next = !showMatchups

                        setShowMatchups(next)

                        if (next && firstMatchupId) {
                          setSelectedMatchupId(firstMatchupId)
                          const item = items.find((entry) => entry.id === firstMatchupId)
                          const matchups = tileMatchups.get(firstMatchupId)

                          if (item && matchups) {
                            setAnnouncement(
                              `Matchups on. ${item.label} selected. Beats ${matchupSummary(matchups.strong)}. Weak to ${matchupSummary(matchups.weak)}.`,
                            )
                          }
                        } else if (!next) {
                          setAnnouncement('Matchups off. Tap creatures to spawn them.')
                        }
                      }}
                      title={matchupsVisible ? 'Hide matchups' : 'Show matchups'}
                      type="button"
                    >
                      <Swords aria-hidden="true" size={15} strokeWidth={2.2} />
                    </button>
                  ) : null}
                  <div aria-label="Tray layout" className="spawnTrayLayouts" role="group">
                    {layoutOptions.map((option) => {
                      const Icon = option.icon

                      return (
                        <button
                          aria-label={option.label}
                          aria-pressed={layout === option.value}
                          className="spawnTrayTool"
                          key={option.value}
                          onClick={() => {
                            delete rememberedPositions[option.value]
                            updatePrefs({ layout: option.value })
                          }}
                          title={option.label}
                          type="button"
                        >
                          <Icon aria-hidden="true" size={15} strokeWidth={2.2} />
                        </button>
                      )
                    })}
                  </div>
                  <button
                    aria-label="See-through"
                    aria-pressed={prefs.seeThrough}
                    className="spawnTrayTool"
                    onClick={() => updatePrefs({ seeThrough: !prefs.seeThrough })}
                    title="See-through"
                    type="button"
                  >
                    <SeeThroughIcon />
                  </button>
                  <button
                    aria-label="Close spawn tray"
                    className="spawnTrayClose"
                    onClick={() => close(true)}
                    type="button"
                  >
                    <X aria-hidden="true" size={14} strokeWidth={2.4} />
                  </button>
                </div>
              </div>
              {matchupsVisible ? (
                <div className="spawnTrayMatchupBanner">
                  <strong>Matchups</strong>
                  <span>Tap a creature to inspect.</span>
                </div>
              ) : null}
              <div
                className="spawnTrayGrid"
                data-edge-end={edges.end || undefined}
                data-edge-start={edges.start || undefined}
                data-wide={items.length > 6 || undefined}
                onScroll={measureEdges}
                ref={gridRef}
              >
                {items.map((item) => {
                  const count = counts[item.id] ?? 0
                  const pulseKey = pulse?.id === item.id ? pulse.n : 0
                  const matchups = tileMatchups.get(item.id)
                  const itemKeys =
                    tileKeysById.get(item.id) ?? new Set([item.id, item.species ?? item.id])
                  const relation = selectedMatchup
                    ? [...itemKeys].some((key) => selectedStrongKeys.has(key))
                      ? 'strong'
                      : [...itemKeys].some((key) => selectedWeakKeys.has(key))
                        ? 'weak'
                        : item.id === selectedMatchup
                          ? 'selected'
                          : undefined
                    : undefined

                  return (
                    <button
                      aria-label={
                        matchupsVisible
                          ? `Inspect ${item.label.toLowerCase()} matchups`
                          : `Spawn ${item.label.toLowerCase()}${count ? `, ${count} on the scene` : ''}`
                      }
                      aria-pressed={matchupsVisible ? item.id === selectedMatchup : undefined}
                      className="spawnTrayTile"
                      data-matchup-relation={relation}
                      data-selected={
                        matchupsVisible && item.id === selectedMatchup ? '' : undefined
                      }
                      key={item.id}
                      onClick={() => {
                        if (matchupsVisible) {
                          if (matchups) {
                            selectMatchup(item, matchups)
                          } else {
                            setSelectedMatchupId(null)
                            setAnnouncement(`${item.label} has no matchup data yet.`)
                          }

                          return
                        }

                        if (onSpawn(item) === false) {
                          setIsSceneFull(true)
                          setAnnouncement('The scene is full. Clear some things to add more.')

                          return
                        }

                        setIsSceneFull(false)
                        setAnnouncement(
                          `${item.label} added, ${count + (item.burst ?? 1)} on the scene`,
                        )
                        setPulse((current) => ({ id: item.id, n: (current?.n ?? 0) + 1 }))
                      }}
                      type="button"
                    >
                      <span
                        className={cn(
                          'spawnTrayTileIcon',
                          pulseKey > 0 && 'spawnTrayTileIcon--pop',
                        )}
                        key={pulseKey}
                      >
                        <Image
                          alt=""
                          aria-hidden="true"
                          height={48}
                          src={item.icon}
                          unoptimized
                          width={48}
                        />
                      </span>
                      <span className="spawnTrayTileLabel">{item.label}</span>
                      {count > 0 ? (
                        <span aria-hidden="true" className="spawnTrayTileCount">
                          {count}
                        </span>
                      ) : null}
                      {relation === 'strong' || relation === 'weak' ? (
                        <span aria-hidden="true" className="spawnTrayRelationBadge">
                          {relation === 'strong' ? '▲' : '▼'}
                        </span>
                      ) : null}
                    </button>
                  )
                })}
              </div>
              <span aria-live="polite" className="sr-only">
                {announcement}
              </span>
              {milestones.map((milestone) => (
                <div
                  className="spawnTrayMilestone"
                  data-near={milestone.near || undefined}
                  key={milestone.tally}
                >
                  <span className="spawnTrayMilestoneText">
                    {milestone.near
                      ? (milestone.nearText ?? 'Something big is coming…')
                      : (milestone.text ??
                        `Something big happens at ${milestone.at} ${milestone.noun}`)}
                  </span>
                  <span className="spawnTrayMilestoneCount">
                    {milestone.progress}/{milestone.at}
                  </span>
                  <span aria-hidden="true" className="spawnTrayMilestoneTrack">
                    <span
                      className="spawnTrayMilestoneFill"
                      style={{ width: `${(milestone.progress / milestone.at) * 100}%` }}
                    />
                  </span>
                </div>
              ))}
              {matchupsVisible ? (
                selectedMatchupItem && selectedMatchups ? (
                  <section
                    aria-label={`${selectedMatchupItem.label} matchups`}
                    className="spawnTrayMatchupDetail"
                  >
                    <div className="spawnTrayMatchupDetailHeader">
                      <span className="spawnTrayMatchupDetailIcon">
                        <Image
                          alt=""
                          aria-hidden="true"
                          height={40}
                          src={selectedMatchupItem.icon}
                          unoptimized
                          width={40}
                        />
                      </span>
                      <div className="spawnTrayMatchupDetailTitle">
                        <span>Inspecting</span>
                        <strong>{selectedMatchupItem.label}</strong>
                      </div>
                    </div>
                    {[
                      { chips: selectedMatchups.strong, label: 'Beats', tone: 'strong' },
                      { chips: selectedMatchups.weak, label: 'Weak to', tone: 'weak' },
                    ].map(({ chips, label, tone }) => (
                      <div className="spawnTrayMatchupDetailRow" data-tone={tone} key={label}>
                        <span className="spawnTrayMatchupDetailLabel">{label}</span>
                        <span className="spawnTrayMatchupDetailList">
                          {chips.length > 0 ? (
                            chips.map((chip) => (
                              <span className="spawnTrayMatchupPill" key={chip.key}>
                                {chip.icon ? (
                                  <Image
                                    alt=""
                                    aria-hidden="true"
                                    height={18}
                                    src={chip.icon}
                                    unoptimized
                                    width={18}
                                  />
                                ) : null}
                                <span>{chip.label}</span>
                              </span>
                            ))
                          ) : (
                            <span className="spawnTrayMatchupEmpty">None listed</span>
                          )}
                        </span>
                      </div>
                    ))}
                  </section>
                ) : (
                  <div className="spawnTrayMatchupEmptyCard">
                    Tap a creature to see its matchups.
                  </div>
                )
              ) : null}
              <div className="spawnTrayFooter">
                <span className="spawnTrayHint">
                  {matchupsVisible
                    ? selectedMatchupItem
                      ? `${selectedMatchupItem.label} selected`
                      : 'Tap a creature to inspect'
                    : isSceneFull && total > 0
                      ? `Full at ${total}. Clear some to add more`
                      : total > 0
                        ? `${total} on the scene`
                        : layout === 'bar' && edges.end
                          ? 'Swipe for more'
                          : 'Tap anything to add it'}
                </span>
                <button
                  aria-pressed={playMode}
                  className="spawnTrayPlay"
                  onClick={() => setPlayMode((current) => !current)}
                  title="Hide the cookie and page text so the creatures have the whole scene"
                  type="button"
                >
                  <Gamepad2 aria-hidden="true" size={14} strokeWidth={2.3} />
                  Play mode
                  <span aria-hidden="true" className="spawnTrayPlaySwitch" />
                </button>
                <button
                  className="spawnTrayClear"
                  disabled={total === 0}
                  onClick={() => {
                    panelRef.current?.querySelector<HTMLButtonElement>('.spawnTrayTile')?.focus()
                    onClear()
                  }}
                  type="button"
                >
                  Clear all
                </button>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  )
}
