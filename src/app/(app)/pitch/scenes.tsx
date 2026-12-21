import { Check, Minus, Plus } from 'lucide-react'
import Image from 'next/image'
import { useId, useState } from 'react'

import { BakeryAction } from '@/design-system/bakery'
import {
  countCustomers,
  countGifts,
  countOfKind,
  describeAmounts,
  describeNotice,
  describeNoticePartShort,
  formatCents,
  formatDay,
  formatWeekday,
  listOf,
} from '@/features/giving-pots/describe'
import {
  customerImpact,
  giftsGivenIn,
  giftsWaiting,
  nextGifts,
  potBalance,
  shareOf,
  splitEvenly,
  type Ledger,
  type Pot,
} from '@/features/giving-pots/ledger'
import { potLevel } from '@/features/giving-pots/levels'
import {
  sampleDropOffIdeas,
  sampleProducts,
  sampleVolunteers,
  type SampleCustomer,
  type SampleWorld,
} from '@/features/giving-pots/sampleWorld'

import { Avatar, PhotoSlots, PotTile } from './parts'
import { PotSplit } from './PotInside'
import type { Take } from './PotPour'
import { GiftIcon } from './pots/GiftArt'
import { MuseumPot } from './pots/MuseumPot'
import {
  dropAmounts,
  firstNameOf,
  headlineOf,
  maxPhotos,
  toggledPots,
  type DropDraft,
  type Giving,
  type OrderDraft,
  type PitchState,
} from './pitchState'

const potOf = (pots: Pot[], id: string) => pots.find((pot) => pot.id === id)

type PeopleTabsProps = {
  done?: Record<string, string>
  label: string
  onPick: (id: string) => void
  people: SampleCustomer[]
  picked: string
}

/** The followed customers, as a row to switch between. */
function PeopleTabs({ done, label, onPick, people, picked }: PeopleTabsProps) {
  return (
    <div aria-label={label} className="pitchPeople" role="group">
      {people.map((person) => (
        <button
          aria-pressed={person.id === picked}
          className="pitchPerson"
          key={person.id}
          onClick={() => onPick(person.id)}
          type="button"
        >
          <Avatar id={person.id} name={person.name} size="sm" />
          <span className="pitchPersonName">{firstNameOf(person.name)}</span>
          {done?.[person.id] ? (
            <Check aria-label="has ordered" className="pitchPersonDone" />
          ) : null}
        </button>
      ))}
    </div>
  )
}

type PotChoiceProps = {
  legend: string
  name: string
  onPick: (potId: string) => void
  picked: string
  pots: Pot[]
  /** Small chips with no dot, for a card with little height to spare. */
  row?: boolean
}

