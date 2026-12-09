import type { WinterTray } from './winterTray'

// Antarctica: the tiles in its spawn tray, in the order the visitor sees them. The shared
// snow cloud is added in front by `spawnables.ts`. Ice floes are not a tile: they come with
// the scene, re-form in open water and turn up when an animal needs somewhere to stand.
export const antarcticTray: WinterTray = {
  // Every crack in the ice counts; enough of them and the big iceberg calves.
  milestone: { at: 12, noun: 'cracks in the ice', tally: 'polar-crack' },
  prefix: 'polar',
  tiles: [
    { id: 'penguin', label: 'Penguin' },
    { id: 'silverfish', icon: 'fish', label: 'Fish' },
    { id: 'krill', label: 'Krill' },
    { id: 'seal', label: 'Seal' },
    { id: 'leopard-seal', label: 'Leopard seal' },
    { id: 'orca', label: 'Orca' },
    { id: 'humpback', label: 'Whale' },
    { id: 'skua', label: 'Skua' },
    { id: 'icebreaker', label: 'Icebreaker' },
  ],
}
