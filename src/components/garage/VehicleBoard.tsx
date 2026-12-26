"use client";

import { useState } from "react";
import Link from "next/link";
import { VehicleCard } from "@/components/vehicles/VehicleCard";
import type { GarageSite } from "@/types/garage";
import { byName, byUrgency, type VehicleDue } from "@/utils/due";
import { lastVisitTitle } from "@/utils/visits";
import { CARD_LIMIT } from "./GarageProvider";
import { Photos } from "./Photos";
import { ago, VehicleTable, type SortKey } from "./VehicleTable";

// The garage's front page: cards for a handful of vehicles, a searchable table
// for a lot of them. Same data, same page; the switch is only how it's drawn.

type View = "cards" | "table";
type Focus = "off_road" | "overdue" | "due_soon";

interface BoardState {
  query: string;
  site: string | null;
  focus: Focus | null;
  attentionOnly: boolean;
  sort: SortKey;
}

const START: BoardState = { query: "", site: null, focus: null, attentionOnly: false, sort: "due" };
/** Search and filters outlive a trip to a vehicle's page and back. Gone on reload. */
const remembered = new Map<string, BoardState>();

const isOffRoad = ({ vehicle }: VehicleDue) => !!vehicle.status && vehicle.status !== "in_service";
const FOCUS: Record<Focus, (d: VehicleDue) => boolean> = {
  off_road: isOffRoad,
  overdue: (d) => d.next?.status === "overdue",
  due_soon: (d) => d.next?.status === "due_soon",
};
const FOCUS_DOT: Record<Focus, string> = { off_road: "bg-stone-500", overdue: "bg-red-500", due_soon: "bg-amber-400" };
const needsAttention = (d: VehicleDue) => isOffRoad(d) || d.next?.status === "overdue" || d.next?.status === "due_soon";

const viewKey = (boardKey: string) => `boardView:${boardKey}`;

function storedView(boardKey: string): View | null {
  try {
    const value = localStorage.getItem(viewKey(boardKey));
    return value === "cards" || value === "table" ? value : null;
  } catch {
    return null;
  }
}

