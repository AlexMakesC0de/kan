import { useRouter } from "next/router";

import type { CalendarRange } from "./week";
import { useMediaQuery } from "~/hooks/useMediaQuery";
import { parseCalendarRange } from "./week";

// Week is desktop only; below lg the calendar always shows the compact month.
export function useCalendarRange() {
  const router = useRouter();
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const requested = parseCalendarRange(router.query.range);

  const setRange = (next: CalendarRange) => {
    const query = { ...router.query };
    if (next === "week") query.range = "week";
    else delete query.range;
    void router.replace({ pathname: router.pathname, query }, undefined, {
      shallow: true,
    });
  };

  return {
    range: isDesktop ? requested : ("month" as CalendarRange),
    canSwitch: isDesktop,
    setRange,
  };
}
