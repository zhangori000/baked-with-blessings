'use client'

import {
  Accessibility,
  ChevronRight,
  GraduationCap,
  HeartHandshake,
  House,
  LoaderCircle,
  type LucideIcon,
  Medal,
  PenLine,
  ShoppingBasket,
  Siren,
  Stethoscope,
} from 'lucide-react'
import Link from 'next/link'
import React, { useEffect, useRef, useState } from 'react'

import { BakeryAction } from '@/design-system/bakery'
import {
  BOX_VOTE_OTHER_MAX_LENGTH,
  type BoxVote,
  type BoxVoteChoiceID,
  boxVoteChoices,
} from '@/features/blessing-boxes/constants'
import type { SavedBoxVote } from '@/features/blessing-boxes/service'
import { blessingBoxDeliveriesHref, menuHref } from '@/utilities/routes'

const choiceIcons: Record<BoxVoteChoiceID, LucideIcon> = {
  'disability-centers': Accessibility,
  'first-responders': Siren,
  'food-shelves': ShoppingBasket,
  'homeless-shelters': House,
  'hospital-staff': Stethoscope,
  other: PenLine,
  'school-staff': GraduationCap,
  'senior-living': HeartHandshake,
  veterans: Medal,
}

const couldNotSave = 'That did not save. Please try again.'

const sendVote = async (vote: BoxVote & { email?: string }): Promise<SavedBoxVote> => {
  const response = await fetch('/api/blessing-boxes/vote', {
    body: JSON.stringify(vote),
    headers: { 'Content-Type': 'application/json' },
    method: 'POST',
  }).catch(() => null)
  const result = (await response?.json().catch(() => null)) as {
    error?: string
    success?: boolean
    vote?: SavedBoxVote
  } | null

  if (!result?.success || !result.vote) throw new Error(result?.error ?? couldNotSave)
  return result.vote
}

const nameOf = (vote: BoxVote) =>
  vote.other ?? boxVoteChoices.find((choice) => choice.id === vote.choice)?.label

type Face = 'choices' | 'other' | 'thanks'

type BoxSurveyProps = {
  boxesGiven: number
  initialVote: SavedBoxVote | null
  menuLabel: string
}

/**
 * Three faces stacked in one card: the choices, the "Other" text box, and the
 * thank-you. The card is always as tall as the tallest face, so nothing on the
 * page moves when one replaces another.
 */