export function VehicleBoard({
  boardKey,
  due,
  sites,
  hrefFor,
  logHrefFor,
  now,
  onPhotoView,
}: {
  /** Which garage this is, for remembering how it was left. */
  boardKey: string;
  due: VehicleDue[];
  sites: GarageSite[];
  hrefFor: (vehicleId: string) => string;
  /** Adds the quick-log button to each card. */
  logHrefFor?: (vehicleId: string) => string;
  now: Date;
  onPhotoView?: (path: string) => void;
}) {
  const [chosenView, setChosenView] = useState<View | null>(() => storedView(boardKey));
  const [state, setState] = useState<BoardState>(() => remembered.get(boardKey) ?? START);
  const update = (change: Partial<BoardState>) => {
    const next = { ...state, ...change };
    remembered.set(boardKey, next);
    setState(next);
  };
  const setView = (view: View) => {
    setChosenView(view);
    try {
      localStorage.setItem(viewKey(boardKey), view);
    } catch {
      // Private mode — the choice just won't persist
    }
  };

  const view = chosenView ?? (due.length > CARD_LIMIT || sites.length > 1 ? "table" : "cards");
  const viewSwitch = (
    <div className="flex shrink-0 gap-4 text-sm" role="group" aria-label="View">
      {(["cards", "table"] as const).map((v) => (
        <button
          key={v}
          type="button"
          onClick={() => setView(v)}
          aria-pressed={view === v}
          className={`min-h-11 border-b-2 ${view === v
            ? "border-accent font-medium text-stone-900 dark:text-white"
            : "border-transparent text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-white"
            }`}
        >
          {v === "cards" ? "Cards" : "Table"}
        </button>
      ))}
    </div>
  );

  if (view === "cards") {
    return (
      <>
        {due.length > 1 && <div className="mb-4 flex justify-end">{viewSwitch}</div>}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {due
            .slice()
            .sort(byUrgency)
            .map(({ vehicle, items }) => (
              <VehicleCard
                key={vehicle.id}
                vehicle={vehicle}
                items={items}
                href={hrefFor(vehicle.id!)}
                logHref={logHrefFor?.(vehicle.id!)}
              />
            ))}
        </div>
      </>
    );
  }

  const site = sites.some((s) => s.id === state.site) ? state.site : null;
  const scoped = site ? due.filter((d) => d.vehicle.siteId === site) : due;
  const siteName = (id: string | undefined) => sites.find((s) => s.id === id)?.name ?? "";
  const q = state.query.trim().toLowerCase();
  const rows = scoped
    .filter((d) => !state.attentionOnly || needsAttention(d))
    .filter((d) => !state.focus || FOCUS[state.focus](d))
    .filter(({ vehicle: v }) =>
      !q || [v.name, v.licensePlate, v.vin, v.year, v.make, v.model, siteName(v.siteId)].join(" ").toLowerCase().includes(q)
    )
    .sort((a, b) => (state.sort === "due" ? byUrgency(a, b) : byName(a.vehicle, b.vehicle)));

  const monthAgo = now.getTime() - 30 * 24 * 60 * 60 * 1000;
  const serviced = scoped.filter((d) => (d.vehicle.lastVisit?.date?.toMillis?.() ?? 0) >= monthAgo).length;
  const stats: { value: number; label: string; focus?: Focus }[] = [
    { value: scoped.length, label: scoped.length === 1 ? "vehicle" : "vehicles" },
    { value: scoped.filter(FOCUS.off_road).length, label: "off the road", focus: "off_road" },
    { value: scoped.filter(FOCUS.overdue).length, label: "overdue", focus: "overdue" },
    { value: scoped.filter(FOCUS.due_soon).length, label: "due soon", focus: "due_soon" },
    { value: serviced, label: "serviced, last 30 days" },
  ];

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-x-3 gap-y-2 border-y border-stone-200 py-3 dark:border-stone-800 sm:gap-x-6">
        {stats.map(({ value, label, focus }) => {
          const content = (
            <>
              <span className="text-xl font-semibold tabular-nums text-stone-900 dark:text-white">{value.toLocaleString()}</span>
              <span className="text-sm text-stone-500 dark:text-stone-400">{label}</span>
            </>
          );
          if (!focus) {
            return (
              <p key={label} className="flex items-baseline gap-1.5">
                {content}
              </p>
            );
          }
          const active = state.focus === focus;
          // Filters look like buttons, with the same dot colors as the list
          return (
            <button
              key={label}
              type="button"
              onClick={() => update({ focus: active ? null : focus })}
              aria-pressed={active}
              title={active ? "Show all vehicles" : `Show only vehicles ${label}`}
              className={`flex min-h-11 items-center gap-1.5 rounded-full border px-3 ${active
                ? "border-stone-900 bg-stone-900 dark:border-white dark:bg-white [&_*]:!text-white dark:[&_*]:!text-stone-900"
                : "border-stone-300 hover:border-stone-500 dark:border-stone-700 dark:hover:border-stone-500"
                }`}
            >
              <span aria-hidden className={`h-2 w-2 rounded-full ${FOCUS_DOT[focus]}`} />
              {content}
              {active && <span aria-hidden className="ml-0.5 text-sm">×</span>}
            </button>
          );
        })}
      </div>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_280px]">
        <section className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            {sites.length > 0 && (
              <nav className="flex flex-wrap gap-x-4 text-sm" aria-label="Site">
                {[null, ...sites].map((s) => {
                  const active = site === (s?.id ?? null);
                  const count = s ? due.filter((d) => d.vehicle.siteId === s.id).length : due.length;
                  return (
                    <button
                      key={s?.id ?? "all"}
                      type="button"
                      onClick={() => update({ site: s?.id ?? null })}
                      aria-pressed={active}
                      className={`min-h-11 border-b-2 ${active
                        ? "border-accent font-medium text-stone-900 dark:text-white"
                        : "border-transparent text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-white"
                        }`}
                    >
                      {s?.name ?? "All sites"} <span className="tabular-nums text-stone-500 dark:text-stone-400">{count}</span>
                    </button>
                  );
                })}
              </nav>
            )}
            {viewSwitch}
            <div className="flex w-full flex-col gap-x-4 gap-y-3 sm:flex-row sm:items-center">
              <input
                type="search"
                value={state.query}
                onChange={(e) => update({ query: e.target.value })}
                placeholder="Name, plate, VIN, or model"
                aria-label="Search vehicles"
                className="min-h-11 w-full rounded border border-stone-300 bg-white px-3 text-base text-stone-900 placeholder-stone-400 focus:border-accent focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-white sm:w-72 sm:text-sm dark:focus:border-accent"
              />
              <label className="flex min-h-11 shrink-0 items-center gap-2 text-sm text-stone-600 dark:text-stone-300">
                <input
                  type="checkbox"
                  checked={state.attentionOnly}
                  onChange={(e) => update({ attentionOnly: e.target.checked })}
                  className="h-5 w-5 accent-accent"
                />
                Needs attention ({scoped.filter(needsAttention).length})
              </label>
            </div>
          </div>
          <VehicleTable
            // Back to the first page when the list being paged through changes
            key={`${q}:${site}:${state.focus}:${state.attentionOnly}`}
            rows={rows}
            sites={sites}
            sort={state.sort}
            onSort={(sort) => update({ sort })}
            hrefFor={hrefFor}
            now={now}
          />
        </section>
        <aside className="min-w-0">
          <RecentWork rows={rows} siteName={siteName} hrefFor={hrefFor} now={now} onPhotoView={onPhotoView} />
        </aside>
      </div>
    </>
  );
}

