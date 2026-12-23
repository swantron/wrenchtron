import { ActionItem, nextDueDate } from "@/utils/maintenance";
import Link from "next/link";

interface ActionableItemsProps {
    items: ActionItem[];
    /** Sample data: no Log Service buttons. */
    readOnly?: boolean;
}

export function ActionableItems({ items, readOnly = false }: ActionableItemsProps) {
    if (items.length === 0) return null;
    // Upcoming and "no record yet" items are listed but don't need attention
    const needsAttention = items.filter((i) => i.status === "overdue" || i.status === "due_soon").length;

    return (
        <div className="mb-8">
            <div className="mb-4 flex items-center justify-between">
                <div>
                    <h2 className="text-lg font-semibold text-stone-900 dark:text-white">
                        Upcoming Maintenance
                    </h2>
                    <p className="text-sm text-stone-500 dark:text-stone-400">
                        {needsAttention === 0
                            ? "Nothing needs attention right now"
                            : `${needsAttention} ${needsAttention === 1 ? "item needs" : "items need"} attention`}
                    </p>
                </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((item) => (
                    <div
                        key={item.id}
                        className={`relative overflow-hidden rounded-lg border p-4 transition-all ${item.status === "overdue"
                            ? "border-red-200 bg-red-50 dark:border-red-900/50 dark:bg-red-900/10"
                            : item.status === "due_soon"
                                ? "border-yellow-200 bg-yellow-50 dark:border-yellow-900/50 dark:bg-yellow-900/10"
                                : "border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900"
                            }`}
                    >
                        <div className="flex items-start justify-between">
                            <div>
                                <h3 className="font-semibold text-stone-900 dark:text-white">
                                    {item.serviceName}
                                </h3>
                                <p className="text-sm font-medium text-stone-600 dark:text-stone-300">
                                    {item.vehicleName}
                                    {item.isProjected && (
                                        <span className="ml-2 inline-flex items-center rounded-full bg-stone-100 px-2 py-1 text-[10px] font-medium text-stone-700 ring-1 ring-inset ring-stone-700/10 dark:bg-stone-800 dark:text-white">
                                            Est
                                        </span>
                                    )}
                                </p>
                            </div>
                            <div
                                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${item.status === "overdue"
                                    ? "bg-red-200 text-red-800 dark:bg-red-900 dark:text-red-200"
                                    : item.status === "due_soon"
                                        ? "bg-yellow-200 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200"
                                        : "bg-stone-200 text-stone-800 dark:bg-stone-700 dark:text-stone-300"
                                    }`}
                            >
                                {item.status.replace("_", " ")}
                            </div>
                        </div>

                        <div className="mt-4">
                            <p
                                className={`text-sm font-medium ${item.status === "overdue"
                                    ? "text-red-700 dark:text-red-300"
                                    : item.status === "due_soon"
                                        ? "text-yellow-700 dark:text-yellow-300"
                                        : "text-stone-600 dark:text-stone-400"
                                    }`}
                            >
                                {item.reason}
                            </p>
                            {nextDueDate(item) && (
                                <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                                    Target Date: {nextDueDate(item)!.toLocaleDateString()}
                                </p>
                            )}
                        </div>

                        {/* Action Button */}
                        {!readOnly && (
                        <div className="mt-4 flex justify-end">
                            <Link
                                href={`/maintenance/new?vehicleId=${item.vehicleId}&type=${item.targetMaintenanceType ?? item.serviceName.toLowerCase().replace(/ /g, "_")}`}
                                className={`inline-flex min-h-11 items-center rounded px-3 text-sm font-semibold transition-colors ${item.status === "overdue"
                                    ? "bg-red-600 text-white hover:bg-red-700"
                                    : item.status === "due_soon"
                                        ? "bg-yellow-600 text-white hover:bg-yellow-700"
                                        : "bg-stone-900 text-white hover:bg-accent dark:bg-white dark:text-stone-900 dark:hover:bg-accent dark:hover:text-white"
                                    }`}
                            >
                                Log Service
                            </Link>
                        </div>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
}
