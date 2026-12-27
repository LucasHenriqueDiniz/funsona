import { describe, expect, it } from "vitest";
import { seasonTag } from "./season";

describe("seasonTag", () => {
  it("goes over the turn of the year", () => {
    expect(["2026-12-19T12:00Z", "2026-12-27T12:00Z", "2027-01-02T12:00Z", "2027-01-03T12:00Z"].map((at) => seasonTag(new Date(at)))).toEqual([undefined, "Ano Novo", "Ano Novo", undefined]);
  });

  it("uses the day in Brazil, and not the one of the server", () => {
    // 1 a.m. of the 20th in London is still the 19th in São Paulo.
    expect(seasonTag(new Date("2026-12-20T01:00Z"))).toBeUndefined();
    expect(seasonTag(new Date("2026-12-20T04:00Z"))).toBe("Ano Novo");
  });

  it("knows the weeks before Carnival", () => {
    expect(seasonTag(new Date("2027-02-01T12:00Z"))).toBe("Carnaval");
  });
});
