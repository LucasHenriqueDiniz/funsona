import { describe, expect, test } from "vitest";
import { cardPicture, coverPicture, coverScene, hasCards, isScene, isSticker, medalPicture, sharedCover } from "./picture";

const ORIGINALS = "https://api.funsona.com/media/quiz-images/editorial/originals";
const drawn = `${ORIGINALS}/cover-s0123456789abcdef.webp`;
const withScene = `${drawn}#XHAIMuXxjlzuwjRo3Y`;
const withFrame = `${drawn}#js0mUYc-_C8.2`;

describe("a drawn cover", () => {
  test.each([drawn, withScene, withFrame])("%s has its cards, its shared picture and its smaller copies", (cover) => {
    expect(hasCards(cover)).toBe(true);
    expect(cardPicture(cover, "tall")).toBe(`${ORIGINALS}/cover-s0123456789abcdef.tall.webp`);
    expect(sharedCover(cover)).toBe(`${ORIGINALS}/cover-s0123456789abcdef.share.webp`);
    expect(coverPicture(cover, 640)).toBe(`${ORIGINALS}/cover-s0123456789abcdef.w640.webp`);
  });

  test("the scene is the GIF, or the frame of a video, at the end of the address", () => {
    expect(coverScene(withScene)).toBe("https://media.giphy.com/media/XHAIMuXxjlzuwjRo3Y/giphy.webp");
    expect(coverScene(withFrame)).toBe("https://i.ytimg.com/vi_webp/js0mUYc-_C8/maxres2.webp");
    expect(coverScene(drawn)).toBeNull();
  });
});

test.each([`${ORIGINALS}/cover-0123456789abcdef.webp`, "https://api.funsona.com/media/quiz-images/editorial/a-quiz/cover-50822dd567.webp", "https://x.test/cover-s1.webp#abc", null])(
  "%s has no cards and no scene",
  (cover) => {
    expect(hasCards(cover)).toBe(false);
    expect(coverScene(cover)).toBeNull();
  },
);

test("a sticker goes beside the words of an answer, and any other picture is the answer", () => {
  expect(isSticker("https://api.funsona.com/media/quiz-images/editorial/stickers/1f475.webp")).toBe(true);
  expect(isSticker(`${ORIGINALS}/question-0123.webp`)).toBe(false);
  expect(isSticker(undefined)).toBe(false);
});

test("a medal is a small copy of our picture, and a small size of a scene", () => {
  expect(medalPicture(`${ORIGINALS}/outcome-0123.webp`, 240)).toBe(`${ORIGINALS}/outcome-0123.m240.webp`);
  expect(medalPicture(coverScene(withScene)!, 240)).toBe("https://media.giphy.com/media/XHAIMuXxjlzuwjRo3Y/200_d.webp");
  expect(medalPicture(coverScene(withFrame)!, 240)).toBe("https://i.ytimg.com/vi_webp/js0mUYc-_C8/mq2.webp");
  expect([coverScene(withScene)!, coverScene(withFrame)!, `${ORIGINALS}/outcome-0123.webp`].map(isScene)).toEqual([true, true, false]);
  expect(medalPicture(coverScene(withFrame)!, 640)).toBe(coverScene(withFrame));
});
