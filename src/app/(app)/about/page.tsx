import configPromise from '@payload-config'
import type { Metadata } from 'next'
import { ArrowRight, ChefHat, HeartHandshake, MessageCircle, ShoppingBag, Star } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'

import { getMenuSceneToneFromCookies } from '@/components/scenery/getMenuSceneToneFromCookies'
import { getHolidayNotice } from '@/features/holiday/holidaySpecial'
import type { PaymentCollectionMode } from '@/globals/StoreSettings'
import {
  businessCity,
  businessState,
  businessStateFull,
  cottageFoodDisclosure,
  serviceAreaCities,
  serviceAreaShort,
  socialProfiles,
} from '@/utilities/businessInfo'
import { getSitePages } from '@/utilities/getSitePages'
import { getServerSideURL } from '@/utilities/getURL'
import {
  blessingBoxesHref,
  cateringMenuHref,
  contactHref,
  flavorVoteHref,
  menuHref,
  reviewsHref,
} from '@/utilities/routes'
import { siteName } from '@/utilities/siteMetadata'
import { getPaymentCollectionMode } from '@/utilities/storeSettings'

import { SceneryPageHero } from '../menu/_components/scenery-page-hero.client'
import { queryRegularOrderItems } from '../menu/regularOrderQueries'
import { AboutSteps } from './AboutSteps.client'
import '@/design-system/bakery/press-button.css'
import '../menu/_components/catering-menu-hero.css'
import './about.css'

export const metadata: Metadata = {
  description: `${siteName} is a home-based cookie bakery in ${businessCity}, ${businessState}. You order, we bake a small batch, and we meet up for a local pickup or hand-off.`,
  title: 'About & how it works',
}

const payingText: Record<PaymentCollectionMode, string> = {
  both: 'Pay by card or Venmo now, or pay when you pick them up.',
  payAtPickup: 'You pay when you pick them up.',
  payNow: 'Pay by card or Venmo at checkout.',
}

export default async function AboutPage() {
  const sitePages = await getSitePages()
  if (!sitePages.aboutEnabled) {
    notFound()
  }

  const payload = await getPayload({ config: configPromise })
  const [initialSceneryTone, paymentMode, { items }] = await Promise.all([
    getMenuSceneToneFromCookies(),
    getPaymentCollectionMode(payload),
    queryRegularOrderItems(payload),
  ])
  const cookie = items[0]
  const holiday = getHolidayNotice()
  const siteURL = getServerSideURL()

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'Bakery',
    name: siteName,
    description: `Home-based bakery offering small-batch cookies and bundles for local pickup and meetup hand-off across ${serviceAreaShort}.`,
    url: `${siteURL}/about`,
    image: `${siteURL}/baked-with-blessings-social.png`,
    servesCuisine: 'Bakery',
    address: {
      '@type': 'PostalAddress',
      addressLocality: businessCity,
      addressRegion: businessState,
      addressCountry: 'US',
    },
    areaServed: [
      ...serviceAreaCities.map((city) => ({
        '@type': 'City',
        name: city,
        containedInPlace: { '@type': 'State', name: businessStateFull },
      })),
      { '@type': 'AdministrativeArea', name: 'West Twin Cities metro' },
    ],
    sameAs: [socialProfiles.instagram, socialProfiles.tiktok],
  }

  const waysIn = [
    {
      enabled: sitePages.blessingBoxesEnabled,
      href: blessingBoxesHref,
      Icon: HeartHandshake,
      text: 'Vote for who gets our next boxes of cookies.',
      title: 'Blessing Boxes',
    },
    {
      enabled: sitePages.flavorVoteEnabled,
      href: flavorVoteHref,
      Icon: ChefHat,
      text: 'Help decide what we bake next.',
      title: 'Your flavor ideas',
    },
    {
      enabled: sitePages.reviewsEnabled,
      href: reviewsHref,
      Icon: Star,
      text: 'See what people say about the cookies.',
      title: 'Reviews',
    },
  ].filter((way) => way.enabled)

  return (
    <div className="aboutPage">
      <script
        type="application/ld+json"
        // Structured data for local SEO — service-area business, no street address.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />

      <div className="cateringMenuExperience" style={{ fontFamily: 'var(--font-rounded-body)' }}>
        <SceneryPageHero
          eyebrow={`${businessCity}, ${businessStateFull}`}
          initialSceneryTone={initialSceneryTone}
          summary="No storefront, no fixed hours. You order, we bake a small batch, and we meet up to hand it over."
          title="How it works"
        />

        <section className="aboutPaper">
          <div className="container aboutBody">
            <h2 className="aboutHeading">From our oven to your hands</h2>
            <AboutSteps
              cookie={cookie ? { fallbackSrc: cookie.bodyFallbackSrc, image: cookie.image } : null}
              payingText={payingText[paymentMode]}
            />

            <h2 className="aboutHeading">Good to know</h2>
            <dl className="aboutAnswers">
              {holiday ? (
                <div>
                  <dt>When are the holiday pickups?</dt>
                  {holiday.pickupLines.map((pickupLine) => (
                    <dd key={pickupLine}>{pickupLine}</dd>
                  ))}
                </div>
              ) : null}
              <div>
                <dt>Is last minute okay?</dt>
                <dd>Ask us. Last minute or planned ahead, we&apos;re flexible.</dd>
              </div>
              <div>
                <dt>Do you ship?</dt>
                <dd>No, just local pickup or a meetup.</dd>
              </div>
              <div>
                <dt>Are you feeding a crowd?</dt>
                <dd>
                  <Link href={cateringMenuHref}>Catering</Link>
                  {' comes in any flavor we’ve ever baked.'}
                </dd>
              </div>
              <div>
                <dt>Any allergies?</dt>
                <dd>
                  Tell us before you order. Our home kitchen also handles wheat, eggs, dairy, nuts
                  and soy. {cottageFoodDisclosure}
                </dd>
              </div>
              <div>
                <dt>Where can we meet?</dt>
                <dd>
                  {serviceAreaShort}, like {serviceAreaCities.slice(1, -1).join(', ')} and{' '}
                  {serviceAreaCities.at(-1)}.
                </dd>
              </div>
            </dl>

            {waysIn.length ? (
              <>
                <h2 className="aboutHeading">You have a say, too</h2>
                <ul className="aboutWays">
                  {waysIn.map(({ href, Icon, text, title }) => (
                    <li key={href}>
                      <Link className="aboutWay" href={href}>
                        <Icon aria-hidden="true" size={26} strokeWidth={2.2} />
                        <span>
                          <strong>{title}</strong>
                          <span>{text}</span>
                        </span>
                        <ArrowRight aria-hidden="true" size={20} strokeWidth={2.6} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}

            <div className="aboutClosing">
              <div>
                <h2 className="aboutClosingTitle">Hungry yet?</h2>
                <p>We&apos;re just getting started. Thanks for being early.</p>
              </div>
              <div className="aboutClosingActions">
                <Link
                  className="bakeryPressButton aboutClosingAction"
                  data-tone="sun"
                  href={menuHref}
                >
                  <ShoppingBag aria-hidden="true" size={18} strokeWidth={2.6} />
                  See the menu
                </Link>
                <Link className="bakeryPressButton aboutClosingAction" href={contactHref}>
                  <MessageCircle aria-hidden="true" size={18} strokeWidth={2.6} />
                  Say hi
                </Link>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
