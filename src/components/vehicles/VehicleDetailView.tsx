"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import NextImage from "next/image";
import { Sticker } from "@/components/brand/Sticker";
import { History } from "@/components/garage/History";
import { STATUS_LABEL } from "@/components/garage/StatusControl";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { RecallPanel } from "@/components/vehicles/RecallPanel";
import { OdometerRow } from "@/components/vehicles/OdometerRow";
import { ServiceStatusPanel } from "@/components/vehicles/ServiceStatusPanel";
import { useVehiclePhoto } from "@/hooks/useVehiclePhoto";
import type { GarageSite } from "@/types/garage";
import type { Vehicle } from "@/types/firestore";
import type { MaintenanceLog } from "@/types/maintenance";
import { stickerFace, vehicleDue } from "@/utils/due";
import type { ActionItem } from "@/utils/maintenance";
import { downloadCSV, printMaintenanceHistory } from "@/utils/export";
import { formatCost } from "@/utils/format";
import { summaryLogs } from "@/utils/summary";
import { formatMileage, isRoadVehicle, tracksMileage } from "@/utils/vehicleUtils";
import { groupVisits, type Visit } from "@/utils/visits";

function ExportMenu({ vehicle, logs }: { vehicle: Vehicle; logs: MaintenanceLog[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handle = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      ref.current?.querySelector("button")?.focus();
    };
    document.addEventListener("mousedown", handle);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", handle);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex min-h-11 items-center gap-1.5 rounded border border-stone-300 px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50 dark:border-stone-600 dark:text-stone-300 dark:hover:bg-stone-800"
      >
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
        </svg>
        Export
      </button>
      {open && (
        <div className="absolute right-0 top-full z-10 mt-1 w-48 rounded-lg border border-stone-200 bg-white py-1 shadow-lg dark:border-stone-800 dark:bg-stone-900">
          <button
            type="button"
            onClick={() => { downloadCSV(vehicle, logs); setOpen(false); }}
            className="flex min-h-11 w-full items-center gap-2.5 px-4 py-2 text-sm text-stone-700 hover:bg-stone-50 dark:text-stone-300 dark:hover:bg-stone-700"
          >
            <svg className="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            Download CSV
          </button>
          <button
            type="button"
            onClick={() => { printMaintenanceHistory(vehicle, logs); setOpen(false); }}
            className="flex min-h-11 w-full items-center gap-2.5 px-4 py-2 text-sm text-stone-700 hover:bg-stone-50 dark:text-stone-300 dark:hover:bg-stone-700"
          >
            <svg className="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
            </svg>
            Print / Save PDF
          </button>
        </div>
      )}
    </div>
  );
}


/**
 * A vehicle's page: what's due, what was done, and the facts about it. The same
 * for a family car, a mower, and van 117; the demos use it too. What the viewer
 * may change is passed in, so this only draws.
 */
