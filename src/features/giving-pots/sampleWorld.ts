/**
 * A made-up world for the pitch page: customers, orders, pots and drop-offs
 * that never touched the real database. Every name here is invented.
 *
 * The world is built from one fixed seed, so it is the same on the server and
 * in the browser, and the same every time "Start over" is pressed. Dates are
 * counted back from the day passed in, so the story never looks stale.
 */
import type { GiftKind } from './giftKinds'
import { foldLedger, potBalance, type Gift, type Pot, type PotEvent } from './ledger'

/** A placeholder. The owners have not decided the real share. */
export const sampleShareRate = 0.1

export const samplePots: Pot[] = [
  {
    id: 'homelessness',
    name: 'People experiencing homelessness',
    shortName: 'Homelessness',
    team: 'Shelter team',
  },
  { id: 'hunger', name: 'Families facing hunger', shortName: 'Hunger', team: 'Food shelf team' },
  {
    id: 'veterans',
    name: 'Veterans and military families',
    shortName: 'Veterans',
    team: 'Veterans team',
  },
  { id: 'cancer', name: 'Families facing cancer', shortName: 'Cancer support', team: 'Care team' },
  {
    id: 'foster-care',
    name: 'Children in foster care',
    shortName: 'Foster care',
    team: 'Foster care team',
  },
  {
    id: 'nursing-homes',
    name: 'People who live and work in nursing homes',
    shortName: 'Nursing homes',
    team: 'Nursing home team',
  },
]

export type SampleCustomer = { id: string; name: string }

/**
 * The customers the pitch follows. There are several so one drop-off can be
 * seen reaching more than one person.
 */
export const sampleShoppers: SampleCustomer[] = [
  { id: 'c-maya', name: 'Maya R.' },
  { id: 'c-dev', name: 'Dev P.' },
  { id: 'c-rosa', name: 'Rosa L.' },
]

const otherNames = [
  'Abel T.',
  'Bea K.',
  'Cal W.',
  'Dee M.',
  'Eli S.',
  'Fay O.',
  'Gus H.',
  'Hana L.',
  'Ike B.',
  'Jo P.',
  'Kit A.',
  'Lena V.',
  'Moe D.',
  'Nia F.',
  'Otis G.',
  'Pia C.',
  'Quin E.',
  'Rae J.',
  'Sol N.',
  'Tess Y.',
  'Uma Z.',
  'Vic I.',
  'Wren Q.',
  'Xan U.',
  'Yuri X.',
  'Zoe T.',
  'Ames K.',
  'Bo W.',
  'Cleo M.',
  'Dax S.',
  'Edie O.',
  'Finn H.',
  'Gia L.',
  'Hal B.',
  'Ivy P.',
  'Jude A.',
  'Kai V.',
  'Lou D.',
  'Mina F.',
]

export type SampleProduct = {
  cents: number
  id: string
  /** A photo, for what the shop sells today. Anything else is drawn. */
  image?: string
  kind: GiftKind
  /** On the order form: "Hot Chocolate". */
  name: string
  /** One of it, inside a sentence: "Hot Chocolate cookie", "loaf of bread". */
  inWords: string
}

const cookie = (id: string, name: string): SampleProduct => ({
  cents: 500,
  id,
  image: `/cookie-singular-${id}.png`,
  inWords: `${name} cookie`,
  kind: 'cookie',
  name,
})

/** Real flavors and prices from the menu, so the made-up history looks like the shop. */
export const sampleCookies: SampleProduct[] = [
  cookie('hot-chocolate', 'Hot Chocolate'),
  cookie('matcha-mochi', 'Matcha Mochi'),
  cookie('cranberry-tart', 'Cranberry Tart'),
  cookie('christmas-crack', 'Christmas Crack'),
]

const [hotChocolate, matchaMochi] = sampleCookies as [SampleProduct, SampleProduct]

/**
 * Not on the menu. The shop sells only cookies today, so the coffee and the
 * bread, and their prices, are made up to show that a gift can be anything.
 */
const coffee: SampleProduct = {
  cents: 400,
  id: 'coffee',
  inWords: 'coffee',
  kind: 'coffee',
  name: 'Coffee',
}
const bread: SampleProduct = {
  cents: 700,
  id: 'bread',
  inWords: 'loaf of bread',
  kind: 'bread',
  name: 'Bread',
}

/** What the order form on the pitch page offers: two real cookies and two things to come. */
export const sampleProducts: SampleProduct[] = [hotChocolate, matchaMochi, coffee, bread]

const baskets = [
  { cents: 500, summary: 'Hot Chocolate cookie' },
  { cents: 500, summary: 'Brookie cookie' },
  { cents: 500, summary: 'Christmas Crack cookie' },
  { cents: 1000, summary: '2 Matcha Mochi cookies' },
  { cents: 1500, summary: '3 Cranberry Tart cookies' },
  { cents: 800, summary: 'Mini Box of 4' },
  { cents: 1800, summary: 'Large Box of 4' },
  { cents: 1800, summary: 'Large Box of 4' },
  { cents: 5000, summary: 'Cookie Tray' },
]

