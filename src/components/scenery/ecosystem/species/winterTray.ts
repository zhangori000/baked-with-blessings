// The shape of one winter scenery's spawn tray. Each scenery keeps its own lineup in
// `<scene>.tray.ts`, next to its species, so changing one scenery's tiles never touches
// another's. `spawnables.ts` turns these into the tray the visitor sees.

export type WinterTile = {
  /** Art file for the tile, without the scene prefix. Defaults to the species id. */
  icon?: string
  /** The species this tile spawns: a key of the scenery's species map. */
  id: string
  label: string
}

/**
 * A goal shown under the tray with a progress bar, counted with `world.tally(<tally>)`. It reads
 * "Something big happens at <at> <noun>" unless it says what happens in `text`; once it is close,
 * `nearText` (or "Something big is coming…").
 */
export type WinterMilestone = {
  at: number
  nearText?: string
  noun: string
  tally: string
  text?: string
}

export type WinterTray = {
  milestone?: WinterMilestone
  /** Art lives at `/spawnables/<prefix>-<icon or id>.svg`. */
  prefix: string
  tiles: readonly WinterTile[]
}
