/**
 * Giving pots: levels.
 *
 * A pot levels up as its all-time total passes each goal, the way a character
 * does in a game. The all-time total only ever grows: using the pot to help
 * someone does not lower it, so a pot never loses a level for doing its job.
 */

/** The all-time total, in cents, at which a pot reaches level 1, level 2 and so on. */
export const levelGoals = [0, 2500, 5000, 10_000, 20_000] as const

export const topLevel = levelGoals.length

export type PotLevel = {
  level: number
  /** The all-time total the next level needs, or null at the top level. */
  nextGoal: null | number
  /** How far through this level the pot is, from 0 to 1. Always 1 at the top level. */
  progress: number
  /** Cents still needed for the next level. 0 at the top level. */
  toGo: number
}

export const potLevel = (lifetimeCents: number): PotLevel => {
  const total = Number.isFinite(lifetimeCents) ? Math.max(0, lifetimeCents) : 0
  const reached = levelGoals.filter((goal) => total >= goal).length
  const level = Math.max(1, reached)
  const from = levelGoals[level - 1] ?? 0
  const nextGoal = levelGoals[level] ?? null

  if (nextGoal === null) return { level, nextGoal, progress: 1, toGo: 0 }

  return {
    level,
    nextGoal,
    progress: (total - from) / (nextGoal - from),
    toGo: nextGoal - total,
  }
}
