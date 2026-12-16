import { englishDataset, englishRecommendedTransformers, RegExpMatcher } from 'obscenity'

import { FLAVOR_WALL_IDEA_MAX, FLAVOR_WALL_NAME_MAX } from './constants'

export class FlavorIdeaError extends Error {
  status = 400
}

const english = englishDataset.build()
const rudeWords = new RegExpMatcher({
  ...english,
  ...englishRecommendedTransformers,
  // Ingredients and names the word list mistakes for something else.
  whitelistedTerms: [...(english.whitelistedTerms ?? []), 'analise', 'cumin', 'shiitake'],
})

/** Also reads "l i k e  t h i s" as one word. */
const mayBeRude = (text: string) =>
  rudeWords.hasMatch(text) ||
  rudeWords.hasMatch(text.replace(/(?<!\p{L})(\p{L})\s+(?=\p{L}(?!\p{L}))/gu, '$1'))

const contactDetail = /https?:|www\.|\S@\S|\.(?:com|net|org|io|co|ly|me)\b|(?:\d[\s().-]*){7,}/i

const tidy = (value: unknown) =>
  typeof value === 'string'
    ? value
        .normalize('NFC')
        // Control characters, and the invisible ones that reorder or blank out text.
        .replace(/[\p{Cc}\p{Cf}]/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim()
    : ''

export type NewFlavorIdea = {
  idea: string
  name: null | string
  /** The baker reads it before it goes on the page. */
  needsLook: boolean
}

export const parseFlavorIdea = (raw: {
  anonymous?: unknown
  idea?: unknown
  name?: unknown
}): NewFlavorIdea => {
  const idea = tidy(raw.idea)
  const name = raw.anonymous === true ? '' : tidy(raw.name)

  if (!/\p{L}/u.test(idea)) throw new FlavorIdeaError('Type a flavor first.')
  if (idea.length > FLAVOR_WALL_IDEA_MAX) {
    throw new FlavorIdeaError(`Keep the flavor under ${FLAVOR_WALL_IDEA_MAX} letters.`)
  }
  if (raw.anonymous !== true && !name) {
    throw new FlavorIdeaError('Type a name to show, or stay anonymous.')
  }
  if (name.length > FLAVOR_WALL_NAME_MAX) {
    throw new FlavorIdeaError(`Keep the name under ${FLAVOR_WALL_NAME_MAX} letters.`)
  }
  if (contactDetail.test(idea) || contactDetail.test(name)) {
    throw new FlavorIdeaError('Leave out links, emails and phone numbers. Everyone can see this.')
  }

  return {
    idea,
    name: name || null,
    needsLook: mayBeRude(idea) || mayBeRude(name),
  }
}
