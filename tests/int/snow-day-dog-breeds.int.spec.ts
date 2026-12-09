import { readdirSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

import { dogBreeds, snowyParkViewBoxes } from '@/components/scenery/ecosystem/species/snowy-park'

// The breed pictures are written by scripts/generate-park-dog-breeds.mjs, which keeps its
// own list of breeds and poses. A picture the scene asks for and the script never drew shows
// up as a broken image, so the two are checked against each other here.
describe('Snow Day dog breeds', () => {
  const isDogArt = (name: string) => /^park-(dog|puppy)(-|$)/.test(name)
  const drawn = readdirSync(path.resolve(process.cwd(), 'public/spawnables'))
    .filter((file) => file.endsWith('.svg'))
    .map((file) => file.slice(0, -'.svg'.length))
    .filter(isDogArt)
    .sort()
  const used = Object.keys(snowyParkViewBoxes).filter(isDogArt).sort()

  it('has a picture for every pose of every breed, and no stray ones', () => {
    expect(drawn).toEqual(used)
  })

  it('has a carrying picture for every dog and puppy pair', () => {
    const carrying = used.filter((name) => name.includes('-carry'))

    expect(carrying).toHaveLength(dogBreeds.length ** 2)
  })
})
