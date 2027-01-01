---
name: new-quizzes
description: Make new FunSona quizzes in bulk and for few tokens - one short text per quiz with the questions, the results and the sticker art of the cover, of every question, answer and result, which scripts draw, check and publish. Use for "mais quizzes", "faz um quiz de X", "faz a capa", a picture in the sticker style (the S2 and S4 sheets), a brand quiz with the brand's own scenes, or to redo the text or the pictures of a quiz of scripts/originals/, where the 66 of the core are too.
---

# New quizzes

One text file has the whole batch. Everything else is a script. A quiz of ten questions costs about 2,500 tokens, pictures
included, and most of that is its jokes.

## Spending little

- Write the text once, for all the quizzes of the batch, in one file outside the repo.
- Do not open what the scripts write (JSON, PNG, HTML) nor the scripts. The commands say what is wrong and where.
- Look at pictures twice at most: one contact sheet of the covers, one of the questions. Fix the lines that need it and draw only those.
- In Portuguese, no agents to write or to review jokes (the English version has its own rule, below). One agent for a whole batch, at most, to check facts on the web, and only for trivia and
  for what a quiz says of somebody else's work.
- Use the photos, shapes and emoji that exist. A new photo is for a cover that has no other way.

## The text

```
=== sera-que-voce-e-corno | SCALE
title: Será que você é corno? Teste pra fazer longe do seu amor
desc: up to 160 letters
tags: Humor, Relacionamento, Amor
context: what this is, 120 letters or more // the second paragraph
learn: what the person finds out, 120 or more
score: how the points work, 120 or more
cover: red bull | VOCÊ É / CORNO? | 💔 ❓ 💔 | FAZ O TESTE
R p0 {cyan seal} | 0,5% corno | The text of the result. // Another paragraph.
R p100 {red bull} | 100% corno | …
Q Chegou mensagem pro seu amor à meia-noite. De quem era? {indigo 📱 "00:00" 🔔 | 👵 ⚽ 😴 📢 📵}
> Da mãe, perguntando se chegou bem @ 1
> Do grupo do futebol, ou das meninas @ 2
```

| kind | answers |
|---|---|
| `SCALE` | `> answer @ 3`: the step of the scale, 1 is the first `R` |
| `PERSONALITY` | `> answer @ a b`: two points for the result `a`, one for `b`. `a*40` is an answer that decides alone: fear or threat in a quiz about a relationship |
| `TRIVIA` | `* the right one`, `- the others`. The script draws the order |
| `DUEL` | `- side`, two to a question, 32 letters at most. No results. The art is one for each side: `Q O que é pior? {red 🐔 \| blue 🐟}` |
| `ART` | dresses a quiz that exists: only `cover:`, `scene:`, `R key \| {art}` and one `Q {art \| stickers}` for each of its questions, in order (`Q -` leaves one as it is) |

Six answers to a question at most: more do not fit in a phone. Marks after the kind: `private` (sexuality, health: the result is not kept) and `others` (somebody else's work: it never has ads,
and asks for `notice:`). Tags in Portuguese; the first one that is a category goes on the card: Amor, Jogos, Filmes, Séries, Música and, for `TRIVIA` only,
Curiosidades or Conhecimentos. With none of them it is Personalidade, or Trivia. A quiz that is not `others` says "Oficial" by itself.

### The art

One line: **colour, subject, up to four small pieces**. In a question, after `|`, one emoji for each answer in the order of the text
(`-` for none).

- **Colours**: red pink hot orange yellow gold lime green teal cyan blue indigo purple grape black brown ice grey, `rainbow`, or
  two hex colours `#6a12d6+#ff2fa8`. Change it from one question to the next.
- **Photos** (animals and things, already cut out): the names in `scripts/originals/stickers/photos.json`
  (`node -p 'Object.keys(require("./scripts/originals/stickers/photos.json")).join(" ")'`). `bull~` is the photo in a mirror.
- **Emoji**: any, they are drawn in 3D. **Shapes**: heart broken flag bolt star crown flame clock coin rose tear ball phone cd moon eye
  trophy dalgona, with a colour as in `flag:#ffe11a`.
- **Words**: `"00:00"`, `say"oi, sumida"` in a balloon (`sayl` turns the tail). `*1.3` at the end of anything makes it larger.

The cover is `colour subject | WORDS / OF THE COVER | stickers | BUTTON`: one to three lines of one to three words, the strongest in
the second. The title of the page is not repeated whole. Take a photo that no other cover has, since the lists show them side by
side: `grep -ho '"cover": "[a-z+#0-9]* [a-z-]*' scripts/originals/quizzes/*.json | sort -k3` shows the ones in use.

## What makes people click

- The cover is one animal (or thing) with a face, the loudest colours, huge words, a button. It is the look the owner chose. No film
  frame, no trailer, no scenery, no drawing made by an AI.
- The title is a question about the person, and a second half that surprises. The best themes send the person to a friend: ex,
  corno, red flags, the family group, the job.
- Answers are small scenes somebody lived, with a detail (the pan, the hour, the bus stop), and not adjectives. Results tease and
  then say one kind thing. Spoken Portuguese, short sentences of different sizes.
