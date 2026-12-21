/**
 * Giving pots: the rules.
 *
 * Part of every paid order goes into a pot for a cause the customer picked, and
 * a customer can also buy something whole for a pot: a gift. It can be anything
 * on the menu, and it says what kind of thing it is (giftKinds.ts). A pot's volunteer team later posts a drop-off that uses some of
 * the pot. This file decides whose orders that drop-off used, so exactly those
 * customers can be told.
 *
 * Money is used pro rata: a drop-off takes the same share from every order
 * with money in the pot, so everyone in the pot helps pay for it and everyone
 * hears about it. A gift cannot be split, so gifts are handed out whole, the
 * longest-waiting first.
 *
 * Nothing is stored as a running total. The only record is the list of things
 * that happened (order paid, order refunded, drop-off posted), in the order
 * they were recorded. Balances, "who was told" and each customer's history are
 * worked out from that list every time, so they can never disagree with it.
 *
 * No database or network calls belong in here. The pitch page feeds it made-up
 * events; the real site will feed it events from real orders.
 */
import { anyKind } from './giftKinds'

/** Money is whole cents everywhere, like the rest of the site. Gifts are counted whole. */
export type Unit = 'cents' | 'gifts'

export type Pot = {
  id: string
  /** Who the pot is for, in full: "People experiencing homelessness". */
  name: string
  /** A word or two for tight spaces: "Homelessness". */
  shortName: string
  /** The volunteers who use the pot: "Shelter team". */
  team: string
}

/** Something a customer bought for a pot instead of for themselves. */
export type Gift = {
  count: number
  /** What sort of thing it is: "cookie", "coffee", "bread". See giftKinds.ts. */
  kind: string
  /** What one of it is called: "Hot Chocolate cookie", "coffee". */
  name: string
  potId: string
  /** What one of it cost, so the pot's all-time total can count it. */
  centsEach?: number
}

export type OrderPaidEvent = {
  type: 'order-paid'
  at: string
  customerId: string
  orderId: string
  /** What the customer bought for themselves. The pots' share is a slice of this. */
  ownCents: number
  /** The pots that share is split between, evenly. */
  potIds: string[]
  /** Things bought for a pot. The whole thing goes in, not a slice. */
  gifts?: Gift[]
  /** A few words for lists: "2 Hot Chocolate gifts". */
  summary: string
}

export type OrderRefundedEvent = {
  type: 'order-refunded'
  at: string
  orderId: string
}

export type DropOffPostedEvent = {
  type: 'drop-off-posted'
  at: string
  dropOffId: string
  potId: string
  /** What the team did, as they would say it: "Bought 40 pairs of warm socks for the shelter". */
  headline: string
  centsUsed: number
  giftsGiven: number
  /** How many photos the team attached. */
  photos?: number
  postedBy: string
}

export type PotEvent = DropOffPostedEvent | OrderPaidEvent | OrderRefundedEvent

/** One order's share in one pot, or one gift an order sent to it. */
export type Contribution = {
  id: string
  orderId: string
  customerId: string
  potId: string
  at: string
  unit: Unit
  amount: number
  /** What no drop-off has used yet. */
  remaining: number
  /** What drop-offs have used so far. */
  used: number
  /** What one unit is worth in cents: 1 for money, the price for a gift. */
  centsEach: number
  refunded: boolean
  giftKind?: string
  giftName?: string
}

export type Allocation = {
  contributionId: string
  orderId: string
  customerId: string
  unit: Unit
  amount: number
  giftKind?: string
}

/** How many gifts of one kind: 2 cookies, 1 coffee. */
export type GiftCount = { count: number; kind: string }

export type DropOff = Omit<DropOffPostedEvent, 'type'> & {
  allocations: Allocation[]
}

export type NoticePart = {
  orderId: string
  orderAt: string
  unit: Unit
  amount: number
  giftKind?: string
  giftName?: string
}

