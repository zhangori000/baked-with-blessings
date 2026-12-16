import { randomUUID } from 'node:crypto'

import config from '@payload-config'
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { FLAVOR_WALL_IDEA_MAX, FLAVOR_WALL_NAME_MAX } from '@/features/flavor-ideas/constants'
import { addFlavorIdea, loadFlavorWall } from '@/features/flavor-ideas/service'
import { FlavorIdeaError, parseFlavorIdea } from '@/features/flavor-ideas/validation'

describe('parseFlavorIdea', () => {
  it('drops the name when someone stays anonymous', () => {
    expect(parseFlavorIdea({ anonymous: true, idea: ' Peach \n cobbler ', name: 'Sam' })).toEqual({
      idea: 'Peach cobbler',
      name: null,
      needsLook: false,
    })
  })

  it('keeps a name only when there is one to keep', () => {
    expect(parseFlavorIdea({ idea: 'Ube', name: ' Sam ' })).toMatchObject({ name: 'Sam' })
    expect(() => parseFlavorIdea({ idea: 'Ube', name: ' ' })).toThrow(FlavorIdeaError)
  })

  it('turns away empty, long and contact-filled ideas', () => {
    for (const idea of [
      '',
      '1234',
      'x'.repeat(FLAVOR_WALL_IDEA_MAX + 1),
      'see example.com',
      'me@example',
      'call 612 555 0100',
    ]) {
      expect(() => parseFlavorIdea({ anonymous: true, idea }), idea).toThrow(FlavorIdeaError)
    }
    expect(() =>
      parseFlavorIdea({ idea: 'Ube', name: 'x'.repeat(FLAVOR_WALL_NAME_MAX + 1) }),
    ).toThrow(FlavorIdeaError)
  })

  it('sends rude words to the baker first, and leaves real flavors alone', () => {
    const needsLook = (idea: string) => parseFlavorIdea({ anonymous: true, idea }).needsLook

    for (const idea of ['sh1t cookie', 'f u c k']) expect(needsLook(idea), idea).toBe(true)
    for (const idea of ['Cumin sugar', 'Shiitake caramel', 'Cocktail cherry', 'S’mores 2.0']) {
      expect(needsLook(idea), idea).toBe(false)
    }
  })
})

describe('the flavor wall', () => {
  const run = `test-${randomUUID()}`
  let payload: Payload

  const add = (idea: string, options: { name?: string; needsLook?: boolean } = {}) =>
    addFlavorIdea({
      idea: { idea, name: options.name ?? null, needsLook: options.needsLook ?? false },
      payload,
      voterKey: run,
    })

  beforeAll(async () => {
    payload = await getPayload({ config })
  })

  afterAll(async () => {
    await payload.delete({
      collection: 'flavor-ideas',
      overrideAccess: true,
      where: { voterKey: { equals: run } },
    })
  })

  it('shows new ideas first, once each, and never says who sent them', async () => {
    const before = await loadFlavorWall(payload)
    const peach = await add('Peach cobbler', { name: 'Sam' })
    const ube = await add('Ube')
    expect(await add('Ube')).toEqual(ube)

    const wall = await loadFlavorWall(payload)
    expect(wall.total).toBe(before.total + 2)
    expect(wall.ideas.slice(0, 2)).toEqual([ube, peach])
    expect(Object.keys(wall.ideas[0]!).sort()).toEqual(['createdAt', 'id', 'idea', 'name'])
    expect(wall.ideas[0]!.name).toBeNull()
  })

  it('keeps an idea off the wall until the baker has read it', async () => {
    const before = await loadFlavorWall(payload)
    expect(await add('Something rude', { needsLook: true })).toBeNull()
    expect((await loadFlavorWall(payload)).total).toBe(before.total)
  })
})
