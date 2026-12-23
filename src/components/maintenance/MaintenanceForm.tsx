"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useUnsavedChanges } from "@/hooks/useUnsavedChanges";
import { Timestamp } from "firebase/firestore";
import { useAuth } from "@/hooks/useAuth";
import { addMaintenanceLog, updateMaintenanceLog } from "@/lib/firebase/firestore";
import { tracksMileage } from "@/utils/vehicleUtils";
import { localDate } from "@/utils/format";
import { isMaintenanceTypeApplicable } from "@/utils/maintenance";
import { OilChangeFields } from "./OilChangeFields";
import { TireFields } from "./TireFields";
import { BrakeFields } from "./BrakeFields";
import { PartFields } from "./PartFields";
import { ReceiptUpload } from "./ReceiptUpload";
import type { VehicleType, Powertrain } from "@/types/firestore";
import { maintenanceFormSchema } from "@/lib/validation/maintenanceSchema";
import type {
  MaintenanceLog,
  MaintenanceType,
  OilChangeDetails,
  TireDetails,
  BrakeDetails,
  PartDetails,
} from "@/types/maintenance";

const PART_TYPES: MaintenanceType[] = ["air_filter", "cabin_filter", "spark_plugs", "wiper_blades", "blade_sharpening", "blade_replacement", "belt_replacement", "summerize", "winterize"];

const maintenanceTypes: { value: MaintenanceType; label: string }[] = [
  { value: "oil_change", label: "Oil Change" },
  { value: "belt_replacement", label: "Belt Replacement" },
  { value: "air_filter", label: "Air Filter" },
  { value: "spark_plugs", label: "Spark Plugs" },
  { value: "tire_rotation", label: "Tire Rotation" },
  { value: "tire_replacement", label: "Tire Replacement" },
  { value: "brake_pads", label: "Brake Pads" },
  { value: "brake_rotors", label: "Brake Rotors" },
  { value: "cabin_filter", label: "Cabin Filter" },
  { value: "transmission_fluid", label: "Transmission Fluid" },
  { value: "coolant_flush", label: "Coolant Flush" },
  { value: "battery", label: "Battery" },
  { value: "wiper_blades", label: "Wiper Blades" },
  { value: "alignment", label: "Alignment" },
  { value: "inspection", label: "Inspection" },
  { value: "summerize", label: "Summerize" },
  { value: "winterize", label: "Winterize" },
  { value: "blade_sharpening", label: "Blade Sharpening" },
  { value: "blade_replacement", label: "Blade Replacement" },
  { value: "other", label: "Other" },
];

interface MaintenanceFormProps {
  vehicleId: string;
  vehicleType?: VehicleType;
  powertrain?: Powertrain;
  initialType?: MaintenanceType;
  initialData?: MaintenanceLog;
}

