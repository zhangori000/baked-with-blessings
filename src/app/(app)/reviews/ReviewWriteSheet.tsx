'use client'

import { FlowerSprite } from '@/components/flowers/FlowerSprite'
import { BakeryAction, BakeryCheckbox } from '@/design-system/bakery'
import { forgetDeviceOrders, readDeviceOrderTokens } from '@/features/reviews/deviceOrders'
import type {
  DeviceOrdersResponse,
  ReviewOrderChoice,
  ReviewSubmitErrorCode,
  ReviewSubmitResponse,
  ReviewWriteContext,
} from '@/features/reviews/types'
import * as Dialog from '@radix-ui/react-dialog'
import { ChevronDown, ChevronUp, Heart, Lightbulb, Send, X } from 'lucide-react'
import type { FormEvent } from 'react'
import { useEffect, useId, useRef, useState } from 'react'

import { ReviewOrderPicker } from './ReviewOrderPicker'
import { type DraftPhoto, ReviewPhotoPicker, revokePhotos } from './ReviewPhotoPicker'
import { ReviewStarsInput } from './ReviewStars'
import './review-write.css'

export type ReviewWriteSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  context: ReviewWriteContext
  /** Element inside main.reviewsPage to portal into. null on the first render: render nothing until set. */
  portalContainer: HTMLElement | null
  /** Called once after a 200 response, before onOpenChange(false). */
  onPosted: (result: { photoCount: number; reviewId: string }) => void
}

type SocialField = {
  name:
    | 'instagramHandle'
    | 'linkedinUrl'
    | 'discordUsername'
    | 'leagueUsername'
    | 'nintendoId'
    | 'ptcgId'
    | 'otherContact'
  label: string
  placeholder: string
  type?: 'url'
  multiline?: boolean
}

// Field names and placeholders are the form contract (spec 4.5); labels are spec 5.2.
const socialFields: SocialField[] = [
  { label: 'Instagram', name: 'instagramHandle', placeholder: '@yourhandle' },
  {
    label: 'LinkedIn',
    name: 'linkedinUrl',
    placeholder: 'https://www.linkedin.com/in/...',
    type: 'url',
  },
  { label: 'Discord', name: 'discordUsername', placeholder: 'yourname' },
  { label: 'League username', name: 'leagueUsername', placeholder: 'Summoner or Riot ID' },
  { label: 'Nintendo ID', name: 'nintendoId', placeholder: 'Nintendo ID or friend code' },
  { label: 'PTCG ID', name: 'ptcgId', placeholder: 'PTCG ID' },
  {
    label: 'Other contact',
    multiline: true,
    name: 'otherContact',
    placeholder: 'Anything else we can use to reach you.',
  },
]

type Draft = {
  /** Optional 1 to 5 stars; null = none picked. */
  rating: number | null
  /** Shrunk copies ready to send; only sent with a review of an order. */
  photos: DraftPhoto[]
  reviewTone: 'loved_it' | 'suggestion'
  title: string
  body: string
  /** undefined = not touched yet: show the suggested name. */
  customerName: string | undefined
  customerEmail: string
  socials: Record<SocialField['name'], string>
  socialsPublic: Record<SocialField['name'], boolean>
  /** undefined = not touched yet: use the context's selection. */
  selectedKey: string | null | undefined
  extrasOpen: boolean
}

const emptySocials = (): Draft['socials'] => ({
  discordUsername: '',
  instagramHandle: '',
  leagueUsername: '',
  linkedinUrl: '',
  nintendoId: '',
  otherContact: '',
  ptcgId: '',
})

const emptySocialsPublic = (): Draft['socialsPublic'] => ({
  discordUsername: false,
  instagramHandle: false,
  leagueUsername: false,
  linkedinUrl: false,
  nintendoId: false,
  otherContact: false,
  ptcgId: false,
})

const emptyDraft = (): Draft => ({
  body: '',
  customerEmail: '',
  customerName: undefined,
  extrasOpen: false,
  photos: [],
  rating: null,
  reviewTone: 'loved_it',
  selectedKey: undefined,
  socials: emptySocials(),
  socialsPublic: emptySocialsPublic(),
  title: '',
})

