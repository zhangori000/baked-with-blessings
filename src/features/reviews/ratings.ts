// Star ratings on reviews. No server imports: safe in client components.

export const REVIEW_RATING_MAX = 5

/** The word shown under the stars while writing, indexed by star count (0 = nothing picked). */
export const REVIEW_RATING_WORDS = [
  'Tap a star',
  'Not good',
  'Not great',
  'Okay',
  'Good',
  'Amazing',
]

/**
 * The summary (average and bars) shows only once this many reviews have stars, so one early
 * rating never becomes "the average".
 */
export const MIN_RATINGS_FOR_SUMMARY = 3

/** A whole number from 1 to 5, from a number or a numeric string; anything else is null. */
export const parseReviewRating = (value: unknown): number | null => {
  const number =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && /^\s*\d+\s*$/.test(value)
        ? Number(value)
        : NaN

  return Number.isInteger(number) && number >= 1 && number <= REVIEW_RATING_MAX ? number : null
}

export type RatingSummary = {
  /** Mean of the rated reviews, or null when none are rated. */
  average: number | null
  /** How many reviews carry stars. */
  count: number
  /** Index 1..5 holds how many reviews gave that many stars; index 0 is unused. */
  byStars: number[]
}

export const summarizeRatings = (ratings: Array<number | null | undefined>): RatingSummary => {
  const byStars = Array.from({ length: REVIEW_RATING_MAX + 1 }, () => 0)
  let total = 0
  let count = 0

  for (const value of ratings) {
    const rating = parseReviewRating(value)
    if (rating === null) continue
    byStars[rating] = (byStars[rating] ?? 0) + 1
    total += rating
    count += 1
  }

  return { average: count ? total / count : null, byStars, count }
}

/** "4.7": one decimal, the way rating summaries usually read. */
export const formatAverageRating = (average: number) => (Math.round(average * 10) / 10).toFixed(1)

export const ratingLabel = (rating: number) =>
  `${rating} out of ${REVIEW_RATING_MAX} ${rating === 1 ? 'star' : 'stars'}`
