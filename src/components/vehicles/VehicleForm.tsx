"use client";

import { useState, useCallback, useEffect } from "react";
import { useGarage } from "@/components/garage/GarageProvider";
import { useToast } from "@/components/ui/Toast";
import { SEVERE_ANNUAL_MILES, severeDuty } from "@/data/schedulePresets";
import { useRouter } from "next/navigation";
import { useUnsavedChanges } from "@/hooks/useUnsavedChanges";
import { addVehicles, newVehicleId, updateVehicle, type NewVehicle } from "@/lib/firebase/firestore";
import { uploadVehiclePhoto } from "@/lib/firebase/storage";
import type { Vehicle, VehicleType, Powertrain } from "@/types/firestore";
import { VehiclePhotoUpload } from "./VehiclePhotoUpload";
import { tracksMileage, isRoadVehicle } from "@/utils/vehicleUtils";
import { vehicleFormSchema } from "@/lib/validation/vehicleSchema";
import { decodeVin } from "@/lib/nhtsa/decodeVin";
import { starterIntervals } from "@/utils/starterSchedule";

const VIN_VALID_REGEX = /^[A-HJ-NPR-Z0-9]{17}$/;

const vehicleTypes: { value: VehicleType; label: string }[] = [
  { value: "auto", label: "Auto" },
  { value: "motorcycle", label: "Motorcycle" },
  { value: "atv", label: "ATV" },
  { value: "utv", label: "UTV" },
  { value: "mower", label: "Mower" },
  { value: "snowblower", label: "Snowblower" },
  { value: "boat", label: "Boat" },
  { value: "other", label: "Other" },
];

const KNOWN_VEHICLE_TYPES = new Set<string>(vehicleTypes.map((vt) => vt.value));

const powertrainOptions: { value: Powertrain; label: string }[] = [
  { value: "gas", label: "Gas" },
  { value: "electric", label: "Electric" },
  { value: "hybrid", label: "Hybrid" },
];

const TYPES_WITH_POWERTRAIN: VehicleType[] = ["auto", "motorcycle", "atv", "utv", "mower", "snowblower", "boat"];

/** Equipment types (mower, snowblower) only support Gas or Electric — no Hybrid. */
const EQUIPMENT_TYPES: VehicleType[] = ["mower", "snowblower"];

/** Trim placeholder hints per type — helps users know what to enter. */
const TRIM_PLACEHOLDERS: Partial<Record<VehicleType, string>> = {
  auto: "e.g. XSE, Limited",
  motorcycle: "e.g. Touring",
  atv: "e.g. 4-Seater, EPS",
  utv: "e.g. 4-Seater, Premium",
  mower: "e.g. 42\" Deck, 52\" cut",
  snowblower: "e.g. 28\", SHO",
  boat: "e.g. Outboard, I/O",
};

/** Make/Model placeholders for equipment — less car-centric. */
const MAKE_PLACEHOLDERS: Partial<Record<VehicleType, string>> = {
  mower: "e.g. Ego, John Deere",
  snowblower: "e.g. Ariens, Toro",
  boat: "e.g. Yamaha, Mercury",
};
const MODEL_PLACEHOLDERS: Partial<Record<VehicleType, string>> = {
  mower: "e.g. LM2167, X350",
  snowblower: "e.g. Deluxe 28, Storm",
  boat: "e.g. 115 HP, 9.9",
};

const SELECT =
  "mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 min-h-11 text-base sm:text-sm font-normal focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent";

interface VehicleFormProps {
  vehicle?: Vehicle;
}

