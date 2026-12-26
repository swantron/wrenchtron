"use client";

import { useState } from "react";
import Link from "next/link";
import { getFileURL } from "@/lib/firebase/storage";
import type { MaintenanceLog } from "@/types/maintenance";
import type { Vehicle } from "@/types/firestore";
import { formatDetails } from "@/utils/export";
import { formatCost } from "@/utils/format";
import { logTitle, visitTitle, type Visit } from "@/utils/visits";
import { Photos } from "./Photos";

const ACTION =
  "text-stone-500 underline-offset-4 hover:text-stone-900 hover:underline dark:text-stone-400 dark:hover:text-white";

const longDate = (date: Date) =>
  date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

/** Attachments that couldn't be turned into photos when the garage moved, still reachable by path. */
function OldAttachments({ paths }: { paths: string[] }) {
  const [failed, setFailed] = useState(false);
  if (!paths.length) return null;
  const open = async (path: string) => {
    try {
      window.open(await getFileURL(path), "_blank", "noopener");
    } catch {
      setFailed(true);
    }
  };
  return (
    <p className="mt-2 flex flex-wrap gap-3 text-sm">
      {paths.map((path, i) => (
        <button key={path} type="button" onClick={() => open(path)} className={ACTION}>
          Attachment {i + 1}
        </button>
      ))}
      {failed && <span className="text-stone-500 dark:text-stone-400">Couldn&apos;t load it.</span>}
    </p>
  );
}

/** A vehicle's history, one entry per visit. The same list for a mower and for van 117. */
export function History({
  vehicle,
  visits,
  showNames,
  editHref,
  canChange,
  onDelete,
  onView,
}: {
  vehicle: Vehicle;
  visits: Visit[];
  /** Say who logged each visit. Pointless in a garage of one. */
  showNames: boolean;
  editHref?: (log: MaintenanceLog) => string;
  canChange?: (visit: Visit) => boolean;
  onDelete?: (visit: Visit) => void;
  onView?: (path: string) => void;
}) {
  if (visits.length === 0) {
    return <p className="py-4 text-sm text-stone-500 dark:text-stone-400">Nothing logged yet.</p>;
  }
  return (
    <ol className="wrap-anywhere">
      {visits.map((visit) => {
        const changeable = canChange?.(visit) ?? false;
        const where = [visit.shop, showNames && visit.by ? `logged by ${visit.by}` : ""].filter(Boolean).join(" · ");
        const miles = visit.mileage > 0 ? `${visit.mileage.toLocaleString()} mi` : "";
        return (
          <li
            key={visit.id}
            className="grid gap-x-6 gap-y-1 border-b border-stone-200 py-5 first:pt-0 dark:border-stone-800 sm:grid-cols-[7rem_minmax(0,1fr)]"
          >
            <div className="flex gap-3 text-sm sm:block">
              <p className="font-medium text-stone-900 dark:text-white">{longDate(visit.date)}</p>
              <p className="tabular-nums text-stone-500 dark:text-stone-400">{miles}</p>
            </div>
            <div className="min-w-0">
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="font-semibold text-stone-900 dark:text-white">{visitTitle(visit)}</h3>
                <p className="shrink-0 tabular-nums text-stone-900 dark:text-white">{visit.cost > 0 && formatCost(visit.cost)}</p>
              </div>
              {where && <p className="text-sm text-stone-500 dark:text-stone-400">{where}</p>}
              {visit.logs.map((log) => {
                const details = formatDetails(log);
                return details ? (
                  <p key={log.id} className="mt-1 text-sm text-stone-600 dark:text-stone-300">
                    {visit.logs.length > 1 && `${logTitle(log)}: `}
                    {details}
                  </p>
                ) : null;
              })}
              {visit.notes.map((note) => (
                <p key={note} className="mt-1 whitespace-pre-line text-sm text-stone-700 dark:text-stone-300">
                  {note}
                </p>
              ))}
              {visit.photos.length > 0 && (
                <div className="mt-3">
                  <Photos
                    photos={visit.photos}
                    takenAt={visit.date}
                    title={vehicle.name}
                    lines={[[visitTitle(visit), longDate(visit.date), miles].filter(Boolean).join(" · "), where]}
                    size="md"
                    onView={onView}
                  />
                </div>
              )}
              <OldAttachments paths={visit.logs.flatMap((l) => l.receiptPaths ?? [])} />
              {changeable && (
                <p className="mt-1 flex flex-wrap gap-x-4 text-sm">
                  {editHref &&
                    visit.logs.map((log) => (
                      <Link key={log.id} href={editHref(log)} className={`inline-flex min-h-11 items-center ${ACTION}`}>
                        {visit.logs.length > 1 ? `Edit ${logTitle(log).toLowerCase()}` : "Edit"}
                      </Link>
                    ))}
                  {onDelete && (
                    <button
                      type="button"
                      onClick={() => onDelete(visit)}
                      className="inline-flex min-h-11 items-center text-stone-500 underline-offset-4 hover:text-red-600 hover:underline dark:text-stone-400 dark:hover:text-red-400"
                    >
                      Delete
                    </button>
                  )}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
