import Image from 'next/image'

import {
  getHolidayNotice,
  HOLIDAY_ANNOUNCEMENT_TITLE,
  holidaySpecial,
  isHolidaySpecialActive,
} from '@/features/holiday/holidaySpecial'

import { HolidayMark } from './HolidayMark'
import './holiday.css'

/**
 * The holiday note, shown larger at the top of the inbox's Updates tab while
 * the run is on. After the run it is an ordinary row again, with no edit.
 */
export const isFeaturedHolidayNote = (item: { title: string }, now: Date = new Date()) =>
  isHolidaySpecialActive(now) && item.title === HOLIDAY_ANNOUNCEMENT_TITLE

type Props = {
  message: string
  onOpen: () => void
  title: string
}

export function HolidayInboxFeature({ message, onOpen, title }: Props) {
  const notice = getHolidayNotice()
  const lead = message.split('\n')[0]?.trim()

  return (
    <button className="holidayInboxFeature" onClick={onOpen} type="button">
      <span className="holidayInboxFeatureEyebrow">
        <HolidayMark />
        <span>{notice ? notice.deadline : 'Holiday specials'}</span>
      </span>
      <strong className="holidayInboxFeatureTitle">{title}</strong>
      {lead ? <span className="holidayInboxFeatureLead">{lead}</span> : null}
      <span className="holidayInboxFeatureFlavors">
        {holidaySpecial.flavors.map((flavor) => (
          <span className="holidayInboxFeatureFlavor" key={flavor.slug}>
            <Image
              alt=""
              className="holidayInboxFeaturePhoto"
              height={56}
              sizes="56px"
              src={`/cookie-singular-${flavor.slug}.png`}
              width={56}
            />
            <span>{flavor.title}</span>
          </span>
        ))}
      </span>
      <span className="holidayInboxFeatureMore">Boxes, prices and pickup dates</span>
    </button>
  )
}
