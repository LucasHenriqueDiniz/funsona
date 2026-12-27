---
tags: [research, area/content, area/seo, 2026-12-26-does-it-read-as-ai]
status: active
decided: 2026-12-26
---

# Does our quiz text read as written by AI, and can the model write one that does not?

> Yes, and no. Blind judges separate every known passage: people score 2 to 42, the model 49 to 96, in 319 scores. None of
> 111 new passages in ten styles passes. What passes is **what a person says, tidied by the model**: 6 of 6. No ready-made
> detector works on this text in Portuguese.

## What was blocking

The owner asked on 2026-12-26 for a way to know that a text will not be flagged as AI, and for new quizzes that pass. No note
here had measured either.

## Method

Everything ran on 2026-12-26.

| step | what ran |
|---|---|
| texts of people | results of 30 quizzes of BuzzFeed Brasil (2019 and 2020) and 18 articles of Casal Sem Vergonha (2013), all from before the first public chat model, read through the Internet Archive |
| texts of the model | the 66 quizzes of the core as rewritten in October 2026, and the results of the new quizzes in `scripts/originals/` |
| blind judge | passages of 20 to 70 words, shuffled, with no name. Each sheet went to a new agent that knew only that some were by people and some by a model, and gave each a chance of being AI, from 0 to 100 |
| styles | the new quizzes in nine other voices: voice message, columnist, magazine, venting, aunt, horoscope, soap opera, scolding, folklore |
| a person's words | six passages of 2013, tidied by the model the way one tidies a transcription |
| ready-made detectors | `mujian2026/multilingual-ai-text-detector` (XLM-RoBERTa), `Detecting-ai/pt-ai-detector` (BERT, trained on Portuguese), and Fast-DetectGPT and perplexity over `Qwen2.5-0.5B` |

[judge.tsv](measurements/judge.tsv) has every score with the judge's reason. The passages of people are not in the repository:
they have owners.

## Findings

### 1. The judges separate people from the model

| text | scores | lowest | median | highest |
|---|---|---|---|---|
| people, 2013 to 2020 | 154 | 2 | 8 | 42 |
| the model, October rewrite of the core | 48 | 80 | 91 | 96 |
| the model, new quizzes, first text and published text | 93 | 54 | 82 | 91 |
| the model, nine other voices | 18 | 49 | 71 | 82 |
| **a person's words, tidied by the model** | 6 | 6 | 10 | 14 |

No passage of a person scored above a passage of the model. The last sheet used ten passages of people that no earlier sheet
had: all ten read as people, 3 to 18.

### 2. Avoiding the known signs lowers the score and does not change the verdict

The new quizzes avoid what the judges name: lists of three, invented exact details, a dry line that closes each paragraph,
comic parentheses, "not X, but Y", one mould for every result, balanced comfort. The median went from 91 to 82. The closest
voice was the imitation of a voice message, 49 to 75. What the judges name in people is what the model does not do: slips of
grammar, repetition, sentences that lose their way, a petty opinion held in earnest.

### 3. No ready-made detector works here

Area under the curve on quiz results, people against the model, where 0.5 is a coin flip and less than that takes the model
for the more human one:

| detector | October text | December rewrite |
|---|---|---|
| XLM-RoBERTa | 0.50 | 0.12 |
| pt-ai-detector | 0.22 | 0.13 |
| Fast-DetectGPT | 0.26 | 0.13 |
| perplexity | 0.20 | 0.05 |

A classifier trained on these texts reached 0.99 inside its own sources, and accused every person of a source it had not seen:
it learned the site, not the writer. On quiz questions against Quizur, Fast-DetectGPT and perplexity reached 0.91 to 0.96. That is
one source of people, typed by its users, and nothing here says that it would hold for another.

## Verdict

- The skill `cara-de-ia` (on the owner's machine, for every site) runs the blind test and says what to do with a text that fails.
- A quiz that has to read as written by a person starts from what the owner dictates. Asking the model for another version is
  not a way out.
- The ten quizzes of `scripts/originals/` went in reading as AI, by the owner's decision, and closed to Google until they are played.

## What this does not establish

- **What Google sees.** Its policy on scaled content does not speak of detecting AI. It speaks of many pages made for ranking that
  add little for people, "no matter how it's created" ([copy of 2026-12-26](../2026-12-26-quiz-demand/fetches/google-spam-policies-scaled-content-2026-12-26.md)).
  A text that passes here can fall there, and the other way round.
- **What readers see.** No person was asked. The judges are models of the same family as the writer.
- **Other kinds of text.** Only humour in Brazilian Portuguese was measured.
- **The dictated route with the owner's voice.** The six passages were by columnists of 2013. Nobody has dictated a quiz yet.
