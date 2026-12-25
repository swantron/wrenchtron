"use client";

import { useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { fetchHistory } from "@/lib/firebase/firestore";
import type { Vehicle } from "@/types/firestore";
import type { Garage } from "@/types/garage";
import { localDate } from "@/utils/format";
import { downloadText, historyCsv, vehiclesCsv } from "@/utils/garageExport";

const LINK =
  "inline-flex min-h-11 items-center text-sm text-stone-600 underline underline-offset-4 hover:text-stone-900 disabled:opacity-50 dark:text-stone-300 dark:hover:text-white decoration-accent";

/** The whole garage as CSV: the vehicles, and every job logged on them. */
export function GarageExport({ garageId, garage, vehicles }: { garageId: string; garage: Garage; vehicles: Vehicle[] }) {
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);
  const stamp = localDate(new Date());
  const slug = garage.name.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "garage";

  const exportHistory = async () => {
    setBusy(true);
    try {
      downloadText(`${slug}-service-history-${stamp}.csv`, historyCsv(await fetchHistory(garageId, vehicles), garage.sites));
    } catch (error) {
      console.error("History export failed:", error);
      showToast("Couldn't export the history. Please try again.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-16 border-t border-stone-200 pt-6 dark:border-stone-800">
      <h2 className="text-sm font-semibold text-stone-900 dark:text-white">Your data</h2>
      <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
        Spreadsheets for Excel or Google Sheets. The history links to every photo.
      </p>
      <div className="mt-1 flex flex-wrap gap-x-6">
        <button onClick={() => downloadText(`${slug}-vehicles-${stamp}.csv`, vehiclesCsv(vehicles, garage.sites))} className={LINK}>
          Download vehicles (CSV)
        </button>
        <button onClick={exportHistory} disabled={busy} className={LINK}>
          {busy ? "Gathering history…" : "Download service history (CSV)"}
        </button>
      </div>
    </div>
  );
}