export function VehicleForm({ vehicle }: VehicleFormProps) {
  const { garageId, garage } = useGarage();
  const { showToast } = useToast();
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [name, setName] = useState(vehicle?.name ?? "");
  const [type, setType] = useState<VehicleType>(
    vehicle?.type && KNOWN_VEHICLE_TYPES.has(vehicle.type) ? vehicle.type : "auto"
  );
  const [powertrain, setPowertrain] = useState<Powertrain>(() => {
    const p = vehicle?.powertrain ?? "gas";
    // Equipment (mower, snowblower) doesn't support hybrid — treat as gas
    if (EQUIPMENT_TYPES.includes(vehicle?.type ?? "auto") && p === "hybrid") return "gas";
    return p;
  });
  const [year, setYear] = useState(vehicle?.year?.toString() ?? "");
  const [make, setMake] = useState(vehicle?.make ?? "");
  const [model, setModel] = useState(vehicle?.model ?? "");
  const [trim, setTrim] = useState(vehicle?.trim ?? "");
  const [engine, setEngine] = useState(vehicle?.engine ?? "");
  const [transmission, setTransmission] = useState(
    vehicle?.transmission ?? ""
  );
  const [drivetrain, setDrivetrain] = useState(vehicle?.drivetrain ?? "");
  const [vin, setVin] = useState(vehicle?.vin ?? "");
  const [licensePlate, setLicensePlate] = useState(
    vehicle?.licensePlate ?? ""
  );
  const [currentMileage, setCurrentMileage] = useState(
    vehicle?.currentMileage?.toString() ?? ""
  );
  const [estimatedAnnualMileage, setEstimatedAnnualMileage] = useState(
    vehicle?.estimatedAnnualMileage?.toString() ?? ""
  );
  const [siteId, setSiteId] = useState(vehicle?.siteId ?? "");
  // "keep" leaves whatever the vehicle's schedule has become
  const [schedule, setSchedule] = useState<"keep" | "standard" | "severe">(vehicle ? "keep" : "standard");
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [vinDecoding, setVinDecoding] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [showSpecs, setShowSpecs] = useState(
    Boolean(vehicle?.engine || vehicle?.transmission || vehicle?.drivetrain)
  );

  useUnsavedChanges(dirty);

  const handleTypeChange = useCallback((newType: VehicleType) => {
    setType(newType);
    // Clear fields that no longer apply when switching type
    if (!isRoadVehicle(newType)) {
      setEngine("");
      setTransmission("");
      setDrivetrain("");
      setVin("");
      setLicensePlate("");
    }
    if (!tracksMileage(newType)) {
      setCurrentMileage("");
      setEstimatedAnnualMileage("");
    }
    // Equipment doesn't have hybrid — reset to gas if currently hybrid
    if (EQUIPMENT_TYPES.includes(newType) && powertrain === "hybrid") {
      setPowertrain("gas");
    }
    // Other type doesn't use Trim
    if (newType === "other") {
      setTrim("");
    }
  }, [powertrain]);

  useEffect(() => {
    const fieldIdMap: Record<string, string> = {
      name: "vf-name",
      type: "vf-type",
      year: "vf-year",
      make: "vf-make",
      model: "vf-model",
      trim: "vf-trim",
      currentMileage: "vf-mileage",
      estimatedAnnualMileage: "vf-annual-mileage",
      engine: "vf-engine",
      transmission: "vf-transmission",
      drivetrain: "vf-drivetrain",
      vin: "vf-vin",
      licensePlate: "vf-plate",
    };
    const firstError = Object.keys(fieldErrors)[0];
    if (firstError) {
      const id = fieldIdMap[firstError] ?? `vf-${firstError}`;
      document.getElementById(id)?.focus();
    }
  }, [fieldErrors]);

  const handleVinDecode = useCallback(async () => {
    const clean = vin.replace(/\s/g, "").toUpperCase();
    if (clean.length !== 17) return;
    setVinDecoding(true);
    try {
      const result = await decodeVin(clean);
      if (result) {
        if (result.make) setMake(result.make);
        if (result.model) setModel(result.model);
        if (result.year) setYear(String(result.year));
        if (result.trim) setTrim(result.trim);
        if (result.engine) setEngine(result.engine);
        if (result.transmission) setTransmission(result.transmission);
      }
    } finally {
      setVinDecoding(false);
    }
  }, [vin]);

  const handleVinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.toUpperCase().replace(/[^A-HJ-NPR-Z0-9]/g, "");
    setVin(val);
    if (fieldErrors.vin) setFieldErrors((prev) => ({ ...prev, vin: "" }));
  };

  const handleVinBlur = () => {
    if (vin.replace(/\s/g, "").length === 17) {
      handleVinDecode();
    }
  };

  const vinLength = vin.length;
  const vinValid = VIN_VALID_REGEX.test(vin);
  const vinBorderClass =
    vinLength === 0
      ? "border-stone-300 dark:border-stone-600"
      : vinLength === 17
        ? vinValid
          ? "border-green-500 focus:border-green-500 focus:ring-green-500"
          : "border-red-500 focus:border-red-500 focus:ring-red-500"
        : "border-stone-300 dark:border-stone-600";

  // An import can leave these empty when the VIN isn't on file. Editing the
  // plate shouldn't demand a year nobody has.
  const wasBlank = (key: string) => !!vehicle && !vehicle[key as keyof Vehicle];

  // A boat or a side-by-side may count hours, or nothing
  const needsMileage = isRoadVehicle(type) && !wasBlank("currentMileage");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!garageId) return;

    const hasOdometer = tracksMileage(type);
    const rawData = {
      name,
      type,
      powertrain: TYPES_WITH_POWERTRAIN.includes(type) ? powertrain : undefined,
      year,
      make,
      model,
      trim: trim || undefined,
      currentMileage: hasOdometer && currentMileage ? currentMileage : undefined,
      estimatedAnnualMileage: estimatedAnnualMileage || undefined,
      engine: engine || undefined,
      transmission: transmission || undefined,
      drivetrain: drivetrain || undefined,
      vin: vin || undefined,
      licensePlate: licensePlate || undefined,
    };

    const result = vehicleFormSchema.safeParse(rawData);
    if (!result.success) {
      const errors: Record<string, string> = {};
      for (const issue of result.error.issues) {
        const key = String(issue.path[0]);
        if (wasBlank(key) && !rawData[key as keyof typeof rawData]) continue;
        if (!errors[key]) errors[key] = issue.message;
      }
      if (needsMileage && !currentMileage) {
        errors.currentMileage = "Mileage is required";
      }
      if (Object.keys(errors).length > 0) {
        setFieldErrors(errors);
        return;
      }
    }
    setFieldErrors({});

    setSaving(true);
    setError("");
    setDirty(false);

    try {
      const data: NewVehicle = {
        name: name.trim(),
        type,
        year: parseInt(year) || 0,
        make: make.trim(),
        model: model.trim(),
        currentMileage: currentMileage ? parseInt(currentMileage) : 0,
        estimatedAnnualMileage: estimatedAnnualMileage ? parseInt(estimatedAnnualMileage) : undefined,
        trim: trim || undefined,
        engine: engine || undefined,
        transmission: transmission || undefined,
        drivetrain: drivetrain || undefined,
        vin: vin || undefined,
        licensePlate: licensePlate || undefined,
        siteId: siteId || undefined,
        powertrain,
        isActive: true,
      };
      if (schedule !== "keep") {
        const preset = schedule === "severe" && type === "auto" ? severeDuty(powertrain) : null;
        data.serviceIntervals = preset ? preset.intervals : starterIntervals({ type, powertrain });
        data.scheduleId = preset?.id;
        // Only holds services tracked by name, and neither schedule has any
        data.intervalSummary = {};
        if (preset && !data.estimatedAnnualMileage) data.estimatedAnnualMileage = SEVERE_ANNUAL_MILES;
      }

      const id = vehicle?.id ?? newVehicleId(garageId);
      if (pendingFile) {
        try {
          const photo = await uploadVehiclePhoto(garageId, id, pendingFile);
          data.photoPath = photo.path;
          data.photoUrl = photo.url;
        } catch (err) {
          console.error("Photo upload failed:", err);
          showToast("The photo didn't upload. Everything else is being saved; add the photo again later.", "error");
        }
      }

      const sent = vehicle?.id
        ? await updateVehicle(garageId, id, data)
        : await addVehicles(garageId, [
            { id, data: Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined)) as NewVehicle },
          ]);
      if (!sent) showToast("Saved on this device. It syncs once you have signal.", "info");
      router.replace(`/vehicles/detail?id=${id}`);
    } catch (err) {
      setError("Failed to save vehicle. Please try again.");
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
          <label htmlFor="vf-name" className="block text-sm font-medium text-stone-700 dark:text-stone-300">
            Name *
          </label>
          <input
            id="vf-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Daily Driver"
            className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 min-h-11 text-base sm:text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
            required
          />
          {fieldErrors.name && <p className="mt-1 text-xs text-red-600">{fieldErrors.name}</p>}
        </div>

        <div>
          <label htmlFor="vf-type" className="block text-sm font-medium text-stone-700 dark:text-stone-300">
            Type *
          </label>
          <select
            id="vf-type"
            value={type}
            onChange={(e) => handleTypeChange(e.target.value as VehicleType)}
            className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 min-h-11 text-base sm:text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
          >
            {vehicleTypes.map((vt) => (
              <option key={vt.value} value={vt.value}>
                {vt.label}
              </option>
            ))}
          </select>
        </div>

        {TYPES_WITH_POWERTRAIN.includes(type) && (
          <div>
            <label htmlFor="vf-powertrain" className="block text-sm font-medium text-stone-700 dark:text-stone-300">
              Powertrain
            </label>
            <select
              id="vf-powertrain"
              value={powertrain}
              onChange={(e) => setPowertrain(e.target.value as Powertrain)}
              className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 min-h-11 text-base sm:text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
            >
              {(EQUIPMENT_TYPES.includes(type)
                ? powertrainOptions.filter((o) => o.value !== "hybrid")
                : powertrainOptions
              ).map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              {EQUIPMENT_TYPES.includes(type)
                ? "Electric mowers and snowblowers have different maintenance needs."
                : "Electric and hybrid vehicles have different maintenance needs."}
            </p>
          </div>
        )}

        <div>
          <label htmlFor="vf-year" className="block text-sm font-medium text-stone-700 dark:text-stone-300">
            Year *
          </label>
          <input
            id="vf-year"
            type="number"
            value={year}
            onChange={(e) => setYear(e.target.value)}
            min="1900"
            max="2100"
            className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 min-h-11 text-base sm:text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
            required={!wasBlank("year")}
          />
          {fieldErrors.year && <p className="mt-1 text-xs text-red-600">{fieldErrors.year}</p>}
        </div>

        <div>
          <label htmlFor="vf-make" className="block text-sm font-medium text-stone-700 dark:text-stone-300">
            Make *
          </label>
          <input
            id="vf-make"
            type="text"
            value={make}
            onChange={(e) => setMake(e.target.value)}
            placeholder={MAKE_PLACEHOLDERS[type] ?? "e.g. Toyota"}
            className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 min-h-11 text-base sm:text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
            required={!wasBlank("make")}
          />
          {fieldErrors.make && <p className="mt-1 text-xs text-red-600">{fieldErrors.make}</p>}
        </div>

        <div>
          <label htmlFor="vf-model" className="block text-sm font-medium text-stone-700 dark:text-stone-300">
            Model *
          </label>
          <input
            id="vf-model"
            type="text"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            placeholder={MODEL_PLACEHOLDERS[type] ?? "e.g. Camry"}
            className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 min-h-11 text-base sm:text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
            required={!wasBlank("model")}
          />
          {fieldErrors.model && <p className="mt-1 text-xs text-red-600">{fieldErrors.model}</p>}
        </div>

        {type !== "other" && (
          <div>
            <label htmlFor="vf-trim" className="block text-sm font-medium text-stone-700 dark:text-stone-300">
              Trim
            </label>
            <input
              id="vf-trim"
              type="text"
              value={trim}
              onChange={(e) => setTrim(e.target.value)}
              placeholder={TRIM_PLACEHOLDERS[type] ?? "e.g. Optional variant"}
              className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 min-h-11 text-base sm:text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
            />
          </div>
        )}

        {tracksMileage(type) && (
          <div>
            <label htmlFor="vf-mileage" className="block text-sm font-medium text-stone-700 dark:text-stone-300">
              Current mileage{needsMileage && " *"}
            </label>
            <input
              id="vf-mileage"
              type="number"
              value={currentMileage}
              onChange={(e) => setCurrentMileage(e.target.value)}
              min="0"
              className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 min-h-11 text-base sm:text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
              required={needsMileage}
            />
            {fieldErrors.currentMileage && <p className="mt-1 text-xs text-red-600">{fieldErrors.currentMileage}</p>}
          </div>
        )}

        {tracksMileage(type) && (
          <div>
            <label htmlFor="vf-annual-mileage" className="block text-sm font-medium text-stone-700 dark:text-stone-300">
              Miles a year
            </label>
            <div className="mt-1 flex rounded-lg">
              <input
                id="vf-annual-mileage"
                type="number"
                value={estimatedAnnualMileage}
                onChange={(e) => setEstimatedAnnualMileage(e.target.value)}
                min="0"
                placeholder="e.g. 12000"
                className="block w-full rounded border border-stone-300 bg-white px-3 py-2 min-h-11 text-base sm:text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
              />
            </div>
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              A rough guess is fine. It turns miles left into a date.
            </p>
          </div>
        )}

        {!tracksMileage(type) && (
          <div className="sm:col-span-2">
            <div className="rounded-lg bg-stone-100 p-3 dark:bg-stone-800">
              <p className="text-sm text-stone-700 dark:text-white">
                {type === "mower" ? "Mowers" : type === "snowblower" ? "Snowblowers" : "This equipment"} typically don&apos;t track mileage. You can track maintenance by date and service type instead.
              </p>
            </div>
          </div>
        )}

        {isRoadVehicle(type) && (
          <>
            <div className="sm:col-span-2">
              <button
                type="button"
                onClick={() => setShowSpecs((open) => !open)}
                className="min-h-11 text-sm font-medium text-stone-900 underline underline-offset-4 dark:text-white decoration-accent"
              >
                {showSpecs ? "Hide engine and drivetrain" : "Engine and drivetrain"}
              </button>
            </div>
            {showSpecs && (
            <>
            <div>
              <label htmlFor="vf-engine" className="block text-sm font-medium text-stone-700 dark:text-stone-300">
                Engine
              </label>
              <input
                id="vf-engine"
                type="text"
                value={engine}
                onChange={(e) => setEngine(e.target.value)}
                placeholder="e.g. 2.5L 4-Cylinder"
                className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 min-h-11 text-base sm:text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
              />
            </div>

            <div>
              <label htmlFor="vf-transmission" className="block text-sm font-medium text-stone-700 dark:text-stone-300">
                Transmission
              </label>
              <input
                id="vf-transmission"
                type="text"
                value={transmission}
                onChange={(e) => setTransmission(e.target.value)}
                placeholder="e.g. 8-Speed Automatic"
                className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 min-h-11 text-base sm:text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
              />
            </div>

            <div>
              <label htmlFor="vf-drivetrain" className="block text-sm font-medium text-stone-700 dark:text-stone-300">
                Drivetrain
              </label>
              <input
                id="vf-drivetrain"
                type="text"
                value={drivetrain}
                onChange={(e) => setDrivetrain(e.target.value)}
                placeholder="e.g. FWD, AWD, 4WD"
                className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 min-h-11 text-base sm:text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
              />
            </div>
            </>
            )}

            <div>
              <label htmlFor="vf-vin" className="block text-sm font-medium text-stone-700 dark:text-stone-300">
                VIN
              </label>
              <div className="mt-1 flex gap-2">
                <input
                  id="vf-vin"
                  type="text"
                  value={vin}
                  onChange={handleVinChange}
                  onBlur={handleVinBlur}
                  placeholder="17-character VIN"
                  maxLength={17}
                  autoComplete="off"
                  className={`block min-h-11 min-w-0 flex-1 rounded border px-3 py-2 text-base sm:text-sm focus:outline-none focus:ring-1 dark:bg-stone-800 dark:text-white ${fieldErrors.vin ? "border-red-500 focus:border-red-500 focus:ring-red-500" : "bg-white dark:border-stone-600 " + vinBorderClass}`}
                />
                <button
                  type="button"
                  onClick={handleVinDecode}
                  disabled={vin.length !== 17 || vinDecoding}
                  className="shrink-0 rounded border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50 dark:border-stone-600 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-700"
                >
                  {vinDecoding ? "…" : "Decode"}
                </button>
              </div>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="text-xs text-stone-500 dark:text-stone-400">
                  {vinLength}/17
                  {vinLength === 17 && !vinValid && (
                    <span className="ml-1 text-red-600 dark:text-red-400">· Invalid chars (no I, O, Q)</span>
                  )}
                </span>
                {vinLength === 17 && vinValid && (
                  <span className="text-xs text-green-600 dark:text-green-400">Valid format</span>
                )}
              </div>
              {fieldErrors.vin && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{fieldErrors.vin}</p>}
            </div>

            <div>
              <label htmlFor="vf-plate" className="block text-sm font-medium text-stone-700 dark:text-stone-300">
                License Plate
              </label>
              <input
                id="vf-plate"
                type="text"
                value={licensePlate}
                onChange={(e) => setLicensePlate(e.target.value)}
                className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 min-h-11 text-base sm:text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
              />
            </div>
          </>
        )}
      </div>

      {(!!garage?.sites.length || type === "auto") && (
        <div className="grid gap-4 sm:grid-cols-2">
          {!!garage?.sites.length && (
            <label className="block text-sm font-medium text-stone-700 dark:text-stone-300">
              Site
              <select value={siteId} onChange={(e) => setSiteId(e.target.value)} className={SELECT}>
                <option value="">No site</option>
                {garage.sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {type === "auto" && (
            <label className="block text-sm font-medium text-stone-700 dark:text-stone-300">
              Service schedule
              <select value={schedule} onChange={(e) => setSchedule(e.target.value as typeof schedule)} className={SELECT}>
                {vehicle && <option value="keep">Keep the current one</option>}
                <option value="standard">Standard</option>
                <option value="severe">Severe duty (delivery, stop-and-go)</option>
              </select>
            </label>
          )}
        </div>
      )}

      <VehiclePhotoUpload vehicle={vehicle} onFileSelect={setPendingFile} />

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={saving}
          className="rounded bg-stone-900 text-white hover:bg-accent dark:bg-white dark:text-stone-900 px-4 py-2 text-sm font-medium disabled:opacity-50 dark:hover:bg-accent dark:hover:text-white"
        >
          {saving ? "Saving..." : vehicle?.id ? "Save" : "Add vehicle"}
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
