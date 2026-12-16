'use client'

import { Check, Minus, Plus, ShoppingBag } from 'lucide-react'
import Image from 'next/image'
import React, { useEffect, useState } from 'react'

import { Media } from '@/components/Media'
import { Price } from '@/components/Price'

import type { RegularOrderItem, RegularOrderSize } from './catering-menu-types'

import '@/design-system/bakery/press-button.css'
import './cookie-tray-picker.css'

const MAX_QUANTITY = 50
/** Past this many the row is packed, so the rest are counted instead of drawn. */
const MAX_COOKIES_DRAWN = 24
/** How long the cookies take to leave the tray after they are added to the cart. */
const LEAVING_MS = 620
const ADDED_MS = 1800

type TrayPhase = 'added' | 'leaving' | 'picking'

type CookieTrayPickerProps = {
  /** Cookies in the next box deal. The tray draws an empty spot for each one still missing. */
  boxCount: null | number
  /** Sits under the controls: the deal or suggestion, and the Info button. */
  children?: React.ReactNode
  isPending: boolean
  item: RegularOrderItem
  /** Resolves to true once the cookies are in the cart. */
  onAdd: () => Promise<boolean>
  onQuantityChange: (quantity: number) => void
  onSizeChange: (value: string) => void
  quantity: number
  selectedSize: RegularOrderSize
  sizes: RegularOrderSize[]
}

/**
 * Picks how many of one flavor to buy. The cookies themselves sit on a paper
 * doily: one drops on for each one added and hops off for each one taken away.
 */
export function CookieTrayPicker({
  boxCount,
  children,
  isPending,
  item,
  onAdd,
  onQuantityChange,
  onSizeChange,
  quantity,
  selectedSize,
  sizes,
}: CookieTrayPickerProps) {
  const [phase, setPhase] = useState<TrayPhase>('picking')
  // A cookie that was on the tray stays drawn, so it can be seen hopping off.
  const [mostDrawn, setMostDrawn] = useState(1)
  const spots = Math.min(MAX_COOKIES_DRAWN, Math.max(mostDrawn, quantity, boxCount ?? 0))
  const notDrawn = quantity - Math.min(quantity, MAX_COOKIES_DRAWN)

  const changeQuantity = (next: number) => {
    const bounded = Math.min(MAX_QUANTITY, Math.max(1, next))
    setMostDrawn((most) => Math.max(most, quantity, bounded))
    setPhase('picking')
    onQuantityChange(bounded)
  }

  useEffect(() => {
    if (phase === 'picking') return

    const next = window.setTimeout(
      () => {
        if (phase === 'leaving') {
          onQuantityChange(1)
          setPhase('added')
        } else {
          setPhase('picking')
        }
      },
      phase === 'leaving' ? LEAVING_MS : ADDED_MS,
    )
    return () => window.clearTimeout(next)
  }, [onQuantityChange, phase])

  const add = async () => {
    if (isPending || phase === 'leaving') return
    if (await onAdd()) setPhase('leaving')
  }

  return (
    <div className="cookieTray" data-phase={phase}>
      <div aria-hidden="true" className="cookieTrayPaper">
        <div className="cookieTrayRow">
          {Array.from({ length: spots }, (_, spot) => (
            <span
              className="cookieTraySpot"
              data-state={spot < quantity ? 'cookie' : spot < (boxCount ?? 0) ? 'empty' : 'gone'}
              key={spot}
              style={{ ['--spot' as string]: spot }}
            >
              {spot < Math.max(mostDrawn, quantity) ? (
                <span className="cookieTrayCookie">
                  {item.image ? (
                    <Media
                      fill
                      // The same file the row above already loaded, so a cookie
                      // is there the moment it drops.
                      fullResolution
                      htmlElement={null}
                      imgClassName="cookieTrayCookieImage"
                      resource={item.image}
                      size="(max-width: 767px) 360px, 520px"
                    />
                  ) : (
                    <Image
                      alt=""
                      className="cookieTrayCookieImage"
                      fill
                      sizes="200px"
                      src={item.bodyFallbackSrc}
                      unoptimized
                    />
                  )}
                </span>
              ) : null}
            </span>
          ))}
        </div>
        {notDrawn > 0 ? <span className="cookieTrayMore">+{notDrawn}</span> : null}
      </div>

      <div className="cookieTrayControls">
        {sizes.length > 1 ? (
          <div aria-label={`${item.title} size`} className="cookieTraySizes" role="group">
            {sizes.map((size) => (
              <button
                aria-pressed={size.value === selectedSize.value}
                className="bakeryPressButton cookieTraySize"
                key={size.value}
                onClick={() => onSizeChange(size.value)}
                type="button"
              >
                <span>{size.label}</span>
                <Price amount={size.priceInUSD} as="span" />
              </button>
            ))}
          </div>
        ) : null}

        <div className="cookieTrayBar">
          <div className="cookieTrayStepper">
            <button
              aria-label={`One fewer ${item.title}`}
              className="bakeryPressButton cookieTrayStep"
              disabled={quantity <= 1 || phase === 'leaving'}
              onClick={() => changeQuantity(quantity - 1)}
              type="button"
            >
              <Minus aria-hidden="true" size={18} strokeWidth={3} />
            </button>
            <span aria-live="polite" className="cookieTrayCount">
              <span className="cookieTrayCountNumber" key={quantity}>
                {quantity}
              </span>
            </span>
            <button
              aria-label={`One more ${item.title}`}
              className="bakeryPressButton cookieTrayStep"
              disabled={quantity >= MAX_QUANTITY || phase === 'leaving'}
              onClick={() => changeQuantity(quantity + 1)}
              type="button"
            >
              <Plus aria-hidden="true" size={18} strokeWidth={3} />
            </button>
          </div>

          <button
            aria-busy={isPending}
            aria-label={`Add ${quantity} ${sizes.length > 1 ? `${selectedSize.label} ` : ''}${item.title} to cart`}
            className="bakeryPressButton cookieTrayAdd"
            data-tone="sun"
            onClick={add}
            type="button"
          >
            {isPending ? (
              <span className="cookieTrayAddLabel">Adding</span>
            ) : phase === 'picking' ? (
              <>
                <span className="cookieTrayAddLabel">
                  <ShoppingBag aria-hidden="true" size={18} strokeWidth={2.6} />
                  Add
                </span>
                <Price amount={selectedSize.priceInUSD * quantity} as="span" />
              </>
            ) : (
              <span className="cookieTrayAddLabel">
                <Check aria-hidden="true" size={18} strokeWidth={3} />
                In your cart
              </span>
            )}
          </button>
        </div>

        {children ? <div className="cookieTrayFooter">{children}</div> : null}
      </div>
    </div>
  )
}
