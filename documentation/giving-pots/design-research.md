# Giving pots: design research record

Started 2026-12-20 for the Carleton Impact Challenge pitch. This file records which real apps were looked at on Mobbin, which were chosen, which were passed over and why, and what Orien did not like. Add to it; do not rewrite older entries.

The saved screen images are on Orien's Mac only, in `temp-sandbox-stuff/giving-pots/mobbin/` (git-ignored, because the repo is public and the screenshots belong to Mobbin and the apps). Every screen below also has its Mobbin link.

## The idea in one paragraph

Part of every order goes into a pot for a cause the customer picks. A customer can also send a cookie to a pot. Each pot has a volunteer team. When the team uses the pot, they post what they did, and every customer whose order paid for it is told which of their orders helped. The customer's account page shows all of it.

## Searches used on Mobbin

These are the exact prompts, so they can be run again or changed.

| #   | Platform | Prompt                                                                                 |
| --- | -------- | -------------------------------------------------------------------------------------- |
| 1   | iOS      | profile screen showing the impact of your purchases, like meals saved or trees planted |
| 2   | iOS      | choose which cause or charity your purchase supports                                   |
| 3   | iOS      | update from a fundraiser or cause you supported, showing what the money did            |
| 4   | iOS      | donation app screen showing where each of your donations went and who it helped        |
| 5   | iOS      | order confirmation screen showing a donation was made with your purchase               |
| 6   | Web      | impact page showing where donations went, with stories and totals per cause            |
| 7   | iOS      | Monzo pots list with pot images and balances                                           |
| 8   | iOS      | fundraiser update post with photos sent to supporters                                  |
| 9   | iOS      | giving history on a profile with a timeline of donations and photos                    |
| 10  | iOS      | komoot profile timeline of posts with photos                                           |

Searches 7 to 10 were run on 2026-12-20 for the second design, after Orien turned the first one down.

## Chosen

House rule (`documentation/agents/design.md`): one main reference, and at most two borrowed details.

### Main reference: GoFundMe

GoFundMe is the closest shipped product to the idea: an organizer posts an update, and it goes to the people who gave.

