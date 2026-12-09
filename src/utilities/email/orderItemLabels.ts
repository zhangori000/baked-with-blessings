import type { Order, Product, Variant } from '@/payload-types'

/**
 * Short, human label for an order line's variant ("Mini", "Large").
 * Prefers the populated option labels; falls back to the variant title with
 * the product prefix stripped, so receipts read "S'mores (Mini)" instead of
 * "S'mores (S'mores — Mini)".
 */
export const getVariantDisplayLabel = (
  productTitle: null | string | undefined,
  variant: null | Variant | undefined,
): null | string => {
  if (!variant) {
    return null
  }

  const optionLabels = (Array.isArray(variant.options) ? variant.options : [])
    .map((option) =>
      option && typeof option === 'object' && option.label?.trim() ? option.label.trim() : null,
    )
    .filter((label): label is string => Boolean(label))

  if (optionLabels.length > 0) {
    return optionLabels.join(', ')
  }

  const variantTitle = variant.title?.trim()

  if (!variantTitle) {
    return null
  }

  const trimmedProductTitle = productTitle?.trim()
  const prefix = trimmedProductTitle ? `${trimmedProductTitle} — ` : null

  return prefix && variantTitle.startsWith(prefix)
    ? variantTitle.slice(prefix.length)
    : variantTitle
}

export type OrderItemLine = {
  quantity: number
  /** What the customer picked to fill a box or tray. */
  selections: { quantity: number; title: string }[]
  title: string
}

/**
 * The lines of an order as the baker reads them: "4 x Matcha Mochi", with the
 * flavors chosen for a box listed under it. Needs the order loaded with its
 * products populated; anything unpopulated falls back to a generic name.
 */
export const getOrderItemLines = (items: Order['items']): OrderItemLine[] =>
  (items || []).map((item) => {
    const product =
      item.product && typeof item.product === 'object' ? (item.product as Product) : null
    const variant =
      item.variant && typeof item.variant === 'object' ? (item.variant as Variant) : null
    const variantLabel = getVariantDisplayLabel(product?.title, variant)
    const title = product?.title || 'Bakery item'

    return {
      quantity: typeof item.quantity === 'number' ? item.quantity : 1,
      selections: (item.batchSelections || []).map((selection) => ({
        quantity: typeof selection.quantity === 'number' ? selection.quantity : 1,
        title:
          selection.product && typeof selection.product === 'object'
            ? (selection.product as Product).title || 'Selected item'
            : 'Selected item',
      })),
      title: variantLabel ? `${title} (${variantLabel})` : title,
    }
  })
