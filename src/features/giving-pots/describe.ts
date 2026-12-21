import { anyKind, wordsFor } from './giftKinds'
import { giftsInNotice, type GiftCount, type NoticePart } from './ledger'

/** The bakery's own time zone, so a date reads the same on a server and on a phone. */
const bakeryTimeZone = 'America/Chicago'

export const formatCents = (cents: number): string =>
  cents < 100 ? `${cents}¢` : `$${(cents / 100).toFixed(2)}`

/** "a", "a and b", "a, b and c". */
export const listOf = (parts: string[]): string =>
  parts.length < 2
    ? (parts[0] ?? '')
    : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`

/** One kind, counted: "1 coffee", "2 loaves of bread". */
export const countOfKind = (kind: string, count: number): string =>
  `${count} ${count === 1 ? wordsFor(kind).one : wordsFor(kind).many}`

/**
 * Gifts are counted as what they are, so nobody has to ask what "1 gift"
 * means: "2 cookies and 1 coffee".
 */
export const countGifts = (gifts: GiftCount[]): string =>
  listOf(gifts.filter((gift) => gift.count > 0).map((gift) => countOfKind(gift.kind, gift.count)))

/**
 * More than one of a gift, by its own name where it has one: "Hot Chocolate
 * cookies", "loaves of bread".
 */
const manyOf = (name: string | undefined, kind: string): string => {
  const words = wordsFor(kind)
  if (!name) return words.many

  return name.endsWith(words.one)
    ? `${name.slice(0, name.length - words.one.length)}${words.many}`
    : `${name}s`
}

export const countCustomers = (customers: number): string =>
  `${customers} ${customers === 1 ? 'customer' : 'customers'}`

export const formatDay = (iso: string): string =>
  new Date(iso).toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'long',
    timeZone: bakeryTimeZone,
  })

/** For tight spaces: "Dec 3". */
export const formatShortDay = (iso: string): string =>
  new Date(iso).toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    timeZone: bakeryTimeZone,
  })

/** As a phone's lock screen shows it: "Sunday, December 20". */
export const formatWeekday = (iso: string): string =>
  new Date(iso).toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'long',
    timeZone: bakeryTimeZone,
    weekday: 'long',
  })

/** What is in a pot, or what a drop-off used: "$31.50, 4 cookies and 1 coffee". */
export const describeAmounts = (cents: number, gifts: GiftCount[]): string => {
  const parts = [
    ...(cents > 0 ? [formatCents(cents)] : []),
    ...gifts.filter((gift) => gift.count > 0).map((gift) => countOfKind(gift.kind, gift.count)),
  ]
  return parts.length > 0 ? listOf(parts) : 'Nothing yet'
}

/** One line of a notice: which order, and what part of it was used. */
export const describeNoticePart = (part: NoticePart): string => {
  const day = formatDay(part.orderAt)

  if (part.unit === 'cents') {
    return `${formatCents(part.amount)} from your ${day} order helped pay for this.`
  }

  const kind = part.giftKind ?? anyKind
  return part.amount === 1
    ? `The ${part.giftName ?? wordsFor(kind).one} you gave on ${day} was handed out.`
    : `The ${part.amount} ${manyOf(part.giftName, kind)} you gave on ${day} were handed out.`
}

/**
 * A whole notice in a sentence or two. Pro rata means one drop-off can draw on
 * several of a customer's orders, so their money is added up instead of listed.
 */
export const describeNotice = (parts: NoticePart[]): string => {
  const money = parts.filter((part) => part.unit === 'cents')
  const gifts = parts.filter((part) => part.unit === 'gifts')
  const total = (list: NoticePart[]) => list.reduce((sum, part) => sum + part.amount, 0)
  const sentences: string[] = []

  if (money.length === 1 && money[0]) sentences.push(describeNoticePart(money[0]))
  if (money.length > 1) {
    sentences.push(
      `${formatCents(total(money))} from ${money.length} of your orders helped pay for this.`,
    )
  }

  if (gifts.length === 1 && gifts[0]) sentences.push(describeNoticePart(gifts[0]))
  if (gifts.length > 1) {
    sentences.push(`The ${countGifts(giftsInNotice(gifts))} you gave were handed out.`)
  }

  return sentences.join(' ')
}

/** The same fact in a few words, for a tag under a post: "50¢ from your Dec 3 order". */
export const describeNoticePartShort = (part: NoticePart): string => {
  const day = formatShortDay(part.orderAt)

  if (part.unit === 'cents') return `${formatCents(part.amount)} from your ${day} order`

  const kind = part.giftKind ?? anyKind
  return part.amount === 1
    ? `The ${part.giftName ?? wordsFor(kind).one} you gave ${day}`
    : `${part.amount} ${manyOf(part.giftName, kind)} you gave ${day}`
}
