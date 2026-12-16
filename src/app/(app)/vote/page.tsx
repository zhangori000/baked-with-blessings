import configPromise from '@payload-config'
import { cookies } from 'next/headers'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'

import { areBakeryTextsOffered } from '@/utilities/sms/twilioMessages'
import { FlavorNudgeProvider } from '@/components/FlavorNudge'
import { getMenuSceneToneFromCookies } from '@/components/scenery/getMenuSceneToneFromCookies'
import { loadFlavorWall } from '@/features/flavor-ideas/service'
import { loadNudgeFlavors } from '@/features/flavor-nudges/service'
import { loadNextVoteStatus, loadVoteHistory } from '@/features/flavor-polls/landing'
import { findBallot, findOpenPoll, tallyPoll, toPublicPoll } from '@/features/flavor-polls/services'
import { FLAVOR_POLL_VOTER_COOKIE, readVoterKey } from '@/features/flavor-polls/voterCookie'
import { buildStaticMetadata } from '@/utilities/buildStaticMetadata'
import { getSitePages } from '@/utilities/getSitePages'
import { flavorVoteHref } from '@/utilities/routes'

import { SceneryPageHero } from '../menu/_components/scenery-page-hero.client'
import { FlavorIdeaForm, FlavorTickets, FlavorWallProvider } from './FlavorWall.client'
import { VoteExperience } from './VoteExperience.client'
import '@/design-system/bakery/press-button.css'
import '../menu/_components/catering-menu-hero.css'
import '../menu/_components/hero-card.css'
import './flavor-wall.css'
import './vote.css'

export const dynamic = 'force-dynamic'

export const generateMetadata = async () => {
  const { flavorPageShows } = await getSitePages()

  return flavorPageShows === 'ideas'
    ? buildStaticMetadata({
        description:
          'Tell Baked with Blessings what to bake next, and watch everyone else’s flavor ideas come in live.',
        path: flavorVoteHref,
        title: 'Flavor Ideas',
      })
    : buildStaticMetadata({
        description:
          'Help pick next week’s Baked with Blessings cookies. Spend your cookie tokens on the flavors you want back.',
        path: flavorVoteHref,
        title: 'Flavor Vote',
      })
}

/** People type in their own flavors, and everyone's show up on a live rail of tickets. */
const FlavorIdeasPage = async () => {
  const [initialSceneryTone, initialWall] = await Promise.all([
    getMenuSceneToneFromCookies(),
    getPayload({ config: configPromise }).then(loadFlavorWall),
  ])

  return (
    <div className="cateringMenuExperience" style={{ fontFamily: 'var(--font-rounded-body)' }}>
      <FlavorWallProvider initialWall={initialWall}>
        <SceneryPageHero
          eyebrow="Flavor ideas"
          initialSceneryTone={initialSceneryTone}
          title="What should we bake next?"
        >
          <FlavorIdeaForm />
        </SceneryPageHero>
        <FlavorTickets />
      </FlavorWallProvider>
    </div>
  )
}

const loadVoteData = async () => {
  const payload = await getPayload({ config: configPromise })
  const now = new Date()
  const cookieStore = await cookies()
  const voterKey = readVoterKey(cookieStore.get(FLAVOR_POLL_VOTER_COOKIE)?.value)
  const openDoc = await findOpenPoll(payload, now)

  const [openVote, history, next, oldFlavors] = await Promise.all([
    (async () => {
      if (!openDoc) return null
      const poll = toPublicPoll(openDoc)
      const ballot = await findBallot(payload, poll, voterKey)
      const canSeeStandings = Boolean(ballot) && poll.showStandingsAfterVoting
      const standings = canSeeStandings ? (await tallyPoll(payload, poll)).standings : null
      return { ballot, poll, standings }
    })(),
    loadVoteHistory(payload, { now, voterKey }),
    loadNextVoteStatus(payload, { hasOpenPoll: Boolean(openDoc), now }),
    loadNudgeFlavors(),
  ])
  const onBallot = new Set(openVote?.poll.options.map((option) => option.productId) ?? [])
  const nudgeFlavors = oldFlavors.filter((flavor) => !onBallot.has(flavor.productId))

  return { history, next, nudgeFlavors, openVote }
}

export default async function VotePage() {
  const sitePages = await getSitePages()
  if (!sitePages.flavorVoteEnabled) {
    notFound()
  }
  if (sitePages.flavorPageShows === 'ideas') return <FlavorIdeasPage />

  const [initialSceneryTone, data] = await Promise.all([
    getMenuSceneToneFromCookies(),
    loadVoteData(),
  ])

  return (
    <div className="voteTypography">
      <div className="cateringMenuExperience" style={{ fontFamily: 'var(--font-rounded-body)' }}>
        <SceneryPageHero
          eyebrow="Weekly flavor vote"
          initialSceneryTone={initialSceneryTone}
          summary="You pick, we bake. Spend your cookie tokens on the flavors you want next week, and check back when voting closes."
          title="Flavor Vote"
        />

        <section className="voteBand">
          <div className="voteShell container">
            <FlavorNudgeProvider flavors={data.nudgeFlavors} textsOffered={areBakeryTextsOffered()}>
              <VoteExperience
                featureRequestsEnabled={sitePages.featureRequestsEnabled}
                history={data.history}
                next={data.next}
                openVote={data.openVote}
              />
            </FlavorNudgeProvider>
          </div>
        </section>
      </div>
    </div>
  )
}