function RecentWork({
  rows,
  siteName,
  hrefFor,
  now,
  onPhotoView,
}: {
  rows: VehicleDue[];
  siteName: (id: string | undefined) => string;
  hrefFor: (vehicleId: string) => string;
  now: Date;
  onPhotoView?: (path: string) => void;
}) {
  const recent = rows
    .flatMap(({ vehicle }) => (vehicle.lastVisit ? [{ vehicle, visit: vehicle.lastVisit }] : []))
    .sort((a, b) => (b.visit.date?.toMillis?.() ?? 0) - (a.visit.date?.toMillis?.() ?? 0))
    .slice(0, 8);

  return (
    <section className="wrap-anywhere">
      <h2 className="text-sm font-semibold text-stone-900 dark:text-white">Recent work</h2>
      <p className="text-sm text-stone-500 dark:text-stone-400">The latest visit on each vehicle.</p>
      {recent.length === 0 && <p className="mt-4 text-sm text-stone-500 dark:text-stone-400">Nothing logged yet.</p>}
      <ol className="mt-4 divide-y divide-stone-200 dark:divide-stone-800">
        {recent.map(({ vehicle, visit }) => {
          const date = visit.date?.toDate?.() ?? now;
          const title = lastVisitTitle(visit);
          const where = [visit.loggedBy?.name, visit.shop || siteName(visit.siteId)].filter(Boolean).join(", ");
          return (
            <li key={vehicle.id} className="py-3">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <Link
                  href={hrefFor(vehicle.id!)}
                  prefetch={false}
                  className="font-medium text-stone-900 underline-offset-4 hover:underline dark:text-white"
                >
                  {vehicle.name}
                </Link>
                <span className="shrink-0 tabular-nums text-stone-500 dark:text-stone-400">{ago(date, now)}</span>
              </div>
              <p className="mb-2 text-sm text-stone-600 dark:text-stone-400">{[title, where].filter(Boolean).join(" · ")}</p>
              <Photos photos={visit.photos ?? []} takenAt={date} title={vehicle.name} lines={[title, where]} onView={onPhotoView} />
            </li>
          );
        })}
      </ol>
    </section>
  );
}
