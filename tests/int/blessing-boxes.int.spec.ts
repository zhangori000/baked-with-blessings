import { randomUUID } from 'node:crypto'

import config from '@payload-config'
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { BOX_VOTE_OTHER_MAX_LENGTH } from '@/features/blessing-boxes/constants'
import {
  findBoxVote,
  loadBoxDeliveries,
  saveBoxVote,
  summarizeBoxVotes,
} from '@/features/blessing-boxes/service'
import { BlessingBoxVoteError, parseBoxVote } from '@/features/blessing-boxes/validation'

describe('parseBoxVote', () => {
  it('keeps a listed choice and ignores stray text', () => {
    expect(parseBoxVote({ choice: 'veterans', other: 'ignored' })).toEqual({
      choice: 'veterans',
      other: null,
    })
  })

  it('tidies the Other answer and needs one', () => {
    expect(parseBoxVote({ choice: 'other', other: '  Our \n teachers ' })).toEqual({
      choice: 'other',
      other: 'Our teachers',
    })
    expect(() => parseBoxVote({ choice: 'other', other: '   ' })).toThrow(BlessingBoxVoteError)
    expect(() =>
      parseBoxVote({ choice: 'other', other: 'x'.repeat(BOX_VOTE_OTHER_MAX_LENGTH + 1) }),
    ).toThrow(BlessingBoxVoteError)
  })

  it('rejects anything not on the list', () => {
    expect(() => parseBoxVote({ choice: 'somewhere' })).toThrow(BlessingBoxVoteError)
    expect(() => parseBoxVote({})).toThrow(BlessingBoxVoteError)
  })
})

describe('blessing box records', () => {
  const run = `test-${randomUUID()}`
  let payload: Payload

  beforeAll(async () => {
    payload = await getPayload({ config })
  })

  afterAll(async () => {
    await payload.delete({
      collection: 'blessing-box-votes',
      overrideAccess: true,
      where: { voterKey: { like: run } },
    })
    await payload.delete({
      collection: 'blessing-box-deliveries',
      overrideAccess: true,
      where: { place: { like: run } },
    })
  })

  it('counts a browser once, lets it change its vote, and keeps its email', async () => {
    const voterKey = `${run}-a`
    const before = await summarizeBoxVotes(payload)

    await saveBoxVote({
      email: `${run}@example.com`,
      payload,
      vote: { choice: 'veterans', other: null },
      voterKey,
    })
    const changed = await saveBoxVote({
      email: null,
      payload,
      vote: { choice: 'other', other: `${run} teachers` },
      voterKey,
    })
    expect(changed).toEqual({ choice: 'other', hasEmail: true, other: `${run} teachers` })
    expect(await findBoxVote(payload, voterKey)).toEqual(changed)

    const after = await summarizeBoxVotes(payload)
    expect(after.total).toBe(before.total + 1)
    expect(after.otherAnswers).toContain(`${run} teachers`)
    expect(after.emails).toContain(`${run}@example.com`)
  })

  it('keeps one vote when two taps land together', async () => {
    const voterKey = `${run}-b`
    const vote = { choice: 'food-shelves', other: null } as const
    await Promise.all([
      saveBoxVote({ email: null, payload, vote, voterKey }),
      saveBoxVote({ email: null, payload, vote, voterKey }),
    ])

    const { totalDocs } = await payload.count({
      collection: 'blessing-box-votes',
      overrideAccess: true,
      where: { voterKey: { equals: voterKey } },
    })
    expect(totalDocs).toBe(1)
  })

  it('adds up the boxes, newest drop-off first', async () => {
    const before = await loadBoxDeliveries(payload)
    for (const [boxCount, deliveredOn] of [
      [4, '2031-01-01T12:00:00.000Z'],
      [9, '2031-02-01T12:00:00.000Z'],
    ] as const) {
      await payload.create({
        collection: 'blessing-box-deliveries',
        data: { boxCount, deliveredOn, place: `${run} ${boxCount}` },
        overrideAccess: true,
      })
    }

    const after = await loadBoxDeliveries(payload)
    expect(after.totalBoxes).toBe(before.totalBoxes + 13)
    expect(after.deliveries.slice(0, 2).map((delivery) => delivery.boxCount)).toEqual([9, 4])
  })

  it('keeps votes and emails away from visitors', async () => {
    await expect(
      payload.find({ collection: 'blessing-box-votes', overrideAccess: false }),
    ).rejects.toThrow()
  })
})
