'use client'

import { useStorefrontCart } from '@/providers/Ecommerce'
import { ArrowRight, ChevronDownIcon, Minus, Plus } from 'lucide-react'
import Link from 'next/link'
import React, { useMemo, useState } from 'react'
import { toast } from 'sonner'

import { HolidayMark } from '@/components/holiday/HolidayMark'
import { Price } from '@/components/Price'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { BakeryCard, BakeryPressable, SceneButton } from '@/design-system/bakery'
import { getHolidayNoticeForLineup, holidaySpecial } from '@/features/holiday/holidaySpecial'
import { cn } from '@/utilities/cn'
import { oldFlavorsHref } from '@/utilities/routes'

import { CookieInfoNote } from './CookieInfoNote'
import {
  DecorativeSceneImage,
  meadowByScenery,
  skyByScenery,
} from './catering-menu-scenery'
import { CookieSheepRig } from './cookie-sheep-rig'
import type {
  BundleSuggestions,
  MenuSceneryTone,
  RegularOrderItem,
  RegularOrderSize,
} from './catering-menu-types'

const MAX_QUANTITY = 50

const formatUSD = (cents: number) => `$${(cents / 100).toFixed(2)}`

type RegularOrdersPanelProps = {
  bundleSuggestions?: BundleSuggestions
  items: RegularOrderItem[]
  onJumpToBundle?: (slug: string) => void
  onJumpToCatering?: () => void
  sceneryTone: MenuSceneryTone
  seasonalLabel: string
}

const resolveSizes = (item: RegularOrderItem): RegularOrderSize[] => {
  if (item.sizes.length > 0) {
    return item.sizes
  }

  // No published size variants yet (e.g. a brand-new flavor before the
  // lineup script runs): sell the bare product at its base price.
  if (typeof item.priceInUSD === 'number' && item.priceInUSD > 0) {
    return [
      {
        label: 'Standard',
        priceInUSD: item.priceInUSD,
        value: 'standard',
        variantId: null,
      },
    ]
  }

  return []
}

/**
 * Desktop expand affordance for regular-order rows.
 * Mobile uses the near-price control instead (see .regularOrderOrderHint).
 */
function RegularOrderExpandCue({ multiSize }: { multiSize: boolean }) {
  return (
    <span aria-hidden="true" className="regularOrderExpandCue">
      <span className="regularOrderExpandCueLabel cateringMenuRoundHeading">
        <span className="regularOrderExpandCueWhenClosed">
          {multiSize ? 'Choose size & add' : 'Add to cart'}
        </span>
        <span className="regularOrderExpandCueWhenOpen">Hide options</span>
      </span>
      <ChevronDownIcon className="regularOrderExpandCueIcon" strokeWidth={2.6} />
    </span>
  )
}

