import { describe, expect, it } from 'vitest'

import {
  countGifts,
  describeAmounts,
  describeNotice,
  describeNoticePart,
  describeNoticePartShort,
  formatCents,
} from '@/features/giving-pots/describe'
import {
  checkDropOff,
  customerImpact,
  foldLedger,
  giftsGivenIn,
  nextGifts,
  potBalance,
  shareOf,
  splitEvenly,
  type Pot,
  type PotEvent,
} from '@/features/giving-pots/ledger'
import { levelGoals, potLevel } from '@/features/giving-pots/levels'
import {
  buildSampleWorld,
  sampleDropOffIdeas,
  sampleShoppers,
  sampleVolunteers,
} from '@/features/giving-pots/sampleWorld'

const pots: Pot[] = [
  { id: 'shelter', name: 'People without a home', shortName: 'Shelter', team: 'Shelter team' },
  { id: 'hunger', name: 'Families facing hunger', shortName: 'Hunger', team: 'Food team' },
  { id: 'vets', name: 'Veterans', shortName: 'Veterans', team: 'Veterans team' },
]
const options = { pots, shareRate: 0.1 }

const order = (
  orderId: string,
  customerId: string,
  ownCents: number,
  potIds: string[],
  extra: Partial<Extract<PotEvent, { type: 'order-paid' }>> = {},
): PotEvent => ({
  at: `2026-12-${orderId.padStart(2, '0')}T18:00:00.000Z`,
  customerId,
  orderId,
  ownCents,
  potIds,
  summary: 'Cookies',
  type: 'order-paid',
  ...extra,
})

const dropOff = (
  dropOffId: string,
  potId: string,
  centsUsed: number,
  giftsGiven = 0,
): PotEvent => ({
  at: '2026-12-20T18:00:00.000Z',
  centsUsed,
  giftsGiven,
  dropOffId,
  headline: 'Brought cookies to the shelter',
  postedBy: 'Dana',
  potId,
  type: 'drop-off-posted',
})

describe('giving pots: an order puts its share in the pots', () => {
  it('takes the share in whole cents', () => {
    expect(shareOf(500, 0.1)).toBe(50)
    expect(shareOf(1850, 0.1)).toBe(185)
    expect(shareOf(0, 0.1)).toBe(0)
    expect(shareOf(-500, 0.1)).toBe(0)
  })

  it('splits between pots without losing a cent', () => {
    expect(splitEvenly(50, ['shelter', 'hunger', 'vets'])).toEqual([
      { cents: 17, potId: 'shelter' },
      { cents: 17, potId: 'hunger' },
      { cents: 16, potId: 'vets' },
    ])
    // A pot picked twice still counts once.
    expect(splitEvenly(50, ['shelter', 'shelter'])).toEqual([{ cents: 50, potId: 'shelter' }])
  })

  it('adds up what is waiting in a pot and whose it is', () => {
    const ledger = foldLedger(
      [order('1', 'ann', 500, ['shelter']), order('2', 'ben', 1800, ['shelter', 'hunger'])],
      options,
    )

    expect(potBalance(ledger, 'shelter')).toMatchObject({ cents: 140, customersWaiting: 2 })
    expect(potBalance(ledger, 'hunger')).toMatchObject({ cents: 90, customersWaiting: 1 })
    expect(ledger.rejected).toEqual([])
  })

  it('keeps gifts apart from money', () => {
    const ledger = foldLedger(
      [
        order('1', 'ann', 500, ['shelter'], {
          gifts: [{ count: 2, kind: 'cookie', name: 'Hot Chocolate cookie', potId: 'vets' }],
        }),
      ],
      options,
    )

    expect(potBalance(ledger, 'shelter')).toMatchObject({ cents: 50, gifts: 0 })
    expect(potBalance(ledger, 'vets')).toMatchObject({ cents: 0, gifts: 2 })
  })

  it('counts an order once when it is recorded twice', () => {
    const paid = order('1', 'ann', 500, ['shelter'])
    const ledger = foldLedger([paid, paid], options)

    expect(potBalance(ledger, 'shelter').cents).toBe(50)
    expect(ledger.rejected.map((rejection) => rejection.reason)).toEqual(['already-recorded'])
  })

  it('refuses an order whose share has no pot to go to', () => {
    const ledger = foldLedger([order('1', 'ann', 500, [])], options)

    expect(ledger.orders).toEqual([])
    expect(ledger.rejected.map((rejection) => rejection.reason)).toEqual(['no-pot-chosen'])
  })
})

