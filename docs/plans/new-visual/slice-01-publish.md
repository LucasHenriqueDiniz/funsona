---
status: done
---

# Slice 01: publish the new visual, the ranking and the new kinds of quiz

One merge, PR #91. The owner approved the demonstration on 2026-12-23 and said to publish on 2026-12-24, as soon as the
preparation passed. **It went live that day at 01:16** (São Paulo), 80 seconds after the merge. The Premium sale stays off (`PREMIUM_SALES = "off"`); opening it is
[premium-launch.md](../../product/premium-launch.md).

## When

**Up to Sunday 2027-01-17, the sooner the better, or after the read.** The recovery experiment
([pitch](../../pitches/recovery-after-10-03.md)) reads the two whole Monday-to-Sunday weeks that end on or before the read
date. The read is never before 2027-02-06, which gives 2027-01-18 to 2027-01-31, so a publish inside those two weeks would
put two visuals in one window. An earlier version of the PR said "until the end of January": that was wrong.

Both groups get the visual on the same day, so the comparison between them holds. What it weakens is Q1: a site that
recovers after this has one more possible cause.

## What Google sees

Compared on 2026-12-24, live against the preview, on the 84 addresses of the sitemap plus five others.

| | quiz pages (66) | the others |
|---|---|---|
| address, title, description, canonical, robots, `og:`, JSON-LD | equal | equal |
| headings | equal | `/about` fixes a typo ("Descobra-se" is now "Descubra-se"); `/premium` gains one, `/profile/admin` two |
| links | one more in the header, to `/leaderboard`, and one to the comments of the same page | the same, and the indexes of the guides, terms and privacy |
| words | nothing leaves but "Carregando…". What enters is the interface: like, report, the comment box, "14 jogadas" on the related quizzes | decorative emojis leave; the cards say the number of questions |

- **No new page enters Google.** `/leaderboard` was `noindex` and stays so, and so are `/profile/customize`,
  `/quiz/<slug>/numbers`, `/settings` and `/moderation`. The first two can be opened to it after the read.
- One sentence of the home changed because it would no longer be true: "Analytics grátis" is now "Veja quantas pessoas
  jogaram". The numbers of a quiz are part of Premium.

## Before

- [x] The owner said yes, with the day: 2026-12-24.
- [x] `main` has nothing that the branch lacks, and CI is green on the merged head.
- [x] One commit with the day's date in `terms.astro`, `privacy.astro` and the pitch's table "Changes that reached every
  quiz page after the write": *the whole visual (#91): layout, colours, type and header of every page; titles, headings,
  JSON-LD and quiz text unchanged*.
- [x] A new export, restored and with the count of every table equal to production's, and a Time Travel bookmark
  (`0000c0e7-00000000-0000514b-c283ecb4517f5e3a8cbf29023fda55b1`). 0008 and 0009 were applied to that copy too.

## In this order

| | step | what a visitor sees |
|---|---|---|
| 1 | `pnpm --filter @funsona/api exec wrangler d1 migrations apply funsona-db --remote` (0008, then 0009) | nothing: the live API goes on over the new schema |
| 2 | the four counts of the rehearsal again: `quizzes`, `profiles`, `quiz_results`, `quiz_likes` | nothing |
| 3 | merge #91, squash | nothing |
| 4 | about 1 minute later the new API is live | today's site, answered by the new API |
| 5 | 3 to 7 minutes after the merge the new site is live | the new visual. A page that was already open keeps working; if a button does nothing, reloading fixes it |

There is no time off the air. The order matters: the new API over the old schema answers 500 on profiles, comments and new
quizzes.

## The rehearsal, 2026-12-24

On a copy of production, never on it.

| | |
|---|---|
| export | 778 quizzes, 125 profiles, 40 plays, 134 likes, 0 comments, 0 subscriptions, nobody with Premium. Restored, and the 17 tables have production's counts |
| 0008 and 0009 | applied in 2 seconds, `integrity_check` ok, no broken foreign key |
| what changed | 5 new tables, 6 new indexes, the new columns. Every column of the 10 tables with data is equal, row by row |
| live API over the new schema | its own 159 tests pass with 0008 and 0009 applied |
| the minutes in the middle | on GitHub, over the public quizzes and made-up people: today's API and site before the migrations, the same after them, the new API with today's site, and both new. 12 pages and one play in each, all 200 and the play saved. Today's site shows the same text in the first three |
| the sale closed | a signed-in person and a visitor, computer and phone: no price, no locked piece, no invitation. `/quiz/<slug>/numbers` is a 404 |
| phone speed, today → new | the largest image or text of a quiz page appears after 4.7 s → 1.1 s; of `/explore`, 6.6 s → 1.6 s. The first question takes 0.3 s more, for the picture that it now has |

## Right after

- [x] `/`, `/explore`, one quiz of each group, `/leaderboard`, `/profile/admin`, `/premium` and `/sitemap.xml` answer 200, and
  the script of the comparison above gives the same result on funsona.com. A visitor also played one quiz to the end on a
  computer and on a phone, with no error on the page.
- [ ] The owner signs in, plays one quiz to the end and sees the climb. The login does not work on previews, so this is
  the first time that it meets the new site.
- [x] The owner's profile becomes admin (`is_admin = 1`), with his yes of 2026-12-24, so that somebody can open `/moderation`,
  where reports, requests from `/rights` and messages of the contact form arrive. Going back is `is_admin = 0` in the same
  row. The account of an admin cannot be deleted on the site; without the role it can be again.
- [x] `wrangler tail funsona-api` for 15 minutes: no 500.
- [ ] Delete the demonstration: `wrangler delete --name funsona-api-demo`, `wrangler d1 delete funsona-demo`, and the
  branches `visual/b-logado` and `visual/b-teste`.

## Going back

The database is never rolled back: the migrations only add, and a Time Travel restore would drop what people wrote since.

| what broke | what to do | how long |
|---|---|---|
| the look, or one page | Cloudflare dashboard > Workers & Pages > `funsona-web` > Deployments > the previous production one > Rollback. **The new API stays**: today's site works with it, as in step 4 | seconds |
| the API | the site first, as above, then `wrangler rollback <version>` in `apps/api` | 1 minute |
| both, for good | revert the merge on `main`, which deploys both. Without this the next push publishes the new visual again | 3 to 7 minutes |

Before the publish, production is the Pages deployment `5ce4c0c8` and the Worker version
`96d6c2be-ccfd-47c5-b9f2-8902ae7f6a9e`. Look at both again on the day.

What people wrote in between, if the old API comes back:

| | |
|---|---|
| comments, likes, plays, XP, achievements | stay and show |
| answers to comments | stay, and show as ordinary comments, without the indentation |
| likes on comments, what a person equipped, the counts of each quiz | stay in the database and do not show |
| quizzes of the three new kinds | **the old site cannot play them, and its editor would save them broken.** Before the old API returns: `UPDATE quizzes SET status = 'DRAFT' WHERE game IS NOT NULL AND status = 'PUBLISHED'`, keeping the ids to publish them again later |
| messages of the contact form and reports without an account | stay in `contact_messages` and `content_reports`; the old site has no screen for the first |
