import type { Payload } from 'payload'
import { describe, expect, it, vi } from 'vitest'

import {
  formatAverageRating,
  parseReviewRating,
  summarizeRatings,
} from '@/features/reviews/ratings'
import { createReviewSubmission } from '@/features/reviews/services/reviewMutations'

const fakePayload = () => {
  const create = vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
    ...data,
    createdAt: '2026-12-09T12:00:00.000Z',
    id: 'review-1',
  }))
  const sendEmail = vi.fn().mockResolvedValue(undefined)
  const payload = {
    create,
    logger: { error: vi.fn(), warn: vi.fn() },
    sendEmail,
  } as unknown as Payload

  return { create, payload, sendEmail }
}

const reviewForm = (rating?: string) => {
  const formData = new FormData()
  formData.set('body', 'Wonderful cookies.')
  formData.set('customerName', 'Test Guest')
  formData.set('title', 'A lovely visit')
  if (rating !== undefined) formData.set('rating', rating)
  return formData
}

describe('review star ratings', () => {
  it('reads only whole numbers from 1 to 5', () => {
    expect(parseReviewRating(1)).toBe(1)
    expect(parseReviewRating('5')).toBe(5)
    expect(parseReviewRating(' 3 ')).toBe(3)
    for (const bad of [0, 6, 4.5, '4.5', '', 'five', null, undefined, Number.NaN]) {
      expect(parseReviewRating(bad)).toBeNull()
    }
  })

  it('summarizes only the reviews that have stars', () => {
    const summary = summarizeRatings([5, 4, null, 5, undefined, 3])

    expect(summary.count).toBe(4)
    expect(summary.average).toBeCloseTo(4.25)
    expect(summary.byStars).toEqual([0, 0, 0, 1, 1, 2])
    expect(formatAverageRating(summary.average ?? 0)).toBe('4.3')
    expect(summarizeRatings([null, undefined]).average).toBeNull()
  })

  it('saves the picked stars and tells the owner', async () => {
    const { create, payload, sendEmail } = fakePayload()

    await createReviewSubmission({ formData: reviewForm('4'), payload })

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ rating: 4 }) }),
    )
    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ text: expect.stringContaining('Stars: 4 of 5') }),
    )
  })

  it('saves no stars when none were picked', async () => {
    const { create, payload, sendEmail } = fakePayload()

    await createReviewSubmission({ formData: reviewForm(), payload })

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ rating: null }) }),
    )
    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ text: expect.stringContaining('Stars: none picked') }),
    )
  })

  it('refuses stars outside 1 to 5 instead of guessing', async () => {
    const { create, payload } = fakePayload()

    await expect(createReviewSubmission({ formData: reviewForm('7'), payload })).rejects.toThrow(
      'Stars must be a whole number from 1 to 5.',
    )
    expect(create).not.toHaveBeenCalled()
  })
})
