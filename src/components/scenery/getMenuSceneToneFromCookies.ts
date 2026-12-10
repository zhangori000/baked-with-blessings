import 'server-only'

import { cookies } from 'next/headers'

import { defaultMenuScene, pickedMenuSceneFromCookies, type SceneTone } from './menuHeroScenery'

// The scenery to draw on the server: the one this visitor picked, or else the default.
export const getMenuSceneToneFromCookies = async (
  fallback: SceneTone = defaultMenuScene,
): Promise<SceneTone> => {
  const cookieStore = await cookies()

  return pickedMenuSceneFromCookies((name) => cookieStore.get(name)?.value) ?? fallback
}
