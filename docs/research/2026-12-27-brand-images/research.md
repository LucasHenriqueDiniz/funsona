---
tags: [research, area/content, 2026-12-27-brand-images]
status: active
decided: 2026-12-27
---

# Which brands let a fan quiz show their own pictures, and which of them do Brazilians search for?

> Seven quizzes can be made with real pictures and a reason to be allowed: Harry Potter (two), Naruto, One Piece, Percy Jackson,
> BTS and Brawl Stars. The two Harry Potter ones have the most demand by far, and the new series started two days ago. Naruto and
> One Piece are the likeliest to be taken down.

## What was blocking

The owner decided on 2026-12-27 to ask AdSense again only once the site has readers, and to redo quizzes with useful pictures of
the brands themselves. Until then the rule was no franchise art, whatever its source. This note finds where the brand's owner, or a
licence, allows it.

## Findings

### 1. What each owner says

| brand | rule | what it asks | used |
|---|---|---|---|
| Brawl Stars (Supercell) | [Fan Content Policy](fetches/supercell-fan-content-policy.md) | its notice on the page, pictures not modified, nothing sold, no game with its characters | tier list of 40 faces |
| League of Legends, Valorant (Riot) | [Legal Jibber Jabber](fetches/riot-legal-jibber-jabber.md) | no logos, and its names not used as search keywords | no: a page made for a search is what it forbids |
| D&D, Magic (Wizards) | [Fan Content Policy](fetches/wizards-fan-content-policy.md) | its notice, free access, no logos, not in games | later, low demand |
| Hatsune Miku (Crypton) | [CC BY-NC 3.0](fetches/crypton-piapro-licence.md) | credit, non-commercial | later, no demand measured |

No permission was found for Pokémon, Disney, Marvel, Demon Slayer, Jujutsu Kaisen, Stranger Things and Turma da Mônica. The pages of
Epic, Dead by Daylight, Minecraft and Rockstar did not open for an automated browser, so their rules are **unread**, not negative.

### 2. The other way in: publishers that mark a trailer as Creative Commons

YouTube lets a channel mark a video "Creative Commons Attribution (reuse allowed)". Three publishers did it on official trailers,
[checked on each video](fetches/videos-marked-cc-by.md) on 2026-12-27: Warner's Hogwarts Legacy, and Bandai Namco's Naruto Storm and
One Piece Odyssey. For a video uploaded before 2025-08-01 [the mark means CC BY 3.0](fetches/youtube-creative-commons.md): anybody
may copy and adapt it, credit and link beside it. BTS comes from photos of the agency Dispatch, [released the same way and
reviewed by Wikimedia Commons](fetches/commons-files.md), and the four house crests from a visitor's photos of the studio tour
(CC BY 2.0). Nothing of Riordan or Disney is free (3 below).

### 3. The third way in: the owner's own GIFs, and photos of the cast

The owner asked why Percy Jackson did not have the film's pictures, and for a DMCA notice. Two answers, both of 2026-12-27:

- **The notice does not cover them.** The American law protects a site from [what its users store](fetches/dmca-section-512.md),
  not from what the site posts. A still of the film on our server would be ours to answer for. `/rights` has the notice, for what
  users send and so that whoever is bothered writes to us first.
- **The studios publish GIFs of their own films.** Fox put seven scenes of Percy Jackson on its GIPHY channel, and Netflix, Warner,
  Lionsgate and The Pokémon Company [do the same](fetches/giphy-official-channels.md). A question or a result names one with `gif`, and it
  plays straight from GIPHY with no copy here. Only GIFs of the owner's channel are used, checked one by one, and never on a page with ads.
  This is the first way in for Disney, Netflix and Friends, which have no free picture.

A trailer in the page was built first and taken out before it was published: the owner wants pictures and GIFs, not a video.

**The fourth way in, for the works with few GIFs: frames of the owner's own videos.** YouTube keeps three frames of every video at
`i.ytimg.com/vi_webp/<id>/maxres1.webp` to `maxres3.webp`, 1280 x 720 when the upload was that large. `scripts/originals/scenes.mjs`
searches a channel by the name of the character and puts the GIFs and the frames on one numbered sheet. Measured on 2026-12-27 over the
34 quizzes about brands of the core: 1,590 addresses at the sizes the page asks for, all of them answered. It is the same case as a
GIF: published by the owner, shown from where the owner put it, credited with a link to the video, and never on a page with ads. It is
not a licence. Only the channel of the owner counts, and some names mislead: `@DisneyStudios` is "Disney Studios Fans".