describe('giving pots: a drop-off takes the same share from every order', () => {
  const three = [
    order('1', 'ann', 500, ['shelter']),
    order('2', 'ben', 500, ['shelter']),
    order('3', 'cy', 500, ['shelter']),
  ]
  const given = (ledger: ReturnType<typeof foldLedger>) =>
    ledger.notices.map((notice) => [notice.customerId, notice.parts[0]?.amount])

  it('tells everyone with money in the pot, and takes more from a bigger order', () => {
    const ledger = foldLedger(
      [
        order('1', 'ann', 500, ['shelter']),
        order('2', 'ben', 1500, ['shelter']),
        dropOff('D1', 'shelter', 100),
      ],
      options,
    )

    // Half of the pot was used, so each gave half of what they had in it.
    expect(given(ledger)).toEqual([
      ['ann', 25],
      ['ben', 75],
    ])
    expect(potBalance(ledger, 'shelter')).toMatchObject({ cents: 100, customersWaiting: 2 })
    expect(customerImpact(ledger, 'ann')).toMatchObject({ usedCents: 25, waitingCents: 25 })
  })

  it('gives a cent that will not divide to the oldest order', () => {
    const ledger = foldLedger([...three, dropOff('D1', 'shelter', 70)], options)

    expect(given(ledger)).toEqual([
      ['ann', 24],
      ['ben', 23],
      ['cy', 23],
    ])
    expect(potBalance(ledger, 'shelter').cents).toBe(80)
  })

  it('gives the spare cents to the orders rounded down the most', () => {
    const ledger = foldLedger(
      [
        order('1', 'ann', 100, ['shelter']),
        order('2', 'ben', 600, ['shelter']),
        order('3', 'cy', 300, ['shelter']),
        dropOff('D1', 'shelter', 5),
      ],
      options,
    )

    // Exact shares are 0.5, 3 and 1.5 cents. Ann is first of the two halves.
    expect(given(ledger)).toEqual([
      ['ann', 1],
      ['ben', 3],
      ['cy', 1],
    ])
  })

  it('tells nobody whose share came to less than a cent', () => {
    const ledger = foldLedger([...three, dropOff('D1', 'shelter', 2)], options)

    expect(given(ledger)).toEqual([
      ['ann', 1],
      ['ben', 1],
    ])
    expect(customerImpact(ledger, 'cy')).toMatchObject({ stories: [], waitingCents: 50 })
  })

  it('never takes more than an order has, whatever the amount', () => {
    const uneven = [
      order('1', 'ann', 70, ['shelter']),
      order('2', 'ben', 1930, ['shelter']),
      order('3', 'cy', 10, ['shelter']),
      order('4', 'ann', 4990, ['shelter']),
    ]
    const total = potBalance(foldLedger(uneven, options), 'shelter').cents

    for (let cents = 1; cents <= total; cents += 1) {
      const ledger = foldLedger([...uneven, dropOff('D1', 'shelter', cents)], options)
      const used = ledger.dropOffs[0]?.allocations ?? []

      expect(used.reduce((sum, allocation) => sum + allocation.amount, 0)).toBe(cents)
      expect(ledger.contributions.every((c) => c.remaining >= 0)).toBe(true)
      expect(potBalance(ledger, 'shelter').cents).toBe(total - cents)
    }
  })

  it('keeps taking the same share on the next drop-off', () => {
    const ledger = foldLedger(
      [
        order('1', 'ann', 1000, ['shelter']),
        dropOff('D1', 'shelter', 50),
        order('2', 'ben', 1500, ['shelter']),
        dropOff('D2', 'shelter', 100),
      ],
      options,
    )

    // Ann has 50 cents left and Ben 150, so half of each pays for the second.
    expect(ledger.notices.map((n) => [n.dropOffId, n.customerId, n.parts[0]?.amount])).toEqual([
      ['D1', 'ann', 50],
      ['D2', 'ann', 25],
      ['D2', 'ben', 75],
    ])
  })

  it('sends one notice to a customer with two orders in the same drop-off', () => {
    const ledger = foldLedger(
      [
        order('1', 'ann', 500, ['shelter']),
        order('2', 'ann', 1000, ['shelter']),
        dropOff('D1', 'shelter', 75),
      ],
      options,
    )

    expect(ledger.notices).toHaveLength(1)
    expect(ledger.notices[0]?.parts.map((part) => [part.orderId, part.amount])).toEqual([
      ['1', 25],
      ['2', 50],
    ])
    expect(customerImpact(ledger, 'ann')).toMatchObject({ usedCents: 75, waitingCents: 75 })
  })

  it('hands out gifts whole, the longest-waiting first', () => {
    const ledger = foldLedger(
      [
        order('1', 'ann', 0, [], {
          gifts: [{ count: 1, kind: 'cookie', name: 'Brookie cookie', potId: 'shelter' }],
        }),
        order('2', 'ben', 0, [], {
          gifts: [{ count: 2, kind: 'cookie', name: 'Biscoff cookie', potId: 'shelter' }],
        }),
        dropOff('D1', 'shelter', 0, 2),
      ],
      options,
    )

    expect(given(ledger)).toEqual([
      ['ann', 1],
      ['ben', 1],
    ])
    expect(potBalance(ledger, 'shelter').gifts).toBe(1)
  })

  it('knows what kind of thing each gift is, from the order to the message', () => {
    const gift = (count: number, kind: string, name: string) => ({
      count,
      kind,
      name,
      potId: 'shelter',
    })
    const events = [
      order('1', 'ann', 0, [], { gifts: [gift(2, 'cookie', 'Brookie cookie')] }),
      order('2', 'ben', 0, [], { gifts: [gift(1, 'coffee', 'coffee')] }),
      order('3', 'ann', 0, [], { gifts: [gift(1, 'bread', 'loaf of bread')] }),
      order('4', 'cy', 0, [], { gifts: [gift(1, 'cookie', 'Biscoff cookie')] }),
    ]
    const before = foldLedger(events, options)

    // Counted by kind, the kind that has waited longest first.
    expect(potBalance(before, 'shelter')).toMatchObject({
      gifts: 5,
      giftsByKind: [
        { count: 3, kind: 'cookie' },
        { count: 1, kind: 'coffee' },
        { count: 1, kind: 'bread' },
      ],
    })
    // The team does not pick which gifts go out: the longest-waiting do.
    expect(nextGifts(before, 'shelter', 3)).toEqual([
      { count: 2, kind: 'cookie' },
      { count: 1, kind: 'coffee' },
    ])
    expect(nextGifts(before, 'shelter', 0)).toEqual([])

    const after = foldLedger([...events, dropOff('D1', 'shelter', 0, 4)], options)
    const [posted] = after.dropOffs

    expect(giftsGivenIn(posted!)).toEqual([
      { count: 2, kind: 'cookie' },
      { count: 1, kind: 'coffee' },
      { count: 1, kind: 'bread' },
    ])
    expect(potBalance(after, 'shelter').giftsByKind).toEqual([{ count: 1, kind: 'cookie' }])
    expect(customerImpact(after, 'ann')).toMatchObject({
      usedGifts: 3,
      usedGiftsByKind: [
        { count: 2, kind: 'cookie' },
        { count: 1, kind: 'bread' },
      ],
      waitingGiftsByKind: [],
    })
    expect(customerImpact(after, 'cy').waitingGiftsByKind).toEqual([{ count: 1, kind: 'cookie' }])
    expect(describeNotice(after.notices.find((notice) => notice.customerId === 'ann')!.parts)).toBe(
      'The 2 cookies and 1 loaf of bread you gave were handed out.',
    )
    expect(describeNotice(after.notices.find((notice) => notice.customerId === 'ben')!.parts)).toBe(
      'The coffee you gave on December 2 was handed out.',
    )
  })

  it('refuses a drop-off that uses more than the pot holds, and changes nothing', () => {
    const before = foldLedger(three, options)
    const after = foldLedger([...three, dropOff('D1', 'shelter', 151)], options)

    expect(
      checkDropOff(before, pots, {
        centsUsed: 151,
        giftsGiven: 0,
        dropOffId: 'D1',
        potId: 'shelter',
      }),
    ).toBe('more-than-the-pot-holds')
    expect(after.dropOffs).toEqual([])
    expect(after.notices).toEqual([])
    expect(potBalance(after, 'shelter').cents).toBe(150)
  })

  it('refuses an empty drop-off, an unknown pot, and the same drop-off twice', () => {
    const ledger = foldLedger([...three, dropOff('D1', 'shelter', 50)], options)
    const check = (draft: Partial<Parameters<typeof checkDropOff>[2]>) =>
      checkDropOff(ledger, pots, {
        centsUsed: 50,
        giftsGiven: 0,
        dropOffId: 'D2',
        potId: 'shelter',
        ...draft,
      })

    expect(check({})).toBeNull()
    expect(check({ centsUsed: 0 })).toBe('nothing-used')
    expect(check({ centsUsed: 12.5 })).toBe('nothing-used')
    expect(check({ potId: 'nowhere' })).toBe('unknown-pot')
    expect(check({ dropOffId: 'D1' })).toBe('already-recorded')
  })
})

