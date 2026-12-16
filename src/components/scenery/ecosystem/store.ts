import type { SceneTone } from '../menuHeroScenery'
import { assetScaleOf } from './assets'
import { sceneBackdropLines } from './backdropLines'
import { Ecosystem } from './engine'
import { controlsFor } from './play'
import { ecosystemSeeds, ecosystemSpecies } from './species'
import type {
  EcoControlAbilityKey,
  EcoControlInput,
  EcoEntity,
  EcoEffect,
  EcoLayer,
  EcoSnapshot,
} from './types'

type NodeCache = {
  attack: string
  fx: string
  hitFlash: number
  hitUntil: number
  healthUntil: number
  hp: number
  pose: string
  root: HTMLElement
  poseElement: HTMLElement | null
  state: string
  transform: string
  vars: Record<string, string>
  z: string
}

const emptySnapshot: EcoSnapshot = {
  controlled: null,
  counts: {},
  entities: [],
  scene: '',
  selected: null,
  tallies: {},
  toast: '',
}
const hitFlashSeconds = 0.5
const labelForSpecies = (species: string) =>
  species
    .split('-')
    .map((part) => (part === 'trex' ? 'T. rex' : `${part.charAt(0).toUpperCase()}${part.slice(1)}`))
    .join(' ')

const buffViews = (entity: EcoEntity, time: number) =>
  (entity.controlBuffs ?? []).map((buff) => ({
    icon: buff.icon,
    name: buff.name,
    progress: Math.max(0, Math.min(1, (buff.expiresAt - time) / (buff.expiresAt - buff.startedAt))),
  }))

// The most things a scene holds at once, counting everything alive in it (the starting cast
// and helpers such as ornaments too). Every one is moved and redrawn each frame. Measured on a
// phone-sized page with the processor slowed four times: 60 things ran at about 58 frames a
// second, 120 at 25, 200 at 15 and 450 at 8. Phones stop where it is still watchable, and
// bigger screens, which are mostly faster computers, get twice as many.
export const sceneThingLimit = () =>
  typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches ? 120 : 240

export class EcosystemStore {
  private frozen = false
  private engine: Ecosystem | null
  private layers: Partial<Record<EcoLayer, HTMLElement>> = {}
  private listeners = new Set<() => void>()
  private nodes = new Map<number, NodeCache>()
  private observer: ResizeObserver | null = null
  private offset = { x: 0, y: 0 }
  private scene: SceneTone
  private seeded = false
  private popover: HTMLElement | null = null
  private selectedId: number | null = null
  private snapshot: EcoSnapshot
  private hudPublishAt = 0
  private effectHost: HTMLElement | null = null
  private toast = ''
  private toastUntil = 0

  constructor(scene: SceneTone) {
    this.scene = scene
    this.engine = this.build(scene)
    this.snapshot = this.createSnapshot()
  }

  private build(scene: SceneTone) {
    const species = ecosystemSpecies(scene)

    return species ? new Ecosystem(species) : null
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)

