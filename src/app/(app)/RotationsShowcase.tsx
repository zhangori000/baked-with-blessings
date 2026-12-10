import { HolidayRunLine } from '@/components/holiday/HolidayRunLine'
import { getMenuSceneToneFromCookies } from '@/components/scenery/getMenuSceneToneFromCookies'
import { getHolidayNoticeForLineup } from '@/features/holiday/holidaySpecial'

import { HomeCookieCarousel } from './HomeCookieCarousel.client'
import { queryPublicRotationCookiePosters } from './cookiePosterQueries'

type RotationsShowcaseProps = {
  /**
   * The page's main heading. The showcase is a scene with a cookie in it and no title of
   * its own, so the heading is read out by screen readers and read by search engines, and
   * is not drawn.
   */
  heading: string
}

export async function RotationsShowcase({ heading }: RotationsShowcaseProps) {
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

  const pageHeading = <h1 className="sr-only">{heading}</h1>

  if (!holidayNotice) {
    return (
      <>
        {pageHeading}
        {carousel}
      </>
    )
  }

  return (
    <div className="holidayShowcaseFrame">
      {pageHeading}
      {carousel}
      <HolidayRunLine notice={holidayNotice} />
    </div>
  )
}