/** What one customer is told about one drop-off. */
export type Notice = {
  id: string
  at: string
  customerId: string
  dropOffId: string
  potId: string
  parts: NoticePart[]
}

export type OrderRecord = {
  orderId: string
  customerId: string
  at: string
  ownCents: number
  summary: string
  refunded: boolean
}

export type RejectionReason =
  | 'already-recorded'
  | 'more-than-the-pot-holds'
  | 'no-pot-chosen'
  | 'nothing-used'
  | 'unknown-order'
  | 'unknown-pot'

export type Rejection = {
  event: PotEvent
  reason: RejectionReason
}

export type Ledger = {
  contributions: Contribution[]
  dropOffs: DropOff[]
  notices: Notice[]
  orders: OrderRecord[]
  /** Events that broke a rule. They change nothing, and are kept so nothing fails silently. */
  rejected: Rejection[]
}

export type LedgerOptions = {
  pots: Pot[]
  /** The slice of an order that goes to the pots: 0.1 is ten percent. */
  shareRate: number
}

const isCount = (value: number) => Number.isInteger(value) && value >= 0

/** The pots' slice of an order, in whole cents. */
export const shareOf = (ownCents: number, shareRate: number): number => {
  if (!Number.isFinite(ownCents) || !Number.isFinite(shareRate)) return 0
  if (ownCents <= 0 || shareRate <= 0) return 0

  return Math.round(ownCents * shareRate)
}

/**
 * Splits cents between pots without losing or inventing a cent: when it does
 * not divide evenly, the first pots listed get the extra cents.
 */
export const splitEvenly = (
  cents: number,
  potIds: string[],
): { cents: number; potId: string }[] => {
  const unique = [...new Set(potIds)]
  if (unique.length === 0 || !isCount(cents) || cents === 0) return []

  const base = Math.floor(cents / unique.length)
  const extra = cents % unique.length

  return unique
    .map((potId, index) => ({ cents: base + (index < extra ? 1 : 0), potId }))
    .filter((part) => part.cents > 0)
}

const waitingIn = (ledger: Ledger, potId: string, unit: Unit) =>
  ledger.contributions.filter(
    (contribution) =>
      contribution.potId === potId && contribution.unit === unit && contribution.remaining > 0,
  )

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)

/**
 * Adds gifts up by kind, in the order each kind first appears: 2 cookies,
 * then 1 coffee. A gift that does not say what it is counts as a treat.
 */
export const tallyGifts = (gifts: { count: number; kind?: string }[]): GiftCount[] => {
  const tally: GiftCount[] = []

  for (const gift of gifts) {
    if (gift.count <= 0) continue

    const kind = gift.kind ?? anyKind
    const known = tally.find((entry) => entry.kind === kind)
    if (known) known.count += gift.count
    else tally.push({ count: gift.count, kind })
  }

  return tally
}

const giftsOf = (items: { amount: number; giftKind?: string; unit: Unit }[]): GiftCount[] =>
  tallyGifts(
    items
      .filter((item) => item.unit === 'gifts')
      .map((item) => ({ count: item.amount, kind: item.giftKind })),
  )

/** Why a drop-off cannot be posted as written, or null when it can. */
export const checkDropOff = (
  ledger: Ledger,
  pots: Pot[],
  draft: Pick<DropOffPostedEvent, 'centsUsed' | 'giftsGiven' | 'dropOffId' | 'potId'>,
): null | RejectionReason => {
  if (!pots.some((pot) => pot.id === draft.potId)) return 'unknown-pot'
  if (ledger.dropOffs.some((dropOff) => dropOff.dropOffId === draft.dropOffId)) {
    return 'already-recorded'
  }
  if (!isCount(draft.centsUsed) || !isCount(draft.giftsGiven)) return 'nothing-used'
  if (draft.centsUsed === 0 && draft.giftsGiven === 0) return 'nothing-used'

  const cents = sum(waitingIn(ledger, draft.potId, 'cents').map((c) => c.remaining))
  const gifts = sum(waitingIn(ledger, draft.potId, 'gifts').map((c) => c.remaining))
  if (draft.centsUsed > cents || draft.giftsGiven > gifts) return 'more-than-the-pot-holds'

  return null
}

