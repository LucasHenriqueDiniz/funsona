---
name: quiz-authoring
description: Write, rewrite, check and publish FunSona quiz text, and make quiz images with fal. Covers the quality bar, the sensitive-content screen, fact-checking, the gate and report scripts, and the owner's approval. Use to rewrite or fix a quiz ("faz o lote N", "próximo lote", "arruma o quiz X"), to make covers or outcome images, or for any work in scripts/adsense-core/.
---

# Quiz authoring

AdSense rejected funsona.com for "low value content": hundreds of quizzes from one seed account,
built on a template, with one-line outcomes. The answer was a small curated core (`ads_eligible = 1`)
where every quiz is rewritten whole and **read by the owner before it reaches the database**. That
human read is what the policy asks for ("manual review or curation"), so this skill never removes it.

## Where it stands

The core has no text of its own any more. The 66 quizzes were rewritten by 2026-10-22, and on 2026-12-27 and 28 the owner had
all of them made again in the sticker look, at the same addresses (D10 and D12 in `docs/pitches/recovery-after-10-03.md`). Their
text is in `scripts/originals/quizzes/<slug>.json`, one file per quiz, with the other original quizzes.

- **To fix or redo one of the 66, use the `new-quizzes` skill**: the file, then `publish.mjs update`. `apply.mjs` with an old draft
  would put the old text back.
- No quiz is frozen now. The recovery experiment reads the site as a whole (Q1), on 2027-02-06 at the earliest. The two weeks that
  it reads start on 2027-01-18: no change to every quiz page at once from then to 2027-01-31, or later if the read moves.
- The drafts, the batches and the gate below are for a rewrite that the owner wants to read before it goes out.

## Hard stops

- **`reviewed: true` means the owner read the text.** Never set it on the owner's behalf: `apply.mjs` refuses a
  draft without it, and a false mark is how the October record went wrong. This is the only step that
  waits for the owner. Writes and uploads do not (`d1-write` skill).
- **At most 10 quizzes per batch.** The owner's review time sets the pace. Mass production is how
  the catalogue got rejected.
- **No URL in a draft.** The gate refuses it. Images reach the database only through the image
  step below, hosted on `api.funsona.com`.
- **No franchise character in a generated image.** A drawing of Tanjiro is still a copy of
  someone's character. Generate the theme (a katana in a misty forest), never the named character
  or a recognisable likeness.
- **Never drive ChatGPT or any other web UI through the browser to make images.** The OpenAI terms
  forbid extracting Output "automatically or programmatically". Use fal (below).
- **`apply.mjs` never inserts.** It only updates curated, published slugs. A new quiz has its own path, below.

## Original quizzes

The owner asked on 2026-12-26 for joke quizzes that people send to friends, sexuality included, and took the risk of
adding addresses before the read. They live in `scripts/originals/`, outside the core and outside the experiment.

| what | where |
|---|---|
| the text, one file per quiz, in git | `scripts/originals/quizzes/<slug>.json` |
| the rules a quiz passes before it is written | `problemsOf` in `scripts/originals/quiz.mjs` |
| write | `node scripts/originals/publish.mjs check`, then `insert` or `update --target local\|remote <slug>…` |
| the text, the pictures and the look of a new one | the `new-quizzes` skill |

- **A quiz goes in closed** (`ads_eligible = 0`): the link plays, and the page is `noindex`, without ads, out of the lists and
  the sitemap. Playing it is the owner's review. `publish.mjs open … <slug>` is for the ones the owner approves, by name.
- **A quiz that redoes a theme of the core gets another idea and another address.** Two open pages on one theme compete, and until
  the read the old one belongs to a pair, so opening it is the owner's call. The owner opened the first ten on 2026-12-27, four of
  them on themes of the core: the pitch names the pairs.
- **A quiz about something intimate sets `settings.private_result: true`** (`keepsNoResult` in `packages/shared`): the result is
  stored nowhere, other people do not see that somebody played it, and its pages have no ads. Its text says that no quiz tells a
  person's sexuality, and names CVV 188.
- **The model's text reads as AI, whatever the style**, and a person's words tidied by the model do not
  ([measured](../../../docs/research/2026-12-26-does-it-read-as-ai/research.md)). The better draft starts from what the owner
  dictates. The machine-level skill `cara-de-ia` runs the blind test.
- The sensitive-content screen, the fact check and the hostile reader below hold here too. The word counts of `gate` do not: a
  joke is as long as the joke.
- A cover is a CC0 or public-domain photo, with no generated image, or a brand's own picture as below. The subject goes in the
  middle and in the top third, since the title covers the rest on a phone.
