"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Timestamp } from "firebase/firestore";
import { useToast } from "@/components/ui/Toast";
import { useUnsavedChanges } from "@/hooks/useUnsavedChanges";
import { OfflinePhotosError, updateLog } from "@/lib/firebase/firestore";
import type { Vehicle } from "@/types/firestore";
import type { MaintenanceDetails, MaintenanceLog, MaintenanceType } from "@/types/maintenance";
import { TYPE_LABELS } from "@/utils/export";
import { COST_HINT, localDate, MILES_HINT, parseCost, parseMiles } from "@/utils/format";
import { isMaintenanceTypeApplicable } from "@/utils/maintenance";
import { tracksMileage } from "@/utils/vehicleUtils";
import { cleanDetails, DetailFields, hasDetailFields } from "./DetailFields";
import { inputClass, labelClass } from "./LogJobForm";
import { PhotoPicker, PhotoTile, type PhotoDraft } from "./PhotoPicker";

/** Fixing one service that's already in the history. */
export function EditLogForm({ garageId, vehicle, log }: { garageId: string; vehicle: Vehicle; log: MaintenanceLog }) {
  const router = useRouter();
  const { showToast } = useToast();
  const originalDate = localDate(log.date.toDate());
  const [type, setType] = useState<MaintenanceType>(log.maintenanceType);
  const [date, setDate] = useState(originalDate);
  const [mileage, setMileage] = useState(log.mileage ? String(log.mileage) : "");
  const [cost, setCost] = useState(log.cost ? (log.cost / 100).toFixed(2) : "");
  const [shop, setShop] = useState(log.shop ?? "");
  const [notes, setNotes] = useState(log.notes ?? "");
  const [details, setDetails] = useState<MaintenanceDetails>(log.details ?? {});
  const [kept, setKept] = useState(log.photos ?? []);
  const [added, setAdded] = useState<PhotoDraft[]>([]);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  useUnsavedChanges(dirty && !saving);

  const types = (Object.keys(TYPE_LABELS) as MaintenanceType[]).filter(
    (t) => t === "other" || t === log.maintenanceType || isMaintenanceTypeApplicable(vehicle, t)
  );
  const miles = parseMiles(mileage);
  const cents = parseCost(cost);
  const unclear = miles === null ? MILES_HINT : cents === null ? COST_HINT : null;
  const back = `/vehicles/detail?id=${vehicle.id}`;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (miles === null || cents === null) return;
    setSaving(true);
    const [y, m, d] = date.split("-").map(Number);
    try {
      const sent = await updateLog(garageId, vehicle, log, {
        maintenanceType: type,
        // Unchanged, it keeps its time of day, so visits stay in order
        date: date === originalDate ? log.date : Timestamp.fromDate(new Date(y, m - 1, d, 12)),
        mileage: miles,
        cost: cents,
        shop: shop.trim(),
        notes: notes.trim(),
        details: cleanDetails(details),
        photos: kept,
        receiptPaths: log.receiptPaths ?? [],
        newPhotos: added.map(({ file, kind }) => ({ file, kind })),
      });
      showToast(sent ? "Saved." : "Saved on this device. It syncs once you have signal.", sent ? "success" : "info");
      router.replace(back);
    } catch (error) {
      console.error("Failed to save the log:", error);
      showToast(
        error instanceof OfflinePhotosError
          ? "No signal, so the new photos can't upload. Try again when you have signal, or remove them."
          : "Couldn't save. Please try again.",
        "error"
      );
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} onChange={() => setDirty(true)} className="space-y-6">
      <label className="block">
        <span className={labelClass}>Service</span>
        <select
          value={type}
          onChange={(e) => {
            setType(e.target.value as MaintenanceType);
            // Oil weight means nothing on a tire rotation
            setDetails(e.target.value === log.maintenanceType ? (log.details ?? {}) : {});
          }}
          className={inputClass}
        >
          {types.map((t) => (
            <option key={t} value={t}>
              {t === log.maintenanceType && log.title ? log.title : TYPE_LABELS[t]}
            </option>
          ))}
        </select>
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className={labelClass}>Date</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required className={inputClass} />
        </label>
        {tracksMileage(vehicle.type) && (
          <label className="block">
            <span className={labelClass}>Odometer</span>
            <input inputMode="numeric" value={mileage} onChange={(e) => setMileage(e.target.value)} className={inputClass} />
          </label>
        )}
        <label className="block">
          <span className={labelClass}>Shop</span>
          <input value={shop} onChange={(e) => setShop(e.target.value)} maxLength={80} className={inputClass} />
        </label>
        <label className="block">
          <span className={labelClass}>Cost ($)</span>
          <input inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} className={inputClass} />
        </label>
        {unclear && (
          <p role="status" className="col-span-2 -mt-1 text-sm text-amber-700 dark:text-amber-400">
            {unclear}
          </p>
        )}
      </div>

      {hasDetailFields(type) && (
        <div className="rounded-lg border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
          <DetailFields type={type} details={details} onChange={setDetails} />
        </div>
      )}

      <PhotoPicker photos={added} onChange={setAdded} firstKind="part">
        {kept.map((photo) => (
          <PhotoTile key={photo.path} src={photo.url} onRemove={() => setKept(kept.filter((p) => p.path !== photo.path))} />
        ))}
      </PhotoPicker>

      <label className="block">
        <span className={labelClass}>Notes</span>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} maxLength={2000} className={inputClass} />
      </label>

      <div className="flex items-center gap-4">
        <button
          type="submit"
          disabled={saving || !date || !!unclear}
          className="min-h-11 rounded bg-stone-900 px-6 text-sm font-medium text-white hover:bg-accent disabled:opacity-50 dark:bg-white dark:text-stone-900 dark:hover:bg-accent dark:hover:text-white"
        >
          {saving ? "Saving…" : "Save"}
        </button>
        <button type="button" onClick={() => router.push(back)} disabled={saving} className="min-h-11 px-2 text-sm text-stone-600 dark:text-stone-300">
          Cancel
        </button>
      </div>
    </form>
  );
}