- Nothing sexual, no real person's private life, nobody mocked for what they are. The public includes people of 13.
- No animal in the place of a saint or of a real person.
- A picture of a trivia question never gives the answer away. Emoji in the answers go in all of them or in none.
- Check that the theme is not in the core (`scripts/adsense-core/core.csv`) nor in `scripts/originals/quizzes/`.

## Quizzes about a brand

The same style, with the brand's own pictures: GIFs and frames of videos from the owner's channels, shown from GIPHY and YouTube and
never copied to our server.

```bash
node scripts/originals/scenes.mjs <folder> <jobs file>     # one line per quiz: the-slug: damon = y@WarnerBrosTV damon; morty*12 = g@rickandmorty morty
```

- It makes one numbered sheet per quiz, `<folder>/<slug>.jpg`. Look at it once and write the numbers: `{#12}` in the place of the art of a
  question or a result (`Q … {#12 | 🧪 😰 📱}`), and `scene: #12` in the head for the one on the cover. Then
  `compile.mjs <text file> --scenes <folder>`. `{g:ID}` is a GIF by its id.
- `| others` in the head, and `owner: a Warner Bros. nem com J.K. Rowling`: the notice and the credits write themselves.
- The `cover:` line still says the colour and the words, and its subject is what a shared link shows.
- Choose the picture of the right character doing something, not a title card or a logo, and no child of an advert.
- Only the channel of whoever owns or shows the work. The verified ones used so far. GIPHY: rickandmorty, adultswim, playoverwatch,
  marvelstudios, sanrioinc, disney, disneyplus, dcofficial, hbomax, wbpictures, funimation, crunchyroll, netflix, myheroacademia,
  demonslayer_hc, wizardsmagic, playdiablo, xbox, playstation, pokemon, nfl, leagueoflegends, sega, starwars, capcom, harrypotter,
  wizardingworld, fortnite, bethesda, larianstudios, ford, vw. YouTube: WarnerBrosTV, WarnerBros, hbomax, DCOfficial, Netflix,
  NetflixAnime, VIZMedia, Crunchyroll, AniplexUSA, GenshinImpact, HarryPotter, WizardingWorld, PlayOverwatch, marvel, CapcomUSA,
  PlayStation, Diablo, HelloKittyandFriends, BandaiNamcoAmerica, pokemon, PokemonUNITE, leagueoflegends, mtg, NintendoAmerica, disney,
  DisneyPlus. Fan channels with the look of the real one: `@DisneyStudios`.
- A name or a fact of the work is checked on the web before it is published. In a quiz about a soulmate, the characters are adults, or
  it is friendship.
- The person who reads is nobody's gender: "você ganha coragem", and not "você fica corajoso".

## Steps

```bash
node scripts/originals/compile.mjs <text file>                     # writes quizzes/<slug>.json
node scripts/originals/publish.mjs check                           # every reason a quiz may not go
node scripts/originals/stickers/draw.mjs <folder> <slug> [...]     # or slug.q3, slug.cover, slug.<result>
node scripts/originals/stickers/draw.mjs --sheet <folder> <sheet.jpg> [.q]
node scripts/originals/pictures.mjs <folder> --upload              # copies, names in the JSON, R2
```

`insert` and `update` refuse a quiz that has art in the text and no picture yet.

A quiz about a date gets the tag of its season as the last one (`apps/web/src/lib/season.ts`): the home opens with it in those weeks.

Then commit, open the PR and merge it when the checks are green: the colours of the covers go out with the site. After the deploy
follow the `d1-write` skill with `publish.mjs insert --target remote <slugs>` and `publish.mjs open --target remote <slugs>`, the most
clickable last, because the home shows the newest first. Record the write in `docs/pitches/recovery-after-10-03.md`.

A change in the text or in one picture is the same steps with `update` in the place of `insert`.

## In English

A quiz has one language. In English it is another quiz, with its own address and the pictures, the points and the emoji of the
Portuguese one, and it is what the site under `/en` lists. Only what has words drawn on it, the cover, is drawn again.

```bash
node scripts/originals/versions.mjs text <slug> [...] > pt.txt     # the words, one line each
node scripts/originals/versions.mjs make en.txt                    # the same lines in English: writes quizzes/<slug in English>.json
```

- Write it again, do not translate it: the joke an American would make, with their things (the DMV, the farmers market, the SAT). The same number
  of lines in the same order, and `=== slug-in-english < slug-em-portugues`, with the words people search in the slug and at the start of the title.
- The names of a work are the ones of its English edition. Check them on the web, and the emergency numbers of a serious quiz too.
- Leave out what is only for Brazil: a joke about corno, BBB, football from here, the Portuguese language.
- Three or four agents at once, one group of quizzes each, wrote 89 on 2026-12-27. Read the titles and the covers of all, and whole only a few.
- Have another agent read every line as an American editor, twice, before `publish.mjs insert`. On 2026-12-28 two passes over 32 quizzes found about
  170 lines that sounded translated, and the same five habits: two sentences joined by a comma, "it's not this, it's that", a word that
  exists and nobody says ("close a wedding"), an answer that lost its question, and a phrase with a second meaning. The emoji comes from the
  Portuguese quiz, so an answer that says another thing has to fit it.
- Then the steps above, from `check`. `publish.mjs open` also tells the Portuguese page that it has a version. Open only after the deploy of the API.

New photo: `node scripts/originals/stickers/photo.mjs` says how. Only CC0, and one `add` at a time.