function RegularOrderRow({
  bundleSuggestions,
  item,
  onJumpToBundle,
  sceneryTone,
}: {
  bundleSuggestions?: BundleSuggestions
  item: RegularOrderItem
  onJumpToBundle?: (slug: string) => void
  sceneryTone: MenuSceneryTone
}) {
  const { addItem, isLoading } = useStorefrontCart()
  const sizes = useMemo(() => resolveSizes(item), [item])
  const skySrc = skyByScenery[sceneryTone] ?? skyByScenery.classic
  const meadowSrc =
    sceneryTone === 'blossom'
      ? '/sceneries/blossom-grass-mound.svg'
      : (meadowByScenery[sceneryTone] ?? meadowByScenery.classic)
  const [selectedSizeValue, setSelectedSizeValue] = useState<string | null>(sizes[0]?.value ?? null)
  const [quantity, setQuantity] = useState(1)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isInfoOpen, setIsInfoOpen] = useState(false)

  const selectedSize = sizes.find((size) => size.value === selectedSizeValue) ?? sizes[0] ?? null
  const fromPrice = sizes.length
    ? Math.min(...sizes.map((size) => size.priceInUSD))
    : item.priceInUSD
  const isCartPending = isLoading || isSubmitting
  const infoId = `${item.slug}-regular-info`

  const bundleHint = useMemo(() => {
    if (
      !selectedSize ||
      !bundleSuggestions ||
      (item.categorySlug && item.categorySlug !== 'cookies')
    ) {
      return null
    }

    const group = bundleSuggestions.large
    const shortNameFor = (title: string) => title.replace(/^Build-Your-Own\s+/i, '')

    const dealFor = (bundle: { count: number; price: number; slug: string; title: string }) => {
      const singlesPrice = bundle.count * selectedSize.priceInUSD
      const savings = singlesPrice - bundle.price
      const shortName = shortNameFor(bundle.title)
      return {
        detail: `${bundle.count} for ${formatUSD(bundle.price)} instead of ${formatUSD(singlesPrice)}.`,
        headline:
          savings > 0 ? `Save ${formatUSD(savings)} with a ${shortName}` : `Try a ${shortName}`,
        kind: 'strong' as const,
        slug: bundle.slug,
      }
    }

    // The biggest box this many singles already fills is the best deal.
    const filledBox = [...group.boxes]
      .reverse()
      .find((bundle) => bundle.count && quantity >= bundle.count)
    if (filledBox) {
      return dealFor(filledBox as { count: number; price: number; slug: string; title: string })
    }

    const miniBox = bundleSuggestions.mini.box
    if (miniBox?.count) {
      return {
        detail: `Minis come ${miniBox.count} for ${formatUSD(miniBox.price)} in a ${shortNameFor(miniBox.title)}.`,
        headline: 'Want minis?',
        kind: 'quiet' as const,
        slug: miniBox.slug,
      }
    }

    const fallback = group.boxes[0]
    if (!fallback) {
      return null
    }

    return {
      detail: 'Boxes cost less per cookie.',
      headline: 'Buying a bunch?',
      kind: 'quiet' as const,
      slug: fallback.slug,
    }
  }, [bundleSuggestions, item.categorySlug, quantity, selectedSize])

  const handleAddToCart = async () => {
    if (!selectedSize || isCartPending) {
      return
    }

    setIsSubmitting(true)

    try {
      await addItem(
        {
          product: item.id,
          ...(typeof selectedSize.variantId === 'number'
            ? { variant: selectedSize.variantId }
            : {}),
        },
        quantity,
      )
      toast.success(
        sizes.length > 1
          ? `${quantity} × ${selectedSize.label} ${item.title} added to cart.`
          : `${quantity} × ${item.title} added to cart.`,
      )
      setQuantity(1)
    } catch {
      toast.error('Unable to add this cookie to cart right now.')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (sizes.length === 0) {
    return null
  }

  return (
    <AccordionItem
      className="cateringMenuAccordionItem border-b border-[rgba(23,21,16,0.14)]"
      value={`regular-${item.slug}`}
    >
      <AccordionTrigger
        aria-label={`${item.title}. Expand to choose size and add to cart.`}
        className="cateringRowTrigger regularOrderTrigger gap-6 py-8 text-left hover:no-underline md:py-10"
        indicator={<RegularOrderExpandCue multiSize={sizes.length > 1} />}
      >
        <div className="regularOrderCollapsed grid w-full gap-4">
          {/* Every flavor is labeled with its name and nothing else. The group
              heading above already says what the lineup is. */}
          <div className="regularOrderTitleRow">
            <h3 className="cateringMenuRoundHeading regularOrderTitle">{item.title}</h3>
          </div>

          {/* Collapsed preview: full-bleed strip on mobile; desktop fills free
              space with description + price beside the sheep-cookie scene. */}
          <div className="regularOrderPreview">
            <div aria-hidden="true" className="regularOrderVisual regularOrderVisualCollapsed">
              {/* Always the wide art: the phone art is drawn for a tall hero, and this band is wide
                  and short, so it would show only a slice of sky. */}
              <DecorativeSceneImage
                className="regularOrderSky absolute inset-0"
                fit="cover"
                sizes="(max-width: 767px) 100vw, 24rem"
                src={skySrc}
              />
              <DecorativeSceneImage
                className="absolute inset-x-0 bottom-[-0.15rem] z-[1] h-[34%]"
                fit="cover"
                sizes="(max-width: 767px) 100vw, 24rem"
                src={meadowSrc}
              />
              <div className="pointer-events-none absolute inset-x-0 top-0 z-[1] h-[54%] bg-gradient-to-b from-[rgba(255,255,255,0.18)] to-transparent" />
              <div className="regularOrderCookieStage">
                <CookieSheepRig
                  bodyFallbackSrc={item.bodyFallbackSrc}
                  image={item.image}
                  title={item.title}
                />
              </div>
            </div>

            <div className="regularOrderPreviewMeta">
              {item.summary ? <p className="regularOrderPreviewSummary">{item.summary}</p> : null}

              <div className="regularOrderPriceRow">
                <div className="cateringPriceBlock text-left">
                  <p className="text-[0.68rem] uppercase tracking-[0.18em] text-[rgba(23,21,16,0.46)]">
                    {sizes.length > 1 ? 'From' : 'Price'}
                  </p>
                  {typeof fromPrice === 'number' ? (
                    <Price
                      amount={fromPrice}
                      className="cateringMenuRoundHeading mt-2 text-[1.42rem] tracking-[-0.02em] text-[#171510] md:text-[1.56rem]"
                    />
                  ) : null}
                </div>

                {/* Mobile-only primary CTA (desktop uses the right-side expand cue). */}
                <span aria-hidden="true" className="regularOrderOrderHint">
                  <span className="regularOrderOrderHintWhenClosed">
                    {sizes.length > 1 ? 'Choose size & add' : 'Add to cart'}
                  </span>
                  <span className="regularOrderOrderHintWhenOpen">Hide options</span>
                  <ChevronDownIcon
                    className="regularOrderOrderHintIcon"
                    size={16}
                    strokeWidth={2.6}
                  />
                </span>
              </div>
            </div>
          </div>
        </div>
      </AccordionTrigger>

      <AccordionContent className="cateringMenuAccordionContent pt-1 pb-9" motion="none">
        <div className="regularOrderExpanded space-y-5">
          {/* Description already sits beside the image on desktop; keep it in
              the expanded body on mobile only. */}
          {item.summary ? (
            <p className="regularOrderExpandedSummary max-w-[41rem] text-[0.98rem] leading-8 text-[rgba(23,21,16,0.72)]">
              {item.summary}
            </p>
          ) : null}

          <BakeryCard
            className="regularOrderControls space-y-5 border-[rgba(91,70,37,0.12)] bg-[#fff8f2] p-4 shadow-[0_10px_24px_rgba(23,21,16,0.06)] md:p-5"
            radius="lg"
            spacing="none"
            tone="outline"
          >
            {sizes.length > 1 ? (
              <div>
                <p className="text-[0.68rem] uppercase tracking-[0.18em] text-[rgba(23,21,16,0.46)]">
                  Pick a size
                </p>
                <div aria-label={`${item.title} size`} className="regularSizePicker" role="group">
                  {sizes.map((size) => {
                    const isSelected = selectedSize?.value === size.value

                    return (
                      <BakeryPressable
                        aria-pressed={isSelected}
                        className={cn('regularSizeChoice', isSelected && 'regularSizeChoiceActive')}
                        key={size.value}
                        onClick={() => setSelectedSizeValue(size.value)}
                        type="button"
                      >
                        <span className="regularSizeChoiceLabel cateringMenuRoundHeading">
                          {size.label}
                        </span>
                        <Price amount={size.priceInUSD} className="regularSizeChoicePrice" />
                      </BakeryPressable>
                    )
                  })}
                </div>
              </div>
            ) : null}

            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-[0.68rem] uppercase tracking-[0.18em] text-[rgba(23,21,16,0.46)]">
                  How many
                </p>
                <div className="regularQuantityStepper">
                  <button
                    aria-label={`One fewer ${item.title}`}
                    className="regularQuantityButton"
                    disabled={quantity <= 1}
                    onClick={() => setQuantity((current) => Math.max(1, current - 1))}
                    type="button"
                  >
                    <Minus aria-hidden="true" size={16} strokeWidth={2.6} />
                  </button>
                  <span
                    aria-live="polite"
                    className="regularQuantityCount cateringMenuRoundHeading"
                  >
                    {quantity}
                  </span>
                  <button
                    aria-label={`One more ${item.title}`}
                    className="regularQuantityButton"
                    disabled={quantity >= MAX_QUANTITY}
                    onClick={() => setQuantity((current) => Math.min(MAX_QUANTITY, current + 1))}
                    type="button"
                  >
                    <Plus aria-hidden="true" size={16} strokeWidth={2.6} />
                  </button>
                </div>
              </div>

              <div className="text-right">
                <p className="text-[0.68rem] uppercase tracking-[0.18em] text-[rgba(23,21,16,0.46)]">
                  Total
                </p>
                {selectedSize ? (
                  <Price
                    amount={selectedSize.priceInUSD * quantity}
                    className="cateringMenuRoundHeading mt-1 block text-[1.42rem] tracking-[-0.02em] text-[#171510]"
                  />
                ) : null}
              </div>
            </div>

            <SceneButton
              className="cateringAddToCartButton cateringMenuRoundHeading min-h-[3rem] w-full text-[0.98rem] tracking-[-0.02em]"
              loading={isCartPending}
              loadingLabel={`Adding ${item.title} to cart`}
              onClick={handleAddToCart}
              variant="primary"
            >
              {selectedSize
                ? sizes.length > 1
                  ? `Add ${quantity} × ${selectedSize.label} to cart`
                  : `Add ${quantity} to cart`
                : 'Pick a size first'}
            </SceneButton>

            {bundleHint ? (
              <button
                className={cn(
                  'group flex w-full cursor-pointer items-center gap-3 rounded-2xl px-3.5 py-3 text-left transition',
                  bundleHint.kind === 'strong'
                    ? 'border border-[rgba(126,161,47,0.34)] bg-[rgba(126,161,47,0.1)] hover:border-[rgba(126,161,47,0.5)] hover:bg-[rgba(126,161,47,0.18)]'
                    : 'border border-transparent bg-transparent px-1 py-1 hover:bg-[rgba(126,161,47,0.06)]',
                )}
                onClick={() => onJumpToBundle?.(bundleHint.slug)}
                type="button"
              >
                {bundleHint.kind === 'strong' ? (
                  <span aria-hidden="true" className="text-lg leading-none">
                    💡
                  </span>
                ) : null}
                <span className="min-w-0 flex-1">
                  <span
                    className={cn(
                      'block font-semibold',
                      bundleHint.kind === 'strong'
                        ? 'text-[0.86rem] text-[#3c4a22]'
                        : 'text-[0.82rem] text-[rgba(60,74,34,0.92)]',
                    )}
                  >
                    {bundleHint.headline}
                  </span>
                  <span className="block text-[0.78rem] leading-snug text-[rgba(23,21,16,0.6)]">
                    {bundleHint.detail}
                  </span>
                </span>
                <ArrowRight
                  aria-hidden="true"
                  className="shrink-0 text-[#5c7a1f] transition-transform group-hover:translate-x-0.5"
                  size={18}
                  strokeWidth={2.4}
                />
              </button>
            ) : null}
          </BakeryCard>

          {item.receiptBody ? (
            <div className="space-y-3">
              <BakeryPressable
                aria-controls={infoId}
                aria-expanded={isInfoOpen}
                aria-label={`Show info for ${item.title}`}
                className="regularOrderInfoButtonInline cateringMenuRoundHeading"
                onClick={() => setIsInfoOpen((current) => !current)}
                type="button"
              >
                {item.infoButtonLabel ?? 'Info'}
              </BakeryPressable>

              <div
                aria-hidden={!isInfoOpen}
                className={cn(
                  'overflow-hidden transition-[max-height,opacity,transform] duration-300',
                  isInfoOpen
                    ? 'max-h-[30rem] translate-y-0 opacity-100'
                    : 'max-h-0 -translate-y-2 opacity-0',
                )}
              >
                <BakeryCard
                  aria-label={`${item.title} info`}
                  className="relative border border-[rgba(121,92,47,0.16)] bg-[linear-gradient(180deg,#fffaf0_0%,#f8efd9_100%)] px-4 pb-4 pt-3 shadow-[0_16px_28px_rgba(23,21,16,0.08)]"
                  id={infoId}
                  radius="md"
                  spacing="none"
                  tone="transparent"
                >
                  <BakeryPressable
                    aria-label={`Close info for ${item.title}`}
                    className="absolute right-3 top-3 bg-transparent p-0 text-[0.76rem] font-medium text-[rgba(90,65,33,0.7)] transition hover:text-[rgba(90,65,33,1)]"
                    onClick={() => setIsInfoOpen(false)}
                    type="button"
                  >
                    Close
                  </BakeryPressable>

                  <p className="cateringMenuEyebrow pr-12">For {item.title}</p>
                  <h5 className="mt-0.5 text-[0.9rem] font-semibold tracking-[-0.005em] text-[#5d4119]">
                    Product Info
                  </h5>

                  <CookieInfoNote
                    allergens={item.allergens}
                    body={item.receiptBody}
                    className="cookieInfoNote--menu"
                  />
                </BakeryCard>
              </div>
            </div>
          ) : null}
        </div>
      </AccordionContent>
    </AccordionItem>
  )
}

/**
 * The Regular orders tab: the current rotation's flavors, each orderable in
 * any published size and quantity.
 */
export function RegularOrdersPanel({
  bundleSuggestions,
  items,
  onJumpToBundle,
  onJumpToCatering,
  sceneryTone,
  seasonalLabel,
}: RegularOrdersPanelProps) {
  // Null unless the holiday run is on AND these are the four holiday flavors.
  // After the run's end date the regular heading comes back with no edit here.
  const holidayNotice = getHolidayNoticeForLineup(items.map((item) => item.slug))
  const groups = [
    {
      description: holidayNotice
        ? `${holidayNotice.deadline}. One at a time here, or four together in a box under Bundles.`
        : 'Featured this week, straight from the rotation.',
      heading: holidayNotice ? holidaySpecial.menuHeading : seasonalLabel,
      items,
      key: 'seasonal',
    },
  ].filter((group) => group.items.length > 0)

  if (groups.length === 0) {
    return (
      <p className="py-12 text-base leading-8 text-[rgba(23,21,16,0.72)]">
        This week’s flavors are being restocked — check the Bundles tab for boxes and packs, or
        order any flavor through Catering.
      </p>
    )
  }

  return (
    <div className="regularOrdersPanel">
      <Accordion collapsible type="single">
        {groups.map((group) => (
          <section aria-labelledby={`regular-group-${group.key}`} key={group.key}>
            <header className="regularGroupHeader">
              <div className="regularGroupHeadingBlock">
                <h2
                  className="cateringMenuRoundHeading regularGroupHeading"
                  id={`regular-group-${group.key}`}
                >
                  {holidayNotice ? <HolidayMark className="regularGroupHolidayMark" /> : null}
                  {group.heading}
                  <span className="regularGroupCount"> ({group.items.length})</span>
                </h2>
                <p className="regularGroupDescription">{group.description}</p>
              </div>
            </header>
            {group.items.map((item) => (
              <RegularOrderRow
                bundleSuggestions={bundleSuggestions}
                item={item}
                key={item.id}
                onJumpToBundle={onJumpToBundle}
                sceneryTone={sceneryTone}
              />
            ))}
          </section>
        ))}
      </Accordion>

      <BakeryCard
        className="regularOffSeasonBanner mt-8 flex flex-col gap-3 border-[rgba(125,85,18,0.2)] bg-[linear-gradient(180deg,#fffaf0_0%,#f8efd9_100%)] p-5 shadow-[0_12px_26px_rgba(23,21,16,0.07)] sm:flex-row sm:items-center sm:justify-between"
        radius="lg"
        spacing="none"
        tone="outline"
      >
        <div className="flex items-start gap-3">
          <span aria-hidden="true" className="text-2xl leading-none">
            🍪
          </span>
          <div>
            <p className="cateringMenuRoundHeading text-[1.02rem] tracking-[-0.01em] text-[#5d4119]">
              Don’t see your favorite?
            </p>
            <p className="mt-1 max-w-[40rem] text-[0.9rem] leading-6 text-[rgba(23,21,16,0.66)]">
              Past flavors leave the weekly menu when they rotate out, but Catering can bake{' '}
              <em>any</em> flavor we’ve ever made. Browse the old favorites to see what might come
              back.
            </p>
          </div>
        </div>
        <div className="regularOffSeasonActions">
          {onJumpToCatering ? (
            <button
              className="regularOffSeasonAction regularOffSeasonActionPrimary cateringMenuRoundHeading group"
              onClick={onJumpToCatering}
              type="button"
            >
              Order catering
              <ArrowRight
                aria-hidden="true"
                className="transition-transform group-hover:translate-x-0.5"
                size={16}
                strokeWidth={2.4}
              />
            </button>
          ) : null}
          <Link
            className="regularOffSeasonAction cateringMenuRoundHeading group"
            href={oldFlavorsHref}
          >
            See old flavors
            <ArrowRight
              aria-hidden="true"
              className="transition-transform group-hover:translate-x-0.5"
              size={16}
              strokeWidth={2.4}
            />
          </Link>
        </div>
      </BakeryCard>

      <style>{`
        .regularOffSeasonActions {
          display: flex;
          flex-shrink: 0;
          flex-wrap: wrap;
          gap: 0.6rem;
        }

        .regularOffSeasonAction {
          align-items: center;
          background: rgba(125, 85, 18, 0.06);
          border: 1px solid rgba(125, 85, 18, 0.28);
          border-radius: 999px;
          color: #5d4119;
          cursor: pointer;
          display: inline-flex;
          font-size: 0.86rem;
          gap: 0.5rem;
          justify-content: center;
          letter-spacing: -0.01em;
          padding: 0.62rem 1.25rem;
          transition:
            background-color 160ms ease,
            border-color 160ms ease;
        }

        .regularOffSeasonAction:hover {
          background: rgba(125, 85, 18, 0.12);
          border-color: rgba(125, 85, 18, 0.45);
        }

        .regularOffSeasonActionPrimary {
          background: #5d4119;
          border-color: #5d4119;
          color: #fffaf0;
        }

        .regularOffSeasonActionPrimary:hover {
          background: #4a3313;
          border-color: #4a3313;
        }

        /* Section headers outrank individual cookie titles: larger type,
           more vertical space, and a clear break between groups. */
        .regularGroupHeader {
          border-bottom: 1px solid rgba(23, 21, 16, 0.14);
          margin-top: 2.4rem;
          padding: 0 0 1.15rem;
        }

        .regularOrdersPanel section:first-of-type .regularGroupHeader {
          margin-top: 1.2rem;
        }

        .regularGroupHeadingBlock {
          display: grid;
          gap: 0.45rem;
          max-width: 40rem;
        }

        .regularGroupHeading {
          color: #171510;
          font-size: clamp(1.85rem, 4.6vw, 2.55rem);
          letter-spacing: -0.035em;
          line-height: 1.02;
          margin: 0;
          text-transform: none;
        }

        .regularGroupDescription {
          color: rgba(23, 21, 16, 0.58);
          font-size: 0.98rem;
          line-height: 1.55;
          margin: 0;
          max-width: 34rem;
        }

        /* The holiday sprig before "Holiday specials" (features/holiday). */
        .regularGroupHolidayMark {
          display: inline-block;
          height: 0.72em;
          margin-right: 0.32em;
          vertical-align: -0.02em;
          width: 0.72em;
        }

        .regularGroupCount {
          color: rgba(23, 21, 16, 0.38);
          font-weight: 500;
          letter-spacing: -0.02em;
        }

        .regularOrderTitleRow {
          align-items: center;
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem 0.75rem;
          min-width: 0;
        }

        .regularOrderTitle {
          /* Nested under section headers — still prominent, clearly lower. */
          color: #171510;
          flex: 0 1 auto;
          font-size: clamp(1.55rem, 3.4vw, 1.95rem);
          letter-spacing: -0.035em;
          line-height: 1.05;
          margin: 0;
        }

        /* Collapsed: title, then image + meta. Buy controls expand. */
        .regularOrderCollapsed {
          max-width: 100%;
          min-width: 0;
        }

        .regularOrderPreview {
          display: grid;
          gap: 0.85rem;
          min-width: 0;
          width: 100%;
        }

        .regularOrderPreviewMeta {
          display: grid;
          gap: 0.75rem;
          min-width: 0;
        }

        .regularOrderPriceRow {
          align-items: flex-end;
          display: flex;
          flex-wrap: wrap;
          gap: 0.75rem 1rem;
          justify-content: space-between;
        }

        /* Mobile default: description lives in the expanded panel only. */
        .regularOrderPreviewSummary {
          color: rgba(23, 21, 16, 0.72);
          display: none;
          font-size: 0.98rem;
          line-height: 1.75;
          margin: 0;
        }

        .regularOrderExpandedSummary {
          display: block;
        }

        /* Desktop-only primary expand control (right side of the row). */
        .regularOrderExpandCue {
          align-items: center;
          background: #17341f;
          border: 1px solid #17341f;
          border-radius: 999px;
          box-shadow: 0 10px 22px rgba(23, 52, 31, 0.18);
          color: #f7f5ef;
          display: none;
          flex-shrink: 0;
          gap: 0.35rem;
          justify-content: center;
          min-height: 3rem;
          padding: 0.5rem 1rem 0.5rem 1.15rem;
          transition:
            background-color 180ms ease,
            border-color 180ms ease,
            box-shadow 180ms ease,
            color 180ms ease,
            transform 180ms ease;
          white-space: nowrap;
        }

        .regularOrderExpandCueLabel {
          font-size: 0.9rem;
          letter-spacing: -0.01em;
          line-height: 1;
        }

        .regularOrderExpandCueWhenOpen {
          display: none;
        }

        .regularOrderExpandCueIcon {
          height: 1.05rem;
          transition: transform 220ms ease;
          width: 1.05rem;
        }

        .regularOrderTrigger:hover .regularOrderExpandCue,
        .regularOrderTrigger:focus-visible .regularOrderExpandCue {
          background: #0f2416;
          border-color: #0f2416;
          box-shadow: 0 12px 26px rgba(23, 52, 31, 0.24);
          transform: translateY(-1px);
        }

        .regularOrderTrigger[data-state='open'] .regularOrderExpandCue {
          background: rgba(255, 255, 255, 0.92);
          border-color: rgba(23, 21, 16, 0.16);
          box-shadow: 0 8px 18px rgba(23, 21, 16, 0.06);
          color: #171510;
        }

        .regularOrderTrigger[data-state='open'] .regularOrderExpandCueWhenClosed {
          display: none;
        }

        .regularOrderTrigger[data-state='open'] .regularOrderExpandCueWhenOpen {
          display: inline;
        }

        .regularOrderTrigger[data-state='open'] .regularOrderExpandCueIcon {
          transform: rotate(180deg);
        }

        /* Mobile-only primary CTA (near price). Same dark-green treatment. */
        .regularOrderOrderHint {
          align-items: center;
          background: #17341f;
          border: 1px solid #17341f;
          border-radius: 999px;
          box-shadow: 0 10px 22px rgba(23, 52, 31, 0.18);
          color: #f7f5ef;
          display: inline-flex;
          font-family: var(--font-rounded-display);
          font-size: 0.86rem;
          font-weight: 600;
          gap: 0.3rem;
          letter-spacing: -0.01em;
          line-height: 1;
          min-height: 2.7rem;
          padding: 0.45rem 0.95rem;
          transition:
            background-color 180ms ease,
            border-color 180ms ease,
            box-shadow 180ms ease,
            color 180ms ease,
            transform 180ms ease;
          white-space: nowrap;
        }

        .regularOrderOrderHintWhenOpen {
          display: none;
        }

        .regularOrderOrderHintIcon {
          flex-shrink: 0;
          transition: transform 220ms ease;
        }

        .regularOrderTrigger:hover .regularOrderOrderHint,
        .regularOrderTrigger:focus-visible .regularOrderOrderHint {
          background: #0f2416;
          border-color: #0f2416;
          box-shadow: 0 12px 26px rgba(23, 52, 31, 0.24);
          transform: translateY(-1px);
        }

        .regularOrderTrigger[data-state='open'] .regularOrderOrderHint {
          background: rgba(255, 255, 255, 0.92);
          border-color: rgba(23, 21, 16, 0.16);
          box-shadow: 0 8px 18px rgba(23, 21, 16, 0.06);
          color: #171510;
        }

        .regularOrderTrigger[data-state='open'] .regularOrderOrderHintWhenClosed {
          display: none;
        }

        .regularOrderTrigger[data-state='open'] .regularOrderOrderHintWhenOpen {
          display: inline;
        }

        .regularOrderTrigger[data-state='open'] .regularOrderOrderHintIcon {
          transform: rotate(180deg);
        }

        .regularOrderVisual {
          --cookie-bottom: 1.85rem;
          --cookie-size: clamp(9.5rem, 62%, 11.5rem);
          background:
            radial-gradient(circle at 30% 24%, rgba(255, 255, 255, 0.55), transparent 58%),
            linear-gradient(180deg, #dbeeff 0%, #f3ede2 100%);
          border: 1px solid rgba(91, 70, 37, 0.14);
          border-radius: 1.15rem;
          min-height: 16.5rem;
          overflow: hidden;
          position: relative;
          width: 100%;
        }

        .regularOrderVisualCollapsed {
          max-width: none;
        }

        /* When the band is wider than the art, keep the ground, houses and trees rather than
           the top of the sky. */
        .regularOrderSky img {
          object-position: 50% 65%;
        }

        .regularOrderCookieStage {
          position: absolute;
          inset: 0;
        }

        .regularOrderTrigger:hover .regularOrderVisual .cookieSheepBodyImage,
        .regularOrderTrigger:focus-visible .regularOrderVisual .cookieSheepBodyImage,
        .regularOrderTrigger[data-state='open'] .regularOrderVisual .cookieSheepBodyImage {
          transform: scale(1.18);
        }

        .regularOrderTrigger:hover .regularOrderVisual .cookieSheepBurstPart,
        .regularOrderTrigger:focus-visible .regularOrderVisual .cookieSheepBurstPart,
        .regularOrderTrigger[data-state='open'] .regularOrderVisual .cookieSheepBurstPart {
          opacity: 0;
          transform: translate3d(var(--sheep-burst-x, 0), var(--sheep-burst-y, 0), 0)
            rotate(var(--sheep-burst-rotate, 0deg)) scale(var(--sheep-burst-scale, 0.72));
        }

        @media (min-width: 768px) {
          .regularOrderPreview {
            align-items: stretch;
            gap: 1.25rem 1.5rem;
            grid-template-columns: minmax(0, 23rem) minmax(0, 1fr);
          }

          .regularOrderPreviewMeta {
            align-content: space-between;
            display: grid;
            gap: 1rem;
            min-height: 100%;
          }

          /* Desktop fills the empty column with description + price. */
          .regularOrderPreviewSummary {
            display: block;
            font-size: 1.05rem;
            line-height: 1.85;
            max-width: 36rem;
          }

          .regularOrderExpandedSummary {
            display: none;
          }

          .regularOrderVisualCollapsed {
            max-width: none;
          }

          /* One CTA on desktop: right-side pill. Hide the near-price twin. */
          .regularOrderExpandCue {
            display: inline-flex;
            min-height: 3.1rem;
          }

          .regularOrderOrderHint {
            display: none;
          }

          .regularOrderExpandCueLabel {
            font-size: 0.94rem;
          }
        }

        /* The "Info" button that opens a flavor's ingredients and allergens. */
        .regularOrderInfoButtonInline {
          background: rgba(255, 250, 236, 0.92);
          border: 1px solid rgba(121, 92, 47, 0.28);
          border-radius: 999px;
          color: #5a4121;
          display: inline-flex;
          font-size: 0.76rem;
          letter-spacing: 0.01em;
          min-height: 2.5rem;
          padding: 0.45rem 1rem;
          position: static;
          transition:
            background-color 150ms cubic-bezier(0.6, 0, 0.15, 1),
            border-color 150ms cubic-bezier(0.6, 0, 0.15, 1),
            transform 150ms cubic-bezier(0.6, 0, 0.15, 1);
        }

        .regularOrderInfoButtonInline:hover,
        .regularOrderInfoButtonInline:focus-visible {
          background: #fff4c8;
          border-color: rgba(121, 92, 47, 0.45);
          transform: translateY(-1px);
        }

        .regularSizePicker {
          display: grid;
          gap: 0.5rem;
          grid-template-columns: repeat(auto-fit, minmax(8.5rem, 1fr));
          margin-top: 0.6rem;
        }

        .regularSizeChoice {
          align-items: center;
          background: #ffffff;
          border: 1px solid rgba(91, 70, 37, 0.16);
          border-radius: 999px;
          color: #171510;
          display: inline-flex;
          gap: 0.55rem;
          justify-content: center;
          min-height: 3rem;
          padding: 0.5rem 1rem;
          transition:
            background-color 150ms cubic-bezier(0.6, 0, 0.15, 1),
            border-color 150ms cubic-bezier(0.6, 0, 0.15, 1),
            box-shadow 150ms cubic-bezier(0.6, 0, 0.15, 1),
            color 150ms cubic-bezier(0.6, 0, 0.15, 1);
        }

        .regularSizeChoice:hover {
          border-color: rgba(31, 43, 20, 0.34);
          background: rgba(245, 250, 239, 0.92);
        }

        .regularSizeChoice:focus-visible {
          outline: 2px solid rgba(25, 56, 34, 0.65);
          outline-offset: 2px;
        }

        .regularSizeChoiceActive,
        .regularSizeChoiceActive:hover {
          background: rgba(31, 43, 20, 0.08);
          border-color: rgba(31, 43, 20, 0.5);
          box-shadow: inset 0 0 0 1px rgba(31, 43, 20, 0.5);
        }

        .regularSizeChoiceLabel {
          font-size: 0.92rem;
          letter-spacing: -0.01em;
        }

        .regularSizeChoicePrice {
          color: rgba(23, 21, 16, 0.62);
          font-size: 0.88rem;
          font-weight: 600;
        }

        .regularSizeChoiceActive .regularSizeChoicePrice {
          color: rgba(23, 21, 16, 0.85);
        }

        .regularQuantityStepper {
          align-items: center;
          background: rgba(255, 255, 255, 0.9);
          border: 1px solid rgba(91, 70, 37, 0.16);
          border-radius: 999px;
          display: inline-flex;
          gap: 0.25rem;
          margin-top: 0.6rem;
          padding: 0.25rem;
        }

        .regularQuantityButton {
          align-items: center;
          background: rgba(28, 46, 16, 0.06);
          border: 1px solid rgba(28, 46, 16, 0.12);
          border-radius: 999px;
          color: #1c2e10;
          cursor: pointer;
          display: inline-flex;
          height: 2.6rem;
          justify-content: center;
          transition:
            background-color 150ms cubic-bezier(0.6, 0, 0.15, 1),
            border-color 150ms cubic-bezier(0.6, 0, 0.15, 1),
            color 150ms cubic-bezier(0.6, 0, 0.15, 1),
            transform 150ms cubic-bezier(0.6, 0, 0.15, 1);
          width: 2.6rem;
        }

        .regularQuantityButton:hover:not(:disabled),
        .regularQuantityButton:focus-visible {
          background: #1c2e10;
          border-color: #1c2e10;
          color: #ffffff;
          transform: translateY(-1px);
        }

        .regularQuantityButton:focus-visible {
          outline: 2px solid rgba(25, 56, 34, 0.65);
          outline-offset: 2px;
        }

        .regularQuantityButton:disabled {
          cursor: not-allowed;
          opacity: 0.38;
          transform: none;
        }

        .regularQuantityCount {
          color: #171510;
          font-size: 1.15rem;
          min-width: 2.6rem;
          text-align: center;
        }

        @media (max-width: 767px) {
          /* Edge-to-edge scenery strip: cancel container padding (1rem), drop
             left/right radius so it reads as a banner, not a card. */
          .regularOrderVisual {
            min-height: 13.75rem;
            width: 100%;
          }

          .regularOrderVisualCollapsed {
            border-left: none;
            border-radius: 0;
            border-right: none;
            margin-inline: -1rem;
            max-width: none;
            width: calc(100% + 2rem);
          }

          /* Mobile: no right-side Add pill — single full-width column + CTA by price. */
          .regularOrdersPanel .regularOrderTrigger {
            display: block;
          }

          .regularOrdersPanel .regularOrderTrigger > .regularOrderExpandCue {
            display: none;
          }

          .regularOrderOrderHint {
            font-size: 0.82rem;
            min-height: 2.55rem;
            padding: 0.4rem 0.9rem;
          }

          .regularGroupHeader {
            margin-top: 2rem;
          }

          .regularOrdersPanel section:first-of-type .regularGroupHeader {
            margin-top: 0.9rem;
          }
        }
      `}</style>
    </div>
  )
}
