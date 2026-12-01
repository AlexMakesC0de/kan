import { t } from "@lingui/core/macro";
import { twMerge } from "tailwind-merge";

import type { CalendarRange } from "./week";

export function CalendarRangeSwitch({
  range,
  onChange,
}: {
  range: CalendarRange;
  onChange: (range: CalendarRange) => void;
}) {
  const options: { value: CalendarRange; label: string }[] = [
    { value: "month", label: t`Month` },
    { value: "week", label: t`Week` },
  ];

  return (
    <div
      role="group"
      aria-label={t`Calendar range`}
      className="flex items-center rounded-md border border-light-300 bg-light-50 p-0.5 dark:border-dark-300 dark:bg-dark-50"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={range === option.value}
          onClick={() => onChange(option.value)}
          className={twMerge(
            "rounded-[5px] px-2.5 py-1 text-xs font-semibold text-light-900 hover:text-light-1000 dark:text-dark-900 dark:hover:text-dark-1000",
            range === option.value &&
              "bg-light-200 text-light-1000 dark:bg-dark-200 dark:text-dark-1000",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
