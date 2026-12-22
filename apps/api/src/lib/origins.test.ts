import { expect, test } from "vitest";
import { authorizedPartiesFor, isAllowedOrigin } from "./origins.js";

test.each([
  ["https://funsona.com", true],
  ["https://www.funsona.com", true],
  ["https://novo.funsona.com", true],
  ["https://funsona-v2.pages.dev", false],
  ["https://preview.funsona-v2.pages.dev", false],
  ["https://funsona.com.example.com", false],
])("in production, %s is allowed: %s", (origin, allowed) => {
  expect(isAllowedOrigin(origin, "production")).toBe(allowed);
  expect(authorizedPartiesFor(origin, "production").includes(origin)).toBe(allowed);
});
