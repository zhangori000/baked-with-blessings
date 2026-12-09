/** What the matcher needs from a review: its words and, when linked, what was ordered. */
type ReviewText = {
  body: string
  order: { items: string[] } | null
  title: string
}

/** One cookie chip on the reviews page. */
export type CookieSummary = {
  /** Reviews that ordered this cookie or name it. */
  count: number
  /** How many of those are "Loved it" reviews. */
  lovedCount: number
  name: string
}

const normalize = (text: string) => text.toLowerCase().replace(/[‘’ʼ]/g, "'").replace(/\s+/g, ' ')

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * The ways a customer might write a menu name: as it is, without a closing "cookie" ("Dirty Chai
 * Cookie" → "dirty chai"), and without apostrophes ("S'mores" → "smores").
 */
const spellings = (name: string) => {
  const base = normalize(name).trim()
  const withoutCookie = base.replace(/\s+cookies?$/, '')
  const forms = new Set([
    base,
    withoutCookie,
    base.replace(/'/g, ''),
    withoutCookie.replace(/'/g, ''),
  ])
  return [...forms].filter((form) => form.length >= 3)
}

/**
 * Builds a function that lists the menu cookies a review is about: the ones its order had in it,
 * plus the ones its title or text names. Longer names are tried first and a matched stretch of
 * text is used up, so "Strawberry Matcha Marble" does not also count as "Strawberry Matcha".
 */
export const createCookieMatcher = (cookieNames: string[]) => {
  const names = [...new Set(cookieNames.map((name) => name.trim()).filter(Boolean))]
  const byLowerName = new Map(names.map((name) => [normalize(name), name]))
  const patterns = names
    .flatMap((name) => spellings(name).map((form) => ({ form, name })))
    .sort((left, right) => right.form.length - left.form.length)
    .map(({ form, name }) => ({
      name,
      pattern: new RegExp(`(?<![a-z0-9])${escapeRegExp(form)}(?![a-z0-9])`, 'g'),
    }))

  return (review: ReviewText): string[] => {
    const found = new Set<string>()

    for (const item of review.order?.items ?? []) {
      const name = byLowerName.get(normalize(item).trim())
      if (name) found.add(name)
    }

    let text = normalize(`${review.title}\n${review.body}`)
    for (const { name, pattern } of patterns) {
      text = text.replace(pattern, (match) => {
        found.add(name)
        return ' '.repeat(match.length)
      })
    }

    // The order the names came in, so every review lists its cookies the same way.
    return names.filter((name) => found.has(name))
  }
}

/**
 * One entry per cookie that at least one review covers, most loved first: by "Loved it" reviews,
 * then by the share of its reviews that loved it, then by name.
 */
export const summarizeCookies = (
  reviews: Array<{ cookies: string[]; reviewTone: string }>,
): CookieSummary[] => {
  const tally = new Map<string, CookieSummary>()

  for (const review of reviews) {
    for (const name of review.cookies) {
      const entry = tally.get(name) ?? { count: 0, lovedCount: 0, name }
      entry.count += 1
      if (review.reviewTone === 'loved_it') entry.lovedCount += 1
      tally.set(name, entry)
    }
  }

  return [...tally.values()].sort(
    (left, right) =>
      right.lovedCount - left.lovedCount ||
      right.lovedCount / right.count - left.lovedCount / left.count ||
      left.name.localeCompare(right.name),
  )
}
