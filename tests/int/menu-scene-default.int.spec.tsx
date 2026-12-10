import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { InitMenuScene } from '@/components/scenery/InitMenuScene'
import {
  defaultMenuScene,
  menuSceneTones,
  persistentMenuSceneStorageKey as sceneKey,
  pickedMenuSceneFromCookies,
  pickedMenuSceneStorageKey as pickedKey,
} from '@/components/scenery/menuHeroScenery'
import { usePersistentMenuSceneTone } from '@/components/scenery/usePersistentMenuSceneTone'

type Saved = { picked?: boolean; scene?: string }

// What a browser can be holding when it opens the site, and the scenery it should be shown.
const visitors: { keeps: boolean; name: string; saved: Saved; sees: string }[] = [
  { keeps: false, name: 'a new visitor', saved: {}, sees: 'cozy-christmas' },
  {
    keeps: false,
    name: "a visitor the site saved Santa's Village for without asking",
    saved: { scene: 'santa-village' },
    sees: 'cozy-christmas',
  },
  {
    keeps: true,
    name: 'a visitor who picked Snow Day before picks were marked',
    saved: { scene: 'snowy-park' },
    sees: 'snowy-park',
  },
  {
    keeps: true,
    name: "a visitor who picked Santa's Village themselves",
    saved: { picked: true, scene: 'santa-village' },
    sees: 'santa-village',
  },
  {
    keeps: false,
    name: 'a visitor whose picked scenery is switched off this season',
    saved: { picked: true, scene: 'dawn' },
    sees: 'cozy-christmas',
  },
]

const readBrowserCookies = () =>
  Object.fromEntries(
    document.cookie
      .split(';')
      .map((pair) => pair.trim().split('='))
      .filter(([name]) => name),
  ) as Record<string, string>

const openBrowserWith = ({ picked, scene }: Saved) => {
  window.localStorage.clear()

  for (const name of Object.keys(readBrowserCookies())) {
    document.cookie = `${name}=; Max-Age=0; Path=/`
  }

  if (scene) {
    window.localStorage.setItem(sceneKey, scene)
    document.cookie = `${sceneKey}=${scene}; Path=/`
  }

  if (picked) {
    window.localStorage.setItem(pickedKey, '1')
    document.cookie = `${pickedKey}=1; Path=/`
  }
}

// What the browser holds afterwards, in storage and in the cookies the server will be sent.
const remembered = () => ({
  cookie: readBrowserCookies()[sceneKey] ?? null,
  cookiePicked: readBrowserCookies()[pickedKey] ?? null,
  storage: window.localStorage.getItem(sceneKey),
  storagePicked: window.localStorage.getItem(pickedKey),
})

const rememberedPick = (scene: string) => ({
  cookie: scene,
  cookiePicked: '1',
  storage: scene,
  storagePicked: '1',
})
const nothingRemembered = { cookie: null, cookiePicked: null, storage: null, storagePicked: null }

describe('which scenery a visitor is shown', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/')
    window.matchMedia = vi.fn().mockReturnValue({ matches: false })
  })

  it('puts Cozy Christmas first, so it is the default', () => {
    expect(menuSceneTones).toEqual([
      'cozy-christmas',
      'santa-village',
      'snowy-park',
      'timber-forest',
      'antarctic',
      'arctic',
    ])
    expect(defaultMenuScene).toBe('cozy-christmas')
  })

  describe.each(visitors)('$name', ({ keeps, saved, sees }) => {
    it('is drawn the right scenery by the server, from the cookies it is sent', () => {
      const sent: Record<string, string> = {
        ...(saved.scene ? { [sceneKey]: saved.scene } : {}),
        ...(saved.picked ? { [pickedKey]: '1' } : {}),
      }

      expect(pickedMenuSceneFromCookies((name) => sent[name]) ?? defaultMenuScene).toBe(sees)
    })

    it('is shown it before the page is drawn, and only a pick stays saved', () => {
      openBrowserWith(saved)

      const script = InitMenuScene({}) as React.ReactElement<{
        dangerouslySetInnerHTML: { __html: string }
      }>

      window.eval(script.props.dangerouslySetInnerHTML.__html)

      expect(document.documentElement.getAttribute('data-menu-scene')).toBe(sees)
      expect(remembered()).toEqual(keeps ? rememberedPick(sees) : nothingRemembered)
    })

    it('is shown it once the page is running, and only a pick stays saved', () => {
      openBrowserWith(saved)

      const { result } = renderHook(() => usePersistentMenuSceneTone())

      expect(result.current[0]).toBe(sees)
      expect(remembered()).toEqual(keeps ? rememberedPick(sees) : nothingRemembered)
    })
  })

  it("remembers a pick of Santa's Village made after the change", () => {
    openBrowserWith({ scene: 'santa-village' })

    const { result } = renderHook(() => usePersistentMenuSceneTone())

    expect(result.current[0]).toBe('cozy-christmas')

    act(() => result.current[1]('santa-village'))

    expect(result.current[0]).toBe('santa-village')
    expect(remembered()).toEqual(rememberedPick('santa-village'))

    // The next page they open: the hook starts again from what the browser holds.
    expect(renderHook(() => usePersistentMenuSceneTone()).result.current[0]).toBe('santa-village')
  })
})
