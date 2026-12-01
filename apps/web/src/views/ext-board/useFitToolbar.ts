import type { RefObject } from "react";
import { useLayoutEffect, useState } from "react";

import type { FitLevel } from "./fitToolbar";
import { INITIAL_FIT, nextFit } from "./fitToolbar";

// Watches the header and its toolbar, since a toolbar that grows (search opening) does not resize the header.
export function useFitToolbar(
  headerRef: RefObject<HTMLElement | null>,
  toolbarRef: RefObject<HTMLElement | null>,
  enabled: boolean,
): FitLevel {
  const [state, setState] = useState(INITIAL_FIT);

  useLayoutEffect(() => {
    const header = headerRef.current;
    if (!enabled || !header) return;
    const measure = () => setState((current) => nextFit(current, header));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    if (toolbarRef.current) observer.observe(toolbarRef.current);
    return () => observer.disconnect();
  }, [headerRef, toolbarRef, enabled]);

  return state.level;
}
