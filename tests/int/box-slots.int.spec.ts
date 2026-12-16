import { describe, expect, it } from 'vitest'

import { emptySlots, fitSlots, type BoxSlot } from '@/app/(app)/menu/_components/box-slots'

const flavors = [30, 10, 20]
const inside = (slots: BoxSlot[]) => slots.map((slot) => (slot.isIn ? slot.flavorId : null))
const fit = (slots: BoxSlot[], counts: Record<number, number>, step = 1) =>
  fitSlots(slots, counts, flavors, step)

describe('fitSlots', () => {
  it('fills from the first spot, in the order the flavors are listed', () => {
    const slots = fit(emptySlots(4), { 10: 1, 20: 1, 30: 2 })

    expect(inside(slots)).toEqual([30, 30, 10, 20])
    expect(slots.map((slot) => slot.wait)).toEqual([0, 1, 2, 3])
  })

  it('hands back the same box when nothing changed', () => {
    const slots = fit(emptySlots(4), { 10: 2 })

    expect(fit(slots, { 10: 2 })).toBe(slots)
  })

  it('takes out the last one of a flavor and leaves the rest where they are', () => {
    const slots = fit(fit(emptySlots(4), { 10: 1 }), { 10: 2, 20: 1 })
    expect(inside(slots)).toEqual([10, 10, 20, null])

    expect(inside(fit(slots, { 10: 1, 20: 1 }))).toEqual([10, null, 20, null])
  })

  it('remembers what was taken out, so it can be seen leaving', () => {
    const slots = fit(fit(emptySlots(2), { 10: 1 }), {})

    expect(slots[0]).toMatchObject({ flavorId: 10, isIn: false })
  })

  it('drops the next cookie into the gap, as a new landing', () => {
    const full = fit(emptySlots(3), { 10: 1, 20: 1, 30: 1 })
    const gap = full.map((slot, spot) => (spot === 1 ? { ...slot, isIn: false } : slot))
    const refilled = fit(gap, { 20: 2, 30: 1 })

    expect(inside(refilled)).toEqual([30, 20, 20])
    expect(refilled[1]!.drop).toBe(full[1]!.drop + 1)
    expect(refilled[2]).toBe(full[2])
  })

  it('gives each set of cookies one spot', () => {
    expect(inside(fit(emptySlots(3), { 10: 20, 20: 10 }, 10))).toEqual([10, 10, 20])
  })

  it('never holds more than the box has room for', () => {
    expect(inside(fit(emptySlots(2), { 10: 5 }))).toEqual([10, 10])
  })
})