describe('giving pots: what a pot has been given in all', () => {
  it('counts money that was used and money still waiting', () => {
    const ledger = foldLedger(
      [
        order('1', 'ann', 1000, ['shelter']),
        order('2', 'ben', 500, ['shelter', 'hunger']),
        dropOff('D1', 'shelter', 100),
      ],
      options,
    )

    expect(potBalance(ledger, 'shelter')).toMatchObject({
      cents: 25,
      customersEver: 2,
      lifetimeCents: 125,
    })
  })

  it('counts a gift at what it cost', () => {
    const ledger = foldLedger(
      [
        order('1', 'ann', 500, ['shelter'], {
          gifts: [
            { centsEach: 500, count: 2, kind: 'cookie', name: 'Brookie cookie', potId: 'shelter' },
          ],
        }),
        dropOff('D1', 'shelter', 0, 1),
      ],
      options,
    )

    expect(potBalance(ledger, 'shelter').lifetimeCents).toBe(50 + 2 * 500)
  })

  it('takes back what a refund returned, and keeps what was already used', () => {
    const refund = (orderId: string): PotEvent => ({
      at: '2026-12-21T18:00:00.000Z',
      orderId,
      type: 'order-refunded',
    })
    const ledger = foldLedger(
      [
        order('1', 'ann', 1000, ['shelter']),
        order('2', 'ben', 1000, ['shelter']),
        dropOff('D1', 'shelter', 100),
        refund('1'),
        order('3', 'cy', 1000, ['hunger']),
        refund('3'),
      ],
      options,
    )

    // Ann's used half stays counted. Her unused half and all of Cy's are gone.
    expect(potBalance(ledger, 'shelter')).toMatchObject({ customersEver: 2, lifetimeCents: 150 })
    expect(potBalance(ledger, 'hunger')).toMatchObject({ customersEver: 0, lifetimeCents: 0 })
  })
})

