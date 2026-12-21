# Giving pots: how one drop-off reaches many customers

Written 2026-12-20 for Orien as the engineer. The pitch page fakes this in memory; this note is about the real build.

## The problem

A volunteer posts one drop-off. It used money from N customers' orders. Since 2026-12-20 the rule is pro rata, so N is every customer with money in that pot (see "What pro rata changes" below). Each of those N customers must be told once, with their own wording ("50¢ from your December 3 order"), in their account and by email or text if they opted in. N is small here: a pot holds tens of contributors, maybe a few hundred in a good month. Drop-offs happen a few times a week.

## What the pitch page does today

Fan-out on read. `foldLedger` in `src/features/giving-pots/ledger.ts` replays every event on each render and works out balances, allocations and notices from scratch. Nothing is stored per customer. That is right for a demo with 158 orders in memory, and it is what lets Play reset the world instantly. It is not the design for production, for the reasons below.

## The three choices

| Choice                   | How it works                                                                                             | Good when                                                                         | Cost                                                                                                                                                         |
| ------------------------ | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Fan-out on read          | Store only the drop-off and its allocations. Work out a customer's notices when they open their account. | One writer has a huge audience and most of it never looks (the "celebrity" case). | Nothing to send from: email and text need one row per person anyway. No unread state. A later change to the rules or a refund silently changes old messages. |
| Fan-out on write         | When the drop-off is posted, write one notice row per contributing customer.                             | Audiences are small and every recipient should get a stable record.               | N inserts per post. Trivial at our N.                                                                                                                        |
| Live push to the browser | Polling, server-sent events or a WebSocket so an open tab updates by itself.                             | Chat, live dashboards, anything where seconds matter.                             | A held connection or a request loop per open tab, for a message that can arrive hours late without anyone minding.                                           |

## Recommendation

Fan-out on write, with an outbox for email and text, and no live push.

1. **One transaction when a volunteer posts.** Lock the pot row (`SELECT ... FOR UPDATE`), take the same share from every contribution with money left (pro rata, see below), and insert the drop-off, its allocation rows and one notice row per customer. Commit. The lock is what stops two volunteers posting at the same moment from spending the same 50¢ twice.
2. **Delivery rows are the outbox.** In the same transaction, insert one delivery row per notice per channel the customer opted into, status `queued`, with a unique index on (drop-off, customer, channel). Because the rows commit with the drop-off, there is no window where the post exists and the messages were forgotten, and no window where messages go out for a post that rolled back.
3. **A sender works through the queue.** It claims a few queued rows, sends, and marks each `sent` or `failed`. Delivery is at least once; the unique index makes a retry a no-op, so a customer is never told twice.
4. **The account page just reads notice rows.** A normal query when the page loads. If we ever want the bell to update in an open tab, refetch when the tab regains focus. That covers it without a socket.

This site already has steps 2 and 3. Bakery updates use `bakery_update_deliveries` with a unique index on (update, customer, channel), claim rows with `FOR UPDATE SKIP LOCKED` in `claimQueuedDeliveries` (`src/features/bakery-updates/store.ts`), send in batches of 10 inside a 20-second budget, and the admin page calls `continueBakeryUpdate` in a loop until the queue is empty. I read those functions today. Pot notices should reuse that code path with a different audience (the contributors, not everyone who opted in) rather than grow a second sender.

## What pro rata changes

Orien chose pro rata over oldest-first on 2026-12-20. `takeProRata` in `ledger.ts` is the rule: each contribution gives `floor(wanted × its balance ÷ pot balance)` cents, and the cents still owed go one each to the contributions rounded down the most, the oldest first on a tie. Tests cover it, including a loop that checks no order ever gives more than it has.

- **Every post reaches everyone in the pot.** Oldest-first told only the customers at the front. Pro rata touches every contribution with a balance, so allocation rows, notice rows and delivery rows per post all equal the number of contributions in the pot. At tens to a few hundred that is still one small transaction. It does mean a customer who orders weekly hears about every post to their pots, so a digest ("3 things your orders helped this week") is worth deciding before launch.
- **Nobody is ever used up by a partial post.** A post of half the pot leaves every order half its balance. After a few partial posts an old order holds a cent or two, and its owner gets a message saying "1¢ from your October order". Two ways out: make "all of it" the default on the volunteer form, which is what the pitch page does, or sweep any balance under a floor (say 5¢) into the post that would otherwise leave it.
- **Notices should quote the total, not the crumbs.** `describeNotice` already says "61¢ from 2 of your orders" when several orders gave. Keep that; a list of five 3¢ lines is noise.
- **The lock matters more.** The share each order gives depends on the whole pot's balance, so two posts racing would both compute shares from the same stale total. The `FOR UPDATE` lock on the pot row in step 1 covers it. Lock the pot, not the contributions.
- **Cookies are not pro rata.** A paid-for cookie cannot be split, so they are handed out whole, longest wait first (`takeWholeOldestFirst`).
- **Levels need one more number.** A pot's level comes from everything it was ever given (`lifetimeCents`, `levels.ts`). In the real build keep it as a running total on the pot row, raised inside the transaction that records a paid order and lowered by a refund that arrives before the money is used.

