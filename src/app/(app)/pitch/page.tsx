import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'

import { getMenuSceneToneFromCookies } from '@/components/scenery/getMenuSceneToneFromCookies'
import { BakeryPageLead, BakeryPageShell, BakeryPageTitle } from '@/design-system/bakery'

import { PitchScenery } from './PitchScenery.client'
import { PitchStage } from './PitchStage.client'
import './pitch.css'
import './pots/pots.css'

// The sample world counts its dates back from today, so the page is built per visit.
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  description: 'How an order at Baked with Blessings reaches a cause, shown with sample data.',
  // A page for showing in person. It is not in the menu or the sitemap.
  robots: { follow: false, index: false },
  title: 'Giving pots',
}

/** Today in the bakery's own time zone, as a calendar day. */
const bakeryToday = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(new Date())

export default async function PitchPage() {
  const sceneryTone = await getMenuSceneToneFromCookies()

  return (
    <BakeryPageShell className="pitchPage" tone="transparent" width="wide">
      <header className="pitchIntro">
        {/* The site's own header is hidden here, so the slides fit a projector. */}
        <Link aria-label="Baked with Blessings, home" className="pitchBrand" href="/">
          <Image alt="" height={54} src="/baked-with-blessings-logo.svg" unoptimized width={96} />
        </Link>
        <div className="pitchIntroText">
          <BakeryPageTitle className="pitchTitle">
            Buy something. Hear who it helped.
          </BakeryPageTitle>
          <BakeryPageLead className="pitchLead">
            Part of every order goes into a pot for a cause. When a pot is used, everyone whose
            order paid for it is told what it did.
          </BakeryPageLead>
        </div>
        <PitchScenery initialTone={sceneryTone} />
      </header>
      <PitchStage today={bakeryToday()} />
    </BakeryPageShell>
  )
}
