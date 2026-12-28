"use client";

import Link from "next/link";
import NextImage from "next/image";
import { Sticker } from "@/components/brand/Sticker";
import { STATUS_LABEL } from "@/components/garage/StatusControl";
import { useVehiclePhoto } from "@/hooks/useVehiclePhoto";
import type { Vehicle } from "@/types/firestore";
import { hasNoRecord, odometer, serviceLabel, stickerFace, type VehicleDue } from "@/utils/due";

/** The photo, or the model name where one would be. */
function CardPhoto({ vehicle }: { vehicle: Vehicle }) {
  const photoUrl = useVehiclePhoto(vehicle);
  return (
    <div className="relative aspect-video w-full overflow-hidden bg-stone-200 dark:bg-stone-800">
      {photoUrl ? (
        <NextImage src={photoUrl} alt="" fill className="object-cover" />
      ) : (
        <p aria-hidden className="px-4 pt-3 font-display text-6xl leading-[0.9] text-stone-400 wrap-anywhere dark:text-stone-600">
          {vehicle.model || vehicle.make || vehicle.name}
        </p>
      )}
    </div>
  );
}

/** What the sticker leaves out: other pressing jobs, and services nobody has logged. */
function restOf({ items }: VehicleDue): string {
  const pressing = items.slice(1).filter((i) => i.status !== "upcoming").map((i) => serviceLabel(i.serviceName));
  if (pressing.length) return `Also due: ${pressing.join(", ")}`;
  const unknown = items.slice(1).filter(hasNoRecord).length;
  return unknown ? `${unknown} more with no record` : "";
}

export function VehicleCard({
  vehicle,
  due,
  href,
  logHref,
}: {
  vehicle: Vehicle;
  /** Leave out for an archived vehicle. */
  due?: VehicleDue;
  href: string;
  /** Adds the quick-log button. */
  logHref?: string;
}) {
  const status = STATUS_LABEL[vehicle.status ?? "in_service"];
  const rest = due ? restOf(due) : "";

  return (
    <div className="flex flex-col overflow-hidden rounded-lg border border-stone-200 bg-white transition-colors hover:border-stone-400 dark:border-stone-800 dark:bg-stone-900 dark:hover:border-stone-600">
      <Link href={href} className="block flex-1">
        <CardPhoto vehicle={vehicle} />
        <div className="flex gap-4 px-4 pb-4">
          {/* Stuck over the edge of the photo, like it's on the glass */}
          {due && <Sticker face={stickerFace(due)} className="relative -mt-10 shrink-0 self-start" />}
          <div className="min-w-0 pt-3 wrap-anywhere">
            <p className="font-display text-2xl leading-none text-stone-900 dark:text-white">{vehicle.name}</p>
            <p className="mt-1.5 text-sm leading-snug text-stone-600 dark:text-stone-400">
              {[vehicle.year, vehicle.make, vehicle.model].filter(Boolean).join(" ")}
            </p>
            {odometer(vehicle) && <p className="text-sm tabular-nums text-stone-600 dark:text-stone-400">{odometer(vehicle)}</p>}
          </div>
        </div>
        {status.label && (
          <p className={`px-4 pb-3 text-sm ${status.className}`}>
            {status.label}
            {vehicle.statusNote && `: ${vehicle.statusNote}`}
          </p>
        )}
      </Link>
      {logHref && (
        <div className="flex items-center justify-between gap-3 border-t border-stone-200 pl-4 dark:border-stone-800">
          <p className="min-w-0 truncate text-sm text-stone-500 dark:text-stone-400">{rest}</p>
          <Link
            href={logHref}
            aria-label={`Log service on ${vehicle.name}`}
            className="inline-flex min-h-11 shrink-0 items-center px-4 text-sm font-medium text-stone-900 underline decoration-accent underline-offset-4 hover:text-accent dark:text-white"
          >
            Log service
          </Link>
        </div>
      )}
    </div>
  );
}