function PotChoice({ legend, name, onPick, picked, pots, row }: PotChoiceProps) {
  return (
    <fieldset className="pitchField">
      <legend className="pitchLabel">{legend}</legend>
      <div className={row ? 'pitchChoices pitchChoices--row' : 'pitchChoices'}>
        {pots.map((pot) => (
          <label className="pitchChoice" key={pot.id}>
            <input
              checked={pot.id === picked}
              name={name}
              onChange={() => onPick(pot.id)}
              type="radio"
              value={pot.id}
            />
            <span className="pitchChoiceName">{pot.shortName}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

type CauseChoiceProps = {
  /** What each chosen cause gets, in words, by pot: "+25¢", "+1 coffee". */
  gets: Record<string, string>
  name: string
  onPick: (potId: string) => void
  /** A gift is one thing, so it goes to one cause. Money can be split between several. */
  one: boolean
  picked: string[]
  pots: Pot[]
}

/** The causes an order goes to. Each chosen one says what it gets. */
function CauseChoice({ gets, name, onPick, one, picked, pots }: CauseChoiceProps) {
  return (
    <fieldset className="pitchField pitchCauses">
      <legend className="pitchLabel">
        {one ? 'Which cause' : 'Which causes'}{' '}
        <span className="pitchLabelNote">
          {one ? 'A gift goes to one pot' : 'Pick one or more'}
        </span>
      </legend>
      <div className="pitchChoices pitchChoices--row">
        {pots.map((pot) => {
          const chosen = picked.includes(pot.id)
          return (
            <label className="pitchChoice" key={pot.id}>
              <input
                checked={chosen}
                name={name}
                onChange={() => onPick(pot.id)}
                type={one ? 'radio' : 'checkbox'}
                value={pot.id}
              />
              <span className="pitchChoiceName">{pot.shortName}</span>
              {chosen && gets[pot.id] ? (
                <span className="pitchChoiceGets">{gets[pot.id]}</span>
              ) : null}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

type OrderSceneProps = {
  ledger: Ledger
  onDraft: (shopperId: string, patch: Partial<OrderDraft>) => void
  onNext: () => void
  onOpenPot: (potId: string) => void
  onOrder: () => void
  onPickShopper: (id: string) => void
  state: PitchState
  world: SampleWorld
}

export function OrderScene({
  ledger,
  onDraft,
  onNext,
  onOpenPot,
  onOrder,
  onPickShopper,
  state,
  world,
}: OrderSceneProps) {
  const formId = useId()
  const shopper =
    world.shoppers.find((person) => person.id === state.shopperId) ?? world.shoppers[0]
  const draft = shopper ? state.drafts[shopper.id] : undefined
  if (!shopper || !draft) return null

  const first = firstNameOf(shopper.name)
  const product =
    sampleProducts.find((candidate) => candidate.id === draft.productId) ?? sampleProducts[0]
  const pot = potOf(world.pots, draft.potIds[0] ?? '')
  const placedId = state.placed[shopper.id]
  const placed = placedId ? ledger.orders.find((order) => order.orderId === placedId) : undefined
  const share = product ? shareOf(product.cents, world.shareRate) : 0
  const nameOf = (potId: string) => potOf(world.pots, potId)?.shortName ?? ''
  // What each chosen cause would get: a part of the share, or the gift itself.
  const gets: Record<string, string> = draft.forSomeone
    ? { [draft.potIds[0] ?? '']: `+${countOfKind(product?.kind ?? 'treat', 1)}` }
    : Object.fromEntries(
        splitEvenly(share, draft.potIds).map((part) => [part.potId, `+${formatCents(part.cents)}`]),
      )
  // Where the placed order's share went, as the ledger has it.
  const went = placedId
    ? ledger.contributions.filter(
        (contribution) => contribution.orderId === placedId && contribution.unit === 'cents',
      )
    : []
  const nextShopper = world.shoppers.find((person) => !state.placed[person.id])
  const anyPlaced = Object.keys(state.placed).length > 0

  return (
    <>
      <section aria-label="The pots" className="pitchPots">
        {world.pots.map((candidate) => (
          <PotTile
            balance={potBalance(ledger, candidate.id)}
            chosen={draft.potIds.includes(candidate.id)}
            key={candidate.id}
            onOpen={onOpenPot}
            pot={candidate}
          />
        ))}
        <p className="pitchPotsHint">Tap a pot to open it and see what is inside.</p>
      </section>

      <section aria-label={`${shopper.name}'s order`} className="pitchCard pitchOrder">
        <PeopleTabs
          done={state.placed}
          label="Who is ordering"
          onPick={onPickShopper}
          people={world.shoppers}
          picked={shopper.id}
        />

        {placed && pot ? (
          <div className="pitchReceipt">
            <p className="pitchReceiptTitle">
              <Check aria-hidden="true" className="pitchReceiptCheck" />
              {first}&rsquo;s order is in
            </p>
            <p className="pitchReceiptBody">
              {draft.forSomeone
                ? `${first} paid for a ${product?.inWords ?? 'treat'} for someone in need. It waits in the ${pot.shortName} pot until the ${pot.team.toLowerCase()} hands it out.`
                : `${formatCents(share)} of ${first}’s ${formatCents(placed.ownCents)} went into ${
                    went.length > 1
                      ? `${went.length} pots: ${listOf(went.map((part) => `${formatCents(part.amount)} to ${nameOf(part.potId)}`))}`
                      : `the ${pot.shortName} pot`
                  }. The bakery paid it, not ${first}.`}
            </p>
            <p className="pitchReceiptBody">
              {first} hears nothing yet.{' '}
              {went.length > 2
                ? `A message comes when any of the ${went.length} teams uses its part.`
                : went.length === 2
                  ? 'A message comes when either team uses its part.'
                  : `The message comes when the ${pot.team.toLowerCase()} uses it.`}
            </p>
            <div className="pitchReceiptActions">
              {nextShopper ? (
                <BakeryAction onClick={() => onPickShopper(nextShopper.id)} size="lg">
                  Now order as {firstNameOf(nextShopper.name)}
                </BakeryAction>
              ) : null}
              <BakeryAction onClick={onNext} size="lg" variant={nextShopper ? 'ghost' : 'primary'}>
                See what the volunteer does
              </BakeryAction>
            </div>
          </div>
        ) : (
          <>
            <fieldset className="pitchField">
              <legend className="pitchLabel">What {first} is buying</legend>
              <div className="pitchProducts">
                {sampleProducts.map((candidate) => (
                  <label className="pitchProduct" key={candidate.id}>
                    <input
                      checked={candidate.id === draft.productId}
                      name={`${formId}-product`}
                      onChange={() => onDraft(shopper.id, { productId: candidate.id })}
                      type="radio"
                      value={candidate.id}
                    />
                    {/* What the shop sells today has a photo. Anything else is drawn. */}
                    {candidate.image ? (
                      <Image
                        alt=""
                        className="pitchProductImage"
                        height={120}
                        src={candidate.image}
                        unoptimized
                        width={120}
                      />
                    ) : (
                      <GiftIcon className="pitchProductImage" kind={candidate.kind} />
                    )}
                    <span className="pitchProductName">{candidate.name}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className="pitchField">
              <legend className="pitchLabel">Who it is for</legend>
              <div className="pitchChoices pitchChoices--two">
                <label className="pitchChoice">
                  <input
                    checked={!draft.forSomeone}
                    name={`${formId}-for`}
                    onChange={() => onDraft(shopper.id, { forSomeone: false })}
                    type="radio"
                  />
                  <span className="pitchChoiceName">{first}</span>
                </label>
                <label className="pitchChoice">
                  <input
                    checked={draft.forSomeone}
                    name={`${formId}-for`}
                    onChange={() => onDraft(shopper.id, { forSomeone: true })}
                    type="radio"
                  />
                  <span className="pitchChoiceName">Someone in need</span>
                </label>
              </div>
            </fieldset>

            <CauseChoice
              gets={gets}
              name={`${formId}-pot`}
              onPick={(potId) =>
                onDraft(shopper.id, {
                  potIds: draft.forSomeone ? [potId] : toggledPots(world.pots, draft.potIds, potId),
                })
              }
              one={draft.forSomeone}
              picked={draft.potIds}
              pots={world.pots}
            />

            <p className="pitchPromise">
              {draft.forSomeone ? (
                `${first} pays for a ${product?.inWords ?? 'treat'} and does not take it. The ${pot?.team.toLowerCase() ?? 'team'} hands it to someone, and ${first} hears when they do.`
              ) : (
                <>
                  {/* The coins of an order leave from this amount. */}
                  <strong className="pitchShare" data-token-source="share">
                    {formatCents(share)}
                  </strong>{' '}
                  of the {formatCents(product?.cents ?? 0)}{' '}
                  {draft.potIds.length > 1
                    ? `is split between the ${draft.potIds.length} pots`
                    : 'goes into the pot'}
                  . The bakery pays it, not {first}.
                </>
              )}
            </p>
            <BakeryAction block data-token-source="order" onClick={onOrder} size="lg">
              Place {first}&rsquo;s order, {formatCents(product?.cents ?? 0)}
            </BakeryAction>
            {anyPlaced ? (
              <button className="pitchLink pitchSkip" onClick={onNext} type="button">
                Skip to the volunteer
              </button>
            ) : null}
          </>
        )}
      </section>
    </>
  )
}

type DropOffSceneProps = {
  error: null | string
  /** What each customer would give if the draft were posted now. */
  giving: Map<string, Giving>
  ledger: Ledger
  onDrop: (patch: Partial<DropDraft>) => void
  onPost: () => void
  /** Clears a finished post from the page, so another can be written. */
  onPostAnother: () => void
  /** Moves on to the messages a finished post sent. */
  onSeeMessages: () => void
  state: PitchState
  /** Set while a post takes from the pot, and for as long as the finished post stands on the page. */
  take: null | Take
  world: SampleWorld
}

const countAll = (gifts: { count: number }[]) =>
  gifts.reduce((total, gift) => total + gift.count, 0)

export function DropOffScene({
  error,
  giving,
  ledger,
  onDrop,
  onPost,
  onPostAnother,
  onSeeMessages,
  state,
  take,
  world,
}: DropOffSceneProps) {
  const formId = useId()
  /** The pot that has been pressed open where it stands, if it has. */
  const [openedPot, setOpenedPot] = useState<null | string>(null)
  const { drop } = state
  const pot = potOf(world.pots, drop.potId)
  if (!pot) return null
  const open = openedPot === pot.id && take === null

  const { balance, cents, gifts } = dropAmounts(ledger, drop)
  const headline = headlineOf(drop)
  const ideas = sampleDropOffIdeas[pot.id] ?? []
  const nextIdea = ideas[(ideas.indexOf(headline) + 1) % Math.max(1, ideas.length)]
  const volunteer = sampleVolunteers[pot.id] ?? 'A volunteer'
  const percent = balance.cents > 0 ? Math.round((cents / balance.cents) * 100) : 0
  // While a post is being shown, the form keeps the amounts that were posted.
  const form = take
    ? {
        cents: take.used.cents,
        gifts: countAll(take.used.gifts),
        // Gifts go out the longest-waiting first, so the count alone says which ones.
        handedOut: take.used.gifts,
        potCents: take.before.cents,
        potGifts: countAll(take.before.gifts),
      }
    : {
        cents,
        gifts,
        handedOut: nextGifts(ledger, pot.id, gifts),
        potCents: balance.cents,
        potGifts: balance.gifts,
      }
  // Money is counted in steps of fifty cents, and the last step is the whole pot.
  const steps = Math.ceil(form.potCents / 50)
  const step = form.cents >= form.potCents ? steps : Math.floor(form.cents / 50)

  // While a post takes from the pot, the words under it say what is happening.
  const pouring = take !== null && take.phase !== 'rest'
  const posted =
    take?.phase === 'rest'
      ? ledger.dropOffs.find((candidate) => candidate.dropOffId === state.posted)
      : undefined
  const told = posted
    ? ledger.notices.filter((notice) => notice.dropOffId === posted.dropOffId).length
    : 0

  return (
    <>
      <section aria-label={`The ${pot.shortName} pot`} className="pitchLine">
        {open ? (
          // The slide has room, so the pot opens where it stands. No pop-up covers the page.
          <article
            className="pitchPot pitchPot--lg pitchPotOpened"
            data-chosen="true"
            data-pot={pot.id}
          >
            <div
              className="pitchPotOpenedArt"
              data-things={
                (balance.cents > 0 ? 1 : 0) +
                balance.giftsByKind.filter((gift) => gift.count > 0).length
              }
              onClick={() => setOpenedPot(null)}
            >
              <PotSplit balance={balance} pot={pot} />
            </div>
            <h3 className="pitchPotName">{pot.shortName}</h3>
            <button
              aria-expanded="true"
              className="pitchLink"
              onClick={() => setOpenedPot(null)}
              type="button"
            >
              Close the pot
            </button>
          </article>
        ) : (
          <PotTile
            balance={balance}
            chosen
            key={pot.id}
            onOpen={setOpenedPot}
            popup={false}
            pot={pot}
            showLevel={false}
            size="lg"
            take={take}
          />
        )}
        <div className="pitchLineBody">
          <p className="pitchLineTitle">
            {take && pouring
              ? `The ${pot.team.toLowerCase()} takes ${describeAmounts(take.used.cents, take.used.gifts)} out of the pot.`
              : posted
                ? `Posted. ${countCustomers(told)} ${told === 1 ? 'gets' : 'get'} a message.`
                : giving.size === 0
                  ? 'Nobody gets a message yet.'
                  : `${countCustomers(giving.size)} will get a message.`}
          </p>
          <p className="pitchLineNote">
            {take && pouring
              ? ''
              : posted
                ? posted.centsUsed > 0
                  ? 'Each one is told how much of their own money it used.'
                  : 'Each one is told that their gift was handed out.'
                : giving.size === 0
                  ? balance.cents + balance.gifts === 0
                    ? 'This pot is empty. Pick a pot that has something in it.'
                    : 'Nothing from the pot is used yet. Move the slider up.'
                  : cents === 0
                    ? 'No money is used. Only the customers whose gifts are handed out are told.'
                    : cents >= balance.cents
                      ? `This post uses all ${formatCents(balance.cents)} in the pot. Each customer is told that all of their money in it was used.`
                      : `This post uses ${formatCents(cents)}, about ${percent}% of the pot. Each customer gives about ${percent}% of what they have in it.`}
          </p>
          {take || open ? null : (
            <p className="pitchPotsHint">Tap the pot to open it and see what is inside.</p>
          )}
        </div>
      </section>

      {/* The form is out of reach while the pot pours, so the post cannot be changed under it. */}
      <section
        aria-label="Post what the team did"
        className="pitchCard pitchCompose"
        inert={pouring}
      >
        <header className="pitchComposeHead">
          <Avatar id={`volunteer-${pot.id}`} name={volunteer} />
          <div>
            <h2 className="pitchCardTitle">Post what the team did</h2>
            <p className="pitchCardNote">
              {volunteer}, a volunteer on the {pot.team.toLowerCase()}
            </p>
          </div>
        </header>

        {posted ? (
          // A finished post stays on the page until the next step is chosen.
          <div className="pitchReceipt">
            <p className="pitchReceiptTitle">
              <Check aria-hidden="true" className="pitchReceiptCheck" />
              {volunteer}&rsquo;s post is up
            </p>
            <p className="pitchReceiptQuote">{posted.headline}</p>
            <p className="pitchReceiptBody">
              It used {describeAmounts(posted.centsUsed, giftsGivenIn(posted))} from the{' '}
              {pot.shortName} pot.
            </p>
            <div className="pitchReceiptActions">
              <BakeryAction onClick={onSeeMessages} size="lg">
                {told === 1 ? 'See the message' : `See the ${told} messages`}
              </BakeryAction>
              <BakeryAction onClick={onPostAnother} size="lg" variant="ghost">
                Post something else
              </BakeryAction>
            </div>
          </div>
        ) : (
          <>
            <PotChoice
              legend="Which pot paid for it"
              name={`${formId}-pot`}
              onPick={(potId) => onDrop({ potId })}
              picked={drop.potId}
              pots={world.pots}
              row
            />

            <div className="pitchField">
              <div className="pitchLabelRow">
                <label className="pitchLabel" htmlFor={`${formId}-what`}>
                  What the team did
                </label>
                {nextIdea && nextIdea !== headline ? (
                  <button
                    className="pitchLink"
                    onClick={() => onDrop({ headline: nextIdea })}
                    type="button"
                  >
                    Try another example
                  </button>
                ) : null}
              </div>
              <textarea
                className="pitchInput"
                id={`${formId}-what`}
                maxLength={140}
                onChange={(event) => onDrop({ headline: event.target.value })}
                placeholder="It can be anything the pot paid for"
                rows={2}
                value={headline}
              />
            </div>

            <fieldset className="pitchField">
              <legend className="pitchLabel">Photos, up to {maxPhotos}</legend>
              <PhotoSlots
                count={drop.photos}
                onAdd={() => onDrop({ photos: Math.min(maxPhotos, drop.photos + 1) })}
                onRemove={() => onDrop({ photos: Math.max(0, drop.photos - 1) })}
                size="sm"
              />
            </fieldset>

            <div className="pitchField">
              <div className="pitchLabelRow">
                <label className="pitchLabel" htmlFor={`${formId}-cents`}>
                  How much it used
                </label>
                <output className="pitchAmountNow" htmlFor={`${formId}-cents`}>
                  {formatCents(form.cents)} of {formatCents(form.potCents)}
                </output>
              </div>
              <input
                aria-valuetext={`${formatCents(form.cents)} of ${formatCents(form.potCents)}`}
                className="pitchRange"
                disabled={form.potCents === 0}
                id={`${formId}-cents`}
                max={steps}
                min={0}
                onChange={(event) => {
                  const next = Number(event.target.value)
                  onDrop({ cents: next >= steps ? null : next * 50 })
                }}
                step={1}
                style={
                  { '--fill': steps > 0 ? `${(step / steps) * 100}%` : '0%' } as React.CSSProperties
                }
                type="range"
                value={step}
              />
            </div>

            {form.potGifts > 0 ? (
              <div className="pitchField pitchStepper">
                <span className="pitchLabel" id={`${formId}-gifts`}>
                  {form.gifts === 0
                    ? 'Nothing handed out'
                    : `${countGifts(form.handedOut)} handed out`}
                </span>
                <div
                  aria-labelledby={`${formId}-gifts`}
                  className="pitchStepperControls"
                  role="group"
                >
                  <button
                    aria-label="Hand out one fewer"
                    className="pitchStepperButton"
                    disabled={form.gifts === 0}
                    onClick={() => onDrop({ gifts: gifts - 1 })}
                    type="button"
                  >
                    <Minus aria-hidden="true" />
                  </button>
                  <output className="pitchStepperValue">
                    {form.gifts} of {form.potGifts}
                  </output>
                  <button
                    aria-label="Hand out one more"
                    className="pitchStepperButton"
                    disabled={form.gifts >= form.potGifts}
                    onClick={() => onDrop({ gifts: gifts + 1 >= balance.gifts ? null : gifts + 1 })}
                    type="button"
                  >
                    <Plus aria-hidden="true" />
                  </button>
                </div>
              </div>
            ) : null}

            <BakeryAction
              block
              data-token-source="post"
              onClick={() => {
                setOpenedPot(null)
                onPost()
              }}
              size="lg"
            >
              {giving.size > 0 ? `Post and tell ${countCustomers(giving.size)}` : 'Post'}
            </BakeryAction>
            {error ? (
              <p className="pitchHelp" role="alert">
                {error}
              </p>
            ) : null}
          </>
        )}
      </section>
    </>
  )
}

type MessageSceneProps = {
  customers: Map<string, SampleCustomer>
  ledger: Ledger
  onOpenProfile: (id: string) => void
  state: PitchState
  world: SampleWorld
}

/** How many phones the Message slide has room for. */
const phonesShown = 3

export function MessageScene({
  customers,
  ledger,
  onOpenProfile,
  state,
  world,
}: MessageSceneProps) {
  // Before anything is posted in this run, the newest post in the sample world is shown.
  const dropOff =
    ledger.dropOffs.find((candidate) => candidate.dropOffId === state.posted) ??
    ledger.dropOffs[ledger.dropOffs.length - 1]
  const pot = dropOff ? potOf(world.pots, dropOff.potId) : undefined
  if (!dropOff || !pot) return null

  const notices = ledger.notices.filter((notice) => notice.dropOffId === dropOff.dropOffId)
  const toldIds = notices.map((notice) => notice.customerId)
  const followed = world.shoppers.filter((shopper) => toldIds.includes(shopper.id))
  const others = toldIds.length - followed.length
  const names = [
    ...followed.map((shopper) => shopper.name),
    ...(others > 0
      ? [`${others} ${followed.length > 0 ? 'more' : others === 1 ? 'person' : 'people'}`]
      : []),
  ]
  const namesLine =
    names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0]

  // The phones shown are ones that got this message: the customers the story
  // follows first, then others it reached. A phone with nothing on it reads as a fault.
  const phones = [
    ...followed,
    ...toldIds
      .filter((id) => !followed.some((shopper) => shopper.id === id))
      .flatMap((id) => customers.get(id) ?? []),
  ].slice(0, phonesShown)

  // A followed customer who got nothing is named, with the reason, in one line.
  const missed = world.shoppers.filter((shopper) => !toldIds.includes(shopper.id))
  const holds = (id: string) =>
    ledger.contributions.some(
      (contribution) =>
        contribution.customerId === id &&
        contribution.potId === pot.id &&
        contribution.remaining > 0,
    )
  const firstNames = (people: SampleCustomer[]) => listOf(people.map((p) => firstNameOf(p.name)))
  const empty = missed.filter((shopper) => !holds(shopper.id))
  const unused = missed.filter((shopper) => holds(shopper.id))
  const missedLine = [
    empty.length > 0
      ? `${firstNames(empty)} got no message, because ${empty.length === 1 ? firstNameOf(empty[0]?.name ?? '') : 'they'} had nothing in the ${pot.shortName} pot.`
      : '',
    unused.length > 0
      ? `${firstNames(unused)} got no message, because this post did not use what ${unused.length === 1 ? firstNameOf(unused[0]?.name ?? '') : 'they'} gave to the ${pot.shortName} pot.`
      : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <>
      <section aria-label="The post" className="pitchCard pitchPost">
        <header className="pitchPostHead">
          <Avatar id={`volunteer-${pot.id}`} name={dropOff.postedBy} />
          <div>
            <p className="pitchPostBy">
              {dropOff.postedBy}, {pot.team}
            </p>
            <p className="pitchCardNote">{formatDay(dropOff.at)}</p>
          </div>
        </header>
        <p className="pitchPostHeadline">{dropOff.headline}</p>
        <PhotoSlots count={dropOff.photos ?? 0} />
        <p className="pitchPostUsed">
          {dropOff.centsUsed > 0
            ? `Paid for with ${formatCents(dropOff.centsUsed)} from the ${pot.shortName} pot. `
            : ''}
          {dropOff.giftsGiven > 0
            ? `${countGifts(giftsGivenIn(dropOff))} that customers paid for ${dropOff.giftsGiven === 1 ? 'was' : 'were'} handed out${dropOff.centsUsed > 0 ? ' too' : ''}.`
            : ''}
        </p>
        <p className="pitchPostTold">
          {toldIds.length === 0
            ? 'Nobody was told.'
            : `Sent to ${namesLine}${namesLine?.endsWith('.') ? '' : '.'}`}
        </p>
      </section>

      <section aria-label="What each customer got" className="pitchPhones">
        {phones.map((person, index) => {
          const notice = notices.find((candidate) => candidate.customerId === person.id)
          if (!notice) return null
          const first = firstNameOf(person.name)

          return (
            <article
              className="pitchPhone"
              data-told="true"
              key={person.id}
              style={{ '--order': index } as React.CSSProperties}
            >
              <header className="pitchPhoneHead">
                <Avatar id={person.id} name={person.name} size="sm" />
                <span className="pitchPhoneOwner">{first}&rsquo;s phone</span>
              </header>
              <div className="pitchDevice">
                <span aria-hidden="true" className="pitchDeviceIsland" />
                <p className="pitchDeviceDay">{formatWeekday(dropOff.at)}</p>
                <button
                  className="pitchBanner"
                  onClick={() => onOpenProfile(person.id)}
                  type="button"
                >
                  <span className="pitchBannerApp">
                    <Image
                      alt=""
                      className="pitchBannerLogo"
                      height={20}
                      src="/favicon.svg"
                      unoptimized
                      width={20}
                    />
                    Baked with Blessings
                    <span className="pitchBannerWhen">now</span>
                  </span>
                  <span className="pitchBannerTitle">{first}, your order helped</span>
                  <span className="pitchBannerBody">
                    {dropOff.headline}. {describeNotice(notice.parts)}
                  </span>
                  <span className="pitchBannerOpen">Open {first}&rsquo;s giving</span>
                </button>
              </div>
            </article>
          )
        })}
        {missedLine ? <p className="pitchPhonesNote">{missedLine}</p> : null}
      </section>
    </>
  )
}

type GivingSceneProps = {
  ledger: Ledger
  onPickProfile: (id: string) => void
  onStartOver: () => void
  state: PitchState
  world: SampleWorld
}

/** Stories shown before "Show earlier" is pressed. */
const storiesAtFirst = 3

type PotArtProps = { ledger: Ledger; potId: string }

/** A pot as it stands today, small, for a line that is about that pot. */
function PotArt({ ledger, potId }: PotArtProps) {
  const balance = potBalance(ledger, potId)

  return (
    <MuseumPot cause={potId} cents={balance.cents} level={potLevel(balance.lifetimeCents).level} />
  )
}

export function GivingScene({
  ledger,
  onPickProfile,
  onStartOver,
  state,
  world,
}: GivingSceneProps) {
  const [openFor, setOpenFor] = useState<null | string>(null)
  // Usually one of the customers the story follows, but any phone on the Message slide opens here.
  const person =
    world.customers.find((customer) => customer.id === state.profileId) ?? world.shoppers[0]
  if (!person) return null
  const people = world.shoppers.some((shopper) => shopper.id === person.id)
    ? world.shoppers
    : [...world.shoppers, person]

  const first = firstNameOf(person.name)
  const impact = customerImpact(ledger, person.id)
  const orders = ledger.orders.filter((order) => order.customerId === person.id && !order.refunded)
  const showAll = openFor === person.id
  const stories = showAll ? impact.stories : impact.stories.slice(0, storiesAtFirst)
  const earlier = impact.stories.length - stories.length
  const potIds = [
    ...new Set(
      ledger.contributions
        .filter((contribution) => contribution.customerId === person.id && !contribution.refunded)
        .map((contribution) => contribution.potId),
    ),
  ]
  const givenCents = impact.usedCents + impact.waitingCents
  // Each gift is one line: what it is, then the pot it is waiting in, or the team that handed it out.
  const giftRows: { count: number; kind: string; note: string }[] = []
  for (const contribution of ledger.contributions) {
    if (contribution.customerId !== person.id) continue
    if (contribution.unit !== 'gifts' || contribution.refunded) continue
    const pot = potOf(world.pots, contribution.potId)
    if (!pot) continue
    const kind = contribution.giftKind ?? 'treat'
    const lines = [
      { count: contribution.remaining, note: 'waiting in the ' + pot.shortName + ' pot' },
      { count: contribution.used, note: 'handed out by the ' + pot.team.toLowerCase() },
    ]
    for (const line of lines) {
      if (line.count <= 0) continue
      const same = giftRows.find((row) => row.kind === kind && row.note === line.note)
      if (same) same.count += line.count
      else giftRows.push({ count: line.count, kind, note: line.note })
    }
  }
  const somethingWaits = impact.waitingCents > 0 || impact.waitingGiftsByKind.length > 0
  const times = impact.stories.length

  return (
    <>
      <section aria-label={`${person.name}'s giving`} className="pitchCard pitchProfile">
        <PeopleTabs
          label="Whose giving to show"
          onPick={onPickProfile}
          people={people}
          picked={person.id}
        />
        <div className="pitchProfileHead">
          <Avatar id={person.id} name={person.name} size="lg" />
          <div>
            <h2 className="pitchProfileName">{person.name}</h2>
            <p className="pitchCardNote">
              {orders.length} {orders.length === 1 ? 'order' : 'orders'}
              {orders[0] ? ` since ${formatDay(orders[0].at)}` : ''}
            </p>
          </div>
        </div>

        {givenCents > 0 ? (
          <div className="pitchGiven">
            <p className="pitchGivenLine">
              <strong>{formatCents(givenCents)}</strong>
              <span>
                from {first}&rsquo;s orders went into {potIds.length}{' '}
                {potIds.length === 1 ? 'pot' : 'pots'}
              </span>
            </p>
            {/* One bar: the dark part has been used by a team, the gold part is still in a pot. */}
            <div
              aria-label={`${formatCents(impact.usedCents)} put to use, ${formatCents(impact.waitingCents)} waiting to be used`}
              className="pitchGivenBar"
              role="img"
            >
              {impact.usedCents > 0 ? (
                <span data-part="used" style={{ flexGrow: impact.usedCents }} />
              ) : null}
              {impact.waitingCents > 0 ? (
                <span data-part="waiting" style={{ flexGrow: impact.waitingCents }} />
              ) : null}
            </div>
            <p className="pitchGivenKey">
              <span data-part="used">
                <strong>{formatCents(impact.usedCents)}</strong> put to use
              </span>
              <span data-part="waiting">
                <strong>{formatCents(impact.waitingCents)}</strong> waiting to be used
              </span>
            </p>
          </div>
        ) : null}

        {giftRows.length > 0 ? (
          <div className="pitchProfileBlock">
            <h3 className="pitchLabel">Gifts {first} paid for</h3>
            <ul className="pitchGiftRows">
              {giftRows.map((gift) => (
                <li className="pitchGiftRow" key={gift.kind + gift.note}>
                  <GiftIcon className="pitchGiftRowIcon" kind={gift.kind} />
                  <span>{countOfKind(gift.kind, gift.count)}</span>
                  <span className="pitchGiftRowNote">{gift.note}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="pitchProfileBlock">
          <h3 className="pitchLabel">Pots {first} gave to</h3>
          <ul className="pitchMyPots">
            {potIds.map((potId) => {
              const pot = potOf(world.pots, potId)
              if (!pot) return null
              const waiting = impact.waiting.filter((contribution) => contribution.potId === potId)
              const cents = waiting
                .filter((contribution) => contribution.unit === 'cents')
                .reduce((total, contribution) => total + contribution.remaining, 0)
              const gifts = giftsWaiting(waiting)

              return (
                <li className="pitchMyPot" key={potId}>
                  <span aria-hidden="true" className="pitchMyPotArt">
                    <PotArt ledger={ledger} potId={potId} />
                  </span>
                  <span className="pitchMyPotName">{pot.shortName}</span>
                  <span className="pitchMyPotNote">
                    {cents > 0
                      ? formatCents(cents) + ' waiting'
                      : gifts.length > 0
                        ? 'money all used'
                        : 'all of it used'}
                  </span>
                </li>
              )
            })}
          </ul>
        </div>

        <button className="pitchLink pitchProfileAgain" onClick={onStartOver} type="button">
          Start the story over
        </button>
      </section>

      <section aria-label={`What ${first}'s orders did`} className="pitchFeed">
        <h3 className="pitchFeedTitle">
          {times === 0
            ? `Nothing from ${first}’s orders has been used yet`
            : `${first}’s orders have helped ${times} ${times === 1 ? 'time' : 'times'}`}
        </h3>
        {stories.length === 0 && !somethingWaits ? (
          <p className="pitchEmpty">
            The first message arrives when a team uses money from {first}&rsquo;s orders.
          </p>
        ) : null}
        {/* What has not been used yet comes first, then what was, newest first, each with the pot that paid. */}
        <ol className="pitchTimeline">
          {somethingWaits ? (
            <li className="pitchTimelineItem pitchTimelineItem--next">
              <span aria-hidden="true" className="pitchTimelineDot" />
              <div className="pitchNext">
                <p className="pitchNextLine">
                  <strong>{describeAmounts(impact.waitingCents, impact.waitingGiftsByKind)}</strong>{' '}
                  waiting to be used
                </p>
                <p className="pitchCardNote">{first} gets a message when a team uses any of it.</p>
              </div>
            </li>
          ) : null}
          {stories.map(({ dropOff, notice }, index) => {
            const pot = potOf(world.pots, dropOff.potId)

            return (
              <li
                className="pitchTimelineItem"
                data-newest={index === 0 ? '' : undefined}
                key={notice.id}
              >
                <span aria-hidden="true" className="pitchTimelinePot">
                  <PotArt ledger={ledger} potId={dropOff.potId} />
                </span>
                <article className="pitchCard pitchStory">
                  <div className="pitchStoryBody">
                    <p className="pitchCardNote">
                      {pot?.team ?? 'The team'}, {formatDay(dropOff.at)}
                    </p>
                    <h4 className="pitchStoryHeadline">{dropOff.headline}</h4>
                    <ul className="pitchParts">
                      {notice.parts.map((part, index) => (
                        <li className="pitchPart" key={`${part.orderId}-${index}`}>
                          {part.unit === 'cents' ? (
                            <i aria-hidden="true" className="pitchTokenCoin pitchPartCoin" />
                          ) : (
                            <GiftIcon className="pitchPartGift" kind={part.giftKind ?? 'treat'} />
                          )}
                          <span>{describeNoticePartShort(part)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <PhotoSlots className="pitchStoryPhotos" count={dropOff.photos ?? 0} size="sm" />
                </article>
              </li>
            )
          })}
        </ol>
        {earlier > 0 ? (
          <button className="pitchLink" onClick={() => setOpenFor(person.id)} type="button">
            Show {earlier} earlier
          </button>
        ) : null}
      </section>
    </>
  )
}
