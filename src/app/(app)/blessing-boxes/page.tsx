import configPromise from '@payload-config'
import { cookies } from 'next/headers'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'

import { getMenuSceneToneFromCookies } from '@/components/scenery/getMenuSceneToneFromCookies'
import { findBoxVote, loadBoxDeliveries } from '@/features/blessing-boxes/service'
import { BOX_VOTER_COOKIE } from '@/features/blessing-boxes/voterCookie'
import { readVoterKey } from '@/features/flavor-polls/voterCookie'
import { isHolidaySpecialActive } from '@/features/holiday/holidaySpecial'
import { buildStaticMetadata } from '@/utilities/buildStaticMetadata'
import { getSitePages } from '@/utilities/getSitePages'
import { blessingBoxesHref } from '@/utilities/routes'

import { SceneryPageHero } from '../menu/_components/scenery-page-hero.client'
import { BoxSurvey } from './BoxSurvey.client'
import '../menu/_components/catering-menu-hero.css'
import '../menu/_components/hero-card.css'
import './blessing-boxes.css'

export const dynamic = 'force-dynamic'

export const metadata = buildStaticMetadata({
  description: 'Vote for who should get the next Blessing Boxes from Baked with Blessings.',
  path: blessingBoxesHref,
  title: 'Blessing Boxes',
})

export default async function BlessingBoxesPage() {
  const sitePages = await getSitePages()
  if (!sitePages.blessingBoxesEnabled) notFound()

  const [payload, cookieStore, initialSceneryTone] = await Promise.all([
    getPayload({ config: configPromise }),
    cookies(),
    getMenuSceneToneFromCookies(),
  ])
  const [initialVote, { totalBoxes }] = await Promise.all([
    findBoxVote(payload, readVoterKey(cookieStore.get(BOX_VOTER_COOKIE)?.value)),
    loadBoxDeliveries(payload),
  ])

  return (
    <div className="cateringMenuExperience" style={{ fontFamily: 'var(--font-rounded-body)' }}>
      <SceneryPageHero
        eyebrow="Blessing Boxes"
        initialSceneryTone={initialSceneryTone}
        title="Who should our next Blessing Boxes go to?"
      >
        <BoxSurvey
          boxesGiven={totalBoxes}
          initialVote={initialVote}
          menuLabel={isHolidaySpecialActive() ? 'See our holiday menu' : 'See our menu'}
        />
      </SceneryPageHero>
    </div>
  )
}
