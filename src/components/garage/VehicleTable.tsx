"use client";

import { useState } from "react";
import Link from "next/link";
import type { GarageSite } from "@/types/garage";
import type { ActionItem } from "@/utils/maintenance";
import { dailyMiles, dueLabel, odometer, type VehicleDue } from "@/utils/due";
import { STATUS_LABEL } from "./StatusControl";

export type SortKey = "name" | "due";

const PAGE = 100;
const DAY_MS = 24 * 60 * 60 * 1000;

const DOT: Record<ActionItem["status"], string> = {
  overdue: "bg-red-500",
  due_soon: "bg-amber-400",
  upcoming: "bg-stone-300 dark:bg-stone-600",
};

export function ago(date: Date, now: Date): string {
  const days = Math.floor((now.getTime() - date.getTime()) / DAY_MS);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 30) return `${days}d ago`;
  const withYear = days > 300 ? ({ year: "numeric" } as const) : {};
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", ...withYear });
}

const sentenceCase = (name: string) => name.charAt(0) + name.slice(1).toLowerCase();

/** The part of a status note before " — ", kept short for a table cell (the full note is its title). */
function shortReason(note: string): string {
  const reason = note.split(" — ")[0];
  return reason.length > 40 ? `${reason.slice(0, 39)}…` : reason;
}

function DueCell({ due }: { due: VehicleDue }) {
  const { next, vehicle } = due;
  const status = vehicle.status ?? "in_service";
  if (status !== "in_service") {
    const { label, className } = STATUS_LABEL[status];
    return (
      <span className={className} title={vehicle.statusNote}>
        {label}
        {vehicle.statusNote && ` — ${shortReason(vehicle.statusNote)}`}
      </span>
    );
  }
  if (!next) return <span className="text-stone-500 dark:text-stone-400">—</span>;
  return (
    <span className="inline-flex items-center gap-2">
      <span className={`h-2 w-2 shrink-0 rounded-full ${DOT[next.status]}`} />
      <span className="text-stone-900 dark:text-stone-100">{sentenceCase(next.serviceName)}</span>
      <span className={next.status === "overdue" ? "text-red-600 dark:text-red-400" : "text-stone-500 dark:text-stone-400"}>
        {dueLabel(next, dailyMiles(vehicle))}
      </span>
    </span>
  );
}

/** One line per vehicle, for a garage too big for cards. */
export function VehicleTable({
  rows,
  sites,
  sort,
  onSort,
  hrefFor,
  now,
}: {
  rows: VehicleDue[];
  sites: GarageSite[];
  sort: SortKey;
  onSort: (sort: SortKey) => void;
  hrefFor: (vehicleId: string) => string;
  now: Date;
}) {
  const [shown, setShown] = useState(PAGE);
  if (rows.length === 0) {
    return <p className="py-10 text-center text-sm text-stone-500 dark:text-stone-400">No vehicles match.</p>;
  }
  const visible = rows.slice(0, shown);
  const siteName = (id: string | undefined) => sites.find((s) => s.id === id)?.name ?? "";
  const modelOf = ({ vehicle }: VehicleDue) => [vehicle.make, vehicle.model].filter(Boolean).join(" ");

  const sortButton = (key: SortKey, label: string) => (
    <button
      type="button"
      onClick={() => onSort(key)}
      aria-pressed={sort === key}
      className={`font-medium hover:text-stone-900 dark:hover:text-white ${sort === key ? "text-stone-900 dark:text-white" : ""}`}
    >
      {label}
      {sort === key && " ↓"}
    </button>
  );

  return (
    <>
      <table className="hidden w-full text-sm md:table">
        <thead>
          <tr className="border-b border-stone-200 text-left text-xs text-stone-500 dark:border-stone-800 dark:text-stone-400">
            <th className="py-2 pr-4 font-medium">{sortButton("name", "Name")}</th>
            <th className="py-2 pr-4 font-medium">Vehicle</th>
            {sites.length > 0 && <th className="py-2 pr-4 font-medium">Site</th>}
            <th className="py-2 pr-4 text-right font-medium">Odometer</th>
            <th className="py-2 pr-4 font-medium">{sortButton("due", "Next due")}</th>
            <th className="py-2 text-right font-medium">Last service</th>
          </tr>
        </thead>
        <tbody>
          {visible.map((due) => {
            const { vehicle } = due;
            const last = vehicle.lastVisit?.date?.toDate?.();
            return (
              <tr
                key={vehicle.id}
                className="relative border-b border-stone-100 hover:bg-stone-100/70 dark:border-stone-900 dark:hover:bg-stone-900"
              >
                <td className="py-2.5 pr-4 font-medium text-stone-900 dark:text-white">
                  {/* The link covers the row, so all of it opens the vehicle */}
                  <Link href={hrefFor(vehicle.id!)} prefetch={false} className="after:absolute after:inset-0 hover:underline">
                    {vehicle.name}
                  </Link>
                </td>
                <td className="py-2.5 pr-4 text-stone-600 dark:text-stone-400">{modelOf(due)}</td>
                {sites.length > 0 && (
                  <td className="py-2.5 pr-4 text-stone-600 dark:text-stone-400">{siteName(vehicle.siteId)}</td>
                )}
                <td className="whitespace-nowrap py-2.5 pr-4 text-right tabular-nums text-stone-600 dark:text-stone-400">
                  {odometer(vehicle).replace(" mi", "") || "—"}
                </td>
                <td className="py-2.5 pr-4">
                  <DueCell due={due} />
                </td>
                <td className="whitespace-nowrap py-2.5 text-right tabular-nums text-stone-500 dark:text-stone-400">
                  {last ? ago(last, now) : "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <ul className="divide-y divide-stone-200 wrap-anywhere dark:divide-stone-800 md:hidden">
        {visible.map((due) => {
          const { vehicle } = due;
          return (
            <li key={vehicle.id}>
              <Link href={hrefFor(vehicle.id!)} prefetch={false} className="block py-3 text-sm">
                <span className="font-medium text-stone-900 dark:text-white">{vehicle.name}</span>
                <span className="mt-0.5 block text-stone-500 dark:text-stone-400">
                  {[modelOf(due), siteName(vehicle.siteId), odometer(vehicle)].filter(Boolean).join(" · ")}
                </span>
                <span className="mt-1 block">
                  <DueCell due={due} />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      {rows.length > shown && (
        <button
          type="button"
          onClick={() => setShown((n) => n + PAGE)}
          className="mt-4 inline-flex min-h-11 items-center rounded border border-stone-300 px-4 text-sm font-medium text-stone-700 hover:border-stone-500 dark:border-stone-700 dark:text-stone-300"
        >
          Show more ({(rows.length - shown).toLocaleString()} left)
        </button>
      )}
    </>
  );
}
