import {
  BOX_VOTE_OTHER_MAX_LENGTH,
  type BoxVote,
  type BoxVoteChoiceID,
  boxVoteChoices,
} from './constants'

export class BlessingBoxVoteError extends Error {
  status = 400
}

export const isBoxVoteChoice = (value: unknown): value is BoxVoteChoiceID =>
  boxVoteChoices.some((choice) => choice.id === value)

export const parseBoxVote = (raw: { choice?: unknown; other?: unknown }): BoxVote => {
  if (!isBoxVoteChoice(raw.choice)) {
    throw new BlessingBoxVoteError('Pick who the next boxes should go to.')
  }
  if (raw.choice !== 'other') return { choice: raw.choice, other: null }

  const other = typeof raw.other === 'string' ? raw.other.replace(/\s+/g, ' ').trim() : ''
  if (!other) {
    throw new BlessingBoxVoteError('Tell us who you have in mind.')
  }
  if (other.length > BOX_VOTE_OTHER_MAX_LENGTH) {
    throw new BlessingBoxVoteError(`Keep it under ${BOX_VOTE_OTHER_MAX_LENGTH} letters.`)
  }
  return { choice: 'other', other }
}