/**
 * What a team might write. A pot's money can pay for anything its team decides
 * on, so only some of these are about cookies. Each list is offered on the
 * volunteer's screen.
 */
export const sampleDropOffIdeas: Record<string, string[]> = {
  cancer: [
    'Stocked the infusion room snack cart for a month',
    'Left cookie boxes for families in the waiting room',
  ],
  'foster-care': [
    'Packed 12 welcome bags for children arriving at a new home',
    'Brought birthday cookies to six children in foster care',
  ],
  homelessness: [
    'Bought 40 pairs of warm socks for the overnight shelter',
    'Brought cookies and hot chocolate to the warming center',
  ],
  hunger: [
    'Paid for 25 hot meals at the Saturday food shelf',
    'Added a cookie to every weekend food box',
  ],
  // Nothing here feeds a resident: a nursing home decides what its residents may eat.
  'nursing-homes': [
    'Bought large-print puzzle books and yarn for the activity room',
    'Brought cookie boxes to the night-shift care staff',
  ],
  veterans: [
    'Covered rides to the clinic for three veterans',
    'Served cookies at the veterans coffee hour',
  ],
}

export const sampleVolunteers: Record<string, string> = {
  cancer: 'Tom',
  'foster-care': 'Grace',
  homelessness: 'Dana',
  hunger: 'Luis',
  'nursing-homes': 'Sam',
  veterans: 'Priya',
}

export type SampleWorld = {
  customers: SampleCustomer[]
  events: PotEvent[]
  nextDropOffNumber: number
  nextOrderNumber: number
  pots: Pot[]
  shareRate: number
  shoppers: SampleCustomer[]
}