- **A quiz about a brand uses the brand's own pictures** (the owner's decision of 2026-12-27), and only where the owner of the
  brand published a rule that allows it, or the picture has a licence that does. Which brands do, with their conditions:
  [research](../../../docs/research/2026-12-27-brand-images/research.md). Such a quiz has `"others_work": true`, so it never has
  ads, and a `credits` with the notice and one line per picture: title, author, source and licence. `problemsOf` refuses it
  without them. Read what a rule forbids too: Supercell lets nobody change its pictures or make a game with its characters, so
  that one is a list and not "which brawler are you". A photo of a real person is only cropped.
- **Search the calendar before picking a theme.** The Harry Potter series started two days before its quizzes were written, and
  the critic found that, not the search for themes.

## Where things are

| what | where |
|---|---|
| the core, ranked by Search clicks | `scripts/adsense-core/core.csv` (`decision = keep`) |
| the gate and D1 access | `scripts/adsense-core/rewrite/lib.mjs`. The numbers live there only |
| gate, ignoring the review flag | `node scripts/adsense-core/rewrite/check.mjs <draft.json>…` |
| write | `node scripts/adsense-core/rewrite/apply.mjs --target local\|remote <draft.json>…` |
| measure D1 against the bar | `node scripts/adsense-core/rewrite/report.mjs --target local\|remote [--baseline <sqlite>] [slug…]` |
| check the served pages | `node scripts/adsense-core/rewrite/render.mjs <base-url> <draft.json>…` |
| drafts (pt-BR, gitignored) | `scripts/adsense-core/drafts/<slug>.json` |
| log of every batch | `docs/plans/adsense-low-value-content/slice-05-rewrite-rest-of-core.md` |

- A draft has `slug`, `title`, `description`, `intro_content` (`context`, `what_youll_learn`,
  `how_scoring_works`), `questions`, `outcomes`, `reviewed`. `gate` and `toContent` in `lib.mjs` define
  the shape. Drafts exist only on the machine that wrote them; elsewhere, start from the quiz's row
  in D1.
- `apply.mjs`, `report.mjs` and `images.mjs` start `npx` without a shell, which fails on Windows
  (`ENOENT`); PR #24 fixes it and merges with slice 04. `images.mjs` also needs the macOS Keychain, ImageMagick and a macOS font. `check.mjs` and
  `render.mjs` run anywhere.

## Screen first

Before drafting, take a quiz out of the batch and propose it to the owner, with the reason, when it
has:

- minors in a romantic or sexual frame, or a source known for it (the waifu and High School DxD
  quizzes);
- a character canonically predatory towards children (Hisoka, Orochimaru);
- anything near the quizzes the owner already took out (yaoi, "who wants you dead", attractiveness).

The owner's ruling on soulmate quizzes: the premise alone is not a reason to archive. They stay when
every character is an adult in the version described, and the text says nothing about looks or the
body.

## What a good quiz is

The whole quiz is rewritten: questions, answer weights, outcomes, intro. The batch is drafted in one
session, so it has one voice, with `"reviewed": false`.

