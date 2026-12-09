// Display helpers for reviews. No server imports: safe in client components.
import { businessTimeZone } from '@/utilities/businessInfo'

import type { PublicReviewOrder } from './types'

const yearIn = (date: Date) =>
  new Intl.DateTimeFormat('en-US', { timeZone: businessTimeZone, year: 'numeric' }).format(date)

/** 'Dec 3' in the current year (bakery time), 'Dec 3, 2025' otherwise. '' for an invalid date. */
export const formatReviewDate = (iso: string, now: Date = new Date()): string => {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''

  const sameYear = yearIn(date) === yearIn(now)

  return new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'short',
    timeZone: businessTimeZone,
    ...(sameYear ? {} : { year: 'numeric' }),
  }).format(date)
}

/** [] -> '' ; ['A'] -> 'A' ; ['A','B','C','D','E'] -> 'A, B, C and 2 more' */
export const formatOrderedItems = (items: string[], max = 3): string => {
  const names = items.map((item) => item.trim()).filter(Boolean)
  if (names.length === 0) return ''

  const limit = Math.max(1, max)
  const shown = names.slice(0, limit).join(', ')
  const rest = names.length - limit

  return rest > 0 ? `${shown} and ${rest} more` : shown
}

/** 'Ordered Dec 3: A, B' | 'Ordered Dec 3' */
export const formatOrderLine = (order: PublicReviewOrder, now: Date = new Date()): string => {
  const date = formatReviewDate(order.orderedOn, now)
  const items = formatOrderedItems(order.items)
  const head = date ? `Ordered ${date}` : 'Ordered'

  return items ? `${head}: ${items}` : head
}
