import { HolidayRunLine } from '@/components/holiday/HolidayRunLine'
import { getMenuSceneToneFromCookies } from '@/components/scenery/getMenuSceneToneFromCookies'
import { getHolidayNoticeForLineup } from '@/features/holiday/holidaySpecial'

import { HomeCookieCarousel } from './HomeCookieCarousel.client'
import { queryPublicRotationCookiePosters } from './cookiePosterQueries'

export async function RotationsShowcase() {
  const initialSceneryTone = await getMenuSceneToneFromCookies()
  const posters = await queryPublicRotationCookiePosters()
  // Null unless the holiday run is on AND these posters are the holiday four.
  const holidayNotice = getHolidayNoticeForLineup(posters.map((poster) => poster.slug))

  const carousel = (
    <HomeCookieCarousel
      initialSceneryTone={initialSceneryTone}
      posters={posters}
      sceneVariant="scenery"
    />
  )

  if (!holidayNotice) {
    return carousel
  }

  return (
    <div className="holidayShowcaseFrame">
      {carousel}
      <HolidayRunLine notice={holidayNotice} />
    </div>
  )
}