const take = (contribution: Contribution, amount: number): Allocation => {
  contribution.remaining -= amount
  contribution.used += amount

  return {
    amount,
    contributionId: contribution.id,
    customerId: contribution.customerId,
    giftKind: contribution.giftKind,
    orderId: contribution.orderId,
    unit: contribution.unit,
  }
}

/**
 * Takes the same share of every order's money in the pot, so everyone in it
 * helps pay.
 *
 * Cents rarely divide evenly. Each order first gives its share rounded down.
 * The few cents still owed then go one each to the orders that were rounded
 * down the most, the oldest first when two are level. Nothing is lost or
 * invented, and no order gives more than it has.
 */
const takeProRata = (ledger: Ledger, potId: string, wanted: number): Allocation[] => {
  const waiting = waitingIn(ledger, potId, 'cents')
  const total = sum(waiting.map((contribution) => contribution.remaining))
  if (wanted === 0 || total === 0) return []

  const shares = waiting.map((contribution, index) => {
    const exact = wanted * contribution.remaining

    return { amount: Math.floor(exact / total), contribution, index, roundedOff: exact % total }
  })
  let owed = wanted - sum(shares.map((share) => share.amount))

  for (const share of [...shares].sort(
    (a, b) => b.roundedOff - a.roundedOff || a.index - b.index,
  )) {
    if (owed === 0) break
    share.amount += 1
    owed -= 1
  }

  return shares
    .filter((share) => share.amount > 0)
    .map((share) => take(share.contribution, share.amount))
}

/** Gifts cannot be split, so they are handed out whole, the longest-waiting first. */
const takeWholeOldestFirst = (ledger: Ledger, potId: string, wanted: number): Allocation[] => {
  const allocations: Allocation[] = []
  let left = wanted

  for (const contribution of waitingIn(ledger, potId, 'gifts')) {
    if (left === 0) break

    const amount = Math.min(left, contribution.remaining)
    left -= amount
    allocations.push(take(contribution, amount))
  }

  return allocations
}

const recordOrder = (ledger: Ledger, event: OrderPaidEvent, options: LedgerOptions) => {
  if (ledger.orders.some((order) => order.orderId === event.orderId)) {
    ledger.rejected.push({ event, reason: 'already-recorded' })
    return
  }

  const knownPot = (potId: string) => options.pots.some((pot) => pot.id === potId)
  const gifts = (event.gifts ?? []).filter((item) => isCount(item.count) && item.count > 0)
  if (!event.potIds.every(knownPot) || !gifts.every((item) => knownPot(item.potId))) {
    ledger.rejected.push({ event, reason: 'unknown-pot' })
    return
  }

  const share = shareOf(event.ownCents, options.shareRate)
  if (share > 0 && event.potIds.length === 0) {
    ledger.rejected.push({ event, reason: 'no-pot-chosen' })
    return
  }

  ledger.orders.push({
    at: event.at,
    customerId: event.customerId,
    orderId: event.orderId,
    ownCents: event.ownCents,
    refunded: false,
    summary: event.summary,
  })

  const shared = { at: event.at, customerId: event.customerId, orderId: event.orderId }

  for (const part of splitEvenly(share, event.potIds)) {
    ledger.contributions.push({
      ...shared,
      amount: part.cents,
      centsEach: 1,
      id: `${event.orderId}/share/${part.potId}`,
      potId: part.potId,
      refunded: false,
      remaining: part.cents,
      unit: 'cents',
      used: 0,
    })
  }

  gifts.forEach((item, index) => {
    ledger.contributions.push({
      ...shared,
      amount: item.count,
      centsEach: isCount(item.centsEach ?? 0) ? (item.centsEach ?? 0) : 0,
      giftKind: item.kind || anyKind,
      giftName: item.name,
      id: `${event.orderId}/gift/${index}`,
      potId: item.potId,
      refunded: false,
      remaining: item.count,
      unit: 'gifts',
      used: 0,
    })
  })
}

