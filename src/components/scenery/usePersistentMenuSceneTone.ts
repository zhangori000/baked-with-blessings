'use client'

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react'

import { menuSceneTones, persistentMenuSceneStorageKey, type SceneTone } from './menuHeroScenery'
import { defaultMenuScene, menuSceneLoadingTokens } from './menuSceneLoadingTokens'

const isSceneTone = (value: string): value is SceneTone =>
  menuSceneTones.includes(value as SceneTone)

// A link can open the site on one scenery without touching the visitor's saved choice:
// `/?scene=snowy-park`. It holds for that page view, until the visitor picks another scenery.
let sceneLinkDismissed = false

const sceneToneFromLink = () => {
  if (typeof window === 'undefined' || sceneLinkDismissed) {
    return null
  }

  const value = new URLSearchParams(window.location.search).get('scene')

  return value && isSceneTone(value) ? value : null
}

const persistentMenuSceneChangeEvent = 'baked-with-blessings-menu-scene-change'
const persistentMenuSceneCookieMaxAge = 60 * 60 * 24 * 365
const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

const applyDocumentSceneTone = (sceneTone: SceneTone) => {
  if (typeof document === 'undefined') {
    return
  }

  const tokens = menuSceneLoadingTokens[sceneTone] ?? menuSceneLoadingTokens[defaultMenuScene]
  const root = document.documentElement

  root.setAttribute('data-menu-scene', sceneTone)
  root.style.setProperty('--route-loading-background', tokens.background)
  root.style.setProperty('--route-loading-sky', tokens.sky)
  root.style.setProperty('--route-loading-sky-mobile', tokens.skyMobile)
  root.style.setProperty('--route-loading-meadow', tokens.meadow)
  root.style.setProperty('--route-loading-overlay', tokens.overlay)
  root.style.setProperty('--route-loading-banner-bg', tokens.bannerBackground)
  root.style.setProperty('--route-loading-banner-color', tokens.bannerColor)
}

const writeSceneToneCookie = (sceneTone: SceneTone) => {
  if (typeof document === 'undefined') {
    return
  }

  document.cookie = `${persistentMenuSceneStorageKey}=${encodeURIComponent(
    sceneTone,
  )}; Max-Age=${persistentMenuSceneCookieMaxAge}; Path=/; SameSite=Lax`
}

export const usePersistentMenuSceneTone = (requestedFallback: SceneTone = defaultMenuScene) => {
  // A caller may still pass a scenery that is switched off right now (see `menuSceneTones`).
  const fallback = isSceneTone(requestedFallback) ? requestedFallback : defaultMenuScene
  const [sceneTone, setSceneTone] = useState<SceneTone>(fallback)

  const syncSceneTone = useCallback((nextTone: SceneTone) => {
    if (typeof window === 'undefined') {
      return
    }

    sceneLinkDismissed = true
    window.localStorage.setItem(persistentMenuSceneStorageKey, nextTone)
    applyDocumentSceneTone(nextTone)
    writeSceneToneCookie(nextTone)
    setSceneTone(nextTone)
    window.dispatchEvent(
      new CustomEvent(persistentMenuSceneChangeEvent, {
        detail: { sceneTone: nextTone },
      }),
    )
  }, [])

  useIsomorphicLayoutEffect(() => {
    if (typeof window === 'undefined') {
      return
    }

    const syncFromStorage = () => {
      const linkedTone = sceneToneFromLink()

      if (linkedTone) {
        applyDocumentSceneTone(linkedTone)
        setSceneTone(linkedTone)
        return
      }

      const storedValue = window.localStorage.getItem(persistentMenuSceneStorageKey)
      const storedTone = storedValue && isSceneTone(storedValue) ? storedValue : null
      const nextTone = storedTone ?? fallback

      if (!storedTone) {
        window.localStorage.setItem(persistentMenuSceneStorageKey, nextTone)
      }

      applyDocumentSceneTone(nextTone)
      writeSceneToneCookie(nextTone)
      setSceneTone(nextTone)
    }

    const handleStorage = (event: StorageEvent) => {
      if (event.key === persistentMenuSceneStorageKey) {
        syncFromStorage()
      }
    }

    syncFromStorage()
    window.addEventListener('storage', handleStorage)
    window.addEventListener(persistentMenuSceneChangeEvent, syncFromStorage)

    return () => {
      window.removeEventListener('storage', handleStorage)
      window.removeEventListener(persistentMenuSceneChangeEvent, syncFromStorage)
    }
  }, [fallback])

  const updateSceneTone = useCallback<Dispatch<SetStateAction<SceneTone>>>(
    (value) => {
      const nextTone = typeof value === 'function' ? value(sceneTone) : value

      if (!isSceneTone(nextTone)) {
        return
      }

      syncSceneTone(nextTone)
    },
    [sceneTone, syncSceneTone],
  )

  return [sceneTone, updateSceneTone] as const
}
