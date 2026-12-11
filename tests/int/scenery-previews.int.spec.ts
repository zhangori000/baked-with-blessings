import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

import {
  menuHeroMobileSkyByScene,
  menuHeroSkyByScene,
  type SceneTone,
} from '@/components/scenery/menuHeroScenery'
import { menuSceneLoadingTokens } from '@/components/scenery/menuSceneLoadingTokens'

// What a scenery shows until its painting arrives is generated from the painting
// (scripts/generate-scenery-previews.ts). These fail when the stylesheet is out of step
// with the paintings or the base colours; the fix is `pnpm generate:scenery-previews`.
const sheet = readFileSync(
  path.resolve(process.cwd(), 'src/components/scenery/scenery-previews.css'),
  'utf8',
)
const [wide = '', narrow = ''] = sheet.split('@media (max-width: 767px)')

const ruleOf = (css: string, tone: SceneTone) =>
  new RegExp(`\\.homeCookieScene-${tone},\\s*\\.cateringScene-${tone} \\{([^}]*)\\}`).exec(
    css,
  )?.[1] ?? ''

const fingerprintOf = (publicPath: string) =>
  createHash('sha1')
    .update(readFileSync(path.resolve(process.cwd(), 'public', `.${publicPath}`)))
    .digest('hex')
    .slice(0, 10)

// Sceneries the script left out, because the page colour shows through holes in their painting.
const leftOut = (/No preview, because[^:]*:\s*([^*]*)\*\//.exec(sheet)?.[1] ?? '')
  .split(',')
  .map((tone) => tone.trim())
  .filter(Boolean)

const madeFrom = (publicPath: string) =>
  `/* ${path.basename(publicPath)} ${fingerprintOf(publicPath)} */`

describe('scenery previews', () => {
  it.each(Object.keys(menuHeroSkyByScene) as SceneTone[])(
    '%s has its base colour and a preview made from its current paintings',
    (tone) => {
      const rule = ruleOf(wide, tone)

      if (leftOut.includes(tone)) {
        expect(rule).toBe('')
        return
      }

      expect(rule).toContain(`--scene-base: ${menuSceneLoadingTokens[tone].background};`)
      expect(rule).toContain(madeFrom(menuHeroSkyByScene[tone]))
      expect(rule).toMatch(/--scene-preview: url\('data:image\/webp;base64,[A-Za-z0-9+/=]+'\);/)

      const phonePainting = menuHeroMobileSkyByScene[tone]

      if (phonePainting) {
        const phoneRule = ruleOf(narrow, tone)

        expect(phoneRule).toContain(madeFrom(phonePainting))
        expect(phoneRule).toMatch(/--scene-preview: url\('data:image\/webp;base64,/)
      }
    },
  )
})
