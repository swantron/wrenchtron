"use client";

import { useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { setVehicleStatus } from "@/lib/firebase/firestore";
import type { Vehicle, VehicleStatus } from "@/types/firestore";

export const STATUS_LABEL: Record<VehicleStatus, { label: string; className: string }> = {
  // Most vehicles are fine; only the exceptions get a label
  in_service: { label: "", className: "" },
  at_shop: { label: "At shop", className: "font-medium text-amber-700 dark:text-amber-400" },
  down: { label: "Down", className: "font-medium text-red-600 dark:text-red-400" },
};

const OPTIONS: { status: VehicleStatus; label: string }[] = [
  { status: "down", label: "Mark down" },
  { status: "at_shop", label: "At the shop" },
  { status: "in_service", label: "Back in service" },
];

const NOTE_PLACEHOLDER: Partial<Record<VehicleStatus, string>> = {
  down: "Why? e.g. Rear bumper damage — waiting on part",
  at_shop: "Where, and for what? e.g. Brakes at Gallatin Tire",
};

/** Any member can take a vehicle off the road or put it back, with a reason the list shows. */
export function StatusControl({ garageId, vehicle }: { garageId: string; vehicle: Vehicle }) {
  const status = vehicle.status ?? "in_service";
  const { showToast } = useToast();
  const [editing, setEditing] = useState<VehicleStatus | null>(null);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const apply = async (next: VehicleStatus, nextNote?: string) => {
    setSaving(true);
    try {
      const sent = await setVehicleStatus(garageId, vehicle.id!, next, nextNote);
      if (!sent) showToast("Saved on this device. It syncs once you have signal.", "info");
      setEditing(null);
    } catch (error) {
      console.error("Failed to change status:", error);
      showToast("Couldn't change the status. Please try again.", "error");
    } finally {
      setSaving(false);
    }
  };

  const choose = (next: VehicleStatus) => {
    if (next === "in_service") {
      void apply(next);
      return;
    }
    setNote(next === status ? (vehicle.statusNote ?? "") : "");
    setEditing(next);
  };

  return (
    <div className="mt-3">
      <div className="flex flex-wrap gap-2">
        {OPTIONS.map((o) => {
          // One that's running has nothing to go back to
          if (o.status === "in_service" && status === "in_service") return null;
          const current = o.status === status;
          return (
            <button
              key={o.status}
              type="button"
              disabled={saving}
              onClick={() => choose(o.status)}
              className={`min-h-11 rounded-full border px-4 text-sm disabled:opacity-50 ${current || editing === o.status
                ? "border-stone-900 text-stone-900 dark:border-white dark:text-white"
                : "border-stone-300 text-stone-600 hover:border-stone-500 dark:border-stone-700 dark:text-stone-300"
                }`}
            >
              {current && o.status !== "in_service" ? `${o.label} · edit reason` : o.label}
            </button>
          );
        })}
      </div>
      {editing && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void apply(editing, note);
          }}
          className="mt-3 flex max-w-md flex-col gap-2 sm:flex-row"
        >
          <input
            autoFocus
            value={note}
            maxLength={120}
            onChange={(e) => setNote(e.target.value)}
            placeholder={NOTE_PLACEHOLDER[editing]}
            aria-label="Reason"
            className="min-h-11 min-w-0 flex-1 rounded border border-stone-300 bg-white px-3 text-base text-stone-900 focus:border-accent focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-white sm:text-sm dark:focus:border-accent"
          />
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={saving}
              className="min-h-11 rounded bg-stone-900 px-4 text-sm font-medium text-white hover:bg-accent disabled:opacity-50 dark:bg-white dark:text-stone-900 dark:hover:bg-accent dark:hover:text-white"
            >
              Save
            </button>
            <button type="button" onClick={() => setEditing(null)} className="min-h-11 text-sm text-stone-600 dark:text-stone-300">
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