describe('giving pots: refunds', () => {
  it('takes a refunded order out of the pot before it is used, and tells nobody', () => {
    const ledger = foldLedger(
      [
        order('1', 'ann', 500, ['shelter']),
        order('2', 'ben', 500, ['shelter']),
        { at: '2026-12-03T18:00:00.000Z', orderId: '1', type: 'order-refunded' },
        dropOff('D1', 'shelter', 50),
      ],
      options,
    )

    expect(ledger.notices.map((notice) => notice.customerId)).toEqual(['ben'])
    expect(customerImpact(ledger, 'ann')).toMatchObject({ stories: [], waitingCents: 0 })
  })

  it('leaves a drop-off alone when the order is refunded afterwards', () => {
    const ledger = foldLedger(
      [
        order('1', 'ann', 500, ['shelter', 'hunger']),
        dropOff('D1', 'shelter', 25),
        { at: '2026-12-21T18:00:00.000Z', orderId: '1', type: 'order-refunded' },
      ],
      options,
    )

    expect(customerImpact(ledger, 'ann')).toMatchObject({ usedCents: 25, waitingCents: 0 })
    expect(potBalance(ledger, 'hunger').cents).toBe(0)
    expect(potBalance(ledger, 'shelter').usedCents).toBe(25)
  })

  it('refuses a refund for an order it never saw', () => {
    const ledger = foldLedger(
      [{ at: '2026-12-03T18:00:00.000Z', orderId: '9', type: 'order-refunded' }],
      options,
    )

    expect(ledger.rejected.map((rejection) => rejection.reason)).toEqual(['unknown-order'])
  })
})

