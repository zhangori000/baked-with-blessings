import type { WinterTray } from './winterTray'

// Cozy Christmas: the tiles in its spawn tray, in the order the visitor sees them. It is
// indoors, so `spawnables.ts` does not put the shared Snow cloud in front of these.
export const cozyChristmasTray: WinterTray = {
  // Ornaments batted off a tree. At the eighth the tree wobbles, tips over and the cats
  // scatter; then it is stood back up and trimmed again.
  milestone: { at: 8, noun: 'ornaments down', tally: 'cozy-ornament-off' },
  prefix: 'cozy',
  tiles: [
    { icon: 'cat', id: 'house-cat', label: 'Cat' },
    { id: 'kitten', label: 'Kitten' },
    { icon: 'tree', id: 'fir-tree', label: 'Christmas tree' },
    { icon: 'present', id: 'gift-box', label: 'Present' },
    { icon: 'box', id: 'cardboard-box', label: 'Box' },
    { icon: 'yarn', id: 'yarn-ball', label: 'Yarn ball' },
    { id: 'toy-mouse', label: 'Toy mouse' },
    { icon: 'mug', id: 'cocoa-mug', label: 'Cocoa mug' },
    { id: 'cat-bed', label: 'Cat bed' },
    { id: 'candle', label: 'Candle' },
  ],
}