**The owner's bar, from 2026-12-02:** value for whoever lands on the page, not fooling a detector.
Short and specific. Concrete questions, examples, and an outcome that says something useful the reader
can act on. Structure that varies between quizzes. No AI clichés ("mergulhe", "jornada", "em um mundo
onde", "desvende", lists of three adjectives). No user statistics, because the database has too few
answers to back one. No invented human author.

**What review kept finding**, batch after batch, in drafts that had passed the gate:

- **Facts wrong or overstated**: dates, numbers, skill effects, official pt-BR names. Wikis and
  official sites settle them, not memory.
- **Text that assumes a male reader** ("Fico furioso", "sozinho"). Use neutral forms.
- **Promises the page breaks**: an intro that announces a date, a legend or no spoilers, and outcomes
  that do not deliver it.
- **Answers scoring the wrong outcome**, or two answers that mean the same.
- **Repeated moulds**, inside a quiz and across quizzes. Outcomes show together on one page, so two
  that open a paragraph the same way read as a form. Batches 3 to 7 shipped with no shared opener in
  the second or last paragraph of a quiz's outcomes, and at most 3% 5-gram overlap between outcomes of
  different quizzes.
- **Ties.** `QuizPlay.tsx` gives a tie to the outcome that entered the tally first. A one-point
  secondary weight on each answer, spread evenly over the outcomes, cut ties from 19% to 5–7% in
  8-outcome quizzes.

**Relationship quizzes carry safety.** Fear, threat and control answers weigh 3. Every outcome points
to 190, and the one those answers lead to opens with safety and names 180 and 188. Advice to talk it
over or try therapy says it does not apply where there is fear, threat or control.

## Ready for the owner

A batch is ready to show when:

- facts were checked against sources, for every claim in the final text, not only before drafting;
- someone other than the author read the finished batch as a hostile reviewer, looking for the list
  above and for sensitive content. A fresh subagent does this well, since the author stops seeing it;
- `check.mjs` passes on all of them, and the openers and overlap were measured with a scratch script;
- `report.mjs --target local` is N of N and `render.mjs` passes on the local web app, served from the
  local copy of production (`d1-write` skill). `apply.mjs` needs `reviewed: true` even locally, so use
  scratch copies of the drafts for this and leave the originals `false`;
- one quiz was played to the end locally and landed on the result the weights predict.

Fact-checking a franchise means reading many wiki pages. Subagents, one per quiz, keep those pages out
of the main context, and are worth it when a batch has several franchises. Ask each for the traits the
text may use, the sources, and red flags (age, abuse, spoilers).

Then **stop and give the owner a short pt-BR summary**: the slugs, what was held back and why, what
review found, and the numbers. Wait for the go.

## After the owner's go

1. Set `"reviewed": true` on what they approved, and only that.
2. Back up, write with `apply.mjs --target remote`, and verify, as the `d1-write` skill says.
3. Run `report.mjs --target remote` on the whole core and `render.mjs https://funsona.com` on the batch.
4. Record the batch in its plan slice, in English: what was held back, what review found, the backup,
   and the measured numbers.

## Images (fal)

`scripts/adsense-core/rewrite/images.mjs` does the work: `fetch`, `generate`, `sheet`, `upload-covers`
for covers, and `generate-outcomes`, `sheet-outcomes`, `upload-outcomes` for outcomes. Its header
documents the input files. `apply.mjs` keeps an outcome's image when its key survives a rewrite, so
only a new or renamed outcome needs one.

- **Order, by the owner's decision of 2026-10-22:**
  1. **Find a licensed image**, for a cover. Only licences that need no on-page credit (CC0, public
     domain, or the Pexels and Unsplash licences), since the page has no credit field; `images.mjs
     fetch` accepts `pd` and `cc0` so far. Always download and rehost it on R2. Never hotlink, and
     never use franchise character art in a quiz of the core, whatever its source. Check each source's API terms before
     using it: some require hotlinking or attribution, which rules them out here.
  2. **Generate what search cannot find**, with fal (`nano-banana-2`, then `gpt-image-2`). Outcome images are always generated: at their
     price, checking licences one by one is not worth it.
  3. **Otherwise, no image** (the gradient).
- **Budget.** At most **$10 on fal** for the whole core; about $5.79 was spent by 2026-10-22. Record
  the spend after each run and stop at the cap.
- **Models.** Covers use `fal-ai/nano-banana-2` at 1K, 4:3, since the landing card is `aspect-[4/3]`.
  Outcomes use `openai/gpt-image-2` at `low` quality, square, because they show at 208 px. fal allows
  commercial use of both. Prices change, so run `get_pricing` before a batch.
- **Prompts.** The theme, not the character. No people, text or logos. One style per quiz, so the
  outcomes look like a set.
- **Review.** Look at a local contact sheet per batch before the upload, and redo any image that
  breaks the rules here. It does not wait for the owner. Save a copy of any R2 object you overwrite.
- **Smaller copies.** The site asks for a small copy of every editorial picture (`apps/web/src/lib/picture.ts`), and
  a picture without copies shows broken. Right after `upload-covers` or `upload-outcomes`, run
  `node scripts/media/make-variants.mjs <folder> --upload`, and commit the `cover-hues.json` that it changes.
- **Hosting.** R2 bucket `funsona-quiz-images`, referenced as
  `https://api.funsona.com/media/quiz-images/<path>`. Never store a fal URL in D1.

**Access.** The fal MCP server (`.mcp.json`) is for discovery and one-off looks: `search_models`,
`get_model_schema`, `get_pricing`, `run_model`. `images.mjs` calls fal's REST API for batches. Both
read the key from the macOS Keychain. If the key is missing, say so and stop the image step; text
still ships.

## Setup, once per machine

The owner creates the key at https://fal.ai/dashboard/keys and keeps it in the macOS Keychain. The
agent never sees or types the key:

```bash
security add-generic-password -a "$USER" -s fal.ai -w
```

That prompts for the key. `scripts/fal-mcp-headers.sh` reads it for the MCP server, because the desktop
app does not inherit `FAL_KEY` from the shell profile. Claude Code asks once to approve the project's
`fal` server. The helper is macOS-only. On another OS, replace it with that OS's secret store.