describe('giving pots: the wording', () => {
  it('writes amounts the way a receipt would', () => {
    expect(formatCents(50)).toBe('50¢')
    expect(formatCents(3150)).toBe('$31.50')
    expect(describeAmounts(3150, [{ count: 4, kind: 'cookie' }])).toBe('$31.50 and 4 cookies')
    expect(describeAmounts(0, [{ count: 1, kind: 'cookie' }])).toBe('1 cookie')
    expect(describeAmounts(0, [])).toBe('Nothing yet')
  })

  it('counts each gift as what it is', () => {
    const cookies = { count: 2, kind: 'cookie' }
    const coffee = { count: 1, kind: 'coffee' }
    const bread = { count: 2, kind: 'bread' }

    expect(countGifts([coffee])).toBe('1 coffee')
    expect(countGifts([cookies, coffee])).toBe('2 cookies and 1 coffee')
    expect(countGifts([cookies, coffee, bread])).toBe('2 cookies, 1 coffee and 2 loaves of bread')
    expect(countGifts([{ count: 0, kind: 'cookie' }, coffee])).toBe('1 coffee')
    expect(describeAmounts(3150, [cookies, coffee])).toBe('$31.50, 2 cookies and 1 coffee')
    // Something with no word of its own yet is still counted, as a treat.
    expect(countGifts([{ count: 1, kind: 'gingerbread-house' }])).toBe('1 treat')
    expect(countGifts([{ count: 3, kind: 'toString' }])).toBe('3 treats')
  })

  it('names more than one of a gift without mangling it', () => {
    const part = (amount: number, giftKind: string, giftName?: string) => ({
      amount,
      giftKind,
      giftName,
      orderAt: '2026-12-03T18:00:00.000Z',
      orderId: '1',
      unit: 'gifts' as const,
    })

    expect(describeNoticePart(part(2, 'bread', 'loaf of bread'))).toBe(
      'The 2 loaves of bread you gave on December 3 were handed out.',
    )
    expect(describeNoticePart(part(3, 'cookie', 'Brookie cookie'))).toBe(
      'The 3 Brookie cookies you gave on December 3 were handed out.',
    )
    expect(describeNoticePartShort(part(1, 'coffee', 'coffee'))).toBe('The coffee you gave Dec 3')
    expect(describeNoticePartShort(part(2, 'coffee'))).toBe('2 coffees you gave Dec 3')
    expect(describeNoticePart(part(1, 'pie'))).toBe(
      'The treat you gave on December 3 was handed out.',
    )
  })

  it('names the order and what part of it was used', () => {
    const orderAt = '2026-12-03T18:00:00.000Z'

    expect(describeNoticePart({ amount: 50, orderAt, orderId: '1', unit: 'cents' })).toBe(
      '50¢ from your December 3 order helped pay for this.',
    )
    expect(
      describeNoticePart({
        amount: 1,
        giftName: 'Brookie cookie',
        orderAt,
        orderId: '1',
        unit: 'gifts',
      }),
    ).toBe('The Brookie cookie you gave on December 3 was handed out.')
  })

  it("adds a customer's money up when a drop-off drew on several orders", () => {
    const part = (orderId: string, amount: number, day: string) => ({
      amount,
      orderAt: `2026-12-${day}T18:00:00.000Z`,
      orderId,
      unit: 'cents' as const,
    })
    const cookie = {
      amount: 1,
      giftKind: 'cookie',
      giftName: 'Brookie cookie',
      orderAt: '2026-12-08T18:00:00.000Z',
      orderId: '3',
      unit: 'gifts' as const,
    }

    expect(describeNotice([part('1', 50, '03')])).toBe(
      '50¢ from your December 3 order helped pay for this.',
    )
    expect(describeNotice([part('1', 11, '03'), part('2', 50, '20'), cookie])).toBe(
      '61¢ from 2 of your orders helped pay for this. The Brookie cookie you gave on December 8 was handed out.',
    )
    expect(describeNotice([cookie, { ...cookie, amount: 2, orderId: '4' }])).toBe(
      'The 3 cookies you gave were handed out.',
    )
  })
})

describe('giving pots: levels', () => {
  it('starts every pot at level 1 and says how far the next level is', () => {
    expect(potLevel(0)).toEqual({ level: 1, nextGoal: 2500, progress: 0, toGo: 2500 })
    expect(potLevel(1250)).toMatchObject({ level: 1, progress: 0.5, toGo: 1250 })
  })

  it('levels up exactly at a goal', () => {
    expect(potLevel(2499).level).toBe(1)
    expect(potLevel(2500)).toMatchObject({ level: 2, nextGoal: 5000, progress: 0, toGo: 2500 })
    expect(potLevel(9932)).toMatchObject({ level: 3, nextGoal: 10_000, toGo: 68 })
  })

  it('stops at the top level', () => {
    const top = levelGoals[levelGoals.length - 1] ?? 0

    expect(potLevel(top)).toEqual({
      level: levelGoals.length,
      nextGoal: null,
      progress: 1,
      toGo: 0,
    })
    expect(potLevel(top * 9).level).toBe(levelGoals.length)
  })

  it('treats a total that is not a real amount as nothing', () => {
    expect(potLevel(-5).level).toBe(1)
    expect(potLevel(Number.NaN)).toMatchObject({ level: 1, toGo: 2500 })
  })
})

