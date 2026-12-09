import type { HolidayNotice } from '@/features/holiday/holidaySpecial'
import { holidaySpecial } from '@/features/holiday/holidaySpecial'

import { HolidayMark } from './HolidayMark'
import './holiday.css'

type HolidayRunLineProps = {
  /** From getHolidayNoticeForLineup. Null renders nothing. */
  notice: HolidayNotice | null
}

/**
 * One quiet line over the home page scenery that says two things: these
 * flavors are a holiday run, and the next day to order by. It uses the
 * scenery's own panel colors, so it needs no holiday palette, and it is gone
 * when `notice` is null (the holiday switch is off or its end date has passed).
 *
 * Render it inside a `.holidayShowcaseFrame` wrapper, next to the carousel.
 */
export function HolidayRunLine({ notice }: HolidayRunLineProps) {
  if (!notice) {
    return null
  }

  return (
    <p className="holidayRunLine">
      <HolidayMark />
      <span className="holidayRunLineLabel">{holidaySpecial.menuHeading}</span>{' '}
      <span className="holidayRunLineDeadline">
        {notice.deadlineShort}
        {/* Wider screens have room for the pickup day; phones show the deadline only. */}
        <span className="holidayRunLinePickup"> for pickup {notice.pickupDay}</span>
      </span>
    </p>
  )
}
