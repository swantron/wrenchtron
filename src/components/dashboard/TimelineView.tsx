import { ActionItem, nextDueDate } from "@/utils/maintenance";
import Link from "next/link";
import { useMemo } from "react";

interface TimelineViewProps {
    items: ActionItem[];
    /** Sample data: no Log Service buttons. */
    readOnly?: boolean;
}

interface TimelineGroup {
    title: string;
    items: ActionItem[];
    isOverdue?: boolean;
    /** Folded until opened: far off, or nothing to put on a calendar */
    folded?: boolean;
}

export function TimelineView({ items, readOnly = false }: TimelineViewProps) {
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

        Object.entries(upcoming).forEach(([title, groupItems]) => {
            result.push({
                title,
                items: groupItems,
            });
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
                <h3 className="text-lg font-semibold text-stone-900 dark:text-white">All Clear!</h3>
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
                            <summary className="flex min-h-7 cursor-pointer list-none items-center gap-2 text-lg font-semibold text-stone-500 dark:text-stone-400 [&::-webkit-details-marker]:hidden">
                                {group.title} ({group.items.length})
                                <span aria-hidden className="text-sm transition-transform group-open/fold:rotate-180">▾</span>
                            </summary>
                            <div className="mt-4">
                                <TimelineCards items={group.items} readOnly={readOnly} />
                            </div>
                        </details>
                    ) : (
                        <>
                            <h3 className={`mb-4 text-lg font-semibold ${group.isOverdue ? "text-red-600 dark:text-red-400" : "text-stone-900 dark:text-white"}`}>
                                {group.title}
                            </h3>
                            <TimelineCards items={group.items} readOnly={readOnly} />
                        </>
                    )}
                </div>
            ))}
        </div>
    );
}

function TimelineCards({ items, readOnly }: { items: ActionItem[]; readOnly: boolean }) {
    return (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
                <div
                    key={item.id}
                    className="group relative flex flex-col justify-between rounded-lg border border-stone-200 bg-white p-4 transition-all hover:border-stone-400 dark:border-stone-800 dark:bg-stone-900 dark:hover:border-stone-500"
                >
                    <div>
                        <div className="mb-2 flex items-start justify-between">
                            <span className="rounded bg-stone-100 px-2 py-1 text-xs font-semibold text-stone-600 dark:bg-stone-700 dark:text-stone-300">
                                {item.vehicleName}
                            </span>
                            {item.isProjected && (
                                <span className="text-[10px] font-semibold text-stone-900 dark:text-white">EST</span>
                            )}
                        </div>
                        <h4 className="font-semibold text-stone-900 dark:text-white">{item.serviceName}</h4>
                        <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{item.reason}</p>

                        {nextDueDate(item) && (
                            <div className="mt-3 flex items-center gap-2 text-xs font-medium text-stone-600 dark:text-stone-300">
                                <svg className="h-4 w-4 text-stone-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                </svg>
                                {nextDueDate(item)!.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
                            </div>
                        )}
                    </div>

                    {!readOnly && (
                    <div className="mt-4 pt-4 border-t border-stone-100 dark:border-stone-700/50">
                        <Link
                            href={`/maintenance/new?vehicleId=${item.vehicleId}&type=${item.targetMaintenanceType ?? item.serviceName.toLowerCase().replace(/ /g, "_")}`}
                            className="flex min-h-11 w-full items-center justify-center rounded-lg bg-stone-50 text-xs font-semibold text-stone-600 transition-colors hover:bg-stone-100 dark:bg-stone-700/50 dark:text-stone-300 dark:hover:bg-stone-700"
                        >
                            Log Service
                        </Link>
                    </div>
                    )}
                </div>
            ))}
        </div>
    );
}
