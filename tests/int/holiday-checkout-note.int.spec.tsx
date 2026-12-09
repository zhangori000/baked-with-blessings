import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { FulfillmentNote } from '@/components/checkout/FulfillmentNote'
import { formatHolidayPickup, holidaySpecial } from '@/features/holiday/holidaySpecial'

// The checkout note sits behind sign-in and the payment step, so its holiday
// lines are checked here instead of by clicking through a real checkout.
const duringTheRun = new Date('2026-12-09T18:00:00.000Z')
const betweenDeadlines = new Date('2026-12-15T18:00:00.000Z')
const afterTheRun = new Date('2026-12-21T06:30:00.000Z')

const [marketPickup, plymouthPickup] = holidaySpecial.pickups

describe('holiday specials: pickup dates at checkout', () => {
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('lists both pickups, each with its order-by day, before the first deadline', () => {
    vi.useFakeTimers({ now: duringTheRun, toFake: ['Date'] })
    render(<FulfillmentNote variant="checkout" />)

    expect(screen.getByText('Holiday specials: pickup dates')).toBeTruthy()
    expect(
      screen.getByText(`${formatHolidayPickup(marketPickup)}. Order by Sun, Dec 13.`),
    ).toBeTruthy()
    expect(
      screen.getByText(
        `${formatHolidayPickup(plymouthPickup)}. Order by Sun, Dec 20 (last pickup before Christmas).`,
      ),
    ).toBeTruthy()
  })

  it('drops the Dec 16 pickup once its order-by day has passed', () => {
    vi.useFakeTimers({ now: betweenDeadlines, toFake: ['Date'] })
    render(<FulfillmentNote variant="checkout" />)

    expect(screen.queryByText(/Dec 16/)).toBeNull()
    expect(screen.getByText(/Wed, Dec 23, Plymouth area/)).toBeTruthy()
  })

  it('shows no holiday lines after the run, or on a placed order', () => {
    vi.useFakeTimers({ now: afterTheRun, toFake: ['Date'] })
    render(<FulfillmentNote variant="checkout" />)
    expect(screen.queryByText('Holiday specials: pickup dates')).toBeNull()
    cleanup()

    vi.useFakeTimers({ now: duringTheRun, toFake: ['Date'] })
    render(<FulfillmentNote variant="confirmed" />)
    expect(screen.queryByText('Holiday specials: pickup dates')).toBeNull()
  })
})