describe('giving pots: the made-up world for the pitch', () => {
  const world = buildSampleWorld('2026-12-20')
  const ledger = foldLedger(world.events, world)

  it('comes out the same every time', () => {
    expect(buildSampleWorld('2026-12-20').events).toEqual(world.events)
  })

  it('breaks none of the rules', () => {
    expect(ledger.rejected).toEqual([])
    expect(ledger.orders.length).toBeGreaterThan(100)
    expect(ledger.dropOffs.length).toBeGreaterThanOrEqual(6)
  })

  it('accounts for every cent and every gift', () => {
    for (const unit of ['cents', 'gifts'] as const) {
      const given = ledger.contributions.filter((c) => c.unit === unit)
      const used = ledger.dropOffs.flatMap((d) => d.allocations).filter((a) => a.unit === unit)
      const total = (list: { amount: number }[]) => list.reduce((sum, item) => sum + item.amount, 0)
      const waiting = given.reduce((sum, c) => sum + c.remaining, 0)

      expect(total(used) + waiting).toBe(total(given))
    }

    for (const posted of ledger.dropOffs) {
      const used = (unit: string) =>
        posted.allocations.filter((a) => a.unit === unit).reduce((sum, a) => sum + a.amount, 0)

      expect(used('cents')).toBe(posted.centsUsed)
      expect(used('gifts')).toBe(posted.giftsGiven)
    }
  })

  it('gives every followed customer something done and something still waiting', () => {
    expect(world.shoppers.map((shopper) => shopper.id)).toEqual(sampleShoppers.map((s) => s.id))

    for (const shopper of world.shoppers) {
      const impact = customerImpact(ledger, shopper.id)

      expect(impact.stories.length, shopper.name).toBeGreaterThan(0)
      expect(impact.waitingCents, shopper.name).toBeGreaterThan(0)
    }

    expect(customerImpact(ledger, sampleShoppers[0]!.id).waitingGifts).toBe(1)
    // More than one kind of gift is waiting, so the pitch shows a gift can be anything.
    const kinds = world.pots.flatMap((pot) => potBalance(ledger, pot.id).giftsByKind)
    expect(new Set(kinds.map((gift) => gift.kind)).size).toBeGreaterThan(1)
    for (const pot of world.pots) expect(potBalance(ledger, pot.id).cents).toBeGreaterThan(0)
  })

  it('starts the story one or two orders short of a level, so the pitch shows a level-up', () => {
    const share = Math.round(500 * world.shareRate)
    const { toGo } = potLevel(potBalance(ledger, 'homelessness').lifetimeCents)

    // The first order must not be enough, and the three together must be.
    expect(toGo).toBeGreaterThan(share)
    expect(toGo).toBeLessThanOrEqual(share * 3)
  })

  it('shows pots at more than one level', () => {
    const levels = world.pots.map((pot) => potLevel(potBalance(ledger, pot.id).lifetimeCents).level)

    expect(new Set(levels).size).toBeGreaterThanOrEqual(3)
    // One pot is new, so the pitch shows where a pot starts.
    expect(levels).toContain(1)
  })

  it('has six causes, each with a team, a volunteer and something to post', () => {
    expect(world.pots.map((pot) => pot.id)).toEqual([
      'homelessness',
      'hunger',
      'veterans',
      'cancer',
      'foster-care',
      'nursing-homes',
    ])

    for (const pot of world.pots) {
      expect(pot.team, pot.id).toBeTruthy()
      expect(sampleVolunteers[pot.id], pot.id).toBeTruthy()
      expect(sampleDropOffIdeas[pot.id]?.length ?? 0, pot.id).toBeGreaterThanOrEqual(2)
      expect(potBalance(ledger, pot.id).customersEver, pot.id).toBeGreaterThan(0)
    }
  })

  it('attaches photos to every drop-off, so the pitch can show where they go', () => {
    for (const posted of ledger.dropOffs) {
      expect(posted.photos).toBeGreaterThanOrEqual(1)
      expect(posted.photos).toBeLessThanOrEqual(3)
    }
  })
})
