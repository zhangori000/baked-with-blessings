import config from '@payload-config'
import { cookies } from 'next/headers'
import { getPayload } from 'payload'

import { addFlavorIdea, loadFlavorWall } from '@/features/flavor-ideas/service'
import { FlavorIdeaError, parseFlavorIdea } from '@/features/flavor-ideas/validation'
import { hashVoterToken } from '@/features/flavor-polls/services'
import {
  createVoterToken,
  FLAVOR_POLL_VOTER_COOKIE,
  readVoterKey,
  voterCookieOptions,
} from '@/features/flavor-polls/voterCookie'
import { getSitePages } from '@/utilities/getSitePages'
import { clientAddressOf, takeRateLimit } from '@/utilities/rateLimit'

export const dynamic = 'force-dynamic'

const TEN_MINUTES = 10 * 60 * 1000
const IDEAS_PER_PERSON = 6
// Phones at a market can share one address, so this only stops a script.
const IDEAS_PER_ADDRESS = 60

const fail = (error: string, status: number) => Response.json({ error, success: false }, { status })

const isWallOpen = async () => {
  const sitePages = await getSitePages()
  return sitePages.flavorVoteEnabled && sitePages.flavorPageShows === 'ideas'
}

/**
 * The public wall. Every open page asks for this every few seconds, so the CDN
 * answers for a couple of seconds at a time and the database is asked once for everyone.
 */
export const GET = async () => {
  if (!(await isWallOpen())) return fail('The wall is closed right now.', 404)

  const wall = await loadFlavorWall(await getPayload({ config }))
  return Response.json(wall, {
    headers: { 'Cache-Control': 'public, max-age=0, s-maxage=3, stale-while-revalidate=5' },
  })
}

export const POST = async (request: Request) => {
  const tooMany = 'That’s a lot of ideas at once. Give it a few minutes.'
  const fromAddress = takeRateLimit({
    key: `flavor-idea:address:${clientAddressOf(request)}`,
    limit: IDEAS_PER_ADDRESS,
    windowMs: TEN_MINUTES,
  })
  if (!fromAddress.ok) return fail(tooMany, 429)

  try {
    if (!(await isWallOpen())) return fail('We’re not collecting ideas right now.', 404)

    const raw = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>
    const idea = parseFlavorIdea(raw)

    const cookieStore = await cookies()
    let voterKey = readVoterKey(cookieStore.get(FLAVOR_POLL_VOTER_COOKIE)?.value)
    if (!voterKey) {
      const token = createVoterToken()
      voterKey = hashVoterToken(token)
      cookieStore.set(FLAVOR_POLL_VOTER_COOKIE, token, voterCookieOptions)
    }

    const fromPerson = takeRateLimit({
      key: `flavor-idea:person:${voterKey}`,
      limit: IDEAS_PER_PERSON,
      windowMs: TEN_MINUTES,
    })
    if (!fromPerson.ok) return fail(tooMany, 429)

    const slip = await addFlavorIdea({ idea, payload: await getPayload({ config }), voterKey })
    return Response.json({ slip, success: true })
  } catch (error) {
    if (error instanceof FlavorIdeaError) return fail(error.message, error.status)
    console.error('[flavor-ideas] idea failed', error)
    return fail('That did not save. Please try again.', 500)
  }
}