export function VehicleDetailView({
  vehicle,
  logs,
  sites = [],
  showNames = false,
  back,
  actions,
  status,
  children,
  editHref,
  canChange,
  onDelete,
  onResolveRecalls,
  onPhotoView,
  logHrefFor,
  scheduleAction,
  onOdometer,
}: {
  vehicle: Vehicle;
  /** Null while the history loads. What's due shows right away, from the vehicle's summary. */
  logs: MaintenanceLog[] | null;
  sites?: GarageSite[];
  /** Say who logged each visit. */
  showNames?: boolean;
  back: React.ReactNode;
  /** Buttons beside the name. */
  actions?: React.ReactNode;
  /** Controls for taking it off the road. */
  status?: React.ReactNode;
  /** Below everything: the schedule editor, archive and delete. */
  children?: React.ReactNode;
  editHref?: (log: MaintenanceLog) => string;
  canChange?: (visit: Visit) => boolean;
  onDelete?: (visit: Visit) => void;
  onResolveRecalls?: (campaigns: string[]) => void;
  onPhotoView?: (path: string) => void;
  /** Where logging a service goes, if not the log form. Null when it can't be logged. */
  logHrefFor?: ((...items: ActionItem[]) => string) | null;
  /** Beside the schedule's heading. */
  scheduleAction?: React.ReactNode;
  /** Saves a new odometer reading. Leave out where it can't be changed. */
  onOdometer?: (miles: number) => Promise<void>;
}) {
  const photoUrl = useVehiclePhoto(vehicle);
  const visits = useMemo(() => groupVisits(logs ?? []), [logs]);
  const dueLogs = useMemo(() => logs ?? summaryLogs(vehicle), [logs, vehicle]);
  const sticker = stickerFace(useMemo(() => vehicleDue(vehicle, dueLogs), [vehicle, dueLogs]));
  const spent = visits.reduce((sum, visit) => sum + visit.cost, 0);
  const road = isRoadVehicle(vehicle.type);
  const state = STATUS_LABEL[vehicle.status ?? "in_service"];
  const mileage = formatMileage(vehicle.currentMileage, vehicle.type);
  const site = sites.find((s) => s.id === vehicle.siteId)?.name;
  const powertrain = vehicle.powertrain && vehicle.powertrain !== "gas" ? vehicle.powertrain : null;

  const facts: [string, string | undefined | null][] = [
    ["Odometer", onOdometer ? null : mileage && `${mileage} mi`],
    ["Spent so far", spent > 0 ? formatCost(spent) : null],
    ["Site", site],
    ["License plate", vehicle.licensePlate],
    ["VIN", vehicle.vin],
    ["Engine", road ? vehicle.engine : null],
    ["Transmission", road ? vehicle.transmission : null],
    ["Drivetrain", road ? vehicle.drivetrain : null],
  ];
  const shownFacts = facts.filter(([, value]) => value);
  const updatesOdometer = !!onOdometer && tracksMileage(vehicle.type);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {back}
      <div className="mt-2 flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 wrap-anywhere">
          <h1 className="text-3xl font-display text-stone-900 dark:text-white sm:text-4xl">{vehicle.name}</h1>
          <p className="mt-1 text-stone-600 dark:text-stone-400">
            {[vehicle.year, vehicle.make, vehicle.model, vehicle.trim].filter(Boolean).join(" ")}
            {powertrain && (
              <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium capitalize text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300">
                {powertrain}
              </span>
            )}
          </p>
          {state.label && (
            <p className={`mt-2 ${state.className}`}>
              {state.label}
              {vehicle.statusNote && `: ${vehicle.statusNote}`}
            </p>
          )}
          {state.label && status}
        </div>
        <div className="flex flex-wrap gap-2">{actions}</div>
      </div>

      {photoUrl ? (
        <div className="relative mb-14 mt-6">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg sm:aspect-[3/1]">
            <NextImage src={photoUrl} alt={vehicle.name} fill className="object-cover" priority />
          </div>
          <Sticker face={sticker} size="lg" className="absolute -bottom-10 left-4 sm:left-6" />
        </div>
      ) : (
        <Sticker face={sticker} size="lg" className="mt-6" />
      )}

      <div className="mt-8 grid gap-x-12 gap-y-10 lg:grid-cols-3 lg:grid-rows-[auto_1fr]">
        <ServiceStatusPanel vehicle={vehicle} logs={dueLogs} hrefFor={logHrefFor} action={scheduleAction} />

        <div className="min-w-0 lg:col-span-2 lg:row-span-2">
          <div className="mb-2 flex min-h-11 flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-2xl text-stone-900 dark:text-white">History</h2>
            {!!logs?.length && <ExportMenu vehicle={vehicle} logs={logs} />}
          </div>
          {logs === null ? (
            <div className="flex justify-center py-8">
              <LoadingSpinner size="sm" />
            </div>
          ) : (
            <History
              vehicle={vehicle}
              visits={visits}
              showNames={showNames}
              editHref={editHref}
              canChange={canChange}
              onDelete={onDelete}
              onView={onPhotoView}
            />
          )}
        </div>

        <div className="space-y-10">
          {(shownFacts.length > 0 || updatesOdometer) && (
            <section>
              <h2 className="font-display text-2xl text-stone-900 dark:text-white">Details</h2>
              <dl className="mt-2 divide-y divide-stone-200 dark:divide-stone-800">
                {updatesOdometer && <OdometerRow miles={vehicle.currentMileage} shown={mileage} onSave={onOdometer} />}
                {shownFacts.map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-4 py-2 text-sm">
                    <dt className="shrink-0 text-stone-500 dark:text-stone-400">{label}</dt>
                    <dd className="select-text text-right font-medium text-stone-900 wrap-anywhere dark:text-white">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {road && <RecallPanel vehicle={vehicle} onResolve={onResolveRecalls} />}

          {!state.label && status && (
            <section>
              <h2 className="font-display text-2xl text-stone-900 dark:text-white">Off the road?</h2>
              {status}
            </section>
          )}
        </div>
      </div>

      {children}
    </div>
  );
}