type SubmitError = { code: ReviewSubmitErrorCode; message: string }

const DEVICE_KEY_PREFIX = 'device-'

/** Guest orders from this device go after the page's own choices, without repeating an order. */
function withDeviceChoices(
  pageChoices: ReviewOrderChoice[],
  deviceChoices: ReviewOrderChoice[],
): ReviewOrderChoice[] {
  if (deviceChoices.length === 0) return pageChoices

  const pageOrderIds = new Set(
    pageChoices
      .filter((choice) => choice.key.startsWith('id-'))
      .map((choice) => choice.key.slice(3)),
  )
  const pageTokens = new Set(
    pageChoices.flatMap((choice) =>
      choice.proof.kind === 'token' ? [choice.proof.orderToken] : [],
    ),
  )

  return [
    ...pageChoices,
    ...deviceChoices.filter(
      (choice) =>
        !pageOrderIds.has(choice.key.slice(DEVICE_KEY_PREFIX.length)) &&
        !(choice.proof.kind === 'token' && pageTokens.has(choice.proof.orderToken)),
    ),
  ]
}

const orderErrorMessages: Partial<Record<ReviewSubmitErrorCode, string>> = {
  order_already_reviewed: 'You already reviewed this order.',
  order_cancelled: 'That order was cancelled, so it can’t be linked.',
  order_not_found: 'We couldn’t link that order.',
}

const genericErrorMessage = 'Something went wrong. Please try again.'

const toSubmitError = (json: ReviewSubmitResponse | null): SubmitError => {
  if (!json || json.success) return { code: 'server', message: genericErrorMessage }

  const orderMessage = orderErrorMessages[json.code]
  if (orderMessage) return { code: json.code, message: orderMessage }

  if (json.code === 'invalid' && json.error) return { code: 'invalid', message: json.error }

  return { code: 'server', message: genericErrorMessage }
}

const isOrderError = (code: ReviewSubmitErrorCode) => code in orderErrorMessages

