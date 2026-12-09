import sharp from 'sharp'

export { MAX_REVIEW_PHOTOS } from '@/features/reviews/types'
/** Per photo, as sent. The review sheet shrinks photos first, so real ones arrive far smaller. */
export const MAX_REVIEW_PHOTO_BYTES = 4 * 1024 * 1024
const MAX_EDGE = 2000

/**
 * Re-encodes a customer's photo as a plain JPEG: turned upright, at most 2000px on its long edge,
 * and with all metadata dropped (camera, time taken, GPS location). Whatever the browser sent,
 * only these pixels are kept. Throws when the bytes are not an image sharp can read.
 */
export const cleanReviewPhoto = async (
  input: Buffer,
): Promise<{ data: Buffer; height: number; width: number }> => {
  const { data, info } = await sharp(input, { failOn: 'error', limitInputPixels: 50_000_000 })
    .rotate()
    .resize({ fit: 'inside', height: MAX_EDGE, width: MAX_EDGE, withoutEnlargement: true })
    .jpeg({ mozjpeg: true, quality: 82 })
    .toBuffer({ resolveWithObject: true })

  return { data, height: info.height, width: info.width }
}
