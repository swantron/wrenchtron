"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import { useMaintenanceLogs } from "@/hooks/useMaintenanceLogs";
import { useAuth } from "@/hooks/useAuth";
import { deleteMaintenanceLog } from "@/lib/firebase/firestore";
import { getReceiptURL } from "@/lib/firebase/storage";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { useToast } from "@/components/ui/Toast";
import { formatCost } from "@/utils/format";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import type {
  MaintenanceLog,
  MaintenanceType,
  OilChangeDetails,
  TireDetails,
  BrakeDetails,
} from "@/types/maintenance";

const typeLabels: Record<MaintenanceType, string> = {
  oil_change: "Oil Change",
  tire_rotation: "Tire Rotation",
  tire_replacement: "Tire Replacement",
  brake_pads: "Brake Pads",
  brake_rotors: "Brake Rotors",
  air_filter: "Air Filter",
  cabin_filter: "Cabin Filter",
  spark_plugs: "Spark Plugs",
  transmission_fluid: "Transmission Fluid",
  coolant_flush: "Coolant Flush",
  battery: "Battery",
  wiper_blades: "Wiper Blades",
  alignment: "Alignment",
  inspection: "Inspection",
  blade_sharpening: "Blade Sharpening",
  blade_replacement: "Blade Replacement",
  belt_replacement: "Belt Replacement",
  summerize: "Summerize",
  winterize: "Winterize",
  other: "Other",
};

function formatDate(timestamp: { toDate?: () => Date } | undefined): string {
  if (!timestamp || !timestamp.toDate) return "—";
  return timestamp.toDate().toLocaleDateString();
}

function LogDetails({ log }: { log: MaintenanceLog }) {
  const details = log.details as OilChangeDetails & TireDetails & BrakeDetails;
  if (!details || Object.keys(details).length === 0) return null;

  return (
    <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 border-t border-stone-100 pt-3 text-xs dark:border-stone-700/50">
      {log.maintenanceType === "oil_change" && (
        <>
          {details.oilBrand && (
            <p className="text-stone-500 dark:text-stone-400">
              Oil: <span className="text-stone-700 dark:text-stone-300">{details.oilBrand} <span className="whitespace-nowrap">{details.oilWeight}</span></span>
            </p>
          )}
          {details.filterBrand && (
            <p className="text-stone-500 dark:text-stone-400">
              Filter: <span className="text-stone-700 dark:text-stone-300">{details.filterBrand}</span>
            </p>
          )}
        </>
      )}

      {(log.maintenanceType === "tire_rotation" || log.maintenanceType === "tire_replacement") && (
        <>
          {details.positions && details.positions.length > 0 && (
            <p className="col-span-2 text-stone-500 dark:text-stone-400">
              Pos: <span className="text-stone-700 dark:text-stone-300">{details.positions.join(", ")}</span>
            </p>
          )}
          {details.treadDepth && (
            <p className="text-stone-500 dark:text-stone-400">
              Tread: <span className="text-stone-700 dark:text-stone-300">{details.treadDepth}</span>
            </p>
          )}
          {details.pressure && (
            <p className="text-stone-500 dark:text-stone-400">
              PSI: <span className="text-stone-700 dark:text-stone-300">{details.pressure}</span>
            </p>
          )}
        </>
      )}

      {(log.maintenanceType === "brake_pads" || log.maintenanceType === "brake_rotors") && (
        <>
          {details.position && (
            <p className="text-stone-500 dark:text-stone-400">
              Pos: <span className="text-stone-700 dark:text-stone-300 capitalize">{details.position}</span>
            </p>
          )}
          {details.padThickness && (
            <p className="text-stone-500 dark:text-stone-400">
              Pads: <span className="text-stone-700 dark:text-stone-300">{details.padThickness}</span>
            </p>
          )}
          {details.rotorReplaced && (
            <p className="text-stone-500 dark:text-stone-400">
              Rotors: <span className="text-stone-700 dark:text-stone-300">Replaced</span>
            </p>
          )}
        </>
      )}
    </div>
  );
}

