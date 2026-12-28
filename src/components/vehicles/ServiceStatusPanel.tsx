import Link from "next/link";
import type { Vehicle } from "@/types/firestore";
import type { MaintenanceLog } from "@/types/maintenance";
import { hasNoRecord, itemFace, logHref, serviceLabel, vehicleDue } from "@/utils/due";
import { getFullSchedule, type ActionItem } from "@/utils/maintenance";
import { withSchedule } from "@/utils/starterSchedule";
import { tracksMileage } from "@/utils/vehicleUtils";

const DOT: Record<ActionItem["status"], string> = {
  overdue: "bg-red-600",
  due_soon: "bg-amber-400",
  upcoming: "bg-stone-900 dark:bg-stone-300",
};

/** The vehicle's whole schedule, most pressing first. The sticker is its first line. */
export function ServiceStatusPanel({
  vehicle,
  logs,
  hrefFor = logHref,
  action,
}: {
  vehicle: Vehicle;
  logs: MaintenanceLog[];
  /** Where logging a service goes. Null when it can't be logged (archived). */
  hrefFor?: ((...items: ActionItem[]) => string) | null;
  /** Beside the heading. */
  action?: React.ReactNode;
}) {
  const { items } = vehicleDue(vehicle, logs);
  const known = items.filter((item) => !hasNoRecord(item));
  const unknown = items.filter(hasNoRecord);
  // Done recently enough that the engine says nothing about it (winterized last month)
  const quiet = getFullSchedule(withSchedule(vehicle), logs).filter(
    (entry) => !items.some((item) => item.id === `${vehicle.id}-${entry.intervalId}`)
  );

  const lastLine = ({ lastLog }: ActionItem) =>
    lastLog
      ? [
          `Last ${lastLog.date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`,
          tracksMileage(vehicle.type) && lastLog.mileage > 0 && `${lastLog.mileage.toLocaleString()} mi`,
          lastLog.shop,
        ]
          .filter(Boolean)
          .join(", ")
      : "";

  return (
    <section>
      <div className="flex min-h-11 items-center justify-between gap-4">
        <h2 className="font-display text-2xl text-stone-900 dark:text-white">Schedule</h2>
        {action}
      </div>
      {items.length === 0 && quiet.length === 0 && (
        <p className="mt-2 text-sm text-stone-600 dark:text-stone-300">Nothing on it yet.</p>
      )}
      <ul className="mt-2 divide-y divide-stone-200 dark:divide-stone-800">
        {known.map((item) => {
          const face = itemFace(item, vehicle);
          return (
            <li key={item.id} className="py-3">
              <div className="flex items-baseline gap-2">
                <span aria-hidden className={`h-2 w-2 shrink-0 -translate-y-px rounded-full ${DOT[item.status]}`} />
                <span className="min-w-0 flex-1 font-medium text-stone-900 dark:text-white">{face.service}</span>
                <span
                  className={`shrink-0 font-display text-lg leading-none ${item.status === "overdue" ? "text-red-600 dark:text-red-400" : "text-stone-900 dark:text-white"}`}
                >
                  {face.big}
                </span>
              </div>
              {(lastLine(item) || face.small) && (
                <p className="mt-0.5 flex justify-between gap-4 pl-4 text-sm text-stone-500 dark:text-stone-400">
                  <span>{lastLine(item)}</span>
                  <span className="shrink-0">{face.small}</span>
                </p>
              )}
            </li>
          );
        })}
        {quiet.map((entry) => (
          <li key={entry.intervalId} className="flex items-baseline justify-between gap-4 py-3">
            <span className="pl-4 font-medium text-stone-900 dark:text-white">{serviceLabel(entry.name)}</span>
            <span className="shrink-0 text-sm text-stone-500 dark:text-stone-400">{entry.nextLabel}</span>
          </li>
        ))}
      </ul>

      {unknown.length > 0 && (
        <div className="mt-4 rounded-lg border border-dashed border-stone-400 px-4 pb-2 pt-3 dark:border-stone-600">
          <h3 className="font-medium text-stone-900 dark:text-white">No record yet</h3>
          <p className="text-sm text-stone-600 dark:text-stone-300">Log the last time each was done and it starts counting.</p>
          <ul className="mt-1">
            {unknown.map((item) => (
              <li key={item.id} className="flex min-h-11 items-center justify-between gap-4 text-sm">
                <span className="text-stone-800 dark:text-stone-200">{serviceLabel(item.serviceName)}</span>
                {hrefFor && (
                  <Link
                    href={hrefFor(item)}
                    aria-label={`Log the last ${item.serviceName}`}
                    className="inline-flex min-h-11 shrink-0 items-center font-medium text-stone-900 underline decoration-accent underline-offset-4 dark:text-white"
                  >
                    Log the last one
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
