import { describe, expect, it } from "vitest";

import { INITIAL_FIT, nextFit } from "./fitToolbar";

describe("nextFit", () => {
  it("keeps labels while the toolbar fits", () => {
    expect(nextFit(INITIAL_FIT, { scrollWidth: 1000, clientWidth: 1000 })).toBe(
      INITIAL_FIT,
    );
  });

  it("drops labels, then stacks, remembering what each level needed", () => {
    const icons = nextFit(INITIAL_FIT, {
      scrollWidth: 1300,
      clientWidth: 1100,
    });
    expect(icons).toEqual({ level: 1, needed: [1300] });
    const stacked = nextFit(icons, { scrollWidth: 1150, clientWidth: 1000 });
    expect(stacked).toEqual({ level: 2, needed: [1300, 1150] });
    expect(nextFit(stacked, { scrollWidth: 900, clientWidth: 700 })).toBe(
      stacked,
    );
  });

  it("steps back one level only once that level's width is available", () => {
    const stacked = { level: 2 as const, needed: [1300, 1150] };
    expect(nextFit(stacked, { scrollWidth: 1100, clientWidth: 1100 })).toBe(
      stacked,
    );
    const icons = nextFit(stacked, { scrollWidth: 1150, clientWidth: 1150 });
    expect(icons).toEqual({ level: 1, needed: [1300] });
    expect(nextFit(icons, { scrollWidth: 1200, clientWidth: 1250 })).toBe(
      icons,
    );
    expect(nextFit(icons, { scrollWidth: 1300, clientWidth: 1300 })).toEqual(
      INITIAL_FIT,
    );
  });
});