The gods of Percy Jackson are now the actors who play them, in photos of events with a free licence, instead of paintings. Apollo
is still a painting: no free photo of either of his actors was found.

### 4. Demand (measured, Google Trends, Brazil, 12 months)

Average interest beside "quiz de conhecimentos gerais" = 1.0, with `docs/research/2026-12-26-quiz-demand/queries/trends.py`.

| theme | interest | theme | interest |
|---|---|---|---|
| Harry Potter | 7.73 | BTS | 1.05 |
| of it, "qual casa de hogwarts" | 1.92 | tier list brawl stars | 1.01 |
| Percy Jackson | 2.17 | Turma da Mônica | 0.75 |
| Jujutsu Kaisen | 2.08 | One Piece | 0.60 |
| Naruto | 1.94 | Minecraft | 0.29 |
| Pokémon | 1.34 | quiz brawl stars | 0.11 |
| Demon Slayer | 1.13 | quiz lol | 0.02 |
| Stranger Things | 1.07 | quiz valorant | 0.00 |

Harry Potter peaks in the week of 2026-12-27: the series opened on HBO Max on 2026-12-25, with an episode every Sunday from
2027-01-03 to 2027-02-07 ([dates](fetches/harry-potter-series-dates.md)).

### 5. What was done to the pictures

`cuts.json` has the source and the box of each. Cropped and resized, all but the Brawl Stars ones, which are only smaller. Sakura's
was brightened, Hufflepuff's crest had its colour corrected (the photo has a blue cast), and the cover of
Percy Jackson has more contrast. The page says so where a licence asks.

## The case against

- **AdSense.** Quizzes about somebody else's work are what its reviewer turned down. They never carry ads, and
  `LISTS_OTHERS_WORK` takes all of them out of Google and of the lists in one line, before the next request.
- **Naruto and One Piece.** Bandai Namco makes the games and does not own the characters. A licensee marking a trailer may not bind
  Shueisha or Toei. The One Piece Odyssey files on Commons have a deletion request open since 2026-10-07. If a letter comes, the way
  out is `ads_eligible = 0` or archiving the page the same day, and `/rights` is where it arrives.
- **Google barely reads the site** ([2026-12-26-quiz-demand](../2026-12-26-quiz-demand/research.md)): three guides of October had never
  been fetched in December. Better pictures do not change that. Links from outside might.

## What this does not establish

- That these pictures bring visits: nothing here measured it.
- What the user terms of GIPHY allow: the page refuses an automated browser.
- Whether a court would accept a licensee's mark. This is not legal advice.
- The rules of Minecraft, Rockstar, Epic and Dead by Daylight.

## Sources

- [Supercell Fan Content Policy](https://supercell.com/en/fan-content-policy/) — `fetches/supercell-fan-content-policy.md` — what a fan page may do with its pictures
- [Riot, Legal Jibber Jabber](https://www.riotgames.com/en/legal) — `fetches/riot-legal-jibber-jabber.md` — why its games are out
- [Wizards Fan Content Policy](https://company.wizards.com/en/legal/fancontentpolicy) — `fetches/wizards-fan-content-policy.md` — a later option
- [Piapro, For Creators](https://piapro.net/intl/en_for_creators.html) — `fetches/crypton-piapro-licence.md` — a later option
- [YouTube Help, Creative Commons](https://support.google.com/youtube/answer/2797468) and [Commons:YouTube files](https://commons.wikimedia.org/wiki/Commons:YouTube_files) — `fetches/youtube-creative-commons.md` — what the mark means, and since when
- The seven videos — `fetches/videos-marked-cc-by.md` — the mark on each
- The files of Wikimedia Commons — `fetches/commons-files.md` — author and licence of each photo and painting
- [GIPHY, developer docs](https://developers.giphy.com/docs/api/) — `fetches/giphy-official-channels.md` — which owners publish GIFs, and that nobody may keep a copy
- [17 U.S.C. § 512](https://www.law.cornell.edu/uscode/text/17/512) — `fetches/dmca-section-512.md` — what a DMCA notice protects, and what it does not
- Brazilian press on the series — `fetches/harry-potter-series-dates.md` — when each episode opens
