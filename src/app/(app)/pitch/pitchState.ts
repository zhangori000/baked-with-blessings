/**
 * What the pitch page remembers while it is open: which slide is showing, who
 * is ordering, what the volunteer is writing, and the made-up events added so
 * far. It is a plain reducer so the Play button can run the whole story by
 * sending the same actions a person would.
 */
import {
  foldLedger,
  giftsInNotice,
  potBalance,
  type DropOffPostedEvent,
  type GiftCount,
  type Ledger,
  type OrderPaidEvent,
  type PotEvent,
} from '@/features/giving-pots/ledger'
import {
  giftOf,
  sampleDropOffIdeas,
  sampleProducts,
  sampleVolunteers,
  type SampleWorld,
} from '@/features/giving-pots/sampleWorld'

export const sceneOrder = ['order', 'drop-off', 'message', 'giving'] as const
export type SceneId = (typeof sceneOrder)[number]

export const sceneNames: Record<SceneId, string> = {
  'drop-off': 'Volunteer',
  giving: 'My giving',
  message: 'Message',
  order: 'Order',
}

export type OrderDraft = {
  productId: string
  /** True when the whole thing is bought for the pot instead of for the customer. */
  forSomeone: boolean
  /**
   * The causes the pots' share is split between, in the order the pots are
   * listed. Never empty. A gift is one thing, so it goes to one pot.
   */
  potIds: string[]
}

export type DropDraft = {
  /** Null means all of the pot's money. */
  cents: null | number
  /** Null means every gift waiting in the pot. */
  gifts: null | number
  /** Null means the first idea offered for the pot. */
  headline: null | string
  photos: number
  potId: string
}

export type PitchState = {
  added: PotEvent[]
  drafts: Record<string, OrderDraft>
  drop: DropDraft
  /** The slide shown before this one, so the new one knows which side to come in from. */
  from: SceneId
  nextDropOff: number
  nextOrder: number
  /** The order each followed customer placed in this run, by customer. */
  placed: Record<string, string>
  /** The drop-off posted in this run. */
  posted: null | string
  profileId: string
  scene: SceneId
  shopperId: string
}

export type PitchAction =
  | { at: string; type: 'order' }
  | { at: string; type: 'post' }
  | { id: string; type: 'pick-shopper' }
  | { id: string; type: 'profile' }
  | { patch: Partial<DropDraft>; type: 'drop' }
  | { patch: Partial<OrderDraft>; shopperId: string; type: 'draft' }
  | { scene: SceneId; type: 'go' }
  | { type: 'reset' }

export const maxPhotos = 3

/** Everyone starts on the same pot, so one drop-off reaches all of them. */
const startingPot = 'homelessness'

export const startPitch = (world: SampleWorld): PitchState => {
  const [first] = world.shoppers
  const drafts: Record<string, OrderDraft> = {}

  world.shoppers.forEach((shopper, index) => {
    drafts[shopper.id] = {
      // Each buys something different. The third thing offered is a coffee, so the
      // story shows a gift that is not a cookie.
      productId: sampleProducts[index % sampleProducts.length]?.id ?? '',
      // The last one sends a gift, so the story shows both ways of giving.
      forSomeone: index === world.shoppers.length - 1,
      potIds: [startingPot],
    }
  })

  return {
    added: [],
    drafts,
    drop: { cents: null, gifts: null, headline: null, photos: 2, potId: startingPot },
    from: 'order',
    nextDropOff: world.nextDropOffNumber,
    nextOrder: world.nextOrderNumber,
    placed: {},
    posted: null,
    profileId: first?.id ?? '',
    scene: 'order',
    shopperId: first?.id ?? '',
  }
}

export const ledgerOf = (world: SampleWorld, state: PitchState): Ledger =>
  foldLedger([...world.events, ...state.added], world)

export const headlineOf = (drop: DropDraft): string =>
  drop.headline ?? sampleDropOffIdeas[drop.potId]?.[0] ?? ''

/** The order a customer's draft would place. */
export const orderFromDraft = (
  state: PitchState,
  customerId: string,
  at: string,
): null | OrderPaidEvent => {
  const draft = state.drafts[customerId]
  const product = sampleProducts.find((candidate) => candidate.id === draft?.productId)
  const firstPot = draft?.potIds[0]
  if (!draft || !product || !firstPot) return null

  const bought = `${product.inWords.charAt(0).toUpperCase()}${product.inWords.slice(1)}`

  const shared = { at, customerId, orderId: String(state.nextOrder), type: 'order-paid' as const }

  return draft.forSomeone
    ? {
        ...shared,
        gifts: [giftOf(1, product, firstPot)],
        ownCents: 0,
        potIds: [],
        summary: `${bought}, given away`,
      }
    : { ...shared, ownCents: product.cents, potIds: draft.potIds, summary: bought }
}

/**
 * The causes after one is pressed: it is added, or taken off unless it is the
 * only one left, since every order goes somewhere. They stay in the pots' order.
 */