- [GoFundMe, Updates](https://mobbin.com/screens/984405b8-8a31-4a05-83ad-36949fca739d) (`chosen-2-gofundme-updates-to-donors.png`). The screen says updates are posted on the page and emailed to donors. Taken: the volunteer's "post what we did" screen is one short form, and posting is what tells people. Nothing else to press.
- [GoFundMe, Your total impact](https://mobbin.com/screens/23326ee9-c384-4ad8-833b-7efca43cb7e3) (`chosen-1-gofundme-your-impact-web.png`). Taken: the account page opens with one plain sentence about what you have been part of, then a list you can read down. No charts.

### Borrowed detail 1: Chipotle, the donation line on the receipt

- [Chipotle, Delivery confirmed](https://mobbin.com/screens/fec90478-71a1-4085-93b3-9a838723cf2c) (`chosen-3-chipotle-donation-on-receipt.png`). The receipt has a "Charitable Donation $0.70" line and names who gets it. Taken: every order ticket has a line saying how much went to which pot. Ours goes one step further and later says what that money did.

### Borrowed detail 2: Alan, the cause card

- [Alan, Charities](https://mobbin.com/screens/b6e11dd8-dec1-4f4b-9de0-6aad1da750da) (`chosen-4-alan-cause-cards.png`). Each cause shows how much is in it and how many people gave. Taken: each pot shows what is waiting in it and how many customers that came from.

## Looked at, not chosen

| Screen                                                                                                                                  | Why not                                                                                                                                                                         |
| --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Walmart, Giving & impact](https://mobbin.com/screens/89cffaea-bec8-42a4-b446-0699e2501a16) (`other-walmart-giving-and-impact.png`)     | Good home for the setting inside Account, and still the model for where "choose your pot" lives later. As a page it is totals and toggles, with no story of what the money did. |
| [Chipotle, Your 2025 impact](https://mobbin.com/screens/1200d522-7ed3-4944-8316-f60bd5537578) (`other-chipotle-your-impact.png`)        | Numbers are estimates worked out from a formula (grams of carbon). Ours are real events, so a list of estimates would undersell it.                                             |
| [Target, Community support votes](https://mobbin.com/screens/bc84d5bd-e4f0-411d-8d9b-1a7964695133) (`other-target-community-votes.png`) | Purchases earn votes, and votes steer the giving. Interesting for later (it matches the Blessing Boxes vote), but it adds a points system.                                      |
| [Lemonade, Giveback](https://mobbin.com/screens/0e74e006-abc1-48ad-a6c3-4873b87b6824) (`other-lemonade-giveback.png`)                   | Lovely tone, one cause per person, one yearly total. No trail from one purchase to one result.                                                                                  |
| [Thrive Market, Send groceries](https://mobbin.com/screens/cbe15103-d14b-4ba3-9206-c6583407f897) (`other-thrive-send-groceries.png`)    | A donation box at checkout. It is the customer adding their own money, which we are leaving out for now (charity rules). Useful later for "send a cookie".                      |
| [Revolut, Your contribution](https://mobbin.com/screens/6a7c27f5-1f33-4c5b-8262-22a62c0c83c9) (`other-revolut-your-contribution.png`)   | "Everyone's total" next to "your total". Makes one person's part look tiny.                                                                                                     |
| [Zomato, Feeding India impact](https://mobbin.com/screens/0120fc5e-fe6f-4a7c-bfb9-c0ea08895b81) (`other-zomato-impact-stories.png`)     | Photo stories of the charity's work in general, not of what your order did. Needs photos of people, which we should not post without consent.                                   |
| [eBay, Order details](https://mobbin.com/screens/b9e5737d-cf55-4fdf-8ff1-8f64ac8565a5) (`other-ebay-order-donated-to.png`)              | Same idea as the Chipotle receipt line, less clear.                                                                                                                             |
| Lyft round up, Grubhub donate the change, Noom seeds, Vinted, Venmo, Linktree                                                           | Round-ups and pickers for big national charities. We give from the bakery's share, to local teams.                                                                              |

## Second design, 2026-12-20

Orien turned the first design down (see "What Orien did not like"). The main reference stayed the same. The two borrowed details changed.

### Main reference: still GoFundMe

- [GoFundMe, Post an update](https://mobbin.com/screens/fc88c1dd-cab4-401f-b902-abc6b37ff58b) (`14-gofundme-post-an-update.webp`). The form is a title, a message and "Add photos (up to 3)". Taken: the volunteer's form has what the team did, up to three photos, and how much of the pot it used. The photos are drawn as dashed frames that say "A photo goes here", so nobody mistakes sample data for a real photo.

### Borrowed detail 1, replacing the Chipotle receipt line: Monzo pots

- [Monzo, Pots](https://mobbin.com/screens/1c5140e8-e928-48ef-985e-a632f5f27587) (`13-monzo-pots-home.webp`). Each pot is a tile with its own picture and its balance. Taken: each cause is a drawn pot with its own icing color, its balance under it, and the number of people it came from. The receipt line from the first design is still said in words after an order ("50¢ of Maya's $5.00 went into the Homelessness pot").

### Borrowed detail 2, replacing the Alan cause card: komoot's profile

- [komoot, profile with About and Timeline](https://mobbin.com/screens/e2ad00f4-4156-4022-a048-ea199e2f4780) (`15-komoot-profile-with-timeline.jpg`) and [komoot, a timeline post](https://mobbin.com/screens/ef32013a-e717-4289-b94a-ba70d8e3a4d7) (`16-komoot-timeline-post.jpg`). The profile is a name, a few number tiles, then a timeline of posts led by their photo. Taken: "My giving" is the person, one sentence, two number tiles ("Put to use", "Still in a pot"), then a feed of drop-offs, each with its photos first and tags saying which of this person's orders paid for it. The first search also turned up [this komoot profile timeline](https://mobbin.com/screens/37366a47-6c91-46f0-9f95-a3a256adfb9d); its image was not saved.

### Looked at in the second round, not chosen

| Screen                                                                                  | Why not                                                                                                 |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| [Paired, timeline](https://mobbin.com/screens/8abe330a-7b4a-4ed6-9034-16075b291420)     | A dated line down the left with small entries. Too close to the plain list Orien called scattered text. |
| [PayPal, pool](https://mobbin.com/screens/328f3e01-26f1-4efe-a5b7-be456aab3276)         | A money pool with a progress ring toward a goal. Our pots have no goal, so a ring would be made up.     |
| Buddy, gift screen (saved by mistake under the komoot name, then deleted; no link kept) | Sending a gift to one named friend. Ours go to a cause, not a person.                                   |

### What the second design is

| Piece                                                              | File                                                 |
| ------------------------------------------------------------------ | ---------------------------------------------------- |
| The rules, now with gifts of any kind and photos on a drop-off     | `src/features/giving-pots/ledger.ts`                 |
| Words used in messages and on the giving page                      | `src/features/giving-pots/describe.ts`               |
| Made-up world, now with three followed customers (Maya, Dev, Rosa) | `src/features/giving-pots/sampleWorld.ts`            |
| The story's state and every step in it, as one pure reducer        | `src/app/(app)/pitch/pitchState.ts`                  |
| The four slides                                                    | `src/app/(app)/pitch/scenes.tsx`                     |
| The bar, Play and the flying coins                                 | `src/app/(app)/pitch/PitchStage.client.tsx`          |
| The drawn pot                                                      | `src/app/(app)/pitch/PotArt.tsx`                     |
| Avatars, photo frames and pot tiles                                | `src/app/(app)/pitch/parts.tsx`                      |
| The "Change scenery" button                                        | `src/app/(app)/pitch/PitchScenery.client.tsx`        |
| How one drop-off should reach many customers in the real build     | `documentation/giving-pots/notification-delivery.md` |

Choices in the second design that did not come from Mobbin:

- Four slides, one idea each: Order, Drop-off, Message, My giving. Only one is on screen at a time.
- "Play the story" runs the whole thing by itself in about 22 seconds. It presses the same buttons a person would, so the hand-driven and the played story cannot drift apart.
- Three accounts order, and the Message slide shows three phones side by side, so one post is seen reaching several people, each with their own wording.
- On the Drop-off slide the contributors stand in a line, longest wait first. Moving the amount slider lights up who would be told. That is the oldest-money-first rule made visible.
- A pot can pay for anything, not only cookies: socks, hot meals, rides to the clinic. A customer can also send a gift, which is handed out whole.
- The page is one neutral color with a faint tint from the scenery, the same mix as the site menu. No handwriting font. Nothing is tilted.

## Third design, 2026-12-20

No new Mobbin searches. This round came from Orien reading the second design and from one rule he gave: "My principle is stuff should be understandable in ONE look not a follow up. So anything I need to asknfollowips is not good." Every label on the page was re-read against that rule.

What changed, and what it replaced in the second design:

- **Pro rata, not oldest first.** A post now takes the same share from every order that has money in the pot. Whole cents only: each order gives its share rounded down, and the cents still owed go one each to the orders rounded down the most, the oldest first on a tie. A paid-for cookie cannot be split, so cookies are still handed out whole, longest wait first. This replaces "the contributors stand in a line, longest wait first".
- **The volunteer slide shows everyone chipping in.** Each customer has a ring around their picture that fills by the share of theirs the post uses. Move the amount slider and every ring fills to the same mark. A sentence under them says it in words: "$8.00 is about 50% of the pot, so each customer gives about 50% of what they have in it."
- **One painting per cause.** Homelessness has a home with lit windows, Hunger a hot bowl, Veterans a service medal, Cancer support an awareness ribbon. Every pot has two handles so it reads as a pot of gold, not a planter.
- **Pots level up.** A pot's level comes from everything it has ever been given, not what is in it today, so using a pot never lowers its level. Goals: $25, $50, $100, $200. Level 1 is bare clay with the painting scratched in. Level 2 is glazed with icing. Level 3 has the painting filled in and sprinkles. Level 4 has a gold rim, handles and foot, and sparkles. Level 5 glows. When an order takes a pot over a goal, stars fly out and the new level is named. The story is set so the second order does this.
- **A level bar under each pot** says the level, how far to the next one ("68¢ to level 4") and the all-time total with how many customers gave it ("$99.32 all time, from 35 customers").
- **Words.** "1 gift" became "+ 1 cookie to give away". The bold amount is labelled "in the pot now". "from 11 people" went, replaced by the all-time line. "Still in a pot" became "Waiting to be used". The slide called "Drop-off" is now "Volunteer".
- **Phone.** The pots sit two by two. The slide controls stay at the top of the screen. When an order is placed or a post is sent with the pot off screen, the page scrolls to the pot first, so the coins and the level-up are seen.

| Piece                                              | File                                           |
| -------------------------------------------------- | ---------------------------------------------- |
| The pro rata rule and a pot's all-time total       | `src/features/giving-pots/ledger.ts`           |
| Levels and their goals                             | `src/features/giving-pots/levels.ts`           |
| The four paintings and the look of each level      | `src/app/(app)/pitch/PotArt.tsx`               |
| The pot tile, its level bar and the level-up       | `src/app/(app)/pitch/parts.tsx`                |
| Who helps pay for a post that is still a draft     | `previewDropOff` in `pitchState.ts`            |
| Scrolling a phone to the pot before anything moves | `bringIntoView` in `pitch/flyTokens.ts`        |
| Pictures of this design, phone and projector size  | `temp-sandbox-stuff/giving-pots/third-design/` |

Open questions from this round:

- "Pot is a plant pot?" was read as the word "pot" in "Still in a pot" being unclear, so the label was reworded and handles were added to the drawing. If Orien meant the drawing looks like a planter, the drawing needs another pass.
- The level goals ($25, $50, $100, $200) are placeholders sized for the made-up data. Real goals should come from real order volume.
- With pro rata, two customers with the same 50¢ in a pot can give 25¢ and 24¢ to the same post, because cents cannot be split. The page says "about 50%". Nobody has asked about it yet.

## Fourth design, 2026-12-20: pots drawn after museum pieces

Orien on the third design's pots: "The design of the pots still I'm not satisfied", then "I don't want "level 4l attached to the pot" and "do research on pots of museums that are beautiful".

### Why the third design's pots fell short (my reading, Orien did not say)

- All four causes had the same pot. Only the icing color and a small stamp in the middle changed.
- They were drawn in a different hand from the rest of the site. The scenery creatures (`public/spawnables`) are flat color with one soft shade and no outline. The old pots had thin outlines and colors mixed down from the page's own, so they looked washed out next to a gingerbread.
- A level 2 pot and a level 4 pot were hard to tell apart.

### Museum research

Searched 2026-12-20 for pots that museums are known for. For each one chosen I read the museum's own catalogue record (title, date, material, size). I did not look at the photographs, so the drawings follow what these wares are known to look like, not those exact objects. All six Met records in the table are marked public domain.

| Cause          | Pot                     | Museum piece it is drawn after                                                                                                                                                                                                                                    | Why it fits                                                                                                                                                                                                               |
| -------------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Homelessness   | Blue-and-white jar      | [Jar with dragon](https://www.metmuseum.org/art/collection/search/39666), China, early 15th century, porcelain painted in cobalt blue (The Met, 37.191.1)                                                                                                         | These jars are painted with landscapes and houses, so a home with its lights on belongs on one                                                                                                                            |
| Hunger         | Painted two-handled jar | [Two-handled storage jug with crowned eagles](https://www.metmuseum.org/art/collection/search/204512), Italy, about 1460 to 1480, maiolica (The Met, 65.6.2), and a [two-handled pharmacy jar](https://www.metmuseum.org/art/collection/search/199733) (46.85.26) | Maiolica jars stored food and medicine, and their yellows and oranges are warm                                                                                                                                            |
| Veterans       | Prize amphora           | [Terracotta Panathenaic prize amphora](https://www.metmuseum.org/art/collection/search/248902), Athens, about 530 BCE (The Met, 14.130.12)                                                                                                                        | These were given as prizes, filled with olive oil, so the pot itself is an honor. A star in a laurel wreath, not a battle scene                                                                                           |
| Cancer support | Rose vase               | [Potpourri vase](https://www.metmuseum.org/art/collection/search/202192), Sèvres, 1757 (The Met, 58.75.88a-c), and a [vase with elephant heads](https://www.metmuseum.org/art/collection/search/232706), about 1758                                               | The pink Sèvres ground is the cause's own color, and Sèvres painters used ribbons and flowers in a white oval. The [Huntington's vases](https://www.huntington.org/sevres-lidded-vases) have pink ribbons holding wreaths |

Looked at, not chosen:

- Korean moon jar ([Asian Art Museum](https://collections.asianart.org/collection/moon-jar)): plain white, and its beauty is that nothing is painted on it. There would be nothing to add at each level and no place for a cause.
- Kintsugi, pots mended with gold ([The Met's Japanese ceramics show](https://www.metmuseum.org/en/exhibitions/the-infinite-artistry-of-japanese-ceramics)): a strong picture of healing for the cancer pot, but it starts from "broken", which a family in treatment may not want said about them. My judgment, not Orien's.
- Goryeo celadon: beautiful, but its soft green on a pale page is hard to see at phone size.

### What the fourth design is

- **One kind of pot per cause**, each with its own shape and colors, so they are told apart before the name is read.
- **Drawn like the scenery creatures**: flat color, one soft shade on the right, a shine on the left, no outline. The colors are the creatures' own, taken from `public/spawnables`. A pale pot gets a slightly darker edge so it does not melt into a pale page.
- **Each level is a finer pot.** Level 1 is plain clay with the painting scratched in. Level 2 is glazed, with the painting drawn in line. Level 3 is painted. Level 4 is trimmed in gold. Level 5 stands on a museum stand under a light.
- **Nothing is written on the pot.** When a pot levels up, stars fly out and the level under the pot is marked in gold for a moment.
- **Money and gifts**: up to three coins show at the pot's mouth when it holds money, and a cookie sits beside it for each cookie it has to give away (two at most are drawn). The fifth design replaced this: each gift is drawn as what it is, and the money is seen inside the pot.
- **A sheet of every pot at every level** is at `/pitch/pots`, for reviewing the drawings.

| Piece                                      | File                                            |
| ------------------------------------------ | ----------------------------------------------- |
| The four pots and what each level adds     | `src/app/(app)/pitch/pots/MuseumPot.tsx`        |
| Their drawing rules and the sheet's layout | `src/app/(app)/pitch/pots/pots.css`             |
| The sheet of every pot at every level      | `src/app/(app)/pitch/pots/page.tsx`             |
| Pictures of this design                    | `temp-sandbox-stuff/giving-pots/fourth-design/` |

`PotArt.tsx` and its rules in `pitch.css` are gone. The third design's pictures are still in `temp-sandbox-stuff/giving-pots/third-design/`.

Not done: the museum photographs are not saved here. Each is public domain at The Met. Saving them needs Orien's go-ahead.

## Fifth design, 2026-12-20: a gift can be anything, and a pot can be looked into

Orien, after the fourth design: "Idk if cookies is the move cuz we might send many things. Cookies. Coffee. Etc bread. We have many products. I guess we can code out new icons for those? Also is there no animation for what's INSIDE the pot? Or something?"

How that was read (my reading, he did not spell it out): a gift should be shown and named as the thing it is, and the pot should show its money moving, not only a number changing under it.

### A gift has a kind

- **Each gift carries its kind**: `cookie`, `coffee` or `bread`. Anything else is counted as a "treat" and drawn as a small bakery bag, so a new product never breaks the page.
- **Each kind has its own picture and its own word.** A pot says "+ 1 cookie and 1 coffee to give away", a message says "The coffee you gave on December 20 was handed out", and more than one is "2 loaves of bread", not "2 loaf of breads".
- **The pictures stand beside the pot**, up to three, in the order they were given. A gift flies from the order card to its place beside the pot as a small copy of its own picture. (The sixth design moved them inside the pot: Orien read them as scattered.)
- **The order form offers four things**: two cookies with their real photos, then coffee and bread as drawings.
- **Coffee and bread are made up.** Neither is on the menu today, and their prices ($4.00 and $7.00) are placeholders. They are there to show that a gift need not be a cookie.
- **The volunteer does not pick which gifts go out.** The longest-waiting ones do, and the form names them: "1 cookie and 1 coffee handed out".

To add a kind: add its words to `giftKinds.ts`, draw it in `pots/GiftArt.tsx` (around 0,0, about 18 wide, flat color, no outline), and give its foot height in `feet` there.

### Looking inside a pot

Replaced by the sixth design. Orien did not want the coins to cover the pot's painting.

- **Money is inside, gifts are beside.** The pot's side turns see-through and the coins show as a pile, as high as the pot is full ($30 fills it; that figure is a placeholder sized for the made-up data).
- **When an order's money lands**, the pot opens by itself, three coins fall from the mouth onto the pile, the pile rises, and the pot closes again after about three seconds.
- **When a volunteer posts**, the pot opens and the pile sinks by what was used, while a coin flies to each customer who helped pay.
- **Any time**: pressing a pot opens it until it is pressed again, and a mouse over a pot opens it while it is there. The pot is a real button, so a keyboard can do it too.
- With reduced motion on, the pot still opens and shows the right pile, without the falling or the sliding.

Also changed: the order card is set a little tighter on a projector and "Skip to the volunteer" is a text link, so the card fits 1280x720 in every state. Pots side by side now share their rows, so a gifts line that runs to two lines does not push one pot's level bar out of line.

| Piece                                               | File                                           |
| --------------------------------------------------- | ---------------------------------------------- |
| The kinds of gift and their words                   | `src/features/giving-pots/giftKinds.ts`        |
| Counting gifts by kind, and which go out next       | `src/features/giving-pots/ledger.ts`           |
| The wording ("2 cookies and 1 coffee")              | `src/features/giving-pots/describe.ts`         |
| The pictures of a cookie, a coffee, a loaf, a bag   | `src/app/(app)/pitch/pots/GiftArt.tsx`         |
| The inside of a pot: the pile and the falling coins | `src/app/(app)/pitch/pots/MuseumPot.tsx`       |
| When a pot opens, and for how long                  | `PotTile` in `src/app/(app)/pitch/parts.tsx`   |
| The colors every drawing shares                     | `src/app/(app)/pitch/pots/palette.ts`          |
| Pictures of this design                             | `temp-sandbox-stuff/giving-pots/fifth-design/` |

Checked: 1280x720 in every state of the order card, 390x664 and 360x640 with no sideways scrolling, Play from start to end, and the whole test suite. The motion was checked as frozen stills, because the browser tab used for checking draws about two frames a second. Not checked: a real phone, a projector, sceneries other than Snow Day, reduced motion.

## Sixth design, 2026-12-20: a pot stays solid, and splits open when it is pressed

Orien, looking at a still picture of the Volunteer slide on his phone: "Balls? And what are these circles with initials? What view is this for. Since I couldn't understand it instantly change it. \"Everyone helps pay\" such an AI pithy statement. Delete or rephrase entire thing. Why are cookies and bread scattered. We can't design something where when wet click a pot. The pot \"splits open\" and displays what's in there with animations? Like the coins/dollars/items."

Then, while it was being built: "The artwork on the pot is still important so I don't want the coins visible be the default. Maybe when they click we can open a modal that acts like a small pop or overlay with animations. But otherwise the pots are nice".

He reviews still pictures on his phone, not the live page. So every picture sent to him has to explain itself with nothing moving.

### What changed

- **A pot is always drawn whole and solid.** Its painting is never covered. The see-through side and the coin pile of the fifth design are gone. A few coins at its mouth are still the sign that it holds money.
- **Nothing stands beside a pot.** A gift now flies into the pot's mouth like the coins do. The line under the pot still says what is waiting: "+ 1 cookie and 1 coffee to give away".
- **Pressing a pot opens a small pop-up** titled "Inside the Homelessness pot". The pot rocks once, splits down the middle, and its two halves swing apart. What it holds turns up between them, one thing after another: the money as a few notes and stacked coins, then each kind of gift as itself. Each thing has its number and its noun right under it: "$16.16 waiting to be used", "1 cookie to give away".
- **On a phone the things are one to a line** between the halves (picture, then number and noun), because three side by side wrapped into uneven rows and looked scattered again.
- **The money picture is not a count.** More money shows more coins and notes (a coin for about every $2.50, a note at $5 and at $15), and the label says the exact amount.
- **(Replaced in the seventh design, below.) When a volunteer posts, the same pop-up opens by itself.** It shows the pot full, then what the post used lifts out and is gone, and what is left stays ("$8.16 waiting to be used", or "Empty until the next order"). Then it closes and the Message slide comes.
- **The circles with initials are gone from the Volunteer slide.** In their place: the pot, one statement ("12 customers will get a message."), and one plain sentence about the money ("This post uses $8.00, about 50% of the pot. Each customer gives about 50% of what they have in it.").
- **"Everyone helps pay" is deleted**, from the slide's title and from the line under it. The title now says whose screen it is: "The volunteer's page. A volunteer posts what a pot paid for."
- **No coins fly from the pot to people.** They were read as balls, and money does not go to customers anyway: a message does.
- **A flying coin now looks like a coin**: a rim, a raised ring and a dollar sign.
- A circle with initials is kept only where the person's name is written right beside it (who is ordering, the volunteer's name, the phones).

| Piece                                                    | File                                                 |
| -------------------------------------------------------- | ---------------------------------------------------- |
| The pop-up, and what stays for a moment after it is used | `src/app/(app)/pitch/PotInside.tsx`                  |
| A pot drawn as one half (`half="left"` or `"right"`)     | `src/app/(app)/pitch/pots/MuseumPot.tsx`             |
| The money and gift pictures between the halves           | `src/app/(app)/pitch/pots/InsideArt.tsx`             |
| The split, and the timing of what turns up               | "A pot opened to show what is inside" in `pitch.css` |
| Opening on a press (a post no longer opens it)           | `openByHand` in `PitchStage.client.tsx`              |
| Pictures of this design                                  | `temp-sandbox-stuff/giving-pots/sixth-design/`       |

Checked: 1280x720 (Order, Volunteer, the pop-up, a full post and a half post), 390x664 and 360x640 with no sideways scrolling, Play from start to end, and the whole test suite. The motion was checked as frozen stills. Not checked: a real phone, a projector, sceneries other than Snow Day, reduced motion.

## Seventh design, 2026-12-21: a post pours from the pot, six causes, and a ring that guides the eye

Orien, in five messages while it was being built:

1. "I don't like how the volunteer one had an open pot animationw hen we used the money. that is weak. Why is it a modal like the open pot. it should just animate the big pot to it's left."
2. "Have more than just homelessness hunger veterans cancer support, also have foster care, nursing homes, And play the story should have slower animation With clear highlights+circles to guide the users eyes, this willbe presented t profesors and stakeholders"
3. With a picture of the order card, where "Homelessnes" was cut off in a row of four chips: "text jutting out here"
4. After I made the big pot split open where it stands: "Teh animation of splitting th pot is not good. it's not clera what youa re dpoing. it's not clae rhow much money yuo're tkaing out, etc."
5. After I marked "Empty" in gold: "Merely hihglighting 'empty' doens't work iw ant you to unfmanetally change the animation for the volunteer. it needs to be very clear to the stakeholders."

Then, playing it himself on the Message slide after a Foster care post, where all three phones said "No message this time": "i'm palying the stuf fand no notifications showed, hope thissin't a bug".

### My readings (Orien did not say these)

- Splitting a pot answers "what is in it". A post asks a different question: "what did this take, and what is left". So a post needed its own picture, not the split again in a new place.
- The amount taken has to be a thing on the screen with a name and a number, not a change the viewer has to work out by remembering the old number.
- Three empty phones were not a fault in the rules (the three followed customers had nothing in the Foster care pot), but an empty phone reads as a fault. The slide should show phones that got the message.

### What changed

- **A post pours from the pot.** (The plate and its name "This post" were removed in the eighth design, below. The pour stayed.) On the Volunteer slide, pressing Post makes the big pot lean over a plate that slides in beside it. What the post uses pours onto the plate: coins, then each gift as itself. The plate is named "This post" in gold.
- **Two numbers, each with its noun.** Under the pot: "$7.16 left in the pot", running down. Under the plate: "$8.00 taken out of the pot", running up, then "+ 1 cookie handed out". The gift lines change when the first thing reaches the plate, so a picture taken mid-pour agrees with itself.
- **One sentence for each beat.** Before: "10 customers will get a message." While it pours: "This post takes $8.00 and 1 cookie out of the pot." After: "Posted. 10 customers get a message." with "Each one is told how much of their own money it used." About 2.4 seconds later the Message slide opens. (Replaced in the eighth design, below: only Play moves on by itself.)
- **The split is only for looking inside.** Pressing a pot still opens the pop-up from the sixth design. A post never opens it. (Changed in the eighth design, below: on the Volunteer slide the pot opens where it stands, with no pop-up.)
- **Six causes.** Foster care and Nursing homes are new, each with a team, a volunteer, example posts and its own museum-style pot. On a projector the six pots stand in one row. On a phone they stand two by two.
- **Nursing homes posts do not feed residents.** Orien's sister said of the Blessing Boxes list "For first option just say staff idt we can give to residents", so its example posts are puzzle books and yarn for the activity room, and cookie boxes for the night-shift care staff.
- **Nursing homes is shown as a new pot**, at level 1 (plain clay), so the pitch shows where a pot starts.
- **Play is slower and guided.** It takes about 57 seconds, up from 22. A ring (dark line, gold glow) glides to the thing that matters next: the person ordering, the button about to be pressed, the pot that got the money, the receipt, the text being typed, the photos, the line that says how many customers are told, the plate, the pot, each phone, the stats, the newest story. A number that changes is marked in gold for a moment. On a phone the page scrolls so the ring is on screen.
- **Cause chips are three across** (two on a phone), with room, so no name is cut off.
- **The row of pots hangs from the top on a projector**, so it stays put when the order card turns into a shorter receipt.
- **The Message slide shows phones that got the message.** The followed customers come first, then others the post reached, three at most. Under the phones one line says who got none and why: "Maya, Dev and Rosa got no message, because they had nothing in the Foster care pot." "Open Edie's giving" works for anyone whose phone is shown, and that person joins the row of names on My giving.
- **The Message slide's title names gifts too**: "Everyone whose money or gift was used gets a message."

### The two new pots

Searched 2026-12-20. As before, I read the museum's own catalogue record (title, date, material) and did not look at the photographs, so the drawings follow what these wares are known to look like.

| Cause         | Pot                                        | Museum piece it is drawn after                                                                                                                                                                                                                           | Painted on it                                |
| ------------- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Foster care   | Jasper vase with white figures             | [Vase](https://www.metmuseum.org/art/collection/search/197019), Wedgwood jasperware, about 1785 to 1800 (The Met, 32.95.8), and a [vase with cover](https://www.metmuseum.org/art/collection/search/197023), about 1780 to 1800 (32.95.12a, b)           | A grown-up and a child, with a heart between |
| Nursing homes | Celadon plum bottle (maebyeong) with crane | [Maebyeong with cranes and clouds](https://www.metmuseum.org/art/collection/search/39590), Korea, late 13th century (The Met, 27.119.11), and [another](https://www.metmuseum.org/art/collection/search/42301), second half of the 12th century (11.8.1) | A crane among clouds                         |

- That Wedgwood's white figures often show mothers and children is from my memory, not from those records.
- In the fourth design I passed over Goryeo celadon as too pale for a phone. Here it is drawn in a stronger green than the real glaze, with a white crane. I saw the green levels 2 to 5 only on the sheet at 1280 wide. On a phone I saw this pot only at level 1, which is plain clay.

### Where it lives

| Piece                                                         | File                                                            |
| ------------------------------------------------------------- | --------------------------------------------------------------- |
| The pouring pot, the plate, the two running numbers           | `src/app/(app)/pitch/PotPour.tsx` (`Take`, `tipFor`, `pourFor`) |
| When a post tips, pours, lands and moves on                   | `post` in `PitchStage.client.tsx`                               |
| The ring                                                      | `src/app/(app)/pitch/PitchGuide.tsx`, and `look(...)` in Play   |
| The gold mark on a changed number                             | `useChanges` in `parts.tsx`, `pitchMark` in `pitch.css`         |
| Which phones the Message slide shows, and the line under them | `MessageScene` in `scenes.tsx`                                  |
| The two new pots                                              | `JasperVase` and `CeladonBottle` in `pots/MuseumPot.tsx`        |
| The two new causes, their teams and example posts             | `src/features/giving-pots/sampleWorld.ts`                       |
| Pictures of this design                                       | `temp-sandbox-stuff/giving-pots/seventh-design/`                |

Checked on 2026-12-21, in the built-in browser on Snow Day: at 1280x720 the Order slide with six pots, a full post, a post of $8.00 of $15.16, the pop-up, the Message slide after a Foster care post and after a Homelessness post, opening a non-followed customer's giving, the sheet of every pot at every level, and Play from start to end (57 seconds, the ring on every planned target, no new console errors). At 390x664: the Order slide, a post that hands out only a cookie, the Message slide, and Play from start to end with no sideways scrolling and the ring brought on screen each time. At 360x640: every slide, the pop-up, a Nursing homes post, and opening a giving page, with no sideways scrolling. The whole test suite passes (1,002 tests, one new for the six causes). The motion was checked as stills and by reading the page's state several times a second, not by watching it at full speed: the built-in browser draws about two frames a second.

Not checked: a real phone, a real projector, the sceneries other than Snow Day, reduced motion, a production build.

## Eighth design, 2026-12-21: no pop-up or plate on the Volunteer slide, tighter corners, a new My giving

Orien, with pictures of the Volunteer slide and the My giving slide: "I'm still unsatisfied I don't like how when i click it appears as modal even in vol,utneer screen. it's a big screen no need for modal. OK why is it auto transitioning to step 3 and why7 is there a plate saying this post and the cookies and stuff are off centered. TOo much border radius too. THe giving page can yet still be improved."

### My readings (Orien did not say these)

- The pop-up stays on the Order slide only. Six small pots stand in a row there and there is no room to open one in place, and Orien asked for a pop-up there in the sixth round. If he wants it gone there too, the pot would need a place to open.
- "Auto transitioning" is about a post made by hand. Play still moves from slide to slide by itself, because that is what Play is for.
- "Off centered" had two causes: the money was drawn with one note leaning left, in a box with blank space at its sides, and the pile sat on a plate that was wider than the things on it.
- He gave no detail on My giving. I took the earlier complaint ("a bunch of scattered text") as still standing and rebuilt it around three pictures: one bar, the customer's pots, and a timeline.

### What changed

- **On the Volunteer slide the pot opens where it stands.** Pressing the big pot splits it in place: the halves stand apart and the money and gifts are between them, each with its number and noun. "Close the pot" under it, or a press on it, puts it back. No pop-up, no dimmed page. With less in the pot the halves stand closer.
- **A post made by hand stays on the Volunteer slide.** The form turns into a short card: "Dana's post is up", what was written, "It used $8.00 and 1 cookie from the Homelessness pot.", then two buttons: "See the 10 messages" and "Post something else". Play still moves on to the Message slide by itself.
- **No plate, no "This post".** What a post takes out stands on the ground beside the pot, in a row centred over its label. The label is "Taken out" in gold ("Handed out" when the post uses gifts only), then "$8.00", "used by the shelter team", and "+ 1 cookie handed out". The sentence while it pours is "The shelter team takes $8.00 and 1 cookie out of the pot."
- **The money picture is centred.** One note sits straight over the coin stacks, and the picture is cropped to what is drawn.
- **Tighter corners.** The page has two corner sizes: `--pitch-radius-card` (cards, the step bar, the pop-up) and `--pitch-radius-control` (buttons, chips, inputs, photo frames, name tags, the people tabs). Both are worked out from the design system's small radius. No pill shapes are left except the slider and level tracks. People's initials stay in circles.
- **My giving, left card.** The total first ("$3.30 from Maya's orders went into 3 pots"), then one bar split into "put to use" (dark) and "waiting to be used" (gold) with both amounts under it. Then each gift on its own line with its picture and where it is: "1 loaf of bread, waiting in the Hunger pot" or "1 cookie, handed out by the shelter team". Then the pots the customer gave to, drawn as they stand today, each with "90¢ waiting" or "all of it used".
- **My giving, right side.** A timeline. First, in gold, what has not been used yet: "$2.30, 1 loaf of bread and 1 cookie waiting to be used. Rosa gets a message when a team uses any of it." Then each time the orders helped, newest first: the drawing of the pot that paid, the team and date, what the team did, and one line per order with a coin or the gift's picture ("50¢ from your Dec 9 order"). Photo frames stand to the right. Three show at first.
- **"Start the story over"** is a text link at the foot of the card, no longer a full button.

### Where it lives

| Piece                                                 | File                                                                         |
| ----------------------------------------------------- | ---------------------------------------------------------------------------- |
| The pot opened in place, and the card after a post    | `DropOffScene` in `scenes.tsx` (`PotSplit` from `PotInside.tsx`)             |
| A post staying on the slide unless Play made it       | `post(pace, thenMessages)` in `PitchStage.client.tsx`                        |
| What a post took out, standing beside the pot         | `src/app/(app)/pitch/PotPour.tsx`, `.pitchPourPile` in `pitch.css`           |
| The centred money picture                             | `MoneyPile` in `pots/InsideArt.tsx`                                          |
| The two corner sizes                                  | `--pitch-radius-card` and `--pitch-radius-control` at the top of `pitch.css` |
| My giving: the bar, gift lines, pots and the timeline | `GivingScene` in `scenes.tsx`, `.pitchGiven` to `.pitchPart` in `pitch.css`  |
| Pictures of this design                               | `temp-sandbox-stuff/giving-pots/eighth-design/`                              |

Checked on 2026-12-21, in the built-in browser on Snow Day: at 1280x720 the pot opening in place and closing, a full post and a post of $8.00 of $15.16 (both stay on the slide), "See the messages" and "Post something else", My giving for Maya and Rosa with no scrolling, and Play from start to end (about 56 seconds, the ring on every step). At 390x664 and 360x640: the pot opened in place, a post, the card after it, the Order slide's pop-up and My giving, with no sideways scrolling. The whole test suite passes (1,002 tests). The motion was checked as stills, not at full speed.

Not checked: a real phone, a real projector, the sceneries other than Snow Day, reduced motion, a production build.

## Ninth design, 2026-12-21: an order's coins are thrown into the pot

Orien, while the eighth round was being finished: "I also am still unsatsifed wityh the naimation of coins going to pot its to elemtnary."

Before this, three flat coins slid in a straight line from the order button to the pot and faded as they got there.

### My readings (Orien did not say these)

- "Elementary" is about the movement: every coin took the same straight road at the same speed, nothing turned, and the pot did not answer.
- He did not say where the coins should come from. I moved the start from the button to the amount in the sentence above it, because that amount is the money that goes into the pot.
- The pot itself stays as it was: solid, its painting uncovered, nothing left standing beside it.

### What changed

- **Coins leave the amount, not the button.** The sentence is "**50¢** of the $5.00 goes into the pot. The bakery pays it, not Maya." The 50¢ is bold, and it is marked in gold while its coins leave it.
- **One coin for each 10¢** (at least 3, at most 8), so 50¢ is five coins and a 70¢ share is seven.
- **Each coin is thrown, and no two take the same road.** It pops out, climbs, tops out above the pot and falls almost straight into the mouth. Each leaves a little to one side and tops out at its own height.
- **A coin turns over as it flies.** It goes thin and darker when it is edge on, wide and bright when it is face on, and is drawn a little larger at the top of its road.
- **It goes into the mouth.** A coin stops with its lower edge on the line of the mouth and sinks below that line, cut off there, so it is seen going in behind the rim. The pot dips a little under each coin.
- **The amount runs up** while the coins go in ($15.16 to $15.66), and is marked in gold as before.
- **"+50¢" comes up out of the mouth once the last coin is in**, stays about two seconds and fades. For a gift it is the pot's own words: "+1 cookie", "+1 coffee". Near the edge of a phone it moves in so that no word is cut off.
- **A gift leaves its own picture.** The cookie's photo or the drawn coffee flies from the tile it was picked on, not from the button.
- **On a phone the page shows the chosen pot first**, not the top of the pots: with six pots the third row is below the screen. The pot stops with room above it, so the coins are seen falling in.
- **Coins are placed on the page, not on the screen.** They were aimed at screen positions measured half a second after the page began to scroll; on a slow phone the page could still be moving and the coins would miss the pot. Now they land in the pot whatever the page does under them.
- **Play** waits for the "+50¢" before the ring moves on to the card. It now runs about 62 seconds.

### Where it lives

| Piece                                                     | File                                                |
| --------------------------------------------------------- | --------------------------------------------------- |
| The throw: roads, turning over, sinking in, the pot's dip | `dropIntoPot` in `src/app/(app)/pitch/flyTokens.ts` |
| How many coins a share is                                 | `coinsFor` in `flyTokens.ts`                        |
| The amount the coins leave from                           | `.pitchShare` in `scenes.tsx` and `pitch.css`       |
| The pot's mouth, where coins go in                        | `data-pot-mouth` in `pots/MuseumPot.tsx`            |
| The amount running up                                     | `useRunUp` in `parts.tsx`                           |
| Which pot the page scrolls to, and when the order lands   | `placeOrder` in `PitchStage.client.tsx`             |
| Pictures of this design                                   | `temp-sandbox-stuff/giving-pots/ninth-design/`      |

Checked on 2026-12-21, in the built-in browser on Snow Day: at 1280x720 Maya's order (5 coins from the 50¢ into the Homelessness pot, the amount running to $15.66, then "+50¢"), Dev's order in real time (level 4 reached), Rosa's coffee gift ("+1 coffee"), and Play from start to end (the ring on every step, ending on My giving). At 390x664: an order to the Homelessness pot and one to the Cancer support pot in the second row. At 360x640: a cookie gift to the Nursing homes pot in the third row ("+1 cookie" inside the screen). No sideways scrolling at any size and no errors in the browser's console. All 1,002 tests pass. The motion was checked as frozen frames at set times, not at full speed, because the built-in browser draws about two frames a second.

Not checked: a real phone, a real projector, the sceneries other than Snow Day, reduced motion (the throw is skipped and the numbers change at once; read in the code, not run), a production build.

## Tenth design, 2026-12-21: one order, several causes

Orien, with a picture of Rosa's order card: "Why are theyunable to choose multiple causes and have coin animationg. to multiple?"

Before this, the order card let a person pick one cause. The rules underneath could already split an order between pots (the sample orders use it); only the card was limited, by my choice in the first design, to keep it simple.

### My readings (Orien did not say these)

- He wants a person to pick more than one cause, and to see the coins go into each pot they picked.
- The share is split evenly, as the rules already do. When it does not divide, the extra cent goes to the causes listed first (50¢ for three causes is 17¢, 17¢ and 16¢).
- A gift is one thing, so it still goes to one pot. A coffee cannot be split. This is my choice; he did not say.

### What changed

- **"Which causes" with "Pick one or more" beside it.** The chips can be switched on and off. The last chosen cause cannot be taken off, because every order goes somewhere.
- **Each chosen cause shows its part**, in gold under its name: "+25¢". For a gift it shows "+1 coffee". Every chip has room for that second line, so choosing one does not move the rest.
- **The sentence says it is split**: "50¢ of the $5.00 is split between the 2 pots. The bakery pays it, not Dev." With one cause it reads as before.
- **For "Someone in need" it reads "Which cause" and "A gift goes to one pot"**, and the chips choose one. Switching to a gift keeps the first chosen cause.
- **The coins take turns between the pots**: one to the first, one to the next, and round again, so every pot is seen to fill at the same time. A pot gets at least 2 coins when the share is split (at least 3 when it is not). Each pot dips under its own coins and gets its own "+25¢" when its last coin is in.
- **The card names every pot**: "50¢ of Dev's $5.00 went into 2 pots: 25¢ to Homelessness and 25¢ to Hunger." and "A message comes when either team uses its part."
- **On a phone** the page shows all the chosen pots before the coins fly. Pots one row apart fit, with the top one just under the controls. Pots three rows apart cannot both fit, so the lowest is shown: it is nearest the order, every coin is seen rising, and those for the higher pot fly on up out of sight.
- **Coins pass behind the slide controls** at the top of a phone, not over them.
- **The space after the amount** in the sentence ("50¢ of the $5.00") is back to a normal space. It was wider, which shows in Orien's picture.
- **Play**: Dev now adds Hunger before ordering. The ring goes to the Hunger chip, then both chosen chips with their parts, then the sentence, then the button, then both pots. Dev's 25¢ still takes the Homelessness pot past $100, so it still levels up on Dev's order. Play runs about 68 seconds.

### Where it lives

| Piece                                                     | File                                                              |
| --------------------------------------------------------- | ----------------------------------------------------------------- |
| An order's causes (`potIds`), and a gift keeping one      | `OrderDraft` and the `draft` case in `pitchState.ts`              |
| Pressing a cause on or off                                | `toggledPots` in `pitchState.ts`                                  |
| The chips with each part under its name                   | `CauseChoice` in `scenes.tsx`, `.pitchChoiceGets` in `pitch.css`  |
| The throw to several pots, coins taking turns             | `dropIntoPots` in `flyTokens.ts` (was `dropIntoPot`)              |
| How many coins each pot gets                              | `coinsFor(cents, pots)` in `flyTokens.ts`                         |
| Which pots a phone shows first                            | `bringIntoView` in `flyTokens.ts`, `data-seen-to` in `parts.tsx`  |
| The split itself (whole cents, first causes get the rest) | `splitEvenly` in `src/features/giving-pots/ledger.ts` (unchanged) |
| Pictures of this design                                   | `temp-sandbox-stuff/giving-pots/tenth-design/`                    |

Checked on 2026-12-21 in the built-in browser. At 1280x720: Maya's order split between Homelessness and Foster care (6 coins, "+25¢" over each, $15.41 and $14.75, the card naming both); Dev's split between Homelessness and Hunger; three causes (17¢, 17¢, 16¢); the last cause cannot be taken off; Rosa's gift moves to the cause pressed and keeps one when switched from two; Play from start to end. At 390x664: Homelessness and Cancer support, both on screen with their "+25¢". At 360x640: Homelessness and Cancer support (both fit), and Homelessness and Nursing homes (the lower pot shown). No sideways scrolling at any size. A fresh page load showed no errors in the browser's console; the one error listed came from the dev server swapping in the new code while the page still held the old one-cause drafts. All 1,002 tests pass.

Not checked: the browser pane was hidden this time, so its clock for motion stood still. The coins were checked as frozen frames at set times, and Play's steps by what was on the page at each moment; the ring itself was not seen moving (its targets were checked to match the right chips, sentence and pots). Also not checked: a real phone, a projector, sceneries other than the default, reduced motion, a production build.

## What was built from this (first design, replaced on 2026-12-20)

| Piece                                                | File                                       |
| ---------------------------------------------------- | ------------------------------------------ |
| The rules (whose money a drop-off used, who is told) | `src/features/giving-pots/ledger.ts`       |
| Words used in notices and on the account page        | `src/features/giving-pots/describe.ts`     |
| Made-up customers, orders, pots and drop-offs        | `src/features/giving-pots/sampleWorld.ts`  |
| The pitch page at `/pitch`                           | `src/app/(app)/pitch/`                     |
| Tests for the rules                                  | `tests/int/giving-pots-ledger.int.spec.ts` |

Design choices that did not come from Mobbin:

- A pot is drawn as a jar of paper stubs. Each stub is one order's share. The site already uses paper tickets (flavor ideas, Info slip), and a stub makes "your order is in there" visible.
- The three people in the story (customer, pots, volunteer) share one screen so a judge sees cause and effect without changing pages.
- The share is 10% in the demo. That number is a placeholder. Orien and Kayla have not decided it.
- On a phone one screen shows at a time. The jars and the next step stay pinned at the top, so an order can still be seen landing in its jar.
- The site's own header is hidden on `/pitch` so the whole stage fits a projector without scrolling. The logo links home in its place.

## What Orien did not like

Add a row each time. Say what, and why in his words if possible.

| Date       | What                                                                       | Why                                                                                                                                                                                                                                                                                         | What changed                                                                                                                                                                |
| ---------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-20 | Everything on one screen: customer, pots and volunteer side by side        | "Way too much going on"                                                                                                                                                                                                                                                                     | Four slides, one at a time, with a step bar                                                                                                                                 |
| 2026-12-20 | The pot drawn as a jar of paper slips                                      | "the pot designs are not good", "too simplistic like those are pennies? they're little rectangles and the color sucks"                                                                                                                                                                      | A drawn clay pot with icing in the cause's color, a heap of gold coins that grows with the balance, and a wrapped box when it holds gifts                                   |
| 2026-12-20 | The handwriting font                                                       | "we dont need kid-like comic-sans font"                                                                                                                                                                                                                                                     | Removed. Only the site's two rounded fonts are used                                                                                                                         |
| 2026-12-20 | The tilted stamp and other rotated pieces                                  | "dnot like this weird sideways thing"                                                                                                                                                                                                                                                       | Nothing on the page is rotated                                                                                                                                              |
| 2026-12-20 | "Sent cookies" as the only kind of giving                                  | "it doesn tneed ot be 'sent cookies' like it could be anthing"                                                                                                                                                                                                                              | Gifts of any kind in the rules; sample drop-offs include socks, meals and rides                                                                                             |
| 2026-12-20 | No photos on a drop-off                                                    | "photo uploads are allowed, so we can create fake dummy not realphotos but clear ... saying 'a photo goes here'"                                                                                                                                                                            | Up to three dashed frames that say "A photo goes here" or "Photo 1 goes here"                                                                                               |
| 2026-12-20 | Only one customer could order                                              | "we need to pretend to order from multiple accounts, so we can see how the msg is delivered to multiple people"                                                                                                                                                                             | Three accounts; the Message slide shows all three phones                                                                                                                    |
| 2026-12-20 | Inbox and My giving as plain lists of text                                 | "just reading like abunch of scattered text, this si equivalent to a 2000 html raw website. not modern at all"                                                                                                                                                                              | Messages are phone lock-screen banners; My giving is a profile card with two number tiles and a feed of cards with photos and tags                                          |
| 2026-12-20 | Sky blue at the sides of the page                                          | "background of this wierd blue color is wierd. i've said multiple times that we've changed to switch to aneutral color that matches tehem"                                                                                                                                                  | The default behind every page is now the neutral the site menu uses, not sky blue (`globals.css`)                                                                           |
| 2026-12-20 | The ring that appears around a button on hover                             | "i know we do simple borders, which i don't lie" (read as: don't like)                                                                                                                                                                                                                      | Site-wide: a lighter dome rises from the bottom of the button and fills it. The ring is kept for keyboard focus only                                                        |
| 2026-12-20 | No way to run the story hands-free                                         | "there sohuld be an aniamte button when i lcick it works like a slide show w aniamtion"                                                                                                                                                                                                     | "Play the story"                                                                                                                                                            |
| 2026-12-20 | No way to change scenery on the pitch page                                 | "You can't change the theme. I'm stuck on one theme."                                                                                                                                                                                                                                       | A "Change scenery" button at the top right                                                                                                                                  |
| 2026-12-20 | Labels that need a follow-up question                                      | "My principle is stuff should be understandable in ONE look not a follow up. So anything I need to asknfollowips is not good."                                                                                                                                                              | Every label was re-read against that rule; see the third design                                                                                                             |
| 2026-12-20 | "1 gift" in bold on a pot, and "from 11 people"                            | "What is the one gift in bold. I assume from x people is everyone"                                                                                                                                                                                                                          | "+ 1 cookie to give away" in plain weight; "$99.32 all time, from 35 customers" tied to the all-time total                                                                  |
| 2026-12-20 | Oldest money used first                                                    | "Instead of oldest let's use Prorata. Change UI accordingly. Or whatever takes a bit of everybodies funds."                                                                                                                                                                                 | Pro rata in the rules, with tests; the line of people became rings that all fill to the same mark                                                                           |
| 2026-12-20 | "Still in a pot"                                                           | "Still in a pot can be rephrased. Pot is a plant pot?"                                                                                                                                                                                                                                      | "Waiting to be used"; handles on the drawn pot                                                                                                                              |
| 2026-12-20 | One pot drawing for every cause, and nothing to aim for                    | "design he pots with new designs like one painting for each cause and maybe like when we reach a set goal, like a video game it \"levels up\" which motivates people to put in money. So better pots look better. And also have an indicator UI creativeness to display lifetime pot value" | A painting per cause, five levels that each look better, a level bar with the all-time total, and a level-up moment                                                         |
| 2026-12-20 | No picture of the phone layout was shown                                   | "What is the mobile look?"                                                                                                                                                                                                                                                                  | Pots two by two on a phone, the page scrolls to the pot before coins fly, and phone pictures are saved with the design                                                      |
| 2026-12-20 | The third design's pots                                                    | "The design of the pots still I'm not satisfied"                                                                                                                                                                                                                                            | Redrawn after museum pots, one kind per cause, in the scenery creatures' flat style. See the fourth design                                                                  |
| 2026-12-20 | The "Level 4" badge that appeared on top of a pot when it levelled up      | "I don't want "level 4l attached to the pot."                                                                                                                                                                                                                                               | Nothing is written on the pot. The level under it is marked in gold for a moment                                                                                            |
| 2026-12-20 | A cookie drawn for every gift, and "cookie" as the only word for one       | "Idk if cookies is the move cuz we might send many things. Cookies. Coffee. Etc bread. We have many products. I guess we can code out new icons for those?"                                                                                                                                 | Each gift has a kind with its own picture and word: cookie, coffee, bread, and "treat" for anything else                                                                    |
| 2026-12-20 | Nothing moved inside the pot: only the number under it changed             | "Also is there no animation for what's INSIDE the pot? Or something?"                                                                                                                                                                                                                       | Fifth design: a see-through pot with a coin pile. Replaced in the sixth by a pot that splits open                                                                           |
| 2026-12-20 | Coins flying from the pot to customers                                     | "Balls?"                                                                                                                                                                                                                                                                                    | No coins fly to people. A coin that flies into a pot has a rim and a dollar sign                                                                                            |
| 2026-12-20 | A row of circles with initials on the Volunteer slide                      | "what are these circles with initials? What view is this for. Since I couldn't understand it instantly change it."                                                                                                                                                                          | Removed. The slide says "12 customers will get a message." and its title says it is the volunteer's page                                                                    |
| 2026-12-20 | "Everyone helps pay"                                                       | "such an AI pithy statement. Delete or rephrase entire thing."                                                                                                                                                                                                                              | Deleted. Plain sentences with the real amounts in them. No slogans                                                                                                          |
| 2026-12-20 | Gifts standing beside the pots                                             | "Why are cookies and bread scattered."                                                                                                                                                                                                                                                      | Nothing stands beside a pot. Gifts are inside it and show when it is opened, in one tidy row or list                                                                        |
| 2026-12-20 | No way to see into a pot by pressing it                                    | "when wet click a pot. The pot \"splits open\" and displays what's in there with animations? Like the coins/dollars/items."                                                                                                                                                                 | Pressing a pot opens a pop-up where it splits in two and its notes, coins and gifts turn up between the halves                                                              |
| 2026-12-20 | The coin pile showing through the pot's side                               | "The artwork on the pot is still important so I don't want the coins visible be the default."                                                                                                                                                                                               | A pot is always drawn solid. Its contents show only in the pop-up                                                                                                           |
| 2026-12-20 | The pop-up opening by itself when a volunteer posts                        | "I don't like how the volunteer one had an open pot animationw hen we used the money. that is weak. Why is it a modal like the open pot. it should just animate the big pot to it's left."                                                                                                  | A post never opens the pop-up. The big pot on the Volunteer slide does the work itself                                                                                      |
| 2026-12-20 | Only four causes                                                           | "Have more than just homelessness hunger veterans cancer support, also have foster care, nursing homes"                                                                                                                                                                                     | Six pots: Foster care and Nursing homes added, each with its own pot, team and example posts                                                                                |
| 2026-12-20 | Play was fast and nothing told the eye where to go                         | "play the story should have slower animation With clear highlights+circles to guide the users eyes, this willbe presented t profesors and stakeholders"                                                                                                                                     | Play takes about 57 seconds, a ring glides to what matters next, and a changed number is marked in gold                                                                     |
| 2026-12-20 | A cause name cut off in its chip ("Homelessnes")                           | "text jutting out here"                                                                                                                                                                                                                                                                     | Chips are three across (two on a phone) with room. A long name may wrap, never clip                                                                                         |
| 2026-12-21 | The big pot splitting open where it stands on a post                       | "Teh animation of splitting th pot is not good. it's not clera what youa re dpoing. it's not clae rhow much money yuo're tkaing out"                                                                                                                                                        | Replaced by the pour: a plate named "This post" with "$8.00 taken out of the pot" beside "$7.16 left in the pot"                                                            |
| 2026-12-21 | Marking "Empty" in gold as the way to show a post                          | "Merely hihglighting 'empty' doens't work iw ant you to unfmanetally change the animation for the volunteer. it needs to be very clear to the stakeholders."                                                                                                                                | Same: the pour, two named numbers, and one sentence for each beat                                                                                                           |
| 2026-12-21 | Three phones that all said "No message this time" after a Foster care post | "i'm palying the stuf fand no notifications showed, hope thissin't a bug"                                                                                                                                                                                                                   | The Message slide shows phones that got the message, and one line says who got none and why                                                                                 |
| 2026-12-21 | A pop-up when the big pot is pressed on the Volunteer slide                | "I don't like how when i click it appears as modal even in vol,utneer screen. it's a big screen no need for modal."                                                                                                                                                                         | On the Volunteer slide the pot splits open where it stands. The pop-up is left on the Order slide only (my choice)                                                          |
| 2026-12-21 | The page moving to step 3 by itself after a post made by hand              | "why is it auto transitioning to step 3"                                                                                                                                                                                                                                                    | A post stays on the Volunteer slide and shows a card with "See the 10 messages". Only Play moves on by itself                                                               |
| 2026-12-21 | A plate named "This post" under what the post took out                     | "why7 is there a plate saying this post"                                                                                                                                                                                                                                                    | No plate. What was taken out stands beside the pot under "Taken out", "$8.00", "used by the shelter team"                                                                   |
| 2026-12-21 | Money and gifts sitting off centre                                         | "the cookies and stuff are off centered"                                                                                                                                                                                                                                                    | One straight note over the coins, the picture cropped close, the row centred over its label                                                                                 |
| 2026-12-21 | Corners too round (pill buttons, chips and tags, big card corners)         | "TOo much border radius too."                                                                                                                                                                                                                                                               | Two tight corner sizes for the whole page, both from the design system's small radius                                                                                       |
| 2026-12-21 | My giving, a third time                                                    | "THe giving page can yet still be improved." (no detail given)                                                                                                                                                                                                                              | Rebuilt: one bar for used and waiting, gift lines that name the pot, the customer's pots drawn, and a timeline with the paying pot beside each entry                        |
| 2026-12-21 | Coins sliding in a straight line from the order button to the pot          | "I also am still unsatsifed wityh the naimation of coins going to pot its to elemtnary."                                                                                                                                                                                                    | Coins are thrown from the amount in the sentence, each on its own road, turn over in the air and drop into the mouth; the amount runs up and "+50¢" comes up out of the pot |
| 2026-12-21 | One cause per order                                                        | "Why are theyunable to choose multiple causes and have coin animationg. to multiple?"                                                                                                                                                                                                       | An order picks one or more causes; the share is split evenly, each chosen cause shows its part, and the coins take turns between the pots; a gift still goes to one pot     |

## Prompt for Copilot

Paste this, then add the request.

> Read `documentation/giving-pots/design-research.md` first, above all "What Orien did not like": do not bring any of those back. Orien's rule for every screen: it must be understood in one look, with no follow-up question, so say what a number is next to the number and never show a count without its noun. Then read `documentation/agents/design.md` and `documentation/agents/anti-ai.md`. The giving pots rules live in `src/features/giving-pots/ledger.ts` and are covered by `tests/int/giving-pots-ledger.int.spec.ts`: a post takes the same share from every order in the pot (pro rata, whole cents, spare cents to the orders rounded down the most), and paid-for gifts are handed out whole, the longest-waiting first. A gift has a kind (`giftKinds.ts`: cookie, coffee, bread, anything else is a "treat"); never write "cookie" or draw a cookie for a gift without reading its kind, and when adding a kind give it words there and a picture in `pots/GiftArt.tsx`. A pot's level comes from its all-time total (`levels.ts`), never from what is in it today. The pitch page is `src/app/(app)/pitch/`: `pitchState.ts` is a pure reducer holding the whole story, `scenes.tsx` has the four slides, `pots/MuseumPot.tsx` draws one museum-style pot for each of the six causes and what each level adds (see the fourth, sixth and seventh designs before changing a pot, and draw in the scenery creatures' flat style: no outlines, colors from `pots/palette.ts`, nothing written on the pot; a pot is always drawn whole and solid so its painting shows, nothing stands beside it, and pressing it splits it in two with its money and gifts between the halves, each with its number and noun under it: in a pop-up (`PotInside.tsx`) on the Order slide only, and in place, with no pop-up, on the Volunteer slide; the split is only for looking inside, and a post never opens it: a post is `PotPour.tsx`, where the big pot on the Volunteer slide leans and pours what the post uses onto the ground beside it, with "left in the pot" under the pot and "Taken out ... used by the shelter team" under what came out; there is no plate and nothing is named "This post"), and Play in `PitchStage.client.tsx` dispatches the same actions a person does, so a new step must be added to the reducer, not to Play alone; each step of Play also calls `look(...)` so the ring in `PitchGuide.tsx` is on what matters next. An order can go to several causes (`potIds`, split evenly by `splitEvenly`; a gift goes to one), and each chosen cause chip shows its part ("+25¢"). The share is thrown into its pots by `dropIntoPots` in `flyTokens.ts`: coins leave the amount in the sentence (never the button), take turns between the pots, each on its own road, turn over, and drop into a pot's mouth, then "+25¢" comes up out of each; do not go back to coins sliding in a straight line, and keep everything placed on the page, not the screen. Only Play moves from slide to slide by itself: after a post made by hand the page stays on the Volunteer slide and offers "See the messages". Corners on this page come from `--pitch-radius-card` and `--pitch-radius-control` only: no pill shapes. My giving is one bar (used and waiting), gift lines that name the pot, the customer's pots drawn, and a timeline with the paying pot beside each entry; do not turn it back into boxes of numbers or rows of tags. The Message slide shows only phones that got the message and says in one line who got none and why; never draw an empty phone. Example posts for the Nursing homes pot must not give food to residents (staff, or things for the activity room). It runs on made-up data from `sampleWorld.ts` and touches no database. Keep the rules pure (no database or network calls inside `ledger.ts`), keep money in cents, use only existing design tokens from `src/design-system/bakery`, use no handwriting font, rotate nothing but the two halves of an opened pot and the big pot while it pours, write no slogans (plain sentences with the real amounts in them), show no circle of initials without the person's name beside it, and show one slide at a time. Orien reviews still pictures on his phone, so a slide must make sense with nothing moving. Check the page in a browser at 1280x720 with no scrolling, and at 390x664 and 360x640, before calling it done; on a phone, anything that moves must be on screen when it moves. The main design reference is GoFundMe; the two borrowed details are Monzo's pot tiles and komoot's profile with a timeline. Do not add a third. If you change the design, add a row to "What Orien did not like" or a line under the latest design saying what moved and why. For the real build, read `documentation/giving-pots/notification-delivery.md`.
>
> Request: ...