export function ReviewWriteSheet({
  context,
  onOpenChange,
  onPosted,
  open,
  portalContainer,
}: ReviewWriteSheetProps): React.JSX.Element | null {
  const baseId = useId()
  const formId = `${baseId}-form`
  const extrasId = `${baseId}-extras`
  const fieldId = (name: string) => `${baseId}-${name}`

  // The draft lives here, outside Dialog.Content, so closing the sheet keeps it.
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [error, setError] = useState<SubmitError | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const isSubmittingRef = useRef(false)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const errorRef = useRef<HTMLDivElement>(null)
  const formRef = useRef<HTMLFormElement>(null)

  // After load the page strips write/orderId/orderToken from the address bar, and that refresh hands
  // us a context without the deep link's order or notice. Keep the context the page opened with
  // until a review is posted; after that, follow the live one.
  const [openingContext, setOpeningContext] = useState<ReviewWriteContext | null>(context)
  const writeContext = openingContext ?? context

  // Guest orders placed on this device, looked up each time the sheet opens.
  const [deviceChoices, setDeviceChoices] = useState<ReviewOrderChoice[]>([])
  const [deviceSuggestedKey, setDeviceSuggestedKey] = useState<string | null>(null)
  useEffect(() => {
    if (!open) return
    const tokens = readDeviceOrderTokens()
    if (tokens.length === 0) return

    let cancelled = false
    fetch('/api/reviews/device-orders', {
      body: JSON.stringify({ tokens }),
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: Partial<DeviceOrdersResponse> | null) => {
        if (cancelled || !data) return
        forgetDeviceOrders(data.forget ?? [])
        setDeviceChoices(data.choices ?? [])
        setDeviceSuggestedKey(data.suggestedKey ?? null)
      })
      .catch(() => {
        // No device orders on offer; the rest of the sheet works as before.
      })

    return () => {
      cancelled = true
    }
  }, [open])
  const choices = withDeviceChoices(writeContext.choices, deviceChoices)

  // A guest who opened the sheet without an order link gets their newest recent order from this
  // device picked for them, the same rule signed-in customers get.
  const suggestedKey =
    writeContext.selectedKey ??
    (writeContext.choices.length === 0 && !writeContext.notice ? deviceSuggestedKey : null)
  const contextKey =
    suggestedKey && choices.some((choice) => choice.key === suggestedKey) ? suggestedKey : null
  const selectedKey =
    draft.selectedKey !== undefined &&
    (draft.selectedKey === null || choices.some((choice) => choice.key === draft.selectedKey))
      ? draft.selectedKey
      : contextKey
  const selectedChoice = choices.find((choice) => choice.key === selectedKey) ?? null
  const customerName = draft.customerName ?? writeContext.suggestedName

  useEffect(() => {
    if (error) errorRef.current?.focus()
  }, [error])

  // The page hides its floating button while the sheet is open, so Radix cannot see which control
  // opened it. Remember the last control activated while the sheet was closed and return focus there.
  const openerRef = useRef<HTMLElement | null>(null)
  const isOpenRef = useRef(open)
  useEffect(() => {
    isOpenRef.current = open
  }, [open])
  useEffect(() => {
    const rememberOpener = (event: MouseEvent) => {
      if (isOpenRef.current) return
      const target = event.target instanceof Element ? event.target : null
      const control = target?.closest<HTMLElement>('button, a[href], [role="button"]')
      if (control) openerRef.current = control
    }
    document.addEventListener('click', rememberOpener, true)
    return () => document.removeEventListener('click', rememberOpener, true)
  }, [])

  const update = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  const submit = async (formData: FormData) => {
    if (isSubmittingRef.current) return
    isSubmittingRef.current = true
    setIsSubmitting(true)
    setError(null)

    try {
      const response = await fetch('/api/reviews', {
        body: formData,
        credentials: 'include',
        method: 'POST',
      })
      let json: ReviewSubmitResponse | null = null
      try {
        json = (await response.json()) as ReviewSubmitResponse
      } catch {
        json = null
      }

      if (response.ok && json?.success) {
        const photoCount = formData.getAll('photos').length
        revokePhotos(draft.photos)
        setDraft(emptyDraft())
        setOpeningContext(null)
        onPosted({ photoCount, reviewId: json.review.id })
        onOpenChange(false)
        return
      }

      setError(toSubmitError(json))
    } catch {
      setError({ code: 'server', message: genericErrorMessage })
    } finally {
      isSubmittingRef.current = false
      setIsSubmitting(false)
    }
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    // Read the form itself: the order proof goes as the hidden input holds it.
    const formData = new FormData(event.currentTarget)
    // Photos go only with a review of an order; the server refuses them otherwise.
    if (selectedChoice) {
      draft.photos.forEach((photo, index) =>
        formData.append('photos', photo.blob, `photo-${index + 1}.jpg`),
      )
    }
    void submit(formData)
  }

  const postWithoutOrder = () => {
    const form = formRef.current
    if (!form) return
    update('selectedKey', null)
    const formData = new FormData(form)
    formData.delete('orderId')
    formData.delete('orderToken')
    void submit(formData)
  }

  if (!portalContainer) return null

  return (
    <Dialog.Root onOpenChange={onOpenChange} open={open}>
      <Dialog.Portal container={portalContainer}>
        <Dialog.Overlay className="reviewWriteOverlay" />
        <Dialog.Content
          className="reviewWriteSheet"
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            titleRef.current?.focus()
          }}
          onCloseAutoFocus={(event) => {
            const opener = openerRef.current
            if (!opener?.isConnected) return
            event.preventDefault()
            opener.focus()
          }}
        >
          <header className="reviewWriteHeader">
            <div className="reviewWriteHeading">
              <Dialog.Title className="reviewWriteTitle" ref={titleRef} tabIndex={-1}>
                Write a review
              </Dialog.Title>
              <Dialog.Description className="reviewWriteOffer">
                Leave a review and get 20% off a future order.
              </Dialog.Description>
            </div>
            <Dialog.Close aria-label="Close" className="reviewWriteClose">
              <X aria-hidden="true" />
            </Dialog.Close>
          </header>

          <form
            aria-busy={isSubmitting || undefined}
            className="reviewWriteBody"
            id={formId}
            onInvalidCapture={(event) => {
              // A bad email or link inside the closed extras: open them so the browser can point at it.
              const target = event.target
              if (
                !draft.extrasOpen &&
                target instanceof HTMLElement &&
                target.closest('.reviewWriteExtrasPanel')
              ) {
                update('extrasOpen', true)
              }
            }}
            onSubmit={handleSubmit}
            ref={formRef}
          >
            <ReviewOrderPicker
              choices={choices}
              existingReviewId={writeContext.existingReviewId}
              isSignedIn={writeContext.isSignedIn}
              notice={writeContext.notice}
              onSeeReview={() => onOpenChange(false)}
              onSelect={(key) => {
                update('selectedKey', key)
                if (error && isOrderError(error.code)) setError(null)
              }}
              selectedKey={selectedKey}
              signInHref={writeContext.signInHref}
            />
            {selectedChoice?.proof.kind === 'id' ? (
              <input name="orderId" type="hidden" value={selectedChoice.proof.orderId} />
            ) : null}
            {selectedChoice?.proof.kind === 'token' ? (
              <input name="orderToken" type="hidden" value={selectedChoice.proof.orderToken} />
            ) : null}

            <fieldset className="reviewWriteGroup">
              <legend className="reviewWriteLegend">How was it?</legend>
              <ReviewStarsInput
                name="rating"
                onChange={(value) => update('rating', value)}
                value={draft.rating}
              />
              <div className="reviewWriteTone">
                <label>
                  <input
                    checked={draft.reviewTone === 'loved_it'}
                    name="reviewTone"
                    onChange={() => update('reviewTone', 'loved_it')}
                    type="radio"
                    value="loved_it"
                  />
                  <span>
                    <Heart aria-hidden="true" />
                    Loved it
                  </span>
                </label>
                <label>
                  <input
                    checked={draft.reviewTone === 'suggestion'}
                    name="reviewTone"
                    onChange={() => update('reviewTone', 'suggestion')}
                    type="radio"
                    value="suggestion"
                  />
                  <span>
                    <Lightbulb aria-hidden="true" />I have a suggestion
                  </span>
                </label>
              </div>
            </fieldset>

            <div className="reviewWriteField">
              <label className="reviewWriteLabel" htmlFor={fieldId('title')}>
                Title
              </label>
              <input
                aria-required="true"
                className="reviewWriteInput"
                id={fieldId('title')}
                name="title"
                onChange={(event) => update('title', event.target.value)}
                placeholder="In a few words"
                required
                value={draft.title}
              />
            </div>

            <div className="reviewWriteField">
              <label className="reviewWriteLabel" htmlFor={fieldId('body')}>
                Your review
              </label>
              <textarea
                aria-required="true"
                className="reviewWriteInput reviewWriteTextarea"
                id={fieldId('body')}
                name="body"
                onChange={(event) => update('body', event.target.value)}
                placeholder="What did you get? How was it?"
                required
                rows={4}
                value={draft.body}
              />
            </div>

            <div className="reviewWriteField">
              <span className="reviewWriteLabel" id={fieldId('photos-label')}>
                Photos
              </span>
              {selectedChoice ? (
                <ReviewPhotoPicker
                  hintId={fieldId('photos-hint')}
                  labelId={fieldId('photos-label')}
                  onChange={(photos) => update('photos', photos)}
                  photos={draft.photos}
                />
              ) : null}
              <p className="reviewWriteHint" id={fieldId('photos-hint')}>
                {selectedChoice
                  ? "Up to 4. They show once we've had a look."
                  : 'Pick your order above to add photos.'}
              </p>
            </div>

            <div className="reviewWriteField">
              <label className="reviewWriteLabel" htmlFor={fieldId('name')}>
                Name
              </label>
              <input
                aria-describedby={fieldId('name-hint')}
                autoComplete="nickname"
                className="reviewWriteInput"
                id={fieldId('name')}
                name="customerName"
                onChange={(event) => update('customerName', event.target.value)}
                placeholder="Bakery guest"
                value={customerName}
              />
              <p className="reviewWriteHint" id={fieldId('name-hint')}>
                Shown with your review. Leave it blank to post as Bakery guest.
              </p>
            </div>

            <div className="reviewWriteExtras">
              <button
                aria-controls={extrasId}
                aria-expanded={draft.extrasOpen}
                className="reviewWriteExtrasToggle"
                onClick={() => update('extrasOpen', !draft.extrasOpen)}
                type="button"
              >
                <span>Add email or socials</span>
                {draft.extrasOpen ? (
                  <ChevronUp aria-hidden="true" />
                ) : (
                  <ChevronDown aria-hidden="true" />
                )}
              </button>

              {/* Kept mounted while closed so anything typed is still sent. */}
              <div className="reviewWriteExtrasPanel" hidden={!draft.extrasOpen} id={extrasId}>
                <div className="reviewWriteField">
                  <label className="reviewWriteLabel" htmlFor={fieldId('email')}>
                    Email
                  </label>
                  <input
                    aria-describedby={fieldId('email-hint')}
                    autoComplete="email"
                    className="reviewWriteInput"
                    id={fieldId('email')}
                    name="customerEmail"
                    onChange={(event) => update('customerEmail', event.target.value)}
                    placeholder="you@example.com"
                    type="email"
                    value={draft.customerEmail}
                  />
                  <p className="reviewWriteHint" id={fieldId('email-hint')}>
                    Only we see this. We use it if we need to follow up.
                  </p>
                </div>

                {socialFields.map((field) => (
                  <div className="reviewWriteField" key={field.name}>
                    <label className="reviewWriteLabel" htmlFor={fieldId(field.name)}>
                      {field.label}
                    </label>
                    {field.multiline ? (
                      <textarea
                        className="reviewWriteInput reviewWriteTextarea"
                        id={fieldId(field.name)}
                        name={field.name}
                        onChange={(event) =>
                          update('socials', { ...draft.socials, [field.name]: event.target.value })
                        }
                        placeholder={field.placeholder}
                        rows={3}
                        value={draft.socials[field.name]}
                      />
                    ) : (
                      <input
                        className="reviewWriteInput"
                        id={fieldId(field.name)}
                        name={field.name}
                        onChange={(event) =>
                          update('socials', { ...draft.socials, [field.name]: event.target.value })
                        }
                        placeholder={field.placeholder}
                        type={field.type}
                        value={draft.socials[field.name]}
                      />
                    )}
                    <BakeryCheckbox
                      checked={draft.socialsPublic[field.name]}
                      className="reviewWriteShowToggle"
                      name={`${field.name}Public`}
                      onChange={(event) =>
                        update('socialsPublic', {
                          ...draft.socialsPublic,
                          [field.name]: event.target.checked,
                        })
                      }
                      size="sm"
                    >
                      Show on my review
                    </BakeryCheckbox>
                  </div>
                ))}
              </div>
            </div>

            {error ? (
              <div className="reviewWriteError" ref={errorRef} role="alert" tabIndex={-1}>
                <p>{error.message}</p>
                {isOrderError(error.code) ? (
                  <BakeryAction
                    disabled={isSubmitting}
                    onClick={postWithoutOrder}
                    size="sm"
                    type="button"
                    variant="secondary"
                  >
                    Post without the order
                  </BakeryAction>
                ) : null}
              </div>
            ) : null}

            <p className="reviewWriteConsent">
              Your review goes up on this page right away. We may reply under it.
            </p>
          </form>

          <footer className="reviewWriteGarden">
            <span aria-hidden="true" className="reviewWriteGrass" />
            <FlowerSprite
              asset="/flowers/menu-nav-flower.svg"
              className="reviewsLetterFlower reviewsLetterFlower-left"
              living
            />
            <FlowerSprite
              asset="/flowers/menu-nav-flower.svg"
              className="reviewsLetterFlower reviewsLetterFlower-right"
              living
            />
            <BakeryAction
              className="reviewWritePost"
              disabled={isSubmitting}
              form={formId}
              size="md"
              type="submit"
              variant="primary"
            >
              <Send aria-hidden="true" />
              {isSubmitting ? 'Posting…' : 'Post review'}
            </BakeryAction>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
