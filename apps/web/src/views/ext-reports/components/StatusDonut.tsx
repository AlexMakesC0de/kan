import Link from "next/link";
import { t } from "@lingui/core/macro";

import type { ListStatus } from "../shared";
import {
  Panel,
  PanelState,
  STATUS_COLOURS,
  STATUS_ORDER,
  statusLabel,
  workHref,
} from "../shared";

const RADIUS = 60;
const STROKE = 22;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function StatusDonut({
  status,
  isLoading,
  isError,
  boardPublicId,
}: {
  status: Record<ListStatus, number> | undefined;
  isLoading: boolean;
  isError: boolean;
  boardPublicId: string | undefined;
}) {
  const total = status ? STATUS_ORDER.reduce((n, s) => n + status[s], 0) : 0;

  let content;
  if (isLoading) content = <PanelState state="loading" />;
  else if (isError || !status) content = <PanelState state="error" />;
  else if (total === 0)
    content = <PanelState state="empty" emptyText={t`No cards yet.`} />;
  else {
    const segments = STATUS_ORDER.reduce<
      { status: ListStatus; length: number; offset: number }[]
    >((acc, s) => {
      const prev = acc[acc.length - 1];
      const offset = prev ? prev.offset + prev.length : 0;
      return [
        ...acc,
        { status: s, length: (status[s] / total) * CIRCUMFERENCE, offset },
      ];
    }, []);
    content = (
      <div className="flex flex-wrap items-center gap-8">
        <svg
          viewBox="0 0 160 160"
          className="h-40 w-40 shrink-0"
          role="img"
          aria-label={t`Cards by status`}
        >
          <g transform="rotate(-90 80 80)">
            {segments.map(({ status: s, length, offset }) => (
              <circle
                key={s}
                cx="80"
                cy="80"
                r={RADIUS}
                fill="none"
                stroke={STATUS_COLOURS[s]}
                strokeWidth={STROKE}
                strokeDasharray={`${length} ${CIRCUMFERENCE - length}`}
                strokeDashoffset={-offset}
              >
                <title>{`${statusLabel(s)}: ${status[s]}`}</title>
              </circle>
            ))}
          </g>
          <text
            x="80"
            y="78"
            textAnchor="middle"
            className="fill-neutral-900 text-2xl font-bold dark:fill-dark-1000"
          >
            {total}
          </text>
          <text
            x="80"
            y="98"
            textAnchor="middle"
            className="fill-light-900 text-[10px] dark:fill-dark-900"
          >
            {t`total cards`}
          </text>
        </svg>
        <ul className="space-y-2 text-sm">
          {STATUS_ORDER.map((s) => (
            <li key={s}>
              <Link
                href={workHref(boardPublicId, { status: s })}
                className="flex items-center gap-2 text-neutral-900 hover:underline dark:text-dark-1000"
              >
                <span
                  className="h-3 w-3 rounded-sm"
                  style={{ backgroundColor: STATUS_COLOURS[s] }}
                />
                {statusLabel(s)}: {status[s]}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <Panel
      title={t`Status overview`}
      description={t`Every card, grouped by the status of its list.`}
    >
      {content}
    </Panel>
  );
}
