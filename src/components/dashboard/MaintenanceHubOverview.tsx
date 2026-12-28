import Link from "next/link";
import { ShowMore } from "@/components/ui/ShowMore";
import type { ActionItem } from "@/utils/maintenance";

interface MaintenanceHubOverviewProps {
  actionItems: ActionItem[];
  /** Where logging one vehicle's items goes. */
  hrefFor: (...items: ActionItem[]) => string;
}

function formatSupplyLine(item: ActionItem): string | null {
  const d = item.lastLog?.details as Record<string, unknown> | undefined;
  if (!d) return null;

  const parts: string[] = [];
  if (d.oilBrand && d.oilWeight) parts.push(`${d.oilBrand} ${d.oilWeight}`);
  if (d.oilQuantity) parts.push(`${d.oilQuantity}qt`);
  if (d.filterBrand) parts.push(`${d.filterBrand}${d.filterPartNumber ? ` ${d.filterPartNumber}` : ""} filter`);
  if (d.brand && d.model) parts.push(`${d.brand} ${d.model}`);
  if (d.size) parts.push(String(d.size));
  if (d.brand && d.partNumber) parts.push(`${d.brand} ${d.partNumber}`);
  else if (d.brand && !d.model) parts.push(String(d.brand));

  return parts.length ? parts.join(" · ") : null;
}

export function MaintenanceHubOverview({ actionItems, hrefFor }: MaintenanceHubOverviewProps) {
  const overdue = actionItems.filter((i) => i.status === "overdue");
  const dueSoon = actionItems.filter((i) => i.status === "due_soon");
  // A schedule with nothing logged is setup, not a healthy upcoming service.
  const needsLog = actionItems.filter(
    (i) => !i.lastLog && i.status !== "overdue" && i.status !== "due_soon"
  );

  const supplyItems = actionItems.filter(
    (i) => (i.status === "overdue" || i.status === "due_soon") && formatSupplyLine(i) !== null
  );

  const supplyByVehicle = new Map<string, { vehicleName: string; items: ActionItem[] }>();
  for (const item of supplyItems) {
    if (!supplyByVehicle.has(item.vehicleId)) {
      supplyByVehicle.set(item.vehicleId, { vehicleName: item.vehicleName, items: [] });
    }
    supplyByVehicle.get(item.vehicleId)!.items.push(item);
  }

  const attentionCount = overdue.length + dueSoon.length;

  return (
    <div className="space-y-8">
      <div>
        {/* Green only means something once there are records to go by */}
        {attentionCount === 0 && actionItems.some((i) => i.lastLog) && (
          <div className="rounded-lg border border-green-200 bg-green-50 p-6 text-center dark:border-green-800/50 dark:bg-green-900/20">
            <p className="text-sm font-semibold text-green-700 dark:text-green-400">
              Nothing overdue or due soon
            </p>
          </div>
        )}

        {overdue.length > 0 && <ScheduleSection label="Overdue" items={overdue} hrefFor={hrefFor} />}
        {dueSoon.length > 0 && (
          <div className={overdue.length > 0 ? "mt-6" : ""}>
            <ScheduleSection label="Due soon" items={dueSoon} hrefFor={hrefFor} />
          </div>
        )}
      </div>

      {needsLog.length > 0 && (
        <details className="group rounded-lg border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm text-stone-700 dark:text-stone-300 [&::-webkit-details-marker]:hidden">
            <span>
              {needsLog.length} {needsLog.length === 1 ? "service has" : "services have"} no record yet
            </span>
            <span aria-hidden className="text-stone-500 dark:text-stone-400 transition-transform group-open:rotate-180">▾</span>
          </summary>
          <p className="px-4 pb-3 text-sm text-stone-500 dark:text-stone-400">
            Log the last time each was done to start the clock.
          </p>
          <div className="divide-y divide-stone-100 border-t border-stone-100 dark:divide-stone-700/50 dark:border-stone-800">
            <ShowMore items={needsLog}>{(item) => (
              <div key={item.id} className="flex items-center gap-3 px-4 py-3">
                <div className="h-2 w-2 shrink-0 rounded-full bg-stone-300 dark:bg-stone-600" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-stone-800 dark:text-stone-200">{item.serviceName}</p>
                  <p className="text-xs leading-snug text-stone-500 dark:text-stone-400">{item.vehicleName}</p>
                </div>
                <Link
                  href={hrefFor(item)}
                  className="inline-flex min-h-11 shrink-0 items-center rounded px-3 text-sm font-semibold text-stone-600 hover:bg-stone-50 dark:text-stone-300 dark:hover:bg-stone-700"
                >
                  Log the last one
                </Link>
              </div>
            )}</ShowMore>
          </div>
        </details>
      )}

      {supplyByVehicle.size > 0 && (
        <div>
          <h2 className="mb-4 text-sm font-semibold text-stone-500 dark:text-stone-400">
            What you&apos;ll need
          </h2>
          <div className="space-y-4">
            <ShowMore items={Array.from(supplyByVehicle.values())} step={10}>{({ vehicleName, items }) => (
              <div key={items[0].vehicleId} className="rounded-lg border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
                <p className="mb-3 text-xs font-semibold text-stone-500 dark:text-stone-400">{vehicleName}</p>
                <div className="space-y-2">
                  {items.map((item) => {
                    const supply = formatSupplyLine(item);
                    return (
                      <div key={item.id} className="flex flex-col gap-0.5">
                        <span className="text-sm font-semibold text-stone-800 dark:text-stone-200">{item.serviceName}</span>
                        <span className="text-xs text-stone-500 dark:text-stone-400">{supply}</span>
                        {item.lastLog?.shop && (
                          <span className="text-xs text-stone-500 dark:text-stone-400">Last done at {item.lastLog.shop}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}</ShowMore>
          </div>
        </div>
      )}
    </div>
  );
}

/** One row per vehicle, so a van that needs two jobs is one visit. */
function ScheduleSection({ label, items, hrefFor }: { label: string; items: ActionItem[]; hrefFor: (...items: ActionItem[]) => string }) {
  const byVehicle = new Map<string, ActionItem[]>();
  for (const item of items) byVehicle.set(item.vehicleId, [...(byVehicle.get(item.vehicleId) ?? []), item]);
  return (
    <div>
      <h2 className="mb-2 text-sm font-semibold text-stone-700 dark:text-stone-300">
        {label} <span className="font-normal text-stone-500 dark:text-stone-400">{byVehicle.size}</span>
      </h2>
      <div className="divide-y divide-stone-100 rounded-lg border border-stone-200 bg-white dark:divide-stone-700/50 dark:border-stone-800 dark:bg-stone-900">
        <ShowMore items={[...byVehicle.values()]} step={12}>{(mine) => (
          <div key={mine[0].vehicleId} className="flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-stone-900 dark:text-white">{mine[0].vehicleName}</p>
              {mine.map((item) => (
                <p key={item.id} className="mt-1 flex items-baseline gap-2 text-sm leading-snug text-stone-600 dark:text-stone-300">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${item.status === "overdue" ? "bg-red-500" : "bg-amber-500"}`} />
                  <span>{item.serviceName} · {item.reason}</span>
                </p>
              ))}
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
    </div>
  );
}
