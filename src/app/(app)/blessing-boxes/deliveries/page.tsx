import configPromise from '@payload-config'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'

import { getMenuSceneToneFromCookies } from '@/components/scenery/getMenuSceneToneFromCookies'
import { BakeryAction } from '@/design-system/bakery'
import { countBoxes, loadBoxDeliveries } from '@/features/blessing-boxes/service'
import { buildStaticMetadata } from '@/utilities/buildStaticMetadata'
import { getSitePages } from '@/utilities/getSitePages'
import { blessingBoxDeliveriesHref, blessingBoxesHref } from '@/utilities/routes'

import { SceneryPageHero } from '../../menu/_components/scenery-page-hero.client'
import '../../menu/_components/catering-menu-hero.css'
import '../../menu/_components/hero-card.css'
import '../blessing-boxes.css'

export const dynamic = 'force-dynamic'

export const metadata = buildStaticMetadata({
  description: 'Where Blessing Boxes from Baked with Blessings have gone, and how many so far.',
  path: blessingBoxDeliveriesHref,
  title: 'Where our Blessing Boxes went',
})

const formatDay = (value: string) =>
  new Date(value).toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'long',
    timeZone: 'America/Chicago',
    year: 'numeric',
  })

export default async function BlessingBoxDeliveriesPage() {
  const sitePages = await getSitePages()
  if (!sitePages.blessingBoxesEnabled) notFound()

  const [{ deliveries, totalBoxes }, initialSceneryTone] = await Promise.all([
    getPayload({ config: configPromise }).then(loadBoxDeliveries),
    getMenuSceneToneFromCookies(),
  ])

  return (
    <div className="cateringMenuExperience" style={{ fontFamily: 'var(--font-rounded-body)' }}>
      <SceneryPageHero
        eyebrow="Blessing Boxes"
        initialSceneryTone={initialSceneryTone}
        title="Where our Blessing Boxes went"
      >
        <div className="heroCard">
          {deliveries.length > 0 ? (
            <>
              <p className="boxTotal">
                <span className="boxTotalNumber">{totalBoxes.toLocaleString('en-US')}</span>
                <span className="heroCardRowLabel">
                  {totalBoxes === 1 ? 'box' : 'boxes'} given so far
                </span>
              </p>
              <ul className="boxDeliveries">
                {deliveries.map((delivery) => (
                  <li className="boxDelivery" key={delivery.id}>
                    <span className="heroCardRowLabel">{delivery.place}</span>
                    <span className="heroCardRowLabel">{countBoxes(delivery.boxCount)}</span>
                    <time className="heroCardRowDetail" dateTime={delivery.deliveredOn}>
                      {formatDay(delivery.deliveredOn)}
                    </time>
                    {delivery.note ? <p className="boxDeliveryNote">{delivery.note}</p> : null}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="boxDeliveriesEmpty">
              No drop-offs posted yet. Each one will be listed here, with a running count.
            </p>
          )}
          <div className="boxDeliveriesVote">
            <BakeryAction as={Link} block href={blessingBoxesHref} size="lg">
              Vote on who is next
            </BakeryAction>
          </div>
        </div>
      </SceneryPageHero>
    </div>
  )
}
