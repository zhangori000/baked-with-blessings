// Makes the small blurred picture each scenery shows while its painting is still on the way.
//
// A scenery's painting is a separate file, so on a slow connection the page is drawn before
// the painting arrives. Until then the scenery used to be see-through, and what showed was
// the site's pale blue page colour, whichever scenery it was (the dark Cozy Christmas room
// opened on bright blue). Now each scenery carries a copy of its own painting a few pixels
// across, written straight into the stylesheet, and the page stretches and blurs it: the
// right colours in the right places, with nothing extra to download.
//
// Run this after repainting a backdrop, adding a scenery, or changing a scenery's base
// colour in menuSceneLoadingTokens.ts:
//
//   pnpm generate:scenery-previews
//
// tests/int/scenery-previews.int.spec.ts fails when the stylesheet is out of step.

import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import sharp from 'sharp'

import { backdropFocus } from '../src/components/scenery/ecosystem/backdropLines'
import {
  menuHeroMobileSkyByScene,
  menuHeroSkyByScene,
  type SceneTone,
} from '../src/components/scenery/menuHeroScenery'
import { menuSceneLoadingTokens } from '../src/components/scenery/menuSceneLoadingTokens'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const outFile = path.join(root, 'src', 'components', 'scenery', 'scenery-previews.css')

// The longer side of a preview, in pixels. The page blurs it, so more would only add weight.
const longSide = 24

/**
 * One line of the stylesheet: the small picture, with a note of which painting it was made
 * from and that painting's fingerprint, so the test can tell when the painting has changed.
 */
async function previewOf(publicPath: string, base: string, indent: string) {
  const file = path.join(root, 'public', publicPath)
  const fingerprint = createHash('sha1').update(fs.readFileSync(file)).digest('hex').slice(0, 10)
  const { height = 1, width = 1 } = await sharp(file).metadata()
  const scale = longSide / Math.max(width, height)
  const picture = await sharp(file)
    .resize(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)), {
      fit: 'fill',
    })
    .flatten({ background: base })
    .webp({ quality: 60 })
    .toBuffer()

  return (
    `${indent}/* ${path.basename(publicPath)} ${fingerprint} */\n` +
    `${indent}--scene-preview: url('data:image/webp;base64,${picture.toString('base64')}');\n`
  )
}

/**
 * True when a painting has holes in it. The page colour shows through a hole and is part of
 * how that scenery looks, so a scenery with one gets no preview: anything put behind the
 * painting would show through the hole for good. (The outermost pixels are skipped, because
 * shrinking a picture leaves its edge slightly see-through.)
 */
async function hasHoles(publicPath: string) {
  const { data, info } = await sharp(path.join(root, 'public', publicPath))
    .resize(240)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  for (let y = 2; y < info.height - 2; y += 1) {
    for (let x = 2; x < info.width - 2; x += 1) {
      if ((data[(y * info.width + x) * 4 + 3] ?? 255) < 128) {
        return true
      }
    }
  }

  return false
}

const selectorOf = (tone: SceneTone) => `.homeCookieScene-${tone},\n.cateringScene-${tone}`

const positionOf = (tone: SceneTone) => {
  const focus = backdropFocus(tone)

  return focus === 0.5 ? 'center' : `center ${Math.round(focus * 100)}%`
}

const tones = (Object.keys(menuHeroSkyByScene) as SceneTone[]).sort()
const wide: string[] = []
const narrow: string[] = []
const leftOut: SceneTone[] = []

for (const tone of tones) {
  const base = menuSceneLoadingTokens[tone].background
  const painting = menuHeroSkyByScene[tone]
  const phonePainting = menuHeroMobileSkyByScene[tone]

  if ((await hasHoles(painting)) || (phonePainting && (await hasHoles(phonePainting)))) {
    leftOut.push(tone)
    continue
  }

  wide.push(
    `${selectorOf(tone)} {\n` +
      `  --scene-base: ${base};\n` +
      (await previewOf(painting, base, '  ')) +
      `  --scene-preview-at: ${positionOf(tone)};\n` +
      `}`,
  )

  if (phonePainting) {
    narrow.push(
      `${selectorOf(tone).replace('\n', '\n  ')} {\n` +
        (await previewOf(phonePainting, base, '    ')) +
        `  }`,
    )
  }
}

const css =
  `/* Made by scripts/generate-scenery-previews.ts from the backdrop paintings: do not edit.\n` +
  `   Each scenery's base colour and a copy of its painting a few pixels across, shown\n` +
  `   blurred by .scenePreview (globals.css) until the painting itself arrives. After\n` +
  `   repainting a backdrop or adding a scenery, run: pnpm generate:scenery-previews */\n\n` +
  (leftOut.length
    ? `/* No preview, because the painting has holes the page colour shows through:\n` +
      `   ${leftOut.join(', ')} */\n\n`
    : '') +
  `${wide.join('\n\n')}\n\n` +
  `/* Phones are given their own, taller painting. */\n` +
  `@media (max-width: 767px) {\n  ${narrow.join('\n\n  ')}\n}\n`

fs.writeFileSync(outFile, css)
console.log(
  `${path.relative(root, outFile)}: ${wide.length} sceneries, ${(css.length / 1024).toFixed(1)} KB` +
    (leftOut.length ? `; no preview for ${leftOut.join(', ')} (holes in the painting)` : ''),
)
