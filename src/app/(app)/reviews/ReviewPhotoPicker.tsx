'use client'

import { MAX_REVIEW_PHOTOS } from '@/features/reviews/types'
import { ImagePlus, X } from 'lucide-react'
import type { ChangeEvent } from 'react'
import { useEffect, useRef, useState } from 'react'

const LONG_EDGE = 1600
const JPEG_QUALITY = 0.82

export type DraftPhoto = {
  blob: Blob
  id: string
  previewUrl: string
}

const decode = async (file: File): Promise<ImageBitmap | HTMLImageElement> => {
  try {
    // Turns the photo upright from its camera orientation tag before the tag is dropped.
    return await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    // Older Safari: an <img> also applies the orientation tag when drawn.
    const url = URL.createObjectURL(file)
    try {
      const image = new Image()
      image.src = url
      await image.decode()
      return image
    } finally {
      URL.revokeObjectURL(url)
    }
  }
}

/**
 * Redraws a photo at most 1600px on its long edge as a JPEG. Phone photos are several MB; the
 * server takes at most 4.5MB per request, and redrawing also leaves the camera's location tag
 * behind. Throws when the browser cannot open the file (for example HEIC outside Safari).
 */
const shrinkPhoto = async (file: File): Promise<Blob> => {
  const source = await decode(file)
  const width = 'naturalWidth' in source ? source.naturalWidth : source.width
  const height = 'naturalHeight' in source ? source.naturalHeight : source.height
  if (!width || !height) throw new Error('empty image')

  const scale = Math.min(1, LONG_EDGE / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  canvas.getContext('2d')?.drawImage(source, 0, 0, canvas.width, canvas.height)
  if ('close' in source) source.close()

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY),
  )
  if (!blob) throw new Error('could not encode')
  return blob
}

export const revokePhotos = (photos: DraftPhoto[]) => {
  for (const photo of photos) URL.revokeObjectURL(photo.previewUrl)
}

/**
 * Up to four photos for a review of an order: thumbnails with a corner remove button and an Add
 * tile beside them. The files are shrunk here; the form sends the shrunk copies, never the
 * originals (the file input has no name, so it is not part of the form).
 */
export function ReviewPhotoPicker({
  hintId,
  labelId,
  onChange,
  photos,
}: {
  hintId: string
  labelId: string
  onChange: (photos: DraftPhoto[]) => void
  photos: DraftPhoto[]
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [isAdding, setIsAdding] = useState(false)

  // Keep the latest list for the unmount cleanup below.
  const photosRef = useRef(photos)
  useEffect(() => {
    photosRef.current = photos
  }, [photos])
  useEffect(() => () => revokePhotos(photosRef.current), [])

  const room = MAX_REVIEW_PHOTOS - photos.length

  const handleFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    if (!files.length) return

    setProblem(null)
    setIsAdding(true)
    const added: DraftPhoto[] = []
    let failed = 0
    for (const file of files.slice(0, room)) {
      try {
        const blob = await shrinkPhoto(file)
        added.push({ blob, id: crypto.randomUUID(), previewUrl: URL.createObjectURL(blob) })
      } catch {
        failed += 1
      }
    }
    setIsAdding(false)

    if (added.length) onChange([...photosRef.current, ...added])
    if (failed) {
      setProblem(
        failed === 1
          ? "That photo couldn't be opened. Try a JPG or PNG."
          : "Some photos couldn't be opened. Try JPG or PNG.",
      )
    } else if (files.length > room) {
      setProblem(`Only ${MAX_REVIEW_PHOTOS} photos fit on a review.`)
    }
  }

  const remove = (photo: DraftPhoto) => {
    URL.revokeObjectURL(photo.previewUrl)
    onChange(photos.filter((candidate) => candidate.id !== photo.id))
    setProblem(null)
    inputRef.current?.focus()
  }

  return (
    <div
      aria-describedby={hintId}
      aria-labelledby={labelId}
      className="reviewPhotoPicker"
      role="group"
    >
      <ul className="reviewPhotoPickerList">
        {photos.map((photo, index) => (
          <li className="reviewPhotoPickerItem" key={photo.id}>
            {/* eslint-disable-next-line @next/next/no-img-element -- a local preview of a file on this device */}
            <img alt={`Photo ${index + 1}`} src={photo.previewUrl} />
            <button
              aria-label={`Remove photo ${index + 1}`}
              className="reviewPhotoPickerRemove"
              onClick={() => remove(photo)}
              type="button"
            >
              <X aria-hidden="true" />
            </button>
          </li>
        ))}
        {room > 0 ? (
          <li>
            <label className="reviewPhotoPickerAdd" data-busy={isAdding || undefined}>
              <input
                accept="image/*"
                aria-label="Add photos"
                className="sr-only"
                disabled={isAdding}
                multiple
                onChange={(event) => void handleFiles(event)}
                ref={inputRef}
                type="file"
              />
              <ImagePlus aria-hidden="true" />
              {isAdding ? 'Adding…' : 'Add'}
            </label>
          </li>
        ) : null}
      </ul>
      {problem ? (
        <p className="reviewPhotoPickerProblem" role="status">
          {problem}
        </p>
      ) : null}
    </div>
  )
}
