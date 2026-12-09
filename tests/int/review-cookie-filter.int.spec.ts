import { describe, expect, it } from 'vitest'

import { createCookieMatcher, summarizeCookies } from '@/features/reviews/cookieMentions'

const MENU = [
  'Biscoff',
  'Dirty Chai Cookie',
  'Matcha Mochi',
  "S'mores",
  'Strawberry Matcha',
  'Strawberry Matcha Marble',
]

const review = (title: string, body = '', items: string[] | null = null) => ({
  body,
  order: items ? { items } : null,
  title,
})

describe('cookies a review is about', () => {
  const cookiesIn = createCookieMatcher(MENU)

  it('counts what the order had in it, ignoring things that are not cookies', () => {
    expect(
      cookiesIn(review('Lovely', 'Great.', ['Biscoff', 'Mini Box of 4', 'matcha mochi'])),
    ).toEqual(['Biscoff', 'Matcha Mochi'])
  })

  it('finds names in the title or text, however they are capitalized', () => {
    expect(
      cookiesIn(review('Still thinking about the MATCHA MOCHI', 'and the biscoff one.')),
    ).toEqual(['Biscoff', 'Matcha Mochi'])
  })

  it('knows a name without its closing "cookie" and without the apostrophe', () => {
    expect(cookiesIn(review('Office treat', 'The Dirty Chai was gone in ten minutes.'))).toEqual([
      'Dirty Chai Cookie',
    ])
    expect(cookiesIn(review('Campfire', 'Smores with a curly ’ too: S’mores.'))).toEqual([
      "S'mores",
    ])
  })

  it('does not count a shorter name inside a longer one', () => {
    expect(cookiesIn(review('Pretty', 'The Strawberry Matcha Marble was gorgeous.'))).toEqual([
      'Strawberry Matcha Marble',
    ])
    expect(
      cookiesIn(review('Both', 'Strawberry Matcha Marble, then a plain Strawberry Matcha.')),
    ).toEqual(['Strawberry Matcha', 'Strawberry Matcha Marble'])
  })

  it('only matches whole words', () => {
    expect(cookiesIn(review('Biscoffee?', 'Not a cookie name.'))).toEqual([])
  })

  it('finds nothing when the menu could not be loaded', () => {
    expect(createCookieMatcher([])(review('Biscoff', 'Biscoff'))).toEqual([])
  })
})

describe('cookie chips', () => {
  it('puts the most loved cookies first and leaves out cookies nobody reviewed', () => {
    const summaries = summarizeCookies([
      { cookies: ['Biscoff'], reviewTone: 'loved_it' },
      { cookies: ['Biscoff', 'Matcha Mochi'], reviewTone: 'loved_it' },
      { cookies: ['Matcha Mochi'], reviewTone: 'loved_it' },
      { cookies: ['Matcha Mochi'], reviewTone: 'suggestion' },
      { cookies: ['Matcha Mochi'], reviewTone: 'suggestion' },
      { cookies: ["S'mores"], reviewTone: 'loved_it' },
      { cookies: [], reviewTone: 'loved_it' },
    ])

    // Biscoff and Matcha Mochi each have 2 "Loved it" reviews; every Biscoff review loved it.
    expect(summaries).toEqual([
      { count: 2, lovedCount: 2, name: 'Biscoff' },
      { count: 4, lovedCount: 2, name: 'Matcha Mochi' },
      { count: 1, lovedCount: 1, name: "S'mores" },
    ])
  })
})
