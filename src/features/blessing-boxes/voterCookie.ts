import { voterCookieOptions } from '@/features/flavor-polls/voterCookie'

/**
 * One vote per browser. The cookie lasts a month, so voting again sooner changes
 * that vote, and voting for a later round of boxes counts as a new one.
 */
export const BOX_VOTER_COOKIE = 'bwb_box_voter'

export const boxVoterCookieOptions = {
  ...voterCookieOptions,
  maxAge: 60 * 60 * 24 * 30,
}
