/**
 * What a gift can be.
 *
 * A customer can buy anything on the menu for a pot, so every gift says what
 * kind of thing it is. The kind picks the word it is counted with ("2 coffees")
 * and its picture (src/app/(app)/pitch/pots/GiftArt.tsx).
 *
 * To add a kind, add its words here and draw it there. A kind that is in
 * neither is counted as a "treat" and drawn as a bakery bag, so a new product
 * never breaks a page.
 */
export const giftKinds = {
  bread: { many: 'loaves of bread', one: 'loaf of bread' },
  coffee: { many: 'coffees', one: 'coffee' },
  cookie: { many: 'cookies', one: 'cookie' },
} as const

export type GiftKind = keyof typeof giftKinds

/** What a gift is filed under when nothing says what it is. */
export const anyKind = 'treat'

const anything = { many: 'treats', one: 'treat' }

export const isGiftKind = (kind: string): kind is GiftKind =>
  Object.prototype.hasOwnProperty.call(giftKinds, kind)

/** The words one kind is counted with. */
export const wordsFor = (kind: string): { many: string; one: string } =>
  isGiftKind(kind) ? giftKinds[kind] : anything
