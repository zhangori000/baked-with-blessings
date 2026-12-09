// Takes the picture people see when a link to the site is shared: in a text message, on
// Facebook, in Slack. It opens the home page in one scenery, hides everything that is a
// control (header, buttons, the cookie's name and price), and saves several 1200x630
// pictures a few seconds apart, because the cast never stands still.
//
// Look through them, pick one, and copy it over the file `defaultSocialImage` points to
// (src/utilities/siteMetadata.ts). Give it a new file name when the picture changes:
// apps that show link previews remember a picture by its address.
//
//   node scripts/capture-share-image.mjs cozy-christmas --spawn "Cat:5,Kitten:2" --zoom 1.45 --logo
//
// Options: --spawn (extra cast, by tray label), --zoom (move in on the middle of the scene;
// it keeps more floor than ceiling, because the cast is on the floor), --logo (the white
// logo in the top left corner), --shots (how many), --every (seconds between them), --out
// (folder), --url (the site to photograph). It photographs the live site unless told
// otherwise, because a local database has no cookie photos.

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { chromium } from 'playwright'
import sharp from 'sharp'

const WIDTH = 1200
const HEIGHT = 630

const args = process.argv.slice(2)
const option = (name, fallback) => {
  const at = args.indexOf(`--${name}`)

  return at === -1 ? fallback : args[at + 1]
}
const scene = args[0] && !args[0].startsWith('--') ? args[0] : 'cozy-christmas'
const base = option('url', 'https://bakedwithblessings.com')
const shots = Number(option('shots', 12))
const every = Number(option('every', 8))
const out = option('out', path.join(os.tmpdir(), 'share-image'))
const zoom = Math.max(1, Number(option('zoom', 1)))
const extras = option('spawn', '')
  .split(',')
  .map((entry) => entry.split(':'))
  .filter(([label]) => label)
  .map(([label, count]) => [label.trim(), Number(count) || 1])

// The white logo the header shows over a dark scenery, with a soft shadow under it.
const logoFile = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '../public/logo-dark-theme.svg',
)
const logo = args.includes('--logo')
  ? await sharp(logoFile, { density: 300 }).trim().resize({ width: 180 }).png().toBuffer()
  : null
const logoLayers = logo
  ? [
      {
        input: await sharp(logo).modulate({ brightness: 0 }).blur(4).png().toBuffer(),
        left: 26,
        top: 15,
      },
      { input: logo, left: 24, top: 12 },
    ]
  : []

// Everything on the home page that is something to press or read, not part of the scene.
const controls = [
  'header.siteHeader',
  '.announcementsPortal',
  '.holidayRunLine',
  '.homeCookieSceneActions',
  '.homeCookieCopy',
  '.spawnTray',
  'iframe',
]

const browser = await chromium.launch()
const page = await browser.newPage({
  deviceScaleFactor: 2,
  viewport: { height: HEIGHT, width: WIDTH },
})

await page.goto(`${base}/?scene=${scene}`, { timeout: 120_000, waitUntil: 'domcontentloaded' })
await page.waitForTimeout(4000)

// The announcements inbox opens by itself on a first visit and covers the page.
for (let tries = 0; tries < 3; tries += 1) {
  if (!(await page.locator('.announcementsPortal').isVisible())) {
    break
  }

  await page.keyboard.press('Escape')
  await page.waitForTimeout(400)
}

if (extras.length) {
  await page
    .getByRole('button', { name: /Spawn stuff/ })
    .first()
    .click()
  await page.waitForSelector('.spawnTrayTile')

  for (const [label, count] of extras) {
    const tile = page.locator('.spawnTrayTile', {
      has: page.locator('.spawnTrayTileLabel', { hasText: new RegExp(`^${label}$`) }),
    })

    for (let done = 0; done < count; done += 1) {
      await tile.click()
      await page.waitForTimeout(120)
    }
  }

  await page.getByRole('button', { name: 'Close spawn tray' }).click()
}

await page.addStyleTag({ content: `${controls.join(', ')} { display: none !important; }` })
fs.mkdirSync(out, { recursive: true })

for (let shot = 1; shot <= shots; shot += 1) {
  await page.waitForTimeout(every * 1000)

  const file = path.join(out, `share-${scene}-${String(shot).padStart(2, '0')}.jpg`)

  // Photographed at twice the size and brought down, which keeps the line art smooth.
  const width = Math.round((WIDTH * 2) / zoom)
  const height = Math.round((HEIGHT * 2) / zoom)

  await sharp(await page.screenshot())
    .extract({
      height,
      left: Math.round((WIDTH * 2 - width) / 2),
      top: Math.round((HEIGHT * 2 - height) * 0.6),
      width,
    })
    .resize(WIDTH, HEIGHT)
    .composite(logoLayers)
    .jpeg({ chromaSubsampling: '4:4:4', mozjpeg: true, quality: 88 })
    .toFile(file)

  console.log(file)
}

await browser.close()
