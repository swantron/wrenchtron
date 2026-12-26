"use client";

import Link from "next/link";
import NextImage from "next/image";
import { STATUS_LABEL } from "@/components/garage/StatusControl";
import { useVehiclePhoto } from "@/hooks/useVehiclePhoto";
import type { Vehicle } from "@/types/firestore";
import type { ActionItem } from "@/utils/maintenance";
import { withSchedule } from "@/utils/starterSchedule";
import { getVehicleTypeLabel, formatMileage } from "@/utils/vehicleUtils";

function ServiceStatusStrip({ items, scheduled }: { items: ActionItem[]; scheduled: boolean }) {
  if (items.length === 0) {
    return <p className="text-xs text-stone-600 dark:text-stone-400">{scheduled ? "Nothing due this season" : "No services tracked"}</p>;
  }
  const shown = items.slice(0, 3);
  return (
    <div className="space-y-2">
      {shown.map(item => {
        const unknown = !item.lastLog && item.status === "upcoming";
        const dot = item.status === "overdue" ? "bg-red-500"
          : item.status === "due_soon" ? "bg-amber-500"
          : unknown ? "bg-stone-400"
          : "bg-green-500";
        return (
          <div key={item.id} className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <div className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />
              <span className="text-sm font-medium text-stone-800 dark:text-stone-200">{item.serviceName}</span>
            </div>
            <span className="max-w-[58%] text-right text-xs leading-snug text-stone-600 dark:text-stone-300">
              {unknown ? "No record yet" : item.reason}
            </span>
          </div>
        );
      })}
      {items.length > 3 && (
        <p className="text-xs text-stone-600 dark:text-stone-400">+{items.length - 3} more</p>
      )}
    </div>
  );
}

export function VehicleCard({
  vehicle,
  items,
  href,
  logHref,
}: {
  vehicle: Vehicle;
  /** What's due, most pressing first. Leave out for an archived vehicle. */
  items?: ActionItem[];
  href: string;
  /** Adds the quick-log button. */
  logHref?: string;
}) {
  const photoUrl = useVehiclePhoto(vehicle);
  const status = STATUS_LABEL[vehicle.status ?? "in_service"];
  const border = items?.[0]?.status === "overdue"
    ? "border-red-400 dark:border-red-600"
    : items?.[0]?.status === "due_soon"
    ? "border-amber-300 dark:border-amber-600"
    : "border-stone-200 dark:border-stone-700";
  const mileage = formatMileage(vehicle.currentMileage, vehicle.type);

  return (
    <div className={`group relative overflow-hidden rounded-lg border bg-white transition-colors hover:border-stone-400 dark:bg-stone-900 dark:hover:border-stone-500 ${border}`}>
      <Link href={href} className="block">
        <div className="relative aspect-video w-full bg-stone-100 dark:bg-stone-900">
          {photoUrl ? (
            <NextImage src={photoUrl} alt={vehicle.name} fill className="object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-stone-500 dark:text-stone-400">
              <svg className="h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M8.25 18.75a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 0 1-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m3 0H21M3.375 14.25h17.25M3.375 14.25a1.125 1.125 0 0 1-1.125-1.125V6.75m18.375 7.5V6.75m0 0a1.125 1.125 0 0 0-1.125-1.125H3.375a1.125 1.125 0 0 0-1.125 1.125m18.375 0V3.375" />
              </svg>
            </div>
          )}
        </div>

        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 wrap-anywhere">
              <div className="text-lg font-semibold text-stone-900 dark:text-white">{vehicle.name}</div>
              <p className="mt-0.5 text-sm text-stone-500 dark:text-stone-400">
                {[vehicle.year, vehicle.make, vehicle.model].filter(Boolean).join(" ")}
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-600 dark:bg-stone-700 dark:text-stone-300">
              {getVehicleTypeLabel(vehicle.type)}
            </span>
          </div>

          {status.label && (
            <p className={`mt-3 text-sm ${status.className}`}>
              {status.label}
              {vehicle.statusNote && ` — ${vehicle.statusNote}`}
            </p>
          )}

          {items && (
            <div className="mt-4">
              <ServiceStatusStrip items={items} scheduled={!!withSchedule(vehicle).serviceIntervals?.length} />
            </div>
          )}

          {(mileage || vehicle.engine) && (
            <div className="mt-3 flex items-center gap-4 text-sm text-stone-600 dark:text-stone-400">
              {mileage && <span>{mileage} mi</span>}
              {vehicle.engine && <span>{vehicle.engine}</span>}
            </div>
          )}
        </div>
      </Link>

      {logHref && (
        <Link
          href={logHref}
          className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-stone-900 text-white hover:bg-accent dark:bg-white dark:text-stone-900 dark:hover:bg-accent dark:hover:text-white"
          aria-label={`Log service on ${vehicle.name}`}
          title="Log service"
        >
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
        </Link>
      )}
    </div>
  );
}
