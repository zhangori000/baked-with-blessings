import type { Payload } from 'payload'

import type { BlessingBoxVote } from '@/payload-types'

import { type BoxVote, boxVoteChoices } from './constants'
import { isBoxVoteChoice } from './validation'

export type SavedBoxVote = BoxVote & { hasEmail: boolean }

const findVoteDoc = async (payload: Payload, voterKey: string): Promise<BlessingBoxVote | null> => {
  const { docs } = await payload.find({
    collection: 'blessing-box-votes',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    pagination: false,
    where: { voterKey: { equals: voterKey } },
  })
  return docs[0] ?? null
}

const toSavedVote = (doc: BlessingBoxVote): SavedBoxVote | null =>
  isBoxVoteChoice(doc.choice)
    ? { choice: doc.choice, hasEmail: Boolean(doc.email), other: doc.other ?? null }
    : null

export const findBoxVote = async (payload: Payload, voterKey: string | null) => {
  if (!voterKey) return null
  const doc = await findVoteDoc(payload, voterKey)
  return doc ? toSavedVote(doc) : null
}

/** Saves one vote per browser. Voting again changes the vote, and never drops an email left earlier. */
export const saveBoxVote = async ({
  email,
  payload,
  vote,
  voterKey,
}: {
  email: string | null
  payload: Payload
  vote: BoxVote
  voterKey: string
}): Promise<SavedBoxVote> => {
  const data = { choice: vote.choice, other: vote.other, ...(email ? { email } : {}) }
  const update = async (doc: BlessingBoxVote) => {
    const updated = await payload.update({
      id: doc.id,
      collection: 'blessing-box-votes',
      data,
      depth: 0,
      overrideAccess: true,
    })
    return { ...vote, hasEmail: Boolean(updated.email) }
  }

  const existing = await findVoteDoc(payload, voterKey)
  if (existing) return update(existing)

  try {
    await payload.create({
      collection: 'blessing-box-votes',
      data: { ...data, voterKey },
      depth: 0,
      overrideAccess: true,
    })
    return { ...vote, hasEmail: Boolean(email) }
  } catch (error) {
    // Two taps at once: the other one made the row first.
    const raced = await findVoteDoc(payload, voterKey)
    if (!raced) throw error
    return update(raced)
  }
}

export type BoxVoteSummary = {
  choices: { count: number; id: string; label: string }[]
  emails: string[]
  otherAnswers: string[]
  total: number
}

export const summarizeBoxVotes = async (payload: Payload): Promise<BoxVoteSummary> => {
  const { docs } = await payload.find({
    collection: 'blessing-box-votes',
    depth: 0,
    overrideAccess: true,
    pagination: false,
    select: { choice: true, email: true, other: true },
    sort: '-createdAt',
  })
  const countOf = (id: string) => docs.filter((doc) => doc.choice === id).length

  return {
    choices: boxVoteChoices
      .map(({ id, label }) => ({ count: countOf(id), id, label }))
      .sort((left, right) => right.count - left.count),
    emails: Array.from(new Set(docs.flatMap((doc) => (doc.email ? [doc.email] : [])))),
    otherAnswers: docs.flatMap((doc) => (doc.other ? [doc.other] : [])),
    total: docs.length,
  }
}

export type BoxDelivery = {
  boxCount: number
  deliveredOn: string
  id: number
  note: string | null
  place: string
}

export const loadBoxDeliveries = async (
  payload: Payload,
): Promise<{ deliveries: BoxDelivery[]; totalBoxes: number }> => {
  const { docs } = await payload.find({
    collection: 'blessing-box-deliveries',
    depth: 0,
    overrideAccess: true,
    pagination: false,
    sort: '-deliveredOn',
  })
  const deliveries = docs.map(({ boxCount, deliveredOn, id, note, place }) => ({
    boxCount,
    deliveredOn,
    id,
    note: note?.trim() || null,
    place,
  }))

  return {
    deliveries,
    totalBoxes: deliveries.reduce((sum, delivery) => sum + delivery.boxCount, 0),
  }
}

export const countBoxes = (count: number) => `${count} ${count === 1 ? 'box' : 'boxes'}`
