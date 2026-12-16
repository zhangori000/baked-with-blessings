import Image from 'next/image'
import React from 'react'

import { Media } from '@/components/Media'
import type { Media as MediaType } from '@/payload-types'

import './tray-cookie.css'

type TrayCookieProps = {
  cookie: { bodyFallbackSrc: string; image: MediaType | null }
  /** Cookies to draw on top of each other, for flavors sold in sets. */
  layers?: number
  /**
   * `drop` falls in and bounces, `eaten` goes in three bites, and `leave` hops
   * up and away to the cart. `still` just sits there.
   */
  motion: 'drop' | 'eaten' | 'leave' | 'still'
  /** The picture's width on the page. Cookies of one flavor should all pass the same. */
  size: string
}

/** One cookie on the menu's trays and boxes. Its parent sets `--tray-cookie`. */
export function TrayCookie({ cookie, layers = 1, motion, size }: TrayCookieProps) {
  return (
    <span className="trayCookie" data-motion={motion}>
      <span className="trayCookieBody">
        {Array.from({ length: layers }, (_, layer) => (
          <span className="trayCookieLayer" key={layer}>
            {cookie.image ? (
              <Media
                fill
                fullResolution
                htmlElement={null}
                imgClassName="trayCookieImage"
                resource={cookie.image}
                size={size}
              />
            ) : (
              <Image
                alt=""
                className="trayCookieImage"
                fill
                sizes={size}
                src={cookie.bodyFallbackSrc}
                unoptimized
              />
            )}
          </span>
        ))}
      </span>
      {motion === 'eaten' ? <span className="trayCookieCrumbs" /> : null}
    </span>
  )
}
