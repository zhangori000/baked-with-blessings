import path from 'node:path'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'

import { defaultSocialImage } from '@/utilities/siteMetadata'

describe('default social image', () => {
  it('meets LinkedIn Open Graph minimums', () => {
    expect(defaultSocialImage.height).toBeGreaterThanOrEqual(627)
    expect(defaultSocialImage.type).toMatch(/^image\/(jpeg|png)$/)
    expect(defaultSocialImage.width).toBeGreaterThanOrEqual(1200)
  })

  // The page tells apps the picture's size and type before they fetch it. A missing file,
  // or one that is not what the page says, shows as a blank preview.
  it('is a file that exists, with the size and type the page gives for it', async () => {
    const file = await sharp(
      path.resolve(process.cwd(), `public${defaultSocialImage.url}`),
    ).metadata()

    expect({ height: file.height, type: `image/${file.format}`, width: file.width }).toEqual({
      height: defaultSocialImage.height,
      type: defaultSocialImage.type,
      width: defaultSocialImage.width,
    })
  })
})