/** A small seeded random number maker, so the world comes out the same every time. */
const seeded = (seed: number) => {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const DAY = 86_400_000

/**
 * Pots added after the first four: how many orders each has had, and over how
 * many days. Nursing homes is the newest and has not been used yet, so the
 * pitch shows a pot at level 1.
 */
const newerPots: { giftChance: number; orders: number; overDays: number; potId: string }[] = [
  { giftChance: 0.1, orders: 44, overDays: 96, potId: 'foster-care' },
  { giftChance: 0, orders: 9, overDays: 21, potId: 'nursing-homes' },
]

const potWeights: [string, number][] = [
  ['homelessness', 0.34],
  ['hunger', 0.28],
  ['veterans', 0.2],
  ['cancer', 0.18],
]

/** Something bought whole for a pot, at its price. */
export const giftOf = (count: number, product: SampleProduct, potId: string): Gift => ({
  centsEach: product.cents,
  count,
  kind: product.kind,
  name: product.inWords,
  potId,
})

const cookieNamed = (name: string): SampleProduct =>
  sampleCookies.find((candidate) => candidate.name === name) ?? hotChocolate

type PlannedOrder = Omit<Extract<PotEvent, { type: 'order-paid' }>, 'at' | 'orderId' | 'type'>
type Planned =
  | { kind: 'drop-off'; potId: string; time: number }
  | { kind: 'order'; order: PlannedOrder; time: number }

/** `today` is a calendar day, "2026-12-20". */
export const buildSampleWorld = (today: string): SampleWorld => {
  const random = seeded(20261220)
  const noon = Date.parse(`${today}T18:00:00.000Z`)
  const timeOf = (daysAgo: number, minutes: number) => noon - daysAgo * DAY + minutes * 60_000
  const pick = <T>(list: T[]): T => list[Math.floor(random() * list.length)] as T
  const pickPot = (): string => {
    let roll = random()
    for (const [potId, weight] of potWeights) {
      roll -= weight
      if (roll <= 0) return potId
    }
    return 'homelessness'
  }

  const customers: SampleCustomer[] = [
    ...sampleShoppers,
    ...otherNames.map((name, index) => ({ id: `c-${index + 1}`, name })),
  ]
  const others = customers.slice(sampleShoppers.length)
  const planned: Planned[] = []

  for (let index = 0; index < 150; index += 1) {
    const basket = pick(baskets)
    const potCount = random() < 0.7 ? 1 : random() < 0.85 ? 2 : 3
    const potIds = [...new Set(Array.from({ length: potCount }, pickPot))]
    const sends = random() < 0.12
    const customerId = pick(others).id
    const gifts = sends ? [giftOf(random() < 0.75 ? 1 : 2, pick(sampleCookies), pickPot())] : []

    planned.push({
      kind: 'order',
      order: {
        customerId,
        ownCents: basket.cents,
        potIds,
        gifts: gifts.length > 0 ? gifts : undefined,
        summary: basket.summary,
      },
      time: timeOf(2 + Math.floor(random() * 108), Math.floor(random() * 480) - 240),
    })
  }

  // The newer pots' orders are rolled with their own dice, so adding a pot
  // leaves every number of the pots before it as it was.
  const roll = seeded(20261222)
  const rolled = <T>(list: T[]): T => list[Math.floor(roll() * list.length)] as T
  for (const { giftChance, orders, overDays, potId } of newerPots) {
    for (let index = 0; index < orders; index += 1) {
      const basket = rolled(baskets)
      const sends = roll() < giftChance

      planned.push({
        kind: 'order',
        order: {
          customerId: rolled(others).id,
          ownCents: basket.cents,
          potIds: [potId],
          gifts: sends ? [giftOf(1, rolled(sampleCookies), potId)] : undefined,
          summary: basket.summary,
        },
        time: timeOf(2 + Math.floor(roll() * overDays), Math.floor(roll() * 480) - 240),
      })
    }
  }

  // The followed customers' own histories, written by hand so each has a past.
  const [maya, dev, rosa] = sampleShoppers.map((shopper) => shopper.id) as [string, string, string]
  const shopperOrders: { daysAgo: number; order: PlannedOrder }[] = [
    {
      daysAgo: 43,
      order: {
        customerId: maya,
        ownCents: 1000,
        potIds: ['homelessness'],
        summary: '2 Hot Chocolate cookies',
      },
    },
    {
      daysAgo: 27,
      order: {
        customerId: maya,
        ownCents: 1800,
        potIds: ['homelessness', 'hunger'],
        summary: 'Large Box of 4',
      },
    },
    {
      daysAgo: 12,
      order: {
        customerId: maya,
        gifts: [giftOf(1, cookieNamed('Christmas Crack'), 'homelessness')],
        ownCents: 500,
        potIds: ['veterans'],
        summary: 'Matcha Mochi cookie',
      },
    },
    {
      daysAgo: 58,
      order: { customerId: dev, ownCents: 10_000, potIds: ['hunger'], summary: '2 Cookie Trays' },
    },
    {
      daysAgo: 22,
      order: {
        customerId: dev,
        ownCents: 800,
        potIds: ['hunger', 'cancer'],
        summary: 'Mini Box of 4',
      },
    },
    {
      daysAgo: 64,
      order: {
        customerId: rosa,
        ownCents: 1500,
        potIds: ['veterans'],
        summary: '3 Cranberry Tart cookies',
      },
    },
    {
      daysAgo: 33,
      order: { customerId: rosa, ownCents: 1800, potIds: ['cancer'], summary: 'Large Box of 4' },
    },
    {
      daysAgo: 5,
      order: {
        customerId: rosa,
        gifts: [giftOf(1, bread, 'hunger'), giftOf(1, hotChocolate, 'hunger')],
        ownCents: 500,
        potIds: ['hunger'],
        summary: 'Brookie cookie',
      },
    },
  ]
  for (const { daysAgo, order } of shopperOrders) {
    planned.push({ kind: 'order', order, time: timeOf(daysAgo, 30) })
  }

  const dropOffPlan: [number, string][] = [
    [84, 'hunger'],
    [70, 'homelessness'],
    [55, 'veterans'],
    [41, 'cancer'],
    [30, 'hunger'],
    [19, 'homelessness'],
    [9, 'veterans'],
    [62, 'foster-care'],
    [24, 'foster-care'],
  ]
  for (const [daysAgo, potId] of dropOffPlan) {
    planned.push({ kind: 'drop-off', potId, time: timeOf(daysAgo, 300) })
  }

  planned.sort((a, b) => a.time - b.time)

  const options = { pots: samplePots, shareRate: sampleShareRate }
  const events: PotEvent[] = []
  const ideasUsed: Record<string, number> = {}
  let orderNumber = 1001
  let dropOffNumber = 1

  for (const item of planned) {
    const at = new Date(item.time).toISOString()

    if (item.kind === 'order') {
      events.push({ ...item.order, at, orderId: String(orderNumber), type: 'order-paid' })
      orderNumber += 1
      continue
    }

    // A team uses everything in its pot at that moment. Using only part of a
    // pot leaves every customer a few cents in it, which would clutter the story.
    const balance = potBalance(foldLedger(events, options), item.potId)
    const centsUsed = balance.cents
    if (centsUsed === 0 && balance.gifts === 0) continue

    const ideas = sampleDropOffIdeas[item.potId] ?? []
    const used = ideasUsed[item.potId] ?? 0
    ideasUsed[item.potId] = used + 1

    events.push({
      at,
      centsUsed,
      dropOffId: `D${dropOffNumber}`,
      giftsGiven: balance.gifts,
      headline: ideas[used % ideas.length] ?? 'Helped people who needed it',
      photos: 1 + (dropOffNumber % 3),
      postedBy: sampleVolunteers[item.potId] ?? 'A volunteer',
      potId: item.potId,
      type: 'drop-off-posted',
    })
    dropOffNumber += 1
  }

  return {
    customers,
    events,
    nextDropOffNumber: dropOffNumber,
    nextOrderNumber: orderNumber,
    pots: samplePots,
    shareRate: sampleShareRate,
    shoppers: sampleShoppers,
  }
}
