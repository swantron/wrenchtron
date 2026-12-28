import { useState } from "react";
import type { Vehicle } from "@/types/firestore";
import type { MaintenanceLog } from "@/types/maintenance";
import { calculateActionItems, getFullSchedule, nextDueDate } from "@/utils/maintenance";
import { withSchedule } from "@/utils/starterSchedule";
import { tracksMileage } from "@/utils/vehicleUtils";

interface ServiceStatusPanelProps {
  vehicle: Vehicle;
  logs: MaintenanceLog[];
}

export function ServiceStatusPanel({ vehicle, logs }: ServiceStatusPanelProps) {
  const scheduled = withSchedule(vehicle);
  const items = calculateActionItems(scheduled, logs);
  const fullSchedule = getFullSchedule(scheduled, logs);
  // Out of season these aren't action items, but they're most of a mower's schedule
  const offSeason = fullSchedule.filter(
    (entry) => entry.seasonal && !items.some((item) => item.id === `${vehicle.id}-${entry.intervalId}`)
  );
  const [showFull, setShowFull] = useState(false);

  if (items.length === 0 && fullSchedule.length === 0) {
    return (
      <div className="rounded-lg border border-stone-200 bg-white p-6 dark:border-stone-800 dark:bg-stone-900">
        <h2 className="mb-4 text-sm font-semibold text-stone-500 dark:text-stone-400">
          Service Status
        </h2>
        <p className="text-sm text-stone-500 dark:text-stone-400">No service intervals configured.</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-stone-200 bg-white p-6 dark:border-stone-800 dark:bg-stone-900">
      <h2 className="mb-4 text-sm font-semibold text-stone-500 dark:text-stone-400">
        Service Status
      </h2>
      {items.length === 0 ? (
        <p className="text-sm text-stone-500 dark:text-stone-400">All services up to date.</p>
      ) : (
        <div className="space-y-4">
          {items.map(item => {
            const nextDate = nextDueDate(item);
            // Nothing logged and nothing to count from: unknown, not "all good"
            const dot = item.status === "overdue"
              ? "bg-red-500"
              : item.status === "due_soon"
              ? "bg-amber-500"
              : !item.lastLog
              ? "bg-stone-300 dark:bg-stone-600"
              : "bg-green-500";

            // A past date is overdue, in those words. A schedule with no log
            // says so, instead of inventing a "next" month and also asking
            // you to log the last one.
            const nextLabel = item.status === "overdue"
              ? item.reason
              : !item.lastLog
              ? "No record yet"
              : nextDate
              ? `Next ~${nextDate.toLocaleDateString("default", { month: "short", year: "numeric" })}`
              : "—";

            const lastLine = item.lastLog
              ? `Last: ${item.lastLog.date.toLocaleDateString("default", { month: "short", day: "numeric", year: "numeric" })}${tracksMileage(vehicle.type) && item.lastLog.mileage > 0 ? ` @ ${item.lastLog.mileage.toLocaleString()} mi` : ""}${item.lastLog.shop ? ` · ${item.lastLog.shop}` : ""}`
              : "Log the last one to start tracking";

            return (
              <div key={item.id} className="flex flex-col gap-0.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />
                    <span className="truncate text-sm font-semibold text-stone-900 dark:text-white">
                      {item.serviceName}
                    </span>
                  </div>
                  {item.status !== "overdue" && (
                    <span className="shrink-0 text-right text-xs text-stone-500 dark:text-stone-400">{nextLabel}</span>
                  )}
                </div>
                {/* Its own line: "2,164 miles and 116 days" beside the name cuts the name off */}
                {item.status === "overdue" && (
                  <p className="pl-4 text-xs font-medium text-red-600 dark:text-red-400">{nextLabel}</p>
                )}
                <p className="pl-4 text-xs text-stone-500 dark:text-stone-400">{lastLine}</p>
              </div>
            );
          })}
        </div>
      )}

      {offSeason.length > 0 && (
        <div className="mt-4 space-y-2 border-t border-stone-100 pt-3 dark:border-stone-700">
          {offSeason.map((entry) => (
            <div key={entry.intervalId} className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-stone-900 dark:text-white">{entry.name}</span>
              <span className="shrink-0 text-xs text-stone-500 dark:text-stone-400">{entry.nextLabel}</span>
            </div>
          ))}
        </div>
      )}

      {fullSchedule.some((entry) => !entry.seasonal) && (
        <div className="mt-4 border-t border-stone-100 pt-3 dark:border-stone-700">
          <button
            onClick={() => setShowFull(!showFull)}
            className="-my-2 inline-flex min-h-11 items-center text-xs font-semibold text-stone-500 hover:text-stone-700 dark:text-stone-400 dark:hover:text-stone-200"
          >
            {showFull ? "Hide ▴" : "Show full schedule ▾"}
          </button>
          {showFull && (
            <div className="mt-3 space-y-2">
              {fullSchedule.map(entry => (
                <div key={entry.intervalId} className="flex items-center justify-between gap-2">
                  <span className="text-sm text-stone-700 dark:text-stone-300">{entry.name}</span>
                  <span className="shrink-0 text-xs text-stone-500 dark:text-stone-400">{entry.nextLabel}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