## Why not fan-out on read here

- **The notice is a receipt.** "Your December 3 order paid for this" must not change after it is sent. Derived views change whenever the data or the rules do.
- **Email and text need rows anyway.** Retries, opt-outs checked at send time and "did this person get it" all need one row per person per channel.
- **Unread and dismissed** are per-customer facts with nowhere to live in a derived view.
- **The celebrity problem does not apply.** That is the case where fan-out on write gets expensive: one post, millions of followers. Our worst case is hundreds.

## Edge cases to decide before building

- **Refund after the money was used.** Do not rewrite history. Record a refund event; the bakery absorbs the shortfall, and the customer keeps the notice they already got. A refund before use simply removes the contribution (the ledger already does this, covered in `tests/int/giving-pots-ledger.int.spec.ts`).
- **A send that dies halfway.** A row can be left in `sending` when a request is killed after the provider accepted the message but before the row was updated. Bakery updates mark those rows failed rather than resend (`failInterruptedDeliveries`), choosing "maybe missed" over "maybe sent twice". Keep that choice for pots: the notice is still in the account either way.
- **Guests.** An order with no account has no inbox. The notice row can still hang off the order's email for a later "make an account to see your giving" link; that is a product decision, not built.
- **A customer deleted mid-send.** Already handled in the bakery-updates sender as of commit `0f27961`: that person is skipped and the rest still go out.
- **Volunteer mistakes.** A drop-off posted to the wrong pot needs a "take it back" that reverses allocations and marks notices withdrawn. Simplest first version: only an admin can do it, and withdrawn notices get a short correction message.

## Tables (sketch, not migrated)

| Table                   | One row per               | Key columns                                                            |
| ----------------------- | ------------------------- | ---------------------------------------------------------------------- |
| `pots`                  | cause                     | name, team                                                             |
| `pot_contributions`     | order and pot             | order, customer, pot, cents, gifts, cents_left, gifts_left, paid_at    |
| `pot_drop_offs`         | post                      | pot, headline, cents_used, gifts_given, posted_by, photos              |
| `pot_allocations`       | drop-off and contribution | drop_off, contribution, cents, gifts                                   |
| `pot_notices`           | drop-off and customer     | drop_off, customer, read_at, unique (drop_off, customer)               |
| `pot_notice_deliveries` | notice and channel        | notice, channel, status, provider_message_id, unique (notice, channel) |

`cents_left` on the contribution is a running balance kept for speed. The allocation rows are the truth, and a test should check the two always agree.

## If volume ever grows

The admin-page loop stops being enough when a send must finish with nobody watching. At that point move the sender behind a queue with at-least-once delivery; the delivery rows and unique index stay exactly as they are, because they are what makes at-least-once safe. Vercel now has Queues and Workflows for this; I have not tried either on this project.

## Sources

The O'Reilly search returned these titles but not their text, so the chapter pointers below are from memory and were not re-read today.

- _Designing Data-Intensive Applications_, 2nd edition (Kleppmann and Riccomini): the home-timeline case study is the standard treatment of fan-out on write versus read and the celebrity problem. In the first edition it is in chapter 1, "Describing Load".
- _Microservices Patterns_ (Richardson), chapter 3: the transactional outbox, the polling publisher, and the idempotent consumer.
- _Building Resilient Distributed Systems_ (Newman) and _Patterns of Distributed Systems_ (Joshi): at-least-once delivery and idempotent receivers.
- _System Design on AWS_ (Kumar and Singh): notification and feed designs at larger scale than ours.
- _Patterns of Enterprise Application Architecture_ (Fowler), the Money pattern in the Base Patterns chapter: split an amount by ratio in whole cents so that nothing is lost. The catalog search on 2026-12-20 confirmed the book but not its text, so this is from memory. Fowler hands the spare cents to the first accounts in order; ours go to the shares rounded down the most, which keeps each share within a cent of exact.
