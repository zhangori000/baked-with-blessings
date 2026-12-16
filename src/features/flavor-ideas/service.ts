import type { Payload, Where } from 'payload'

import type { FlavorIdea } from '@/payload-types'

import { FLAVOR_WALL_SIZE, type FlavorIdeaSlip, type FlavorWall } from './constants'
import type { NewFlavorIdea } from './validation'

const toSlip = ({ createdAt, id, idea, name }: FlavorIdea): FlavorIdeaSlip => ({
  createdAt,
  id,
  idea,
  name: name || null,
})

export const loadFlavorWall = async (payload: Payload): Promise<FlavorWall> => {
  const { docs, totalDocs } = await payload.find({
    collection: 'flavor-ideas',
    depth: 0,
    limit: FLAVOR_WALL_SIZE,
    overrideAccess: true,
    sort: '-id',
    where: { hidden: { not_equals: true } },
  })

  return { ideas: docs.map(toSlip), loadedAt: Date.now(), total: totalDocs }
}

/**
 * Adds one idea. A second tap, or the same person sending the same flavor again,
 * gives back the first one. Null means the baker reads it before it shows.
 */
export const addFlavorIdea = async ({
  idea: { idea, name, needsLook },
  payload,
  voterKey,
}: {
  idea: NewFlavorIdea
  payload: Payload
  voterKey: string
}): Promise<FlavorIdeaSlip | null> => {
  const sameAgain: Where = { and: [{ voterKey: { equals: voterKey } }, { idea: { equals: idea } }] }
  const existing = await payload.find({
    collection: 'flavor-ideas',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    pagination: false,
    where: sameAgain,
  })
  const doc =
    existing.docs[0] ??
    (await payload.create({
      collection: 'flavor-ideas',
      data: { hidden: needsLook, idea, name, voterKey },
      depth: 0,
      overrideAccess: true,
    }))

  return doc.hidden ? null : toSlip(doc)
}
