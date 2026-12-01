import { describe, expect, it } from "vitest";

import { matchesCardSearch } from "./search";

const card = {
  title: "Fix login timeout on booking portal",
  cardNumber: 4,
  labels: [{ name: "High" }, { name: "Backend" }],
};

describe("matchesCardSearch", () => {
  it("matches everything for an empty or blank query", () => {
    expect(matchesCardSearch(card, "", "RT")).toBe(true);
    expect(matchesCardSearch(card, "   ", "RT")).toBe(true);
  });

  it("matches title substrings case-insensitively", () => {
    expect(matchesCardSearch(card, "LOGIN time", "RT")).toBe(true);
    expect(matchesCardSearch(card, "invoice", "RT")).toBe(false);
  });

  it("matches the card number as shown", () => {
    expect(matchesCardSearch(card, "rt-4", "RT")).toBe(true);
    expect(matchesCardSearch(card, "RT-5", "RT")).toBe(false);
  });

  it("does not match a number when the workspace has no prefix", () => {
    expect(matchesCardSearch(card, "-4", null)).toBe(false);
  });

  it("matches label names", () => {
    expect(matchesCardSearch(card, "backend", "RT")).toBe(true);
  });

  it("ignores surrounding whitespace in the query", () => {
    expect(matchesCardSearch(card, "  portal ", "RT")).toBe(true);
  });
});
