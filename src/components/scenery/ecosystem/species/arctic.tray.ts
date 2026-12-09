import type { WinterTray } from './winterTray'

// North Pole: the tiles in its spawn tray, in the order the visitor sees them. The shared
// snow cloud is added in front by `spawnables.ts`. Breathing holes, the seal pup's lair,
// cubs and calves are not tiles: they come with the animals that make them.
export const arcticTray: WinterTray = {
  // Every breath taken at a hole or the lead counts; enough of them and something big comes
  // up through the ice for air too.
  milestone: { at: 40, noun: 'breaths', tally: 'arctic-breath' },
  prefix: 'arctic',
  tiles: [
    { id: 'polar-bear', label: 'Polar bear' },
    { id: 'seal', label: 'Seal' },
    { id: 'walrus', label: 'Walrus' },
    { id: 'narwhal', label: 'Narwhal' },
    { id: 'beluga', label: 'Beluga' },
    { icon: 'fox', id: 'arctic-fox', label: 'Arctic fox' },
    { id: 'puffin', label: 'Puffin' },
    { id: 'cod', label: 'Cod' },
    { icon: 'shark', id: 'greenland-shark', label: 'Greenland shark' },
  ],
}
