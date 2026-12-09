import type { WinterTray } from './winterTray'

// Santa's Village: the tiles in its spawn tray, in the order the visitor sees them. The shared
// snow cloud is added in front by `spawnables.ts`. On a phone the tray is one scrolling row, so
// the first few tiles are the ones that show off the village best.
export const santaVillageTray: WinterTray = {
  // Presents the elves have to load onto a sleigh before Santa takes off on his big run.
  milestone: { at: 12, noun: 'loaded presents', tally: 'present-loaded' },
  prefix: 'santa',
  tiles: [
    { id: 'frost-dragon', label: 'Frost dragon' },
    { id: 'gingerbread', label: 'Gingerbread' },
    { id: 'santa', label: 'Santa' },
    { id: 'reindeer', label: 'Reindeer' },
    { id: 'sleigh', label: 'Sleigh' },
    { id: 'krampus', label: 'Krampus' },
    { id: 'elf', label: 'Elf' },
    { id: 'snowman', label: 'Snowman' },
    { id: 'yule-tree', label: 'Christmas tree' },
    { id: 'present', label: 'Present' },
  ],
}
