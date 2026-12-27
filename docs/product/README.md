# Product

Functional requirements and scope. Read this file before implementing a feature, to confirm it is in the current scope.

## Vision

FunSona is the fastest and most SEO-friendly quiz platform on the internet. Create, play and share quizzes in seconds.

## Target Audience

- Casual players: after quick entertainment, arriving through Google.
- Content creators: influencers, educators and brands who want to engage an audience.

## Scope for v2.0 (MVP)

### Play a Quiz
- Quiz page with complete SEO (title, description, OG, Schema.org Quiz structured data)
- Interactive player: trivia with scoring, personality with outcomes
- Result sharing (dynamic OG image — F5)
- Likes and favourites

### Create a Quiz
- Quiz editor: title, description, cover (uploaded to R2 through the API), tags
- Question and answer editor
- Five types: personality, trivia, poll (two to six options and what everybody chose), "adivinhe a imagem"
  (a picture that shows itself) and tier list. The editor asks "O que você quer descobrir?" and offers what each one finds out,
  not its name
- A quiz whose title or questions look like a poll gets an offer to become one, in the editor and on the author's profile. Only
  the author changes it, and the link stays
- Preview before publishing
- States: DRAFT / PUBLISHED / ARCHIVED
- Only a quiz that plays right is published: `publishProblems()` in `packages/shared` is the one rule, shown
  by the editor and enforced by the API. A draft may be incomplete

### A quiz for friends
- "Quanto meus amigos me conhecem": a person answers at least five questions about themselves and sends a link. Friends guess with
  a nickname and nothing else, with no account, and the author sees who got what right
- It opens only by its link (`/amigos/<code>`): out of Google, the lists, the sitemap, the public profile and Google Analytics
- Who has the link sees nicknames and scores. Only the author sees the right answers and what each friend said
- The author deletes one answer, all of them or the whole quiz, and a friend deletes their own on the browser they played on.
  Each answer goes after 90 days
- `FRIENDS_MODE` in `apps/api/wrangler.toml` turns it off. Turned off, nothing opens, and the author still deletes from the profile

### Discovery
- Homepage with trending
- Explore by tag/category
- Search on title and description (a `LIKE` filter in D1)
- Public creator profiles

### Gamification (simplified)
- Automatic XP and levels, worked out by the API on each play
- Daily streak: a day with any play counts. A shield holds one missed day in each week, from Monday, and nothing on the site speaks
  of a missed day as a fault. A play that had no connection to be saved keeps its day. Without an account the streak stays in
  the browser, signed by the API, and joins the account later
- Challenge of the day (`/desafio`): one quiz for everybody, until midnight in Brasília, with twice the XP on its first play of the
  day. A rule picks it (`apps/api/src/db/daily.ts`): of the listed quizzes that are not polls, have no open report and are not about
  the love life of who plays, the one that has waited the longest. It sends no notification and no email, and none of it is Premium
- Weekly, monthly and all-time leaderboard, beside the lists of quizzes. A play with no account counts if the person signs up
  on the same browser in the next 7 days
- Banner, frame, name and comment styles: some from the start, some with an achievement, some Premium
- Simple achievements for usage, XP, streak, creation and likes received

### Community
- Comments on published quizzes, with likes and one level of answers
- Reports of quizzes and comments, and a moderation queue
- A page where the owner of a work, a brand or a picture asks for a quiz to be taken down (`/rights`), with no account. The
  request comes first in the same queue, only an admin reads it, and nobody gets an e-mail
- Whoever publishes a quiz says whether it is about a work or a brand that is not theirs. One that is never carries ads. Once
  approved it is in the lists and in Google, until the owner asks AdSense for ads again (`LISTS_OTHERS_WORK`). A user's quiz with
  no answer, from before the question, counts as one
- A quiz of the platform with a brand's own pictures says whose they are and under which licence, on its page and where it is
  played
- A trivia of the platform shows the right answers after the result. A user's does not: who shares a test may want to use it again

### Monetization
- AdSense ready (slots defined, GDPR/LGPD Consent Mode)
- Premium through Stripe: the animated styles, the badge, a place and a colour for the person's own quizzes, and their
  numbers. It never changes XP or position. Off sale until the owner opens it (`PREMIUM_SALES`). What is missing to open it is in
  [premium-launch.md](premium-launch.md)

## Out of Scope for v2.0

Do not implement without explicit approval:
- Following users
- Advanced recommendation system
- Scraping external quizzes
- Fake data / bot accounts

## Success Metrics

- 1000 quizzes published in the first month
- Lighthouse 70+ Performance, 95+ SEO, 100 Best Practices
- AdSense approval within 30 days of launch
- Premium conversion rate > 2%

## User Flows

1. **Organic discovery**: Google → quiz page (/quiz/[slug]) → plays → shares the result
2. **Creation**: logged in → /quiz/new → editor → preview → publishes
3. **Engagement**: logged in → plays → earns XP → climbs the leaderboard → comes back tomorrow to keep the streak
4. **Premium conversion**: player tries a style on their own profile → Stripe checkout → premium active. Not possible while
   Premium is off sale

## Product Decisions

- **UGC first**: the point is users creating quizzes, not external scraping.
- **SEO is channel #1**: every public page needs real HTML, complete metadata, and structured data.
- **Mobile-first design**: 70%+ of casual quiz traffic is mobile.
- **No dark mode in the MVP**: it adds CSS complexity. The focus is shipping fast.
