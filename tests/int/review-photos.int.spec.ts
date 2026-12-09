// @vitest-environment node
// Uploads are read on the server, so the files here are Node's, not jsdom's.
import type { Payload } from 'payload'
import sharp from 'sharp'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { serializeReview } from '@/features/reviews/services/reviewData'
import { createReviewSubmission } from '@/features/reviews/services/reviewMutations'
import { cleanReviewPhoto } from '@/features/reviews/services/reviewPhotoFiles'

type Doc = Record<string, unknown>
type CreateArgs = {
  collection: string
  data: Doc
  file?: { data: Buffer; mimetype: string; name: string }
}

const OWNER = { collection: 'customers', id: 7, name: 'Victor Liang' }

const orderDoc: Doc = {
  createdAt: '2026-12-03T18:00:00.000Z',
  id: 123,
  items: [{ product: { id: 1, title: 'Matcha Mochi' } }],
  status: 'completed',
}

/** A 60x30 JPEG that says it was taken on its side, with a GPS location in its EXIF. */
const phonePhoto = () =>
  sharp({ create: { background: '#c8a26b', channels: 3, height: 30, width: 60 } })
    .jpeg()
    .withMetadata({ orientation: 6 })
    .withExif({
      IFD0: { Make: 'Phone', Orientation: '6' },
      IFD3: { GPSLatitude: '44/1 58/1 0/1', GPSLatitudeRef: 'N' },
    })
    .toBuffer()

const makePayload = ({ failReview = false } = {}) => {
  let nextPhotoId = 900
  const create = vi.fn(async ({ collection, data }: CreateArgs) => {
    if (collection === 'review-photos') return { ...data, id: nextPhotoId++ }
    if (failReview) throw new Error('database is down')
    return { ...data, createdAt: '2026-12-09T12:00:00.000Z', id: 501 }
  })
  const find = vi.fn(async (args: { collection: string }) => ({
    docs: args.collection === 'orders' ? [orderDoc] : [],
  }))
  const payload = {
    create,
    delete: vi.fn().mockResolvedValue({ docs: [] }),
    find,
    logger: { error: vi.fn(), warn: vi.fn() },
    sendEmail: vi.fn().mockResolvedValue(undefined),
  }

  return { ...payload, payload: payload as unknown as Payload }
}

const reviewForm = async ({ orderId, photos = 1 }: { orderId?: string; photos?: number } = {}) => {
  const formData = new FormData()
  formData.set('title', 'Lovely')
  formData.set('body', 'Great cookies.')
  formData.set('customerName', 'Victor L.')
  if (orderId) formData.set('orderId', orderId)
  const bytes = await phonePhoto()
  for (let index = 0; index < photos; index += 1) {
    formData.append(
      'photos',
      new File([bytes], `IMG_20261203_${index}.jpg`, { type: 'image/jpeg' }),
    )
  }
  return formData
}

const photoCreates = (create: ReturnType<typeof makePayload>['create']) =>
  create.mock.calls.map(([args]) => args).filter((args) => args.collection === 'review-photos')

afterEach(() => {
  vi.restoreAllMocks()
})

describe('customer review photos', () => {
  it('turns a photo upright and drops its location and camera data', async () => {
    const original = await phonePhoto()
    expect((await sharp(original).metadata()).exif).toBeDefined()

    const cleaned = await cleanReviewPhoto(original)
    const metadata = await sharp(cleaned.data).metadata()

    expect(metadata.format).toBe('jpeg')
    expect(metadata.exif).toBeUndefined()
    expect(metadata.orientation).toBeUndefined()
    expect([metadata.width, metadata.height]).toEqual([30, 60])
  })

  it('refuses anything that is not an image', async () => {
    await expect(cleanReviewPhoto(Buffer.from('not a photo'))).rejects.toThrow()
  })

  it('refuses photos on a review with no order behind it', async () => {
    const { create, payload } = makePayload()

    await expect(
      createReviewSubmission({ formData: await reviewForm(), payload, user: OWNER }),
    ).rejects.toThrow('Photos can be added when you review one of your orders.')
    expect(create).not.toHaveBeenCalled()
  })

  it('refuses more than four photos', async () => {
    const { create, payload } = makePayload()

    await expect(
      createReviewSubmission({
        formData: await reviewForm({ orderId: '123', photos: 5 }),
        payload,
        user: OWNER,
      }),
    ).rejects.toThrow('Add up to 4 photos.')
    expect(create).not.toHaveBeenCalled()
  })

  it('saves cleaned photos as hidden and tells the owner they are waiting', async () => {
    const { create, payload, sendEmail } = makePayload()

    await createReviewSubmission({
      formData: await reviewForm({ orderId: '123', photos: 2 }),
      payload,
      user: OWNER,
    })

    const saved = photoCreates(create)
    expect(saved).toHaveLength(2)
    for (const [index, args] of saved.entries()) {
      expect(args.data).toEqual({ alt: 'Photo from Victor L.', approved: false })
      // The customer's own file name does not travel.
      expect(args.file?.name).toBe(`review-photo-${index + 1}.jpg`)
      expect(args.file?.mimetype).toBe('image/jpeg')
      expect((await sharp(args.file?.data).metadata()).exif).toBeUndefined()
    }

    const review = create.mock.calls
      .map(([args]) => args)
      .find((args) => args.collection === 'reviews')
    expect(review?.data).toMatchObject({
      customerPhotos: [900, 901],
      customerPhotosApproved: false,
    })
    expect(review?.data).not.toHaveProperty('photos')

    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ text: expect.stringContaining('Photos: 2 waiting for you.') }),
    )
  })

  it('removes the saved photos when the review itself cannot be saved', async () => {
    const { delete: deleteDocs, payload } = makePayload({ failReview: true })

    await expect(
      createReviewSubmission({
        formData: await reviewForm({ orderId: '123', photos: 2 }),
        payload,
        user: OWNER,
      }),
    ).rejects.toThrow('database is down')

    expect(deleteDocs).toHaveBeenCalledWith(
      expect.objectContaining({ collection: 'review-photos', where: { id: { in: [900, 901] } } }),
    )
  })

  it('shows customer photos only when the owner approved them', () => {
    const photo = (approved: boolean) => ({
      alt: 'Photo from Victor L.',
      approved,
      height: 600,
      id: approved ? 2 : 3,
      url: `/api/review-photos/file/review-photo-${approved ? 2 : 3}.jpg`,
      width: 800,
    })
    const review = (customerPhotosApproved: boolean): Doc => ({
      createdAt: '2026-12-09T12:00:00.000Z',
      customerName: 'Victor L.',
      customerPhotos: [photo(true), photo(false)],
      customerPhotosApproved,
      id: 501,
      photos: [{ alt: 'Owner photo', id: 1, url: '/api/media/file/owner.jpg' }],
      title: 'Lovely',
    })

    expect(serializeReview(review(false)).photos.map((p) => p.url)).toEqual([
      '/api/media/file/owner.jpg',
    ])
    expect(serializeReview(review(true)).photos.map((p) => p.url)).toEqual([
      '/api/media/file/owner.jpg',
      '/api/review-photos/file/review-photo-2.jpg',
    ])
  })
})
