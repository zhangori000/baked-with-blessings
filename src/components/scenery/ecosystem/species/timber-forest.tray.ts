import type { WinterTray } from './winterTray'

// Timber Forest: the tiles in its spawn tray, in the order the visitor sees them. The shared
// snow cloud is added in front by `spawnables.ts`. On a phone the tray is one scrolling row,
// so the hunters and the big animals come first. The young (cubs, pups, fawns, kits,
// leverets), the voles, the owl, the wolverine and the white stag are not tiles: the forest
// makes them.
export const timberForestTray: WinterTray = {
  // Every wolf howl counts. At twelve, the Wild Hunt runs across the sky.
  milestone: { at: 12, noun: 'howls', tally: 'howl' },
  prefix: 'timber',
  tiles: [
    { id: 'wolf', label: 'Wolf' },
    { id: 'grizzly', label: 'Bear' },
    { id: 'moose', label: 'Moose' },
    { id: 'red-fox', label: 'Fox' },
    { id: 'deer', label: 'Deer' },
    { id: 'hare', label: 'Hare' },
    { id: 'raven', label: 'Raven' },
    { id: 'pine', label: 'Pine tree' },
  ],
}
