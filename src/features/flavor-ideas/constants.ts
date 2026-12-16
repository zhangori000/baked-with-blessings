export const FLAVOR_WALL_IDEA_MAX = 60
export const FLAVOR_WALL_NAME_MAX = 24
/** How many ideas the page shows. Older ones stay in the admin panel. */
export const FLAVOR_WALL_SIZE = 60

export type FlavorIdeaSlip = {
  createdAt: string
  id: number
  idea: string
  /** Null when the person stayed anonymous. */
  name: null | string
}

export type FlavorWall = {
  ideas: FlavorIdeaSlip[]
  /** The server's clock when this was read, so "5 min ago" does not depend on the phone's. */
  loadedAt: number
  /** Every idea on the page, counting the ones too old to fit. */
  total: number
}