export const toggledPots = (pots: { id: string }[], picked: string[], potId: string): string[] => {
  const adding = !picked.includes(potId)
  const next = pots
    .map((pot) => pot.id)
    .filter((id) => (id === potId ? adding : picked.includes(id)))

  return next.length > 0 ? next : picked
}

/** What the volunteer's draft would use, with "all of it" worked out and nothing over the pot. */
export const dropAmounts = (ledger: Ledger, drop: DropDraft) => {
  const balance = potBalance(ledger, drop.potId)

  return {
    balance,
    cents: Math.min(balance.cents, Math.max(0, drop.cents ?? balance.cents)),
    gifts: Math.min(balance.gifts, Math.max(0, drop.gifts ?? balance.gifts)),
  }
}

export const dropOffFromDraft = (
  ledger: Ledger,
  state: PitchState,
  at: string,
  dropOffId = `D${state.nextDropOff}`,
): DropOffPostedEvent => {
  const { cents, gifts } = dropAmounts(ledger, state.drop)

  return {
    at,
    centsUsed: cents,
    dropOffId,
    giftsGiven: gifts,
    headline: headlineOf(state.drop).trim(),
    photos: state.drop.photos,
    postedBy: sampleVolunteers[state.drop.potId] ?? 'A volunteer',
    potId: state.drop.potId,
    type: 'drop-off-posted',
  }
}

export const reducePitch =
  (world: SampleWorld) =>
  (state: PitchState, action: PitchAction): PitchState => {
    switch (action.type) {
      case 'go':
        return action.scene === state.scene
          ? state
          : { ...state, from: state.scene, scene: action.scene }

      case 'pick-shopper':
        return { ...state, shopperId: action.id }

      case 'profile':
        return { ...state, profileId: action.id }

      case 'draft': {
        const current = state.drafts[action.shopperId]
        if (!current) return state

        const next = { ...current, ...action.patch }
        if (next.potIds.length === 0) return state
        // A gift is one thing, so it keeps only the first cause.
        if (next.forSomeone && next.potIds.length > 1) next.potIds = next.potIds.slice(0, 1)

        return { ...state, drafts: { ...state.drafts, [action.shopperId]: next } }
      }

      case 'order': {
        if (state.placed[state.shopperId]) return state
        const event = orderFromDraft(state, state.shopperId, action.at)
        if (!event) return state

        // The volunteer's screen opens on the pot the last order went to.
        const potId = state.drafts[state.shopperId]?.potIds[0] ?? state.drop.potId
        const drop =
          potId === state.drop.potId
            ? state.drop
            : { ...state.drop, cents: null, gifts: null, headline: null, potId }

        return {
          ...state,
          added: [...state.added, event],
          drop,
          nextOrder: state.nextOrder + 1,
          placed: { ...state.placed, [state.shopperId]: event.orderId },
          profileId: state.shopperId,
        }
      }

      case 'drop': {
        const changedPot = action.patch.potId && action.patch.potId !== state.drop.potId
        // A new pot has its own money, gifts and ideas, so those go back to the defaults.
        const fresh = changedPot ? { cents: null, gifts: null, headline: null } : {}

        return { ...state, drop: { ...state.drop, ...fresh, ...action.patch } }
      }

      case 'post': {
        const event = dropOffFromDraft(ledgerOf(world, state), state, action.at)
        if (!event.headline || (event.centsUsed === 0 && event.giftsGiven === 0)) return state

        return {
          ...state,
          added: [...state.added, event],
          drop: { ...state.drop, cents: null, gifts: null },
          nextDropOff: state.nextDropOff + 1,
          posted: event.dropOffId,
        }
      }

      case 'reset':
        return startPitch(world)
    }
  }

export type Giving = { cents: number; gifts: number; giftsByKind: GiftCount[] }

/** What each customer would give if the drop-off were posted as drafted. */
export const previewDropOff = (
  world: SampleWorld,
  state: PitchState,
  ledger: Ledger,
): Map<string, Giving> => {
  const giving = new Map<string, Giving>()
  const draft = dropOffFromDraft(ledger, state, new Date(0).toISOString(), 'preview')
  if (draft.centsUsed === 0 && draft.giftsGiven === 0) return giving

  const preview = foldLedger([...world.events, ...state.added, draft], world)

  for (const notice of preview.notices) {
    if (notice.dropOffId !== 'preview') continue

    const gives = { cents: 0, gifts: 0, giftsByKind: giftsInNotice(notice.parts) }
    for (const part of notice.parts) gives[part.unit] += part.amount
    giving.set(notice.customerId, gives)
  }

  return giving
}

export const initialsOf = (name: string): string =>
  name
    .split(/\s+/)
    .map((word) => word[0] ?? '')
    .join('')
    .replace(/[^A-Za-z]/g, '')
    .slice(0, 2)
    .toUpperCase()

export const firstNameOf = (name: string): string => name.split(' ')[0] ?? name