function ReceiptGallery({ paths }: { paths: string[] }) {
  const [open, setOpen] = useState(false);
  const [urls, setUrls] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const handleToggle = async () => {
    if (!open && urls.length === 0) {
      setLoading(true);
      const resolved = await Promise.all(
        paths.map((p) => getReceiptURL(p).catch(() => null))
      );
      setUrls(resolved.filter(Boolean) as string[]);
      setLoading(false);
    }
    setOpen((o) => !o);
  };

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={handleToggle}
        className="flex items-center gap-1.5 text-xs font-semibold text-stone-900 hover:text-stone-600 dark:text-white dark:hover:text-stone-300"
      >
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.414a4 4 0 00-5.656-5.656l-6.415 6.415a6 6 0 108.486 8.486L20.5 13" />
        </svg>
        {paths.length} Attachment{paths.length !== 1 ? "s" : ""}
        <svg
          className={`h-3 w-3 transition-transform ${open ? "rotate-180" : ""}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="mt-3">
          {loading ? (
            <LoadingSpinner size="sm" />
          ) : urls.length > 0 ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {urls.map((url, i) => (
                <a
                  key={i}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block overflow-hidden rounded-lg border border-stone-200 dark:border-stone-700"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={url}
                    alt={`Receipt ${i + 1}`}
                    className="aspect-square w-full object-cover transition-opacity hover:opacity-80"
                  />
                </a>
              ))}
            </div>
          ) : (
            <p className="text-xs text-stone-400">Could not load attachments.</p>
          )}
        </div>
      )}
    </div>
  );
}

function LogItem({
  log,
  vehicleId,
  onDelete,
  readOnly,
}: {
  log: MaintenanceLog;
  vehicleId: string;
  onDelete: (logId: string) => Promise<void>;
  readOnly: boolean;
}) {
  const [deleting, setDeleting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleDeleteConfirm = useCallback(async () => {
    setConfirmOpen(false);
    setDeleting(true);
    try {
      await onDelete(log.id!);
    } catch {
      setDeleting(false);
    }
  }, [log.id, onDelete]);

  return (
    <div className="group rounded-lg border border-stone-200 bg-white p-6 transition-all hover:bg-stone-50 dark:border-stone-800 dark:bg-stone-900 dark:hover:bg-stone-700/30">
      <div className="flex items-start justify-between">
        <div className="flex gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-stone-900 dark:bg-stone-800 dark:text-white">
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </div>
          <div>
            <h4 className="text-lg font-semibold text-stone-900 dark:text-white">
              {typeLabels[log.maintenanceType] || log.maintenanceType}
            </h4>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-stone-500 dark:text-stone-400">
              <span className="font-semibold">{formatDate(log.date)}</span>
              {log.mileage > 0 && (
                <>
                  <span>&middot;</span>
                  <span className="font-medium text-stone-900 dark:text-white tabular-nums">{log.mileage.toLocaleString()} mi</span>
                </>
              )}
              {log.shop && (
                <>
                  <span>&middot;</span>
                  <span>{log.shop}</span>
                </>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-start gap-3">
          {!readOnly && (
            <Link
              href={`/maintenance/edit?vehicleId=${vehicleId}&logId=${log.id}`}
              className="rounded-lg p-1.5 text-stone-400 opacity-70 transition-all hover:bg-stone-100 hover:text-stone-600 hover:opacity-100 focus:opacity-100 focus-visible:opacity-100 group-hover:opacity-100 dark:text-stone-500 dark:hover:bg-stone-700 dark:hover:text-stone-300"
              aria-label={`Edit ${typeLabels[log.maintenanceType] || log.maintenanceType} log`}
              title="Edit log"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            </Link>
          )}
          <p className="text-xl font-semibold text-stone-900 dark:text-white tabular-nums">
            {formatCost(log.cost)}
          </p>
          {!readOnly && (
            <button
              onClick={() => setConfirmOpen(true)}
              disabled={deleting}
              className="rounded-lg p-1.5 text-stone-400 opacity-70 transition-all hover:bg-red-50 hover:text-red-500 hover:opacity-100 focus:opacity-100 focus-visible:opacity-100 disabled:opacity-50 group-hover:opacity-100 dark:text-stone-500 dark:hover:bg-red-900/20 dark:hover:text-red-400"
              aria-label={`Delete ${typeLabels[log.maintenanceType] || log.maintenanceType} log`}
              title="Delete log"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          )}
        </div>
      </div>

      <LogDetails log={log} />

      {log.notes && (
        <div className="mt-4 rounded-lg bg-stone-50 p-4 dark:bg-stone-900/50">
          <p className="text-sm font-medium italic text-stone-600 dark:text-stone-400">
            &ldquo;{log.notes}&rdquo;
          </p>
        </div>
      )}

      {log.receiptPaths.length > 0 && (
        <ReceiptGallery paths={log.receiptPaths} />
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Delete Maintenance Log"
        description="This maintenance log cannot be recovered."
        confirmLabel="Delete"
        destructive
        onConfirm={handleDeleteConfirm}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}

export function LogList({
  vehicleId,
  logs: initialLogs,
  readOnly = false,
}: {
  vehicleId: string;
  logs?: MaintenanceLog[];
  /** Sample data: show entries without edit or delete. */
  readOnly?: boolean;
}) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { logs: fetchedLogs, loading: hookLoading } = useMaintenanceLogs(vehicleId);

  const logs = initialLogs || fetchedLogs;
  const loading = initialLogs ? false : hookLoading;

  const handleDelete = async (logId: string) => {
    if (!user) return;
    try {
      await deleteMaintenanceLog(user.uid, vehicleId, logId);
      showToast("Log deleted.", "success");
    } catch {
      showToast("Failed to delete log. Please try again.", "error");
      throw new Error("Delete failed");
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-8">
        <LoadingSpinner size="sm" />
      </div>
    );
  }

  if (logs.length === 0) {
    return (
      <p className="py-4 text-sm text-stone-500 dark:text-stone-400">
        No maintenance logs yet.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {logs.map((log) => (
        <LogItem
          key={log.id}
          log={log}
          vehicleId={vehicleId}
          onDelete={handleDelete}
          readOnly={readOnly}
        />
      ))}
    </div>
  );
}
