import { holidaySpecial, isHolidaySpecialActive } from '@/features/holiday/holidaySpecial'

import type { SelectableFlavor } from './catering-menu-types'

/** One spot in the box. A flavor that was taken out stays on it until the spot is used again. */
export type BoxSlot = {
  /** Goes up each time something lands here, so every landing is animated. */
  drop: number
  flavorId: null | number
  isIn: boolean
  /** Its place in line when several land at once. */
  wait: number
}

export const emptySlots = (spots: number): BoxSlot[] =>
  Array.from({ length: spots }, () => ({ drop: 0, flavorId: null, isIn: false, wait: 0 }))

/**
 * Makes the box hold exactly `counts`, moving as little as possible: cookies
 * that are still wanted stay where they are, the last one in is the first one
 * out, and new ones go in the first free spot. Returns the same array when
 * nothing has to change.
 */
export const fitSlots = (
  slots: BoxSlot[],
  counts: Record<number, number>,
  flavorIds: number[],
  step: number,
): BoxSlot[] => {
  const wanted = new Map(flavorIds.map((id) => [id, Math.floor((counts[id] ?? 0) / step)]))
  let changed = false

  const kept = slots.map((slot) => {
    if (!slot.isIn || slot.flavorId === null) return slot

    const left = wanted.get(slot.flavorId) ?? 0
    if (left > 0) {
      wanted.set(slot.flavorId, left - 1)
      return slot
    }

    changed = true
    return { ...slot, isIn: false }
  })

  const arriving = flavorIds.flatMap((id) => Array<number>(wanted.get(id) ?? 0).fill(id))
  let placed = 0
  const filled = kept.map((slot) => {
    if (slot.isIn || placed >= arriving.length) return slot

    changed = true
    const wait = placed
    placed += 1
    return { drop: slot.drop + 1, flavorId: arriving[wait]!, isIn: true, wait }
  })

  return changed ? filled : slots
}

/**
 * Holiday boxes hold one of each holiday flavor, so they open already filled
 * that way. The customer can still change the mix. This only applies while the
 * holiday run is on and the box offers exactly the holiday flavors, one slot
 * each; every other box (and every box after the run) starts empty.
 * See src/features/holiday/holidaySpecial.ts.
 */
export const opensWithOneOfEach = ({
  capacity,
  flavors,
  step,
}: {
  capacity: number
  flavors: Pick<SelectableFlavor, 'title'>[]
  step: number
}) => {
  if (step !== 1 || capacity !== flavors.length || !isHolidaySpecialActive()) return false

  const offeredTitles = new Set(flavors.map((flavor) => flavor.title))
  return holidaySpecial.flavors.every((flavor) => offeredTitles.has(flavor.title))
}
