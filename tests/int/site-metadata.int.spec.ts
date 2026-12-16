import path from 'node:path'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'

import { businessCity, businessState } from '@/utilities/businessInfo'
import { defaultSocialImage, homeTitle, siteDescription } from '@/utilities/siteMetadata'
import { siteVerificationMetadata } from '@/utilities/siteVerification'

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

describe('what a search result shows for the home page', () => {
  // Search results cut a title at about 60 characters and a description at about 160. Both
  // are built from the business details, so a longer service area can push them over.
  it('says cookies and the town, in a title and description short enough to show whole', () => {
    const where = `${businessCity}, ${businessState}`

    expect(homeTitle).toContain(where)
    expect(homeTitle.length).toBeLessThanOrEqual(60)
    expect(siteDescription).toMatch(/cookies/i)
    expect(siteDescription).toContain(where)
    expect(siteDescription.length).toBeLessThanOrEqual(160)
  })
})

describe('the Google Search Console ownership tag', () => {
  it('is printed only when the owner has set a code', () => {
    expect(siteVerificationMetadata(' abc123 ')).toEqual({ verification: { google: 'abc123' } })
    expect(siteVerificationMetadata('   ')).toEqual({})
    expect(siteVerificationMetadata(undefined)).toEqual({})
  })
})