/**
 * A refund takes back whatever no drop-off has used yet. What was already
 * given stays given: the people it helped keep it, and the bakery covers it.
 */
const recordRefund = (ledger: Ledger, event: OrderRefundedEvent) => {
  const order = ledger.orders.find((candidate) => candidate.orderId === event.orderId)
  if (!order) {
    ledger.rejected.push({ event, reason: 'unknown-order' })
    return
  }
  if (order.refunded) {
    ledger.rejected.push({ event, reason: 'already-recorded' })
    return
  }

  order.refunded = true
  for (const contribution of ledger.contributions) {
    if (contribution.orderId !== event.orderId) continue
    contribution.refunded = true
    contribution.remaining = 0
  }
}

const recordDropOff = (ledger: Ledger, event: DropOffPostedEvent, options: LedgerOptions) => {
  const problem = checkDropOff(ledger, options.pots, event)
  if (problem) {
    ledger.rejected.push({ event, reason: problem })
    return
  }

  const allocations = [
    ...takeProRata(ledger, event.potId, event.centsUsed),
    ...takeWholeOldestFirst(ledger, event.potId, event.giftsGiven),
  ]
  const { type: _type, ...dropOff } = event
  ledger.dropOffs.push({ ...dropOff, allocations })

  // One notice for each customer, however many of their orders were used.
  const byCustomer = new Map<string, NoticePart[]>()
  for (const allocation of allocations) {
    const contribution = ledger.contributions.find((c) => c.id === allocation.contributionId)
    if (!contribution) continue

    const parts = byCustomer.get(allocation.customerId) ?? []
    parts.push({
      amount: allocation.amount,
      giftKind: contribution.giftKind,
      giftName: contribution.giftName,
      orderAt: contribution.at,
      orderId: allocation.orderId,
      unit: allocation.unit,
    })
    byCustomer.set(allocation.customerId, parts)
  }

  for (const [customerId, parts] of byCustomer) {
    ledger.notices.push({
      at: event.at,
      customerId,
      dropOffId: event.dropOffId,
      id: `${event.dropOffId}/${customerId}`,
      parts,
      potId: event.potId,
    })
  }
}

/** Works out everything from the list of events, in the order they were recorded. */
export const foldLedger = (events: PotEvent[], options: LedgerOptions): Ledger => {
  const ledger: Ledger = { contributions: [], dropOffs: [], notices: [], orders: [], rejected: [] }

  for (const event of events) {
    if (event.type === 'order-paid') recordOrder(ledger, event, options)
    else if (event.type === 'order-refunded') recordRefund(ledger, event)
    else recordDropOff(ledger, event, options)
  }

  return ledger
}

export type PotBalance = {
  cents: number
  gifts: number
  /** The same gifts, by what they are, the longest-waiting kind first. */
  giftsByKind: GiftCount[]
  /** Customers with something in the pot that has not been used yet. */
  customersWaiting: number
  /** Customers who have ever put something in the pot that was not refunded unused. */
  customersEver: number
  dropOffs: number
  /**
   * Everything the pot has ever been given, used or not: its money, plus its
   * gifts at what they cost. A refund takes back only what was never used.
   */
  lifetimeCents: number
  usedCents: number
  usedGifts: number
}