    return () => {
      this.listeners.delete(listener)
    }
  }

  getSnapshot = () => this.snapshot

  getServerSnapshot = () => emptySnapshot

  setFrozen(frozen: boolean) {
    this.frozen = frozen
  }

  get active() {
    return this.engine !== null
  }

  setScene(scene: SceneTone) {
    if (scene === this.scene) {
      return
    }

    this.scene = scene
    this.engine = this.build(scene)
    this.seeded = false
    this.nodes.clear()
    this.selectedId = null
    this.toast = ''
    this.measure()
    this.publish()
  }

  // Puts out a scenery's starting cast once, the first time the scene has a real size.
  // "Clear all" leaves the scene empty: seeds do not come back until the scenery is reloaded.
  private seed() {
    const engine = this.engine

    if (!engine || this.seeded || engine.width === 0 || engine.height === 0) {
      return
    }

    this.seeded = true

    const seeds = ecosystemSeeds(this.scene)

    for (const entry of seeds) {
      const entity = engine.spawn(entry.species, {
        ...entry.options,
        x: entry.x === undefined ? undefined : entry.x * engine.width,
      })

      if (entity && this.frozen) {
        engine.species[entry.species]?.rest?.(entity, engine)
      }
    }

    if (seeds.length) {
      this.publish()
    }
  }

  attachLayer(layer: EcoLayer, element: HTMLElement | null) {
    if (element) {
      this.layers[layer] = element
    } else {
      delete this.layers[layer]
    }

    this.observer?.disconnect()
    this.observer = null

    const front = this.layers.front
    this.effectHost = front?.querySelector<HTMLElement>('.ecoEffectOverlay') ?? front ?? null

    if (front && typeof ResizeObserver !== 'undefined') {
      this.observer = new ResizeObserver(() => this.measure())
      this.observer.observe(front)
    }

    this.measure()
  }

  attachNode(id: number, element: HTMLElement | null) {
    if (!element) {
      this.nodes.delete(id)
      return
    }

    const existing = this.nodes.get(id)

    if (existing?.root === element) {
      return
    }

    this.nodes.set(id, {
      attack: '',
      fx: '',
      hitFlash: 0,
      hitUntil: 0,
      healthUntil: 0,
      hp: Number.NaN,
      pose: '',
      poseElement: element.querySelector<HTMLElement>('.ecoPose'),
      root: element,
      state: '',
      transform: '',
      vars: {},
      z: '',
    })

    const entity = this.engine?.entities.find((entry) => entry.id === id)

    if (entity) {
      this.apply(entity)
    }
  }

  sceneLines() {
    const front = this.layers.front
    const engine = this.engine

    if (!front || !engine) {
      return null
    }

    const rect = front.getBoundingClientRect()

    return { bottom: rect.bottom, ground: rect.top + engine.groundY, unit: engine.unit }
  }

  measure() {
    const front = this.layers.front
    const engine = this.engine

    if (!front || !engine) {
      return
    }

    const rect = front.getBoundingClientRect()
    const ground = front.querySelector<HTMLElement>('[data-eco-probe="ground"]')
    const water = front.querySelector<HTMLElement>('[data-eco-probe="water"]')
    const unit = front.querySelector<HTMLElement>('[data-eco-probe="unit"]')
    const measuredGroundY = ground
      ? ground.getBoundingClientRect().top - rect.top
      : rect.height * 0.9
    const measuredWaterY = water ? water.getBoundingClientRect().top - rect.top : measuredGroundY
    const backdropLines = sceneBackdropLines(this.scene, rect)
    const groundY = backdropLines?.groundY ?? measuredGroundY
    const waterY = backdropLines?.waterY ?? measuredWaterY
    const unitPx = unit ? unit.getBoundingClientRect().width || 16 : 16
    const back = this.layers.back?.getBoundingClientRect()

    this.offset = back ? { x: back.left - rect.left, y: back.top - rect.top } : { x: 0, y: 0 }
    engine.resize(rect.width, rect.height, groundY, waterY, unitPx)
  }

  // Adds one thing from the tray. Returns false when the scene is full and nothing was added.
  spawn = (species: string, countAs: string) => {
    const engine = this.engine

    if (!engine) {
      return true
    }

    if (engine.width === 0) {
      this.measure()
    }

    const alive = engine.entities.reduce(
      (count, entity) => (entity.removed || entity.dying ? count : count + 1),
      0,
    )

    if (alive >= sceneThingLimit()) {
      return false
    }

    const entity = engine.spawn(species, { countAs, user: true })

    if (entity && this.frozen) {
      engine.species[species]?.rest?.(entity, engine)
    }

    this.publish()

    return true
  }

  clear = () => {
    this.releaseControl()
    this.selectedId = null
    this.toast = ''
    this.toastUntil = 0
    this.engine?.clear()
    this.publish()
  }

  // How a character is steered right now, or null when it cannot be (it is inside a den, say).
  private controlsOf(entity: EcoEntity, engine: Ecosystem) {
    const controls = controlsFor(engine.species[entity.species])

    return controls?.play?.ready?.(entity, engine) === false ? null : controls
  }

  selectEntity = (id: number) => {
    const engine = this.engine
    const entity = engine?.byId(id)

    if (!engine || !entity || !this.controlsOf(entity, engine)) {
      return
    }

    this.selectedId = id
    this.publish()
  }

  takeControl = (id: number) => {
    const engine = this.engine
    const entity = engine?.byId(id)
    const controls = engine && entity ? this.controlsOf(entity, engine) : null

    if (!engine || !entity || !controls) {
      return
    }

    this.releaseControl()
    this.selectedId = null

    if (controls.play) {
      engine.setControlInput({ followCursor: false, go: null, x: 0, y: 0 })
      engine.startPlay(entity, controls.play)
      this.publish()
      return
    }

    engine.setControlled(id)
    engine.setControlInput({
      followCursor:
        controls.move === 'swim' &&
        typeof window !== 'undefined' &&
        !window.matchMedia('(pointer: coarse)').matches,
      go: null,
      x: 0,
      y: 0,
    })
    entity.targetId = null
    entity.controlResetAsset = entity.asset
    this.publish()
  }

  releaseControl = () => {
    const engine = this.engine

    if (!engine || engine.controlledId === null) {
      return
    }

    const entity = engine.byId(engine.controlledId)
    const controls = entity ? controlsFor(engine.species[entity.species]) : null

    if (entity && controls?.play) {
      engine.endPlay(entity, controls.play, this.frozen)
    } else if (entity && controls) {
      entity.controlCast = undefined
      engine.setAsset(entity, entity.controlResetAsset)
      engine.setState(entity, controls.idleState ?? entity.state)
    }

    engine.setControlled(null)
    engine.setControlInput({ followCursor: false, go: null, x: 0, y: 0 })
    this.publish()
  }

  dismissSelection = () => {
    this.selectedId = null
    this.publish()
  }

  setControlInput = (input: Partial<EcoControlInput>) => {
    this.engine?.setControlInput(input)
  }

  setControlCursorFromClient = (clientX: number, clientY: number, followCursor?: boolean) => {
    const front = this.layers.front

    if (!front) {
      return
    }

    const rect = front.getBoundingClientRect()
    const input: Partial<EcoControlInput> = {
      cursorX: clientX - rect.left,
      cursorY: clientY - rect.top,
    }

    if (followCursor !== undefined) {
      input.followCursor = followCursor
    }

    this.engine?.setControlInput(input)
  }

  // A tap or a drag in the scene: the steered character goes there by itself.
  goToClient = (clientX: number, clientY: number) => {
    const rect = this.layers.front?.getBoundingClientRect()

    if (rect) {
      this.engine?.setControlInput({ go: { x: clientX - rect.left, y: clientY - rect.top } })
    }
  }

  activateAbility = (key: EcoControlAbilityKey) => {
    const engine = this.engine

    if (engine?.startControlAbility(key)) {
      this.publish()
    }
  }

  releaseAbility = (key: EcoControlAbilityKey) => {
    const engine = this.engine

    if (engine?.releaseControlAbility(key)) {
      this.publish()
    }
  }

  setFollowCursor = (followCursor: boolean) => {
    this.engine?.setControlInput({ followCursor })
    this.publish()
  }

  frame(dt: number) {
    const engine = this.engine

    this.seed()

    // Expire the toast before the empty-scene early return, or it can stick after the last creature goes.
    if (engine && this.toast && performance.now() > this.toastUntil) {
      this.toast = ''
      engine.dirty = true
    }

    if (!engine || engine.entities.length === 0) {
      if (engine?.dirty) {
        this.publish()
      }
      return
    }

    if (this.frozen) {
      engine.stepStill(dt)
    } else {
      engine.step(dt)
    }

    const controlled = engine.byId(engine.controlledId)

    if (engine.controlledId !== null && (!controlled || controlled.dying || controlled.hp <= 0)) {
      const fallen =
        controlled ?? engine.entities.find((entity) => entity.id === engine.controlledId)
      const label = fallen ? labelForSpecies(fallen.species) : 'Your creature'

      this.toast = `${label} fell`
      this.toastUntil = performance.now() + 2600
      engine.setControlled(null)
      engine.setControlInput({ followCursor: false, go: null, x: 0, y: 0 })
      engine.dirty = true
    }

    if (engine.controlledId !== null && engine.time >= this.hudPublishAt) {
      this.hudPublishAt = engine.time + 0.12
      engine.dirty = true
    }

    if (engine.dirty) {
      this.publish()
    }

    for (const effect of engine.drainEffects()) {
      this.showEffect(effect)
    }

    for (const entity of engine.entities) {
      this.apply(entity)
    }
  }

  private showEffect(effect: EcoEffect) {
    const host =
      this.layers.front?.querySelector<HTMLElement>('.ecoEffectOverlay') ?? this.effectHost

    if (!host) {
      return
    }

    if (effect.type === 'shake') {
      host.dataset.shake = ''
      window.setTimeout(() => {
        delete host.dataset.shake
      }, 220)
      return
    }

    const element = document.createElement('span')
    const width = host.clientWidth || this.layers.front?.clientWidth || 0
    const height = host.clientHeight || this.layers.front?.clientHeight || 0
    const pad = effect.type === 'banner' ? 54 : 36
    const rawX = effect.x - (effect.type === 'banner' ? 0 : this.offset.x)
    const rawY = effect.y - (effect.type === 'banner' ? 0 : this.offset.y)
    const x = width ? Math.min(Math.max(rawX, pad), width - pad) : rawX
    const y = height ? Math.min(Math.max(rawY, 26), height - 28) : rawY

    element.className = `ecoFloat ecoFloat--${effect.type} ecoFloat--${effect.tone ?? 'normal'}`
    element.textContent =
      effect.type === 'vfx'
        ? ''
        : (effect.text ??
          (effect.amount !== undefined
            ? String(Math.max(1, Math.round(effect.amount)))
            : (effect.name ?? '')))
    element.style.left = `${x.toFixed(1)}px`
    element.style.top = `${y.toFixed(1)}px`

    if (effect.vfx) {
      element.dataset.vfx = effect.vfx
    }

    host.append(element)
    window.setTimeout(() => element.remove(), effect.type === 'banner' ? 520 : 900)
  }

  attachPopover = (element: HTMLElement | null) => {
    this.popover = element
    this.placePopover()
  }

  // Over the picked character's head, or at its feet when there is no room, and never past the
  // sides of the scene.
  private placePopover() {
    const { engine, popover } = this
    const entity = engine?.byId(this.selectedId)

    if (!engine || !popover || !entity) {
      return
    }

    const pad = 8
    const half = popover.offsetWidth / 2
    const x = Math.min(Math.max(entity.x, half + pad), engine.width - half - pad)
    const y = entity.y - entity.lift
    const height = engine.heightOf(entity)
    const centered = entity.anchor === 'center'
    const above = y - (centered ? height / 2 : height) - popover.offsetHeight - pad
    const top = above >= pad ? above : y + (centered ? height / 2 : 0) + pad

    popover.style.transform = `translate3d(${(x - half).toFixed(1)}px, ${top.toFixed(1)}px, 0)`
  }

  private apply(entity: EcoEntity) {
    const node = this.nodes.get(entity.id)
    const engine = this.engine

    if (!node || !engine) {
      return
    }

    const definition = engine.species[entity.species]
    const isBack = definition?.layer === 'back'
    const x = entity.x - (isBack ? this.offset.x : 0)
    const y = entity.y - entity.lift - (isBack ? this.offset.y : 0)
    const transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`

    if (node.transform !== transform) {
      node.transform = transform
      node.root.style.transform = transform
    }

    if (entity.id === this.selectedId) {
      this.placePopover()
    }

    const pose = `scaleX(${entity.facing}) rotate(${entity.tilt.toFixed(1)}deg) scale(${entity.scale.toFixed(3)})`

    if (node.pose !== pose && node.poseElement) {
      node.pose = pose
      node.poseElement.style.transform = pose
    }

    const z = String(
      Math.round(
        (entity.anchor === 'bottom' ? entity.y : entity.y + engine.heightOf(entity) * 0.5) +
          (entity.data.zBoost ?? 0),
      ),
    )

    if (node.z !== z) {
      node.z = z
      node.root.style.zIndex = z
    }

    if (node.state !== entity.state) {
      node.state = entity.state
      node.root.dataset.state = entity.state
    }

    if (node.fx !== entity.fx) {
      node.fx = entity.fx
      node.root.dataset.fx = entity.fx
    }

    const attackCode = entity.data.attackKind ?? 7
    const attack =
      (entity.data.attackTimer ?? 0) > 0
        ? ((
            {
              1: 'bite',
              2: 'tail',
              3: 'charge',
              4: 'stomp',
              5: 'dive',
              6: 'gust',
              7: 'strike',
            } as Record<number, string>
          )[attackCode] ?? 'strike')
        : ''

    if (node.attack !== attack) {
      node.attack = attack
      if (attack) {
        node.root.dataset.attack = attack
      } else {
        delete node.root.dataset.attack
      }
    }

    node.root.dataset.facing = String(entity.facing)
    node.root.style.setProperty(
      '--eco-overlay-shift',
      `${Math.round(Math.min(Math.max(x, 54), Math.max(54, engine.width - 54)) - x)}px`,
    )

    const hitFlash = entity.data.hitFlash ?? 0

    if (node.hitFlash !== hitFlash) {
      node.hitFlash = hitFlash
      node.hitUntil =
        hitFlash > 0 && engine.time - hitFlash < hitFlashSeconds
          ? performance.now() + hitFlashSeconds * 1000
          : 0

      if (node.hitUntil) {
        node.root.dataset.hit = String(Math.round(hitFlash * 1000))
        const art = node.root.querySelector<HTMLElement>('.ecoArt, .ecoDinoSvg')

        if (art) {
          art.style.animation = 'none'
          void art.offsetWidth
          art.style.animation = ''
        }
      }
    }

    // A lingering hit marker would replay the white flash whenever the art re-mounts.
    if (node.root.dataset.hit !== undefined && performance.now() >= node.hitUntil) {
      delete node.root.dataset.hit
    }

    const cast = entity.controlCast
    const ability = cast
      ? controlsFor(definition)?.abilities.find((entry) => entry.key === cast.key)
      : null

    if (cast && ability) {
      node.root.dataset.castKey = ability.key
      node.root.dataset.castPhase = cast.phase
      node.root.dataset.castShape = ability.telegraph?.shape ?? 'self'
      node.root.dataset.castVfx = ability.vfx ?? 'buff'
      node.root.style.setProperty(
        '--eco-cast-progress',
        String(entity.data.controlCastProgress ?? 0),
      )
      node.root.style.setProperty(
        '--eco-cast-range',
        `${(ability.telegraph?.range ?? 2) * engine.unit}px`,
      )
      node.root.style.setProperty(
        '--eco-cast-width',
        `${(ability.telegraph?.width ?? 2) * engine.unit}px`,
      )
      node.root.style.setProperty('--eco-cast-angle', `${ability.telegraph?.angle ?? 60}deg`)
    } else {
      delete node.root.dataset.castKey
      delete node.root.dataset.castPhase
      delete node.root.dataset.castShape
      delete node.root.dataset.castVfx
    }

    node.root.style.setProperty(
      '--eco-resource',
      Math.max(0, Math.min(1, (entity.data.controlResource ?? 0) / 100)).toFixed(3),
    )

    if (node.hp !== entity.hp) {
      node.hp = entity.hp
      node.healthUntil = engine.time + 3.2
    }

    const health = Math.max(0, Math.min(1, entity.hp / Math.max(1, entity.maxHp)))
    node.root.style.setProperty('--eco-health', health.toFixed(3))
    const showHealth =
      entity.maxHp > 1 &&
      (engine.controlledId === entity.id ||
        this.selectedId === entity.id ||
        node.healthUntil > engine.time ||
        entity.hp < entity.maxHp)

    if (showHealth) {
      node.root.dataset.health = ''
    } else {
      delete node.root.dataset.health
    }

    node.root.dataset.healthTone = health > 0.56 ? 'good' : health > 0.28 ? 'warn' : 'danger'

    if (engine.controlledId === entity.id) {
      node.root.dataset.controlled = ''
    } else {
      delete node.root.dataset.controlled
    }

    const vars = definition?.style?.(entity, engine)

    if (vars) {
      for (const [name, value] of Object.entries(vars)) {
        if (node.vars[name] !== value) {
          node.vars[name] = value
          node.root.style.setProperty(name, value)
        }
      }
    }
  }

  private createSnapshot(): EcoSnapshot {
    const engine = this.engine

    if (!engine) {
      return {
        controlled: null,
        counts: {},
        entities: [],
        scene: this.scene,
        selected: null,
        tallies: {},
        toast: this.toast,
      }
    }

    const selected = engine.byId(this.selectedId)
    const controlled = engine.byId(engine.controlledId)
    const selectedDefinition = selected ? engine.species[selected.species] : null
    const controlledDefinition = controlled ? engine.species[controlled.species] : null
    const controlledControls = controlsFor(controlledDefinition)
    const castKey = controlled?.controlCast?.key ?? null
    const castPhase = controlled?.controlCast?.phase ?? null
    const resource = Math.max(0, Math.min(100, controlled?.data.controlResource ?? 0))

    return {
      controlled:
        controlled && controlledControls
          ? {
              abilities: controlledControls.abilities.map((ability) => ({
                archetype: ability.archetype,
                chargeable: Boolean(ability.charge),
                chargeProgress:
                  castKey === ability.key && controlled.controlCast?.phase === 'windup'
                    ? Math.max(0, Math.min(1, controlled.data.controlCastProgress ?? 0))
                    : 0,
                cooldown: ability.cooldown,
                cooldownLeft: Math.max(
                  0,
                  (controlled.data[`controlCooldown-${ability.key}`] ?? 0) - engine.time,
                ),
                description: ability.description,
                icon: ability.icon,
                locked: Boolean(
                  Boolean(controlled.controlCast) ||
                  (ability.ultimate && (controlled.data.controlResource ?? 0) < 100),
                ),
                key: ability.key,
                name: ability.name,
                readyFlash:
                  (controlled.data[`controlReadyAt-${ability.key}`] ?? 0) > 0 &&
                  Math.abs((controlled.data[`controlReadyAt-${ability.key}`] ?? 0) - engine.time) <
                    0.36,
                resourceFill: ability.ultimate ? resource / 100 : 0,
                ultimate: Boolean(ability.ultimate),
              })),
              buffs: buffViews(controlled, engine.time),
              castKey,
              castPhase,
              followCursor: engine.controlInput.followCursor,
              health: Math.max(0, controlled.hp),
              healthMax: controlled.maxHp,
              id: controlled.id,
              label: labelForSpecies(controlled.species),
              move: controlledControls.move,
              resource,
              species: controlled.species,
            }
          : null,
      counts: engine.counts(),
      entities: engine.entities.map((entity) => {
        const definition = engine.species[entity.species]
        const controls = controlsFor(definition)

        return {
          anchor: entity.anchor,
          aspect: entity.aspect,
          asset: entity.asset,
          buffs: buffViews(entity, engine.time),
          controllable: Boolean(controls),
          controlled: engine.controlledId === entity.id,
          dying: entity.dying,
          fights: Boolean(controls?.abilities.length),
          fuel: definition?.tags.includes('fuel') ?? false,
          health: Math.max(0, entity.hp),
          healthMax: entity.maxHp,
          id: entity.id,
          idle: entity.idle,
          layer: definition?.layer ?? 'front',
          label: labelForSpecies(entity.species),
          particles: definition?.particles,
          rain: definition?.tags.includes('cloud') ?? false,
          selected: this.selectedId === entity.id,
          size: entity.size * assetScaleOf(entity.asset),
          species: entity.species,
          strong: definition?.strongVs ?? [],
          weak: definition?.weakTo ?? [],
        }
      }),
      scene: this.scene,
      selected:
        selected && selectedDefinition && controlsFor(selectedDefinition)
          ? {
              health: Math.max(0, selected.hp),
              healthMax: selected.maxHp,
              id: selected.id,
              label: labelForSpecies(selected.species),
              strong: selectedDefinition.strongVs ?? [],
              weak: selectedDefinition.weakTo ?? [],
            }
          : null,
      tallies: engine.tallies,
      toast: this.toast,
    }
  }

  private publish() {
    if (this.engine) {
      this.engine.dirty = false
    }

    this.snapshot = this.createSnapshot()

    for (const listener of this.listeners) {
      listener()
    }
  }
}
