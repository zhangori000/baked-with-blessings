import config from '@payload-config'
import { cookies } from 'next/headers'
import { getPayload } from 'payload'

import { saveBoxVote } from '@/features/blessing-boxes/service'
import { BlessingBoxVoteError, parseBoxVote } from '@/features/blessing-boxes/validation'
import { BOX_VOTER_COOKIE, boxVoterCookieOptions } from '@/features/blessing-boxes/voterCookie'
import { FlavorNudgeError, normalizeNudgeEmail } from '@/features/flavor-nudges/validation'
import { hashVoterToken } from '@/features/flavor-polls/services'
import { createVoterToken, readVoterKey } from '@/features/flavor-polls/voterCookie'
import { getSitePages } from '@/utilities/getSitePages'
import { clientAddressOf, takeRateLimit } from '@/utilities/rateLimit'

export const dynamic = 'force-dynamic'

// People scan the code at a market, where many phones can share one address, so
// this only stops a script.
const VOTES_PER_ADDRESS = 200
const TEN_MINUTES = 10 * 60 * 1000

const fail = (error: string, status: number) => Response.json({ error, success: false }, { status })

export const POST = async (request: Request) => {
  const limited = takeRateLimit({
    key: `box-vote:${clientAddressOf(request)}`,
    limit: VOTES_PER_ADDRESS,
    windowMs: TEN_MINUTES,
  })
  if (!limited.ok) return fail('Lots of votes right now. Try again soon.', 429)

  try {
    const sitePages = await getSitePages()
    if (!sitePages.blessingBoxesEnabled) return fail('Voting is closed right now.', 404)

    const raw = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>
    const vote = parseBoxVote(raw)
    const email = normalizeNudgeEmail(raw.email)

    const payload = await getPayload({ config })
    const cookieStore = await cookies()
    let voterKey = readVoterKey(cookieStore.get(BOX_VOTER_COOKIE)?.value)
    if (!voterKey) {
      const token = createVoterToken()
      voterKey = hashVoterToken(token)
      cookieStore.set(BOX_VOTER_COOKIE, token, boxVoterCookieOptions)
    }

    const saved = await saveBoxVote({ email, payload, vote, voterKey })
    return Response.json({ success: true, vote: saved })
  } catch (error) {
    if (error instanceof BlessingBoxVoteError || error instanceof FlavorNudgeError) {
      return fail(error.message, error.status)
    }
    console.error('[blessing-boxes] vote failed', error)
    return fail('That did not save. Please try again.', 500)
  }
}
