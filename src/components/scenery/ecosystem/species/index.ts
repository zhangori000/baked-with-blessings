import {
  menuCloudSpawnDesignsByScene,
  menuSpawnedAccentSourcesByScene,
  type SceneTone,
} from '../../menuHeroScenery'
import type { EcoSeed, EcoSpeciesMap } from '../types'
import { antarcticSeeds, antarcticSpecies } from './antarctic'
import { arcticSeeds, arcticSpecies } from './arctic'
import { blossomSpecies } from './blossom'
import { cozyChristmasSeeds, cozyChristmasSpecies } from './cozy-christmas'
import { dawnSpecies } from './dawn'
import { meadowSpecies } from './meadow'
import { nightSpecies } from './night'
import { prehistoricSpecies } from './prehistoric'
import { santaVillageSeeds, santaVillageSpecies } from './santa-village'
import { cloudSpecies, fireSpecies, flowerSpecies } from './shared'
import { siegeSpecies } from './siege'
import { snowyParkSeeds, snowyParkSpecies } from './snowy-park'
import { timberForestSeeds, timberForestSpecies } from './timber-forest'
import { underseaSpecies } from './undersea'
import { snowCloudSpecies } from './winter'

const buildBySceneTone: Partial<Record<SceneTone, () => EcoSpeciesMap>> = {
  blossom: () => ({
    ...blossomSpecies,
    cloud: cloudSpecies(menuCloudSpawnDesignsByScene.blossom),
    fire: fireSpecies,
  }),
  classic: () => ({
    ...meadowSpecies,
    cloud: cloudSpecies(menuCloudSpawnDesignsByScene.classic),
    fire: fireSpecies,
    flower: flowerSpecies(menuSpawnedAccentSourcesByScene.classic),
  }),
  dawn: () => ({
    ...dawnSpecies,
    butterfly: meadowSpecies.butterfly,
    cloud: cloudSpecies(menuCloudSpawnDesignsByScene.dawn),
    fire: fireSpecies,
    flower: flowerSpecies(menuSpawnedAccentSourcesByScene.dawn),
  }),
  'fairy-castle': () => ({
    ...siegeSpecies(menuSpawnedAccentSourcesByScene['fairy-castle']),
    cloud: cloudSpecies(menuCloudSpawnDesignsByScene['fairy-castle']),
    fire: fireSpecies,
  }),
  moonlit: () => ({
    ...nightSpecies,
    cloud: cloudSpecies(menuCloudSpawnDesignsByScene.moonlit),
    fire: fireSpecies,
    flower: flowerSpecies(menuSpawnedAccentSourcesByScene.moonlit),
  }),
  prehistoric: () => ({
    ...prehistoricSpecies,
    cloud: cloudSpecies(menuCloudSpawnDesignsByScene.prehistoric),
    fire: fireSpecies,
  }),
  undersea: () => ({
    ...underseaSpecies,
    fire: fireSpecies,
  }),
  // Winter sceneries. Each one brings its own `cloud` only if it wants something other than
  // the shared snow cloud, so the spread comes last.
  'santa-village': () => ({
    cloud: snowCloudSpecies(menuCloudSpawnDesignsByScene['santa-village']),
    fire: fireSpecies,
    ...santaVillageSpecies,
  }),
  'timber-forest': () => ({
    cloud: snowCloudSpecies(menuCloudSpawnDesignsByScene['timber-forest']),
    fire: fireSpecies,
    ...timberForestSpecies,
  }),
  antarctic: () => ({
    cloud: snowCloudSpecies(menuCloudSpawnDesignsByScene.antarctic),
    fire: fireSpecies,
    ...antarcticSpecies,
  }),
  arctic: () => ({
    cloud: snowCloudSpecies(menuCloudSpawnDesignsByScene.arctic),
    fire: fireSpecies,
    ...arcticSpecies,
  }),
  'snowy-park': () => ({
    cloud: snowCloudSpecies(menuCloudSpawnDesignsByScene['snowy-park']),
    fire: fireSpecies,
    ...snowyParkSpecies,
  }),
  // Cozy Christmas is a room. It brings no cloud at all, so it cannot snow indoors.
  'cozy-christmas': () => ({ ...cozyChristmasSpecies }),
}

const seedsBySceneTone: Partial<Record<SceneTone, readonly EcoSeed[]>> = {
  antarctic: antarcticSeeds,
  arctic: arcticSeeds,
  'cozy-christmas': cozyChristmasSeeds,
  'santa-village': santaVillageSeeds,
  'snowy-park': snowyParkSeeds,
  'timber-forest': timberForestSeeds,
}

export const ecosystemSeeds = (sceneTone: SceneTone): readonly EcoSeed[] =>
  seedsBySceneTone[sceneTone] ?? []

export const hasEcosystem = (sceneTone: SceneTone) => sceneTone in buildBySceneTone

export const ecosystemSpecies = (sceneTone: SceneTone): EcoSpeciesMap | null =>
  buildBySceneTone[sceneTone]?.() ?? null
