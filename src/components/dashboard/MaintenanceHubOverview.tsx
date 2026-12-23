import Link from "next/link";
import type { ActionItem } from "@/utils/maintenance";

interface MaintenanceHubOverviewProps {
  actionItems: ActionItem[];
  /** Sample data: logging goes to sign-in. */
  readOnly?: boolean;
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

function logHref(item: ActionItem, readOnly: boolean): string {
  if (readOnly) return "/login";
  const type = item.targetMaintenanceType;
  const query = new URLSearchParams({ vehicleId: item.vehicleId });
  if (type) query.set("type", type);
  return `/maintenance/new?${query.toString()}`;
}

export function MaintenanceHubOverview({ actionItems, readOnly = false }: MaintenanceHubOverviewProps) {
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
        {attentionCount === 0 && (
          <div className="rounded-lg border border-green-200 bg-green-50 p-6 text-center dark:border-green-800/50 dark:bg-green-900/20">
            <p className="text-sm font-semibold text-green-700 dark:text-green-400">
              Nothing overdue or due soon
            </p>
          </div>
        )}

        {overdue.length > 0 && <ScheduleSection label="Overdue" items={overdue} readOnly={readOnly} />}
        {dueSoon.length > 0 && (
          <div className={overdue.length > 0 ? "mt-6" : ""}>
            <ScheduleSection label="Due soon" items={dueSoon} readOnly={readOnly} />
          </div>
        )}
      </div>

      {needsLog.length > 0 && (
        <details className="group rounded-lg border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm text-stone-700 dark:text-stone-300 [&::-webkit-details-marker]:hidden">
            <span>
              {needsLog.length} {needsLog.length === 1 ? "service has" : "services have"} no record yet
            </span>
            <span aria-hidden className="text-stone-400 transition-transform group-open:rotate-180">▾</span>
          </summary>
          <p className="px-4 pb-3 text-sm text-stone-500 dark:text-stone-400">
            Log the last time each was done to start the clock.
          </p>
          <div className="divide-y divide-stone-100 border-t border-stone-100 dark:divide-stone-700/50 dark:border-stone-800">
            {needsLog.map((item) => (
              <div key={item.id} className="flex items-center gap-3 px-4 py-3">
                <div className="h-2 w-2 shrink-0 rounded-full bg-stone-300 dark:bg-stone-600" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-stone-800 dark:text-stone-200">{item.serviceName}</p>
                  <p className="text-xs leading-snug text-stone-500 dark:text-stone-400">{item.vehicleName}</p>
                </div>
                <Link
                  href={logHref(item, readOnly)}
                  className="inline-flex min-h-11 shrink-0 items-center rounded px-3 text-sm font-semibold text-stone-600 hover:bg-stone-50 dark:text-stone-300 dark:hover:bg-stone-700"
                >
                  {readOnly ? "Sign in to log" : "Log the last one"}
                </Link>
              </div>
            ))}
          </div>
        </details>
      )}

      {supplyByVehicle.size > 0 && (
        <div>
          <h2 className="mb-4 text-sm font-semibold text-stone-400">
            What You&apos;ll Need
          </h2>
          <div className="space-y-4">
            {Array.from(supplyByVehicle.values()).map(({ vehicleName, items }) => (
              <div key={vehicleName} className="rounded-lg border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
                <p className="mb-3 text-xs font-semibold text-stone-400">{vehicleName}</p>
                <div className="space-y-2">
                  {items.map((item) => {
                    const supply = formatSupplyLine(item);
                    return (
                      <div key={item.id} className="flex flex-col gap-0.5">
                        <span className="text-sm font-semibold text-stone-800 dark:text-stone-200">{item.serviceName}</span>
                        <span className="text-xs text-stone-500 dark:text-stone-400">{supply}</span>
                        {item.lastLog?.shop && (
                          <span className="text-xs text-stone-400 dark:text-stone-500">Last done at {item.lastLog.shop}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ScheduleSection({ label, items, readOnly }: { label: string; items: ActionItem[]; readOnly: boolean }) {
  return (
    <div>
      <p className="mb-2 text-xs font-semibold text-stone-400">{label}</p>
      <div className="divide-y divide-stone-100 rounded-lg border border-stone-200 bg-white dark:divide-stone-700/50 dark:border-stone-800 dark:bg-stone-900">
        {items.map((item) => {
          const dot = item.status === "overdue" ? "bg-red-500" : "bg-amber-500";
          return (
            <div key={item.id} className="flex items-center gap-3 px-4 py-3">
              <div className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-stone-800 dark:text-stone-200">{item.serviceName}</p>
                <p className="text-xs leading-snug text-stone-500 dark:text-stone-400">
                  {item.vehicleName} · {item.reason}
                </p>
              </div>
              <Link
                href={logHref(item, readOnly)}
                className="inline-flex min-h-11 shrink-0 items-center rounded bg-stone-100 px-3 text-sm font-semibold text-stone-900 hover:bg-stone-200 dark:bg-stone-800 dark:text-white dark:hover:bg-stone-700"
              >
                {readOnly ? "Sign in to log" : "Log Service"}
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}
