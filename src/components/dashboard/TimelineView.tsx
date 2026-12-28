import { ActionItem, nextDueDate } from "@/utils/maintenance";
import Link from "next/link";
import { ShowMore } from "@/components/ui/ShowMore";
import { useMemo } from "react";

interface TimelineViewProps {
    items: ActionItem[];
    /** Where logging one vehicle's items goes. */
    hrefFor: (...items: ActionItem[]) => string;
}

interface TimelineGroup {
    title: string;
    items: ActionItem[];
    isOverdue?: boolean;
    /** Folded until opened: further off, or nothing to put on a calendar */
    folded?: boolean;
}

export function TimelineView({ items, hrefFor }: TimelineViewProps) {
    const groups = useMemo(() => {
        const overdue: ActionItem[] = [];
        const upcoming: Record<string, ActionItem[]> = {};
        const later: ActionItem[] = [];
        const noDate: ActionItem[] = [];
        const noRecord: ActionItem[] = [];
        const horizon = new Date();
        horizon.setFullYear(horizon.getFullYear() + 1);

        // Sort items by date first
        const sortedItems = [...items].sort((a, b) => {
            const dateA = nextDueDate(a);
            const dateB = nextDueDate(b);
            if (!dateA && !dateB) return 0;
            if (!dateA) return 1;
            if (!dateB) return -1;
            return dateA.getTime() - dateB.getTime();
        });

        sortedItems.forEach((item) => {
            if (item.status === "overdue") {
                overdue.push(item);
                return;
            }

            const date = nextDueDate(item);
            if (!date) {
                (item.lastLog ? noDate : noRecord).push(item);
                return;
            }
            if (date > horizon) {
                later.push(item);
                return;
            }

            const key = date.toLocaleString("default", { month: "long", year: "numeric" });
            if (!upcoming[key]) {
                upcoming[key] = [];
            }
            upcoming[key].push(item);
        });

        const result: TimelineGroup[] = [];

        if (overdue.length > 0) {
            result.push({
                title: "Overdue",
                items: overdue,
                isOverdue: true,
            });
        }

        // The next two months open, the rest a tap away: 80 vans fill a year
        Object.entries(upcoming).forEach(([title, groupItems], i) => {
            result.push({ title, items: groupItems, folded: i >= 2 });
        });

        if (noDate.length > 0) result.push({ title: "No date set", items: noDate });
        if (later.length > 0) result.push({ title: "More than a year out", items: later, folded: true });
        if (noRecord.length > 0) result.push({ title: "No record yet", items: noRecord, folded: true });

        return result;
    }, [items]);

    if (items.length === 0) {
        return (
            <div className="rounded-lg border border-stone-200 bg-white p-12 text-center dark:border-stone-800 dark:bg-stone-900">
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400">
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                </div>
                <h2 className="text-lg font-semibold text-stone-900 dark:text-white">All Clear!</h2>
                <p className="text-stone-500 dark:text-stone-400">No upcoming maintenance scheduled.</p>
            </div>
        );
    }

    return (
        <div className="relative space-y-8 pl-8 before:absolute before:inset-y-0 before:left-3.5 before:w-0.5 before:bg-stone-200 dark:before:bg-stone-800">
            {groups.map((group) => (
                <div key={group.title} className="relative">
                    <div className={`absolute -left-[2.1rem] flex h-7 w-7 items-center justify-center rounded-full border-4 border-stone-50 dark:border-stone-950 ${group.isOverdue ? "bg-red-500" : "bg-stone-400"
                        }`}>
                        <div className="h-2 w-2 rounded-full bg-white" />
                    </div>

                    {group.folded ? (
                        <details className="group/fold">
                            <summary className="-my-2 flex min-h-11 cursor-pointer list-none items-center gap-2 text-lg font-semibold text-stone-500 dark:text-stone-400 [&::-webkit-details-marker]:hidden">
                                {group.title} ({group.items.length})
                                <span aria-hidden className="text-sm transition-transform group-open/fold:rotate-180">▾</span>
                            </summary>
                            <div className="mt-5">
                                <TimelineRows items={group.items} hrefFor={hrefFor} />
                            </div>
                        </details>
                    ) : (
                        <>
                            <h2 className={`mb-4 text-lg font-semibold ${group.isOverdue ? "text-red-600 dark:text-red-400" : "text-stone-900 dark:text-white"}`}>
                                {group.title}
                            </h2>
                            <TimelineRows items={group.items} hrefFor={hrefFor} />
                        </>
                    )}
                </div>
            ))}
        </div>
    );
}

/** One row per vehicle, with everything this stretch of time holds for it, soonest vehicle first. */
function TimelineRows({ items, hrefFor }: { items: ActionItem[]; hrefFor: (...items: ActionItem[]) => string }) {
    const byVehicle = new Map<string, ActionItem[]>();
    for (const item of items) byVehicle.set(item.vehicleId, [...(byVehicle.get(item.vehicleId) ?? []), item]);
    return (
        <div className="divide-y divide-stone-100 rounded-lg border border-stone-200 bg-white dark:divide-stone-700/50 dark:border-stone-800 dark:bg-stone-900">
            <ShowMore items={[...byVehicle.values()]} step={12}>{(mine) => (
                <div key={mine[0].vehicleId} className="flex items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-stone-900 dark:text-white">{mine[0].vehicleName}</p>
                        {mine.map((item) => {
                            const date = nextDueDate(item);
                            return (
                                <p key={item.id} className="mt-1 text-sm leading-snug text-stone-600 dark:text-stone-300">
                                    {item.serviceName}
                                    <span className="block text-xs text-stone-500 dark:text-stone-400">
                                        {date && `${item.isProjected ? "About " : ""}${date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })} · `}
                                        {item.reason}
                                    </span>
                                </p>
                            );
                        })}
                    </div>
                    <Link
                        href={hrefFor(...mine)}
                        aria-label={`Log service on ${mine[0].vehicleName}`}
                        className="inline-flex min-h-11 shrink-0 items-center rounded bg-stone-100 px-3 text-sm font-semibold text-stone-900 hover:bg-stone-200 dark:bg-stone-800 dark:text-white dark:hover:bg-stone-700"
                    >
                        Log service
                    </Link>
                </div>
            )}</ShowMore>
        </div>
    );
}
