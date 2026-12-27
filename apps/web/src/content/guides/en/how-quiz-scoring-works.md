---
title: "How quiz scoring works on FunSona"
description: "One point per right answer in trivia, points per result in personality quizzes, and what happens in a tie. With the math of the Hogwarts quiz, all 5,242,880 ways to answer it."
locale: "en"
publishedDate: 2026-12-27
tags: ["scoring", "trivia", "personality", "how-it-works"]
---

You finish a quiz and the screen says "Your color is blue", or "7/10". Something counted your answers to get there. This page is how the counting works, tie rule included. It's the same rule that runs in your browser when you tap the last answer.

## Trivia: one point each

In a trivia quiz one answer per question is right and the others aren't. Right is worth one point. Wrong is worth zero, and nobody takes a point away from you.

The title at the end depends on that number and nothing else:

- **Perfect!** if you got every single one.
- **Great job!** if you got more than half.
- **Keep practicing** for everything below that.

More than half means more than half. In a quiz with 16 questions, like our [flag quiz](/quiz/flag-quiz), 9 gets you "Great job!" and 8 doesn't. Our trivia quizzes also show the answer key at the end, with what you picked next to what was right, so you can go argue with it.

## Personality: every answer is a vote

There's no right answer here. Each answer hands out points to one or more results, the site adds them up, and the result with the most points is yours.

Most of our quizzes give 2 points to one result and 1 to another. In [Which Magic color are you?](/quiz/which-magic-the-gathering-color-are-you), the first question says somebody gave you a sealed deck. "Looked up every single card before showing anyone" gives 2 points to blue, the color that wants to know everything, and 1 to black, which also likes knowing things, for other reasons.

Some answers are too obvious to split. In [Does my situationship like me?](/quiz/does-my-situationship-like-me), if the conversation always starts with them asking for your Netflix password, that's 3 points for the Wi-Fi and none for you.

That's why a result can win without being your main pick in most questions. The single points pile up.

## Ties

Two results can end with the same total. When that happens, the one that scored first wins. If both scored in the same answer, the main one goes first.

So the order only matters in a tie, and then the first questions weigh more than the last ones.

How often does that happen? We ran the numbers on the [Hogwarts house quiz](/quiz/which-hogwarts-house-are-you-in). It has ten questions with four answers and a last one with five, so there are 5,242,880 different ways to fill it in. We computed every one of them:

| House | Wins | Wins with no tie |
|---|---|---|
| Gryffindor | 27.49% | 23.65% |
| Slytherin | 25.10% | 21.74% |
| Hufflepuff | 24.15% | 21.19% |
| Ravenclaw | 23.26% | 19.53% |

About 14% of all the combinations end in a tie for first place. The four houses land close to 25% each, which is what you want from a quiz where nobody is supposed to have an advantage.

That table is for someone answering at random, and you don't answer at random. A person who loses at board games and wants a rematch right now is going to keep picking Gryffindor answers, and gets there without needing any tie rule.

## The Hogwarts quiz lets you ask

The last question of that one is a request. In the books, Harry asked the Hat not to put him in Slytherin, and it listened. In the quiz your request is worth 3 points. If two houses were close, it decides. If ten answers dragged you somewhere else, ten answers win.

## What we keep

The math happens in your browser. When you finish, the site gets the outcome and never the answers one by one.

If you're not logged in, the quiz adds one to its play count and that's it. If you are, your account also keeps which result you got and the XP that came with it. [How gay are you?](/quiz/how-gay-are-you) keeps even less. It counts that somebody played and forgets the result, logged in or not.

## Can I cheat?

Sure. It's a quiz about which wizard house you belong to, there's no referee. The page of each quiz lists every possible result with the full text, so if you got Hufflepuff and you're still upset, go read the other three and pick a fight with us.

If you'd rather build one, [here's how we write ours](/en/guides/how-to-create-a-good-personality-quiz).
