import type { WinterTray } from './winterTray'

// Snow Day: the tiles in its spawn tray, in the order the visitor sees them. The shared
// snow cloud is added in front by `spawnables.ts`.
export const snowyParkTray: WinterTray = {
  // Finished snowmen. At the sixth, every snowman in the park wakes up and fights back.
  milestone: { at: 6, noun: 'snowmen built', tally: 'park-snowman-built' },
  prefix: 'park',
  tiles: [
    { id: 'kid', label: 'Kid' },
    { id: 'grown-up', label: 'Grown-up' },
    { id: 'snowman', label: 'Snowman' },
    { id: 'puppy', label: 'Puppy' },
    { id: 'toddler', label: 'Toddler' },
    { id: 'dog', label: 'Dog' },
    { id: 'cardinal', label: 'Cardinal' },
    { id: 'snow-fort', label: 'Snow fort' },
    { id: 'bench', label: 'Bench' },
    { id: 'hedge', label: 'Hedge' },
    { id: 'cocoa-cart', label: 'Cocoa cart' },
  ],
}