export function MaintenanceForm({
  vehicleId,
  vehicleType,
  powertrain,
  initialType,
  initialData,
}: MaintenanceFormProps) {
  const { user } = useAuth();
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const requiresMileage = tracksMileage(vehicleType ?? "auto");
  const vehicleMeta = { type: vehicleType ?? "auto", powertrain };
  const availableTypes = maintenanceTypes.filter(
    (mt) =>
      mt.value === "other" ||
      mt.value === initialData?.maintenanceType ||
      isMaintenanceTypeApplicable(vehicleMeta, mt.value),
  );

  const [maintenanceType, setMaintenanceType] =
    useState<MaintenanceType>(initialData?.maintenanceType ?? initialType ?? "oil_change");
  const [date, setDate] = useState(localDate(initialData?.date ? (initialData.date as Timestamp).toDate() : new Date()));
  const [mileage, setMileage] = useState(initialData?.mileage.toString() ?? "");
  const [cost, setCost] = useState(initialData?.cost ? (initialData.cost / 100).toString() : "");
  const [shop, setShop] = useState(initialData?.shop ?? "");
  const [notes, setNotes] = useState(initialData?.notes ?? "");
  const [receiptPaths, setReceiptPaths] = useState<string[]>(initialData?.receiptPaths ?? []);
  const [oilDetails, setOilDetails] = useState<OilChangeDetails>(initialData?.details as OilChangeDetails ?? {});
  const [tireDetails, setTireDetails] = useState<TireDetails>(initialData?.details as TireDetails ?? {});
  const [brakeDetails, setBrakeDetails] = useState<BrakeDetails>(initialData?.details as BrakeDetails ?? {});
  const [partDetails, setPartDetails] = useState<PartDetails>(initialData?.details as PartDetails ?? {});
  const [dirty, setDirty] = useState(false);

  useUnsavedChanges(dirty);

  useEffect(() => {
    const firstError = Object.keys(fieldErrors)[0];
    if (firstError) {
      document.getElementById(`mf-${firstError}`)?.focus();
    }
  }, [fieldErrors]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const result = maintenanceFormSchema.safeParse({ date, cost: cost || undefined });
    if (!result.success) {
      const errors: Record<string, string> = {};
      for (const issue of result.error.issues) {
        const key = String(issue.path[0]);
        if (!errors[key]) errors[key] = issue.message;
      }
      setFieldErrors(errors);
      return;
    }

    if (requiresMileage && !mileage) {
      setFieldErrors({ mileage: "Mileage is required" });
      return;
    }
    setFieldErrors({});

    setSaving(true);
    setError("");
    setDirty(false);

    try {
      const costCents = cost ? Math.round(parseFloat(cost) * 100) : 0;
      let details = {};

      if (maintenanceType === "oil_change") {
        details = oilDetails;
      } else if (
        maintenanceType === "tire_rotation" ||
        maintenanceType === "tire_replacement"
      ) {
        details = tireDetails;
      } else if (
        maintenanceType === "brake_pads" ||
        maintenanceType === "brake_rotors"
      ) {
        details = brakeDetails;
      } else if (PART_TYPES.includes(maintenanceType)) {
        details = partDetails;
      }

      const logData: Omit<MaintenanceLog, "id" | "createdAt" | "updatedAt"> = {
        maintenanceType,
        date: Timestamp.fromDate(new Date(date + "T00:00:00")),
        mileage: mileage ? parseInt(mileage) : 0,
        cost: costCents,
        receiptPaths,
        details,
      };

      if (shop) logData.shop = shop;
      if (notes) logData.notes = notes;

      if (initialData?.id) {
        await updateMaintenanceLog(user.uid, vehicleId, initialData.id, logData);
      } else {
        await addMaintenanceLog(user.uid, vehicleId, logData);
      }

      router.push(`/vehicles/detail?id=${vehicleId}`);
    } catch (err) {
      setError("Failed to save maintenance log. Please try again.");
      console.error(err);
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} onChange={() => setDirty(true)} className="space-y-6">
      {error && (
        <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700 dark:bg-red-900/20 dark:text-red-400">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="mf-type" className="block text-sm font-medium text-stone-700 dark:text-stone-300">
            Maintenance Type *
          </label>
          <select
            id="mf-type"
            value={maintenanceType}
            onChange={(e) =>
              setMaintenanceType(e.target.value as MaintenanceType)
            }
            className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
          >
            {availableTypes.map((mt) => (
              <option key={mt.value} value={mt.value}>
                {mt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="mf-date" className="block text-sm font-medium text-stone-700 dark:text-stone-300">
            Date *
          </label>
          <input
            id="mf-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
            required
          />
          {fieldErrors.date && <p className="mt-1 text-xs text-red-600">{fieldErrors.date}</p>}
        </div>

        {requiresMileage && (
          <div>
            <label htmlFor="mf-mileage" className="block text-sm font-medium text-stone-700 dark:text-stone-300">
              Mileage *
            </label>
            <input
              id="mf-mileage"
              type="number"
              value={mileage}
              onChange={(e) => setMileage(e.target.value)}
              min="0"
              className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
              required
            />
            {fieldErrors.mileage && <p className="mt-1 text-xs text-red-600">{fieldErrors.mileage}</p>}
          </div>
        )}

        <div>
          <label htmlFor="mf-cost" className="block text-sm font-medium text-stone-700 dark:text-stone-300">
            Cost ($)
          </label>
          <input
            id="mf-cost"
            type="number"
            value={cost}
            onChange={(e) => setCost(e.target.value)}
            min="0"
            step="0.01"
            placeholder="0.00"
            className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
          />
        </div>

        <div>
          <label htmlFor="mf-shop" className="block text-sm font-medium text-stone-700 dark:text-stone-300">
            Shop / Location
          </label>
          <input
            id="mf-shop"
            type="text"
            value={shop}
            onChange={(e) => setShop(e.target.value)}
            placeholder="e.g. Jiffy Lube"
            className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="mf-notes" className="block text-sm font-medium text-stone-700 dark:text-stone-300">
            Notes
          </label>
          <textarea
            id="mf-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
          />
        </div>
      </div>

      {maintenanceType === "oil_change" && (
        <div className="rounded-lg border border-stone-100 bg-stone-50/50 p-4 dark:border-stone-800 dark:bg-stone-900/20">
          <h3 className="mb-4 text-sm font-semibold text-stone-900 dark:text-white">
            Oil Change Details
          </h3>
          <OilChangeFields details={oilDetails} onChange={setOilDetails} />
        </div>
      )}

      {(maintenanceType === "tire_rotation" ||
        maintenanceType === "tire_replacement") && (
          <div className="rounded-lg border border-stone-100 bg-stone-50/50 p-4 dark:border-stone-800 dark:bg-stone-900/20">
            <h3 className="mb-4 text-sm font-semibold text-stone-900 dark:text-white">
              Tire Service Details
            </h3>
            <TireFields details={tireDetails} onChange={setTireDetails} />
          </div>
        )}

      {(maintenanceType === "brake_pads" ||
        maintenanceType === "brake_rotors") && (
          <div className="rounded-lg border border-stone-100 bg-stone-50/50 p-4 dark:border-stone-800 dark:bg-stone-900/20">
            <h3 className="mb-4 text-sm font-semibold text-stone-900 dark:text-white">
              Brake Service Details
            </h3>
            <BrakeFields details={brakeDetails} onChange={setBrakeDetails} />
          </div>
        )}

      {PART_TYPES.includes(maintenanceType) && (
        <div className="rounded-lg border border-stone-100 bg-stone-50/50 p-4 dark:border-stone-800 dark:bg-stone-900/20">
          <h3 className="mb-4 text-sm font-semibold text-stone-900 dark:text-white">
            Part Details
          </h3>
          <PartFields details={partDetails} onChange={setPartDetails} />
        </div>
      )}

      {user && (
        <ReceiptUpload
          userId={user.uid}
          vehicleId={vehicleId}
          receiptPaths={receiptPaths}
          onUpload={(path) => setReceiptPaths((prev) => [...prev, path])}
          onRemove={(i) =>
            setReceiptPaths((prev) => prev.filter((_, idx) => idx !== i))
          }
        />
      )}

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={saving}
          className="rounded bg-stone-900 text-white hover:bg-accent dark:bg-white dark:text-stone-900 px-4 py-2 text-sm font-medium disabled:opacity-50 dark:hover:bg-accent dark:hover:text-white"
        >
          {saving ? "Saving..." : initialData?.id ? "Update Log" : "Log Maintenance"}
        </button>
        <button
          type="button"
          onClick={() => router.back()}
          className="rounded border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50 dark:border-stone-600 dark:text-stone-300 dark:hover:bg-stone-800"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
