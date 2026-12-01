// 0: labelled tabs beside the title; 1: icon-only tabs; 2: icon-only tabs on their own row.
export type FitLevel = 0 | 1 | 2;

export interface FitState {
  level: FitLevel;
  // needed[n]: header width level n needed when it last overflowed.
  needed: number[];
}

export const INITIAL_FIT: FitState = { level: 0, needed: [] };

export function nextFit(
  state: FitState,
  size: { scrollWidth: number; clientWidth: number },
): FitState {
  const { level, needed } = state;
  if (size.scrollWidth > size.clientWidth && level < 2) {
    const next = [...needed];
    next[level] = size.scrollWidth;
    return { level: (level + 1) as FitLevel, needed: next };
  }
  const previous = needed[level - 1];
  if (level > 0 && previous !== undefined && size.clientWidth >= previous)
    return {
      level: (level - 1) as FitLevel,
      needed: needed.slice(0, level - 1),
    };
  return state;
}
