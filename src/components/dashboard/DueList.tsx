import Link from "next/link";
import { ShowMore } from "@/components/ui/ShowMore";
import { compare, dailyMiles, dueLabel, expectedDate, hasNoRecord, logHref, serviceLabel, type VehicleDue } from "@/utils/due";
import type { Vehicle } from "@/types/firestore";
import type { ActionItem } from "@/utils/maintenance";

// Everything due across the garage, in the order you'd deal with it: overdue,
// soon, then by month. One list, so there's one place to look.

interface Row {
  due: VehicleDue;
  items: ActionItem[];
}

interface Group {
  title: string;
  tone?: "overdue" | "due_soon";
  hint?: string;
  rows: Row[];
  /** Closed until opened: further off, or nothing to put a date on. */
  folded?: boolean;
}

/** What went in last time, so the parts run needs no digging. */
function supplies(item: ActionItem): string {
  const d = item.lastLog?.details as Record<string, unknown> | undefined;
  if (!d) return "";
  const parts: string[] = [];
  if (d.oilBrand && d.oilWeight) parts.push(`${d.oilBrand} ${d.oilWeight}`);
  if (d.oilQuantity) parts.push(`${d.oilQuantity} qt`);
  if (d.filterBrand) parts.push(`${d.filterBrand}${d.filterPartNumber ? ` ${d.filterPartNumber}` : ""} filter`);
  if (d.brand) parts.push([d.brand, d.model, d.partNumber].filter(Boolean).join(" "));
  if (d.size) parts.push(String(d.size));
  return parts.join(", ");
}

function groupItems(due: VehicleDue[], now: Date): Group[] {
  const pick = (test: (item: ActionItem, vehicle: Vehicle) => boolean): Row[] =>
    due.flatMap((d) => {
      const items = d.items.filter((item) => test(item, d.vehicle));
      return items.length ? [{ due: d, items }] : [];
    });
  const byUrgency = (a: Row, b: Row) => compare(a.due.urgency, b.due.urgency);

  const horizon = new Date(now);
  horizon.setFullYear(horizon.getFullYear() + 1);
  const dateOf = (item: ActionItem, vehicle: Vehicle) => (item.status === "upcoming" ? expectedDate(item, vehicle, now) : undefined);
  const monthOf = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1).getTime();
  const months = [
    ...new Set(
      due.flatMap(({ vehicle, items }) =>
        items.flatMap((item) => {
          const date = dateOf(item, vehicle);
          return date && date <= horizon ? [monthOf(date)] : [];
        })
      )
    ),
  ].sort((a, b) => a - b);

  const groups: Group[] = [
    { title: "Overdue", tone: "overdue", rows: pick((i) => i.status === "overdue").sort(byUrgency) },
    { title: "Due soon", tone: "due_soon", rows: pick((i) => i.status === "due_soon").sort(byUrgency) },
    // The next two months open, the rest a tap away: 80 vans fill a year
    ...months.map((month, i) => ({
      title: new Date(month).toLocaleDateString("en-US", { month: "long", year: "numeric" }),
      rows: pick((item, vehicle) => {
        const date = dateOf(item, vehicle);
        return !!date && date <= horizon && monthOf(date) === month;
      }),
      folded: i >= 2,
    })),
    { title: "More than a year out", rows: pick((i, v) => (dateOf(i, v) ?? now) > horizon), folded: true },
    {
      title: "No date yet",
      hint: "The last one was logged without a mileage. Add it to track these.",
      rows: pick((i, v) => i.status === "upcoming" && !hasNoRecord(i) && !dateOf(i, v)),
      folded: true,
    },
    {
      title: "No record yet",
      hint: "Log the last time each was done and it starts counting.",
      rows: pick(hasNoRecord),
      folded: true,
    },
  ];
  return groups.filter((g) => g.rows.length);
}

export function DueList({
  due,
  now,
  hrefFor = logHref,
}: {
  due: VehicleDue[];
  now: Date;
  /** Where logging one vehicle's items goes, if not the log form. */
  hrefFor?: (...items: ActionItem[]) => string;
}) {
  const groups = groupItems(due, now);
  if (groups.length === 0) {
    return <p className="text-stone-600 dark:text-stone-300">Nothing on a schedule yet. Open a vehicle to set one up.</p>;
  }
  return (
    <div className="space-y-8">
      {groups.map((group) =>
        group.folded ? (
          // Open when it's all there is: a new garage has nothing but "No record yet"
          <details key={group.title} className="group" open={groups.length === 1}>
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden">
              <GroupTitle group={group} />
              <span aria-hidden className="text-stone-500 transition-transform group-open:rotate-180 dark:text-stone-400">▾</span>
            </summary>
            <Rows group={group} hrefFor={hrefFor} />
          </details>
        ) : (
          <section key={group.title}>
            <GroupTitle group={group} />
            <Rows group={group} hrefFor={hrefFor} />
          </section>
        )
      )}
    </div>
  );
}

function GroupTitle({ group }: { group: Group }) {
  const mark = group.tone === "overdue" ? "bg-red-600" : group.tone === "due_soon" ? "bg-amber-400" : null;
  return (
    <h2 className="flex items-center gap-2 font-display text-2xl text-stone-900 dark:text-white">
      {mark && <span aria-hidden className={`h-5 w-1.5 rounded-sm ${mark}`} />}
      {group.title}
      <span className="font-sans text-base font-normal tabular-nums text-stone-500 dark:text-stone-400">{group.rows.length}</span>
    </h2>
  );
}

/** One row per vehicle, so a van that needs two jobs is one visit. */
function Rows({ group, hrefFor }: { group: Group; hrefFor: (...items: ActionItem[]) => string }) {
  return (
    <>
      {group.hint && <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">{group.hint}</p>}
      <div className="mt-2 divide-y divide-stone-200 border-y border-stone-200 dark:divide-stone-800 dark:border-stone-800">
        <ShowMore items={group.rows} step={12}>
          {({ due: { vehicle }, items }) => (
            <div key={vehicle.id} className="flex items-center gap-4 py-3">
              <div className="min-w-0 flex-1 gap-6 sm:grid sm:grid-cols-[12rem_minmax(0,1fr)]">
                <p className="font-semibold text-stone-900 wrap-anywhere dark:text-white">{vehicle.name}</p>
                <div className="space-y-1.5">
                  {items.map((item) => {
                    const parts = group.tone ? supplies(item) : "";
                    return (
                      <div key={item.id} className="text-stone-800 dark:text-stone-200">
                        {serviceLabel(item.serviceName)}
                        {!hasNoRecord(item) && (
                          <span className={item.status === "overdue" ? "text-red-600 dark:text-red-400" : "text-stone-500 dark:text-stone-400"}>
                            {" "}
                            {dueLabel(item, dailyMiles(vehicle))}
                          </span>
                        )}
                        {parts && <p className="text-sm text-stone-500 dark:text-stone-400">Last time: {parts}</p>}
                      </div>
                    );
                  })}
                </div>
              </div>
              <Link
                href={hrefFor(...items)}
                aria-label={`Log service on ${vehicle.name}`}
                className="inline-flex min-h-11 shrink-0 items-center rounded border border-stone-300 px-4 text-sm font-medium text-stone-900 hover:border-stone-900 dark:border-stone-700 dark:text-white dark:hover:border-white"
              >
                Log it
              </Link>
            </div>
          )}
        </ShowMore>
      </div>
    </>
  );
}