export function BoxSurvey({ boxesGiven, initialVote, menuLabel }: BoxSurveyProps) {
  const [vote, setVote] = useState(initialVote)
  const [face, setFace] = useState<Face>(initialVote ? 'thanks' : 'choices')
  const [saving, setSaving] = useState<BoxVoteChoiceID | 'email' | null>(null)
  const [error, setError] = useState<null | string>(null)
  const [other, setOther] = useState(initialVote?.other ?? '')
  const [email, setEmail] = useState('')
  const faceRefs = useRef<Partial<Record<Face, HTMLElement | null>>>({})
  const shownFace = useRef(face)

  // Keep keyboards and screen readers with the card when its face changes.
  useEffect(() => {
    if (shownFace.current === face) return
    shownFace.current = face
    faceRefs.current[face]?.querySelector<HTMLElement>('[data-face-start]')?.focus()
  }, [face])

  const show = (next: Face) => {
    setError(null)
    setFace(next)
  }

  const save = async (
    step: BoxVoteChoiceID | 'email',
    next: BoxVote & { email?: string },
  ): Promise<void> => {
    if (saving) return
    setSaving(step)
    setError(null)
    try {
      setVote(await sendVote(next))
      setFace('thanks')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : couldNotSave)
    } finally {
      setSaving(null)
    }
  }

  const faceProps = (name: Face) => ({
    className: 'heroCardFace',
    inert: face !== name,
    ref: (element: HTMLElement | null) => {
      faceRefs.current[name] = element
    },
  })
  const hintFor = (name: Face, hint: string) => (
    <p className="boxSurveyHint" role={face === name && error ? 'alert' : undefined}>
      {face === name && error ? error : hint}
    </p>
  )

  return (
    <div className="heroCard">
      <div className="heroCardFaces">
        <section aria-label="Choices" {...faceProps('choices')}>
          {hintFor('choices', 'One tap to vote.')}
          <ul className="heroCardList">
            {boxVoteChoices.map((choice, index) => {
              const { id, label } = choice
              const Icon = saving === id ? LoaderCircle : choiceIcons[id]

              return (
                <li key={id}>
                  <button
                    aria-busy={saving === id || undefined}
                    aria-pressed={id === 'other' ? undefined : vote?.choice === id}
                    className={`heroCardRow boxSurveyChoice${id === 'other' ? ' heroCardRow--more' : ''}`}
                    data-face-start={index === 0 || undefined}
                    disabled={saving !== null}
                    onClick={() =>
                      id === 'other' ? show('other') : save(id, { choice: id, other: null })
                    }
                    type="button"
                  >
                    <Icon
                      aria-hidden="true"
                      className={`heroCardRowIcon${saving === id ? ' animate-spin' : ''}`}
                    />
                    <span className="heroCardRowCopy">
                      <span className="heroCardRowLabel">{label}</span>
                      {'detail' in choice ? (
                        <span className="heroCardRowDetail">{choice.detail}</span>
                      ) : null}
                    </span>
                    {id === 'other' ? (
                      <ChevronRight aria-hidden="true" className="heroCardRowMore" />
                    ) : null}
                  </button>
                </li>
              )
            })}
          </ul>
        </section>

        <section aria-label="Other" {...faceProps('other')}>
          <form
            className="boxSurveyForm"
            onSubmit={(event) => {
              event.preventDefault()
              void save('other', { choice: 'other', other })
            }}
          >
            <label className="heroCardRowLabel" htmlFor="box-survey-other">
              Who do you have in mind?
            </label>
            <input
              className="heroCardInput"
              data-face-start
              id="box-survey-other"
              maxLength={BOX_VOTE_OTHER_MAX_LENGTH}
              onChange={(event) => setOther(event.target.value)}
              required
              type="text"
              value={other}
            />
            {hintFor('other', 'A group or a place.')}
            <BakeryAction block loading={saving === 'other'} size="lg" type="submit">
              Vote
            </BakeryAction>
            <BakeryAction block onClick={() => show('choices')} variant="ghost">
              Back
            </BakeryAction>
          </form>
        </section>

        <section aria-label="Your vote" {...faceProps('thanks')}>
          <div className="boxSurveyForm">
            <h2 className="boxSurveyThanks" data-face-start tabIndex={-1}>
              Thank you!
            </h2>
            <p className="boxSurveyPick">
              Your vote: <strong>{vote ? nameOf(vote) : ''}</strong>{' '}
              <button className="boxSurveyChange" onClick={() => show('choices')} type="button">
                Change
              </button>
            </p>
            <form
              className="boxSurveyForm boxSurveyEmail"
              onSubmit={(event) => {
                event.preventDefault()
                if (vote) void save('email', { choice: vote.choice, email, other: vote.other })
              }}
            >
              <label className="heroCardRowLabel" htmlFor="box-survey-email">
                Want updates on where your box went? Leave your email.
              </label>
              <div className="boxSurveyEmailRow">
                <input
                  autoComplete="email"
                  className="heroCardInput"
                  id="box-survey-email"
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  required
                  type="email"
                  value={email}
                />
                <BakeryAction loading={saving === 'email'} type="submit" variant="secondary">
                  Send
                </BakeryAction>
              </div>
              {hintFor(
                'thanks',
                vote?.hasEmail
                  ? 'Got it. We will email you about the boxes.'
                  : 'Optional, and only for box updates.',
              )}
            </form>
            <BakeryAction as={Link} block href={menuHref} size="lg">
              {menuLabel}
            </BakeryAction>
          </div>
        </section>
      </div>

      {boxesGiven > 0 ? (
        <Link className="heroCardRow boxSurveyGiven" href={blessingBoxDeliveriesHref}>
          <span className="heroCardRowLabel">See where boxes have gone</span>
          <ChevronRight aria-hidden="true" className="heroCardRowMore" />
        </Link>
      ) : null}
    </div>
  )
}