export const potBalance = (ledger: Ledger, potId: string): PotBalance => {
  const cents = waitingIn(ledger, potId, 'cents')
  const gifts = waitingIn(ledger, potId, 'gifts')
  const dropOffs = ledger.dropOffs.filter((dropOff) => dropOff.potId === potId)
  const kept = ledger.contributions.filter(
    (contribution) =>
      contribution.potId === potId && contribution.used + contribution.remaining > 0,
  )

  return {
    cents: sum(cents.map((c) => c.remaining)),
    gifts: sum(gifts.map((c) => c.remaining)),
    giftsByKind: tallyGifts(gifts.map((c) => ({ count: c.remaining, kind: c.giftKind }))),
    customersWaiting: new Set([...cents, ...gifts].map((c) => c.customerId)).size,
    customersEver: new Set(kept.map((c) => c.customerId)).size,
    dropOffs: dropOffs.length,
    lifetimeCents: sum(kept.map((c) => (c.used + c.remaining) * c.centsEach)),
    usedCents: sum(dropOffs.map((dropOff) => dropOff.centsUsed)),
    usedGifts: sum(dropOffs.map((dropOff) => dropOff.giftsGiven)),
  }
}

/**
 * What handing out this many gifts from a pot would hand out. The team does
 * not pick: gifts go out the longest-waiting first.
 */
export const nextGifts = (ledger: Ledger, potId: string, count: number): GiftCount[] => {
  const taken: { count: number; kind?: string }[] = []
  let left = Math.max(0, count)

  for (const contribution of waitingIn(ledger, potId, 'gifts')) {
    if (left === 0) break

    const amount = Math.min(left, contribution.remaining)
    left -= amount
    taken.push({ count: amount, kind: contribution.giftKind })
  }

  return tallyGifts(taken)
}

/** The gifts one drop-off handed out, by what they were. */
export const giftsGivenIn = (dropOff: DropOff): GiftCount[] => giftsOf(dropOff.allocations)

/** The gifts in one notice, by what they were. */
export const giftsInNotice = (parts: NoticePart[]): GiftCount[] => giftsOf(parts)

export type CustomerImpact = {
  /** Drop-offs this customer's orders were part of, newest first. */
  stories: { dropOff: DropOff; notice: Notice }[]
  usedCents: number
  usedGifts: number
  usedGiftsByKind: GiftCount[]
  /** Not used yet, oldest first. */
  waiting: Contribution[]
  waitingCents: number
  waitingGifts: number
  waitingGiftsByKind: GiftCount[]
}

/** The gifts among some contributions that no drop-off has used yet, by what they are. */
export const giftsWaiting = (contributions: Contribution[]): GiftCount[] =>
  tallyGifts(
    contributions
      .filter((contribution) => contribution.unit === 'gifts')
      .map((contribution) => ({ count: contribution.remaining, kind: contribution.giftKind })),
  )

export const customerImpact = (ledger: Ledger, customerId: string): CustomerImpact => {
  const notices = ledger.notices.filter((notice) => notice.customerId === customerId)
  const parts = notices.flatMap((notice) => notice.parts)
  const waiting = ledger.contributions.filter(
    (contribution) => contribution.customerId === customerId && contribution.remaining > 0,
  )
  const stories = notices
    .flatMap((notice) => {
      const dropOff = ledger.dropOffs.find((candidate) => candidate.dropOffId === notice.dropOffId)
      return dropOff ? [{ dropOff, notice }] : []
    })
    .reverse()

  const total = (list: { amount: number; unit: Unit }[], unit: Unit) =>
    sum(list.filter((item) => item.unit === unit).map((item) => item.amount))

  return {
    stories,
    usedCents: total(parts, 'cents'),
    usedGifts: total(parts, 'gifts'),
    usedGiftsByKind: giftsOf(parts),
    waiting,
    waitingCents: sum(waiting.filter((c) => c.unit === 'cents').map((c) => c.remaining)),
    waitingGifts: sum(waiting.filter((c) => c.unit === 'gifts').map((c) => c.remaining)),
    waitingGiftsByKind: giftsWaiting(waiting),
  }
}
