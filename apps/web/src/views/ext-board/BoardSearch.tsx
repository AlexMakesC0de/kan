import { useRouter } from "next/router";
import { t } from "@lingui/core/macro";
import { useEffect, useRef, useState } from "react";
import { HiMagnifyingGlass, HiXMark } from "react-icons/hi2";

import { useDebounce } from "~/hooks/useDebounce";
import { queryString } from "~/views/ext-reports/shared";

export function useBoardSearchQuery(): string {
  const router = useRouter();
  return queryString(router.query.q) ?? "";
}

export function BoardSearch({ disabled = false }: { disabled?: boolean }) {
  const router = useRouter();
  const current = useBoardSearchQuery();
  const [open, setOpen] = useState(current.length > 0);
  const [value, setValue] = useState(current);
  const [debounced] = useDebounce(value, 200);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (debounced === current) return;
    const query = { ...router.query };
    if (debounced.trim()) query.q = debounced;
    else delete query.q;
    void router.replace({ pathname: router.pathname, query }, undefined, {
      shallow: true,
    });
    // Only the debounced value drives the URL, so other navigation is not overwritten.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const clear = () => {
    setValue("");
    setOpen(false);
  };

  // Stays mounted while disabled, so the query is kept for views that use it.
  if (!open || disabled)
    return (
      <button
        type="button"
        aria-label={t`Search cards`}
        disabled={disabled}
        title={disabled ? t`Not available in this view` : undefined}
        onClick={() => setOpen(true)}
        className="flex h-[30px] items-center rounded-md border border-light-600 bg-light-50 px-2 text-light-900 hover:text-light-1000 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:text-light-900 dark:border-dark-600 dark:bg-dark-50 dark:text-dark-900 dark:hover:text-dark-1000 dark:disabled:hover:text-dark-900"
      >
        <HiMagnifyingGlass className="h-4 w-4" />
      </button>
    );

  return (
    <div className="flex h-[30px] items-center gap-1 rounded-md border border-light-600 bg-light-50 px-2 dark:border-dark-600 dark:bg-dark-50">
      <HiMagnifyingGlass className="h-4 w-4 shrink-0 text-light-900 dark:text-dark-900" />
      <input
        ref={inputRef}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") clear();
        }}
        placeholder={t`Search cards`}
        aria-label={t`Search cards`}
        className="w-32 border-0 bg-transparent p-0 text-xs text-neutral-900 placeholder:text-light-900 focus:ring-0 sm:w-44 dark:text-dark-1000 dark:placeholder:text-dark-900"
      />
      <button
        type="button"
        aria-label={t`Clear search`}
        onClick={clear}
        className="text-light-900 hover:text-light-1000 dark:text-dark-900 dark:hover:text-dark-1000"
      >
        <HiXMark className="h-4 w-4" />
      </button>
    </div>
  );
}
