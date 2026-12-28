import { useState, useMemo, useCallback } from "react";
import { Vehicle, ServiceInterval, IntervalType } from "@/types/firestore";
import type { MaintenanceType } from "@/types/maintenance";
import type { VehicleType } from "@/types/firestore";
import { saveSchedule } from "@/lib/firebase/firestore";
import { useGarage } from "@/components/garage/GarageProvider";
import { VEHICLE_TYPE_LABELS } from "@/utils/vehicleUtils";
import { starterIntervals } from "@/utils/starterSchedule";
import { isMaintenanceTypeApplicable } from "@/utils/maintenance";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

interface SuggestedService {
    name: string;
    type: IntervalType;
    targetMaintenanceType?: MaintenanceType;
    mileageInterval?: number;
    timeIntervalMonths?: number;
    season?: "spring" | "fall" | "summer" | "winter";
}

const SUGGESTED_SERVICES_GAS: Partial<Record<VehicleType, SuggestedService[]>> = {
    auto: [
        { name: "Oil Change", type: "time", targetMaintenanceType: "oil_change", timeIntervalMonths: 6 },
        { name: "Tire Rotation", type: "time", targetMaintenanceType: "tire_rotation", timeIntervalMonths: 6 },
        { name: "Cabin Air Filter", type: "time", targetMaintenanceType: "cabin_filter", timeIntervalMonths: 12 },
        { name: "Air Filter", type: "time", targetMaintenanceType: "air_filter", timeIntervalMonths: 24 },
        { name: "Spark Plugs", type: "time", targetMaintenanceType: "spark_plugs", timeIntervalMonths: 48 },
        { name: "Transmission Fluid", type: "time", targetMaintenanceType: "transmission_fluid", timeIntervalMonths: 48 },
        { name: "Coolant Flush", type: "time", targetMaintenanceType: "coolant_flush", timeIntervalMonths: 24 },
        { name: "Wiper Blades", type: "time", targetMaintenanceType: "wiper_blades", timeIntervalMonths: 12 },
        { name: "Inspection", type: "time", targetMaintenanceType: "inspection", timeIntervalMonths: 12 },
        { name: "Alignment", type: "time", targetMaintenanceType: "alignment", timeIntervalMonths: 12 },
    ],
    motorcycle: [
        { name: "Oil Change", type: "time", targetMaintenanceType: "oil_change", timeIntervalMonths: 6 },
        { name: "Chain Lube", type: "seasonal", season: "spring" },
        { name: "Tire Inspection", type: "time", targetMaintenanceType: "tire_rotation", timeIntervalMonths: 6 },
    ],
    atv: [
        { name: "Oil Change", type: "seasonal", targetMaintenanceType: "oil_change", season: "spring" },
        { name: "Air Filter", type: "seasonal", targetMaintenanceType: "air_filter", season: "spring" },
        { name: "Drive Belt", type: "time", targetMaintenanceType: "belt_replacement", timeIntervalMonths: 24 },
        { name: "Spark Plugs", type: "time", targetMaintenanceType: "spark_plugs", timeIntervalMonths: 36 },
    ],
    utv: [
        { name: "Oil Change", type: "seasonal", targetMaintenanceType: "oil_change", season: "spring" },
        { name: "Air Filter", type: "seasonal", targetMaintenanceType: "air_filter", season: "spring" },
        { name: "Drive Belt", type: "time", targetMaintenanceType: "belt_replacement", timeIntervalMonths: 24 },
        { name: "Spark Plugs", type: "time", targetMaintenanceType: "spark_plugs", timeIntervalMonths: 36 },
        { name: "Inspection", type: "time", targetMaintenanceType: "inspection", timeIntervalMonths: 12 },
    ],
    mower: [
        { name: "Oil Change", type: "seasonal", targetMaintenanceType: "oil_change", season: "spring" },
        { name: "Blade Sharpening", type: "seasonal", targetMaintenanceType: "blade_sharpening", season: "spring" },
        { name: "Winterize", type: "seasonal", targetMaintenanceType: "winterize", season: "fall" },
        { name: "Spark Plugs", type: "time", targetMaintenanceType: "spark_plugs", timeIntervalMonths: 36 },
    ],
    snowblower: [
        { name: "Oil Change", type: "seasonal", targetMaintenanceType: "oil_change", season: "fall" },
        { name: "Auger Belt Check", type: "seasonal", targetMaintenanceType: "inspection", season: "fall" },
        { name: "Summerize", type: "seasonal", targetMaintenanceType: "summerize", season: "spring" },
        { name: "Spark Plugs", type: "time", targetMaintenanceType: "spark_plugs", timeIntervalMonths: 36 },
    ],
    boat: [
        { name: "Oil Change", type: "seasonal", targetMaintenanceType: "oil_change", season: "spring" },
        { name: "Winterize", type: "seasonal", targetMaintenanceType: "winterize", season: "fall" },
        { name: "Propeller Check", type: "time", timeIntervalMonths: 12 },
    ],
};

const SUGGESTED_SERVICES_ELECTRIC: Partial<Record<VehicleType, SuggestedService[]>> = {
    auto: [
        { name: "Tire Rotation", type: "time", targetMaintenanceType: "tire_rotation", timeIntervalMonths: 6 },
        { name: "Cabin Air Filter", type: "time", targetMaintenanceType: "cabin_filter", timeIntervalMonths: 24 },
        { name: "Brake Inspection", type: "time", targetMaintenanceType: "brake_pads", timeIntervalMonths: 24 },
        { name: "Wiper Blades", type: "time", targetMaintenanceType: "wiper_blades", timeIntervalMonths: 12 },
        { name: "Inspection", type: "time", targetMaintenanceType: "inspection", timeIntervalMonths: 12 },
    ],
    motorcycle: [
        { name: "Tire Inspection", type: "time", targetMaintenanceType: "tire_rotation", timeIntervalMonths: 6 },
        { name: "Battery Check", type: "time", targetMaintenanceType: "battery", timeIntervalMonths: 12 },
        { name: "Inspection", type: "time", targetMaintenanceType: "inspection", timeIntervalMonths: 12 },
    ],
    atv: [
        { name: "Battery Check", type: "time", targetMaintenanceType: "battery", timeIntervalMonths: 12 },
        { name: "Inspection", type: "seasonal", targetMaintenanceType: "inspection", season: "spring" },
    ],
    utv: [
        { name: "Battery Check", type: "time", targetMaintenanceType: "battery", timeIntervalMonths: 12 },
        { name: "Inspection", type: "time", targetMaintenanceType: "inspection", timeIntervalMonths: 12 },
    ],
    mower: [
        { name: "Battery Check", type: "time", targetMaintenanceType: "battery", timeIntervalMonths: 12 },
        { name: "Blade Sharpening", type: "seasonal", targetMaintenanceType: "blade_sharpening", season: "spring" },
        { name: "Blade Replacement", type: "time", targetMaintenanceType: "blade_replacement", timeIntervalMonths: 24 },
        { name: "Inspection", type: "seasonal", targetMaintenanceType: "inspection", season: "spring" },
    ],
    snowblower: [
        { name: "Battery Check", type: "time", targetMaintenanceType: "battery", timeIntervalMonths: 12 },
        { name: "Auger Belt Check", type: "seasonal", season: "fall" },
        { name: "Inspection", type: "seasonal", targetMaintenanceType: "inspection", season: "fall" },
    ],
    boat: [
        { name: "Battery Check", type: "time", targetMaintenanceType: "battery", timeIntervalMonths: 12 },
        { name: "Inspection", type: "seasonal", targetMaintenanceType: "inspection", season: "spring" },
    ],
};

function getSuggestedServices(vehicle: { type: VehicleType; powertrain?: string }): SuggestedService[] {
    const map = vehicle.powertrain === "electric" ? SUGGESTED_SERVICES_ELECTRIC : SUGGESTED_SERVICES_GAS;
    return map[vehicle.type] ?? [];
}

interface ServiceIntervalManagerProps {
    vehicle: Vehicle;
}

const INTERVAL_TYPES: { value: IntervalType; label: string }[] = [
    { value: "mileage", label: "Mileage Based" },
    { value: "time", label: "Time Based" },
    { value: "seasonal", label: "Seasonal" },
    { value: "composite", label: "Mileage or Time (Whichever first)" },
    { value: "month", label: "Specific Month" },
];

const SEASONS = [
    { value: "spring", label: "Spring" },
    { value: "summer", label: "Summer" },
    { value: "fall", label: "Fall" },
    { value: "winter", label: "Winter" },
];

const MONTHS = [
    { value: 0, label: "January" },
    { value: 1, label: "February" },
    { value: 2, label: "March" },
    { value: 3, label: "April" },
    { value: 4, label: "May" },
    { value: 5, label: "June" },
    { value: 6, label: "July" },
    { value: 7, label: "August" },
    { value: 8, label: "September" },
    { value: 9, label: "October" },
    { value: 10, label: "November" },
    { value: 11, label: "December" },
];

const MAINTENANCE_TYPES: { value: MaintenanceType; label: string }[] = [
    { value: "oil_change", label: "Oil Change" },
    { value: "tire_rotation", label: "Tire Rotation" },
    { value: "tire_replacement", label: "Tire Replacement" },
    { value: "brake_pads", label: "Brake Pads" },
    { value: "brake_rotors", label: "Brake Rotors" },
    { value: "air_filter", label: "Air Filter" },
    { value: "cabin_filter", label: "Cabin Filter" },
    { value: "spark_plugs", label: "Spark Plugs" },
    { value: "transmission_fluid", label: "Transmission Fluid" },
    { value: "coolant_flush", label: "Coolant Flush" },
    { value: "battery", label: "Battery" },
    { value: "wiper_blades", label: "Wiper Blades" },
    { value: "alignment", label: "Alignment" },
    { value: "inspection", label: "Inspection" },
    { value: "belt_replacement", label: "Belt Replacement" },
    { value: "blade_sharpening", label: "Blade Sharpening" },
    { value: "blade_replacement", label: "Blade Replacement" },
    { value: "summerize", label: "Summerize" },
    { value: "winterize", label: "Winterize" },
    { value: "other", label: "Other" },
];

function CopyDropdown({
    interval,
    allVehicles,
    currentVehicleId,
    onCopy,
    onCancel,
}: {
    interval: ServiceInterval;
    allVehicles: Vehicle[];
    currentVehicleId: string;
    onCopy: (targetVehicle: Vehicle) => void;
    onCancel: () => void;
}) {
    const others = allVehicles
        .filter(v => v.id !== currentVehicleId)
        .sort((a, b) => a.name.localeCompare(b.name));

    return (
        <div className="mt-2 rounded-lg border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
            <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-stone-500 dark:text-stone-400">
                    Copy &ldquo;{interval.name}&rdquo; to:
                </span>
                <button onClick={onCancel} className="text-xs text-stone-500 dark:text-stone-400 hover:text-stone-600 dark:hover:text-stone-200">
                    Cancel
                </button>
            </div>
            {others.length === 0 ? (
                <p className="text-sm text-stone-500 dark:text-stone-400">No other vehicles available.</p>
            ) : (
                <div className="space-y-1">
                    {others.map(v => (
                        <div key={v.id} className="flex items-center justify-between rounded px-3 py-2 hover:bg-stone-50 dark:hover:bg-stone-700/50">
                            <span className="text-sm text-stone-900 dark:text-white">{v.name}</span>
                            <button
                                onClick={() => onCopy(v)}
                                className="rounded bg-stone-900 text-white hover:bg-accent dark:bg-white dark:text-stone-900 px-3 py-1 text-xs font-semibold dark:hover:bg-accent dark:hover:text-white"
                            >
                                Copy here
                            </button>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

export function ServiceIntervalManager({ vehicle }: ServiceIntervalManagerProps) {
    const { garageId, vehicles } = useGarage();
    const allVehicles = vehicles ?? [];
    const [isAdding, setIsAdding] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [copyingInterval, setCopyingInterval] = useState<ServiceInterval | null>(null);

    // Form State
    const [name, setName] = useState("");
    const [type, setType] = useState<IntervalType>("mileage");
    const [targetMaintenanceType, setTargetMaintenanceType] = useState<MaintenanceType | "">("");
    const [mileageInterval, setMileageInterval] = useState<string>("");
    const [timeIntervalMonths, setTimeIntervalMonths] = useState<string>("");
    const [season, setSeason] = useState<"spring" | "fall" | "summer" | "winter">("spring");
    const [specificMonth, setSpecificMonth] = useState<number>((new Date().getMonth() + 1) % 12);
    const [notes, setNotes] = useState("");
    const [coveredBy, setCoveredBy] = useState<string>("");

    // Recalls are tracked in RecallPanel; hide from Service Schedule to avoid duplication
    const displayIntervals = useMemo(
        () => (vehicle.serviceIntervals ?? []).filter((i) => i.name.toLowerCase() !== "recall"),
        [vehicle.serviceIntervals]
    );

    const suggestions = useMemo(() => {
        const candidates = getSuggestedServices(vehicle);
        const existing = vehicle.serviceIntervals ?? [];
        return candidates.filter(s =>
            !existing.some(iv =>
                (s.targetMaintenanceType && iv.targetMaintenanceType === s.targetMaintenanceType) ||
                iv.name.toLowerCase() === s.name.toLowerCase()
            )
        );
    }, [vehicle]);

    const resetForm = () => {
        setName("");
        setType("mileage");
        setTargetMaintenanceType("");
        setMileageInterval("");
        setTimeIntervalMonths("");
        setSeason("spring");
        setSpecificMonth((new Date().getMonth() + 1) % 12);
        setNotes("");
        setCoveredBy("");
        setEditingId(null);
        setError("");
    };

    const handleEditClick = (interval: ServiceInterval) => {
        setName(interval.name);
        setType(interval.type);
        setTargetMaintenanceType(interval.targetMaintenanceType ?? "");
        setMileageInterval(interval.mileageInterval ? String(interval.mileageInterval) : "");
        setTimeIntervalMonths(interval.timeIntervalMonths ? String(interval.timeIntervalMonths) : "");
        setSeason(interval.season ?? "spring");
        setSpecificMonth(interval.specificMonth ?? (new Date().getMonth() + 1) % 12);
        setNotes(interval.notes ?? "");
        setCoveredBy(interval.coveredBy ?? "");
        setEditingId(interval.id);
        setIsAdding(true);
        setError("");
    };

    const handleAdd = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!garageId || !vehicle.id) return;

        setLoading(true);
        setError("");

        const intervalData: ServiceInterval = {
            id: editingId ?? crypto.randomUUID(),
            name,
            type,
        };
        if (notes) intervalData.notes = notes;
        if (coveredBy) intervalData.coveredBy = coveredBy;

        if (targetMaintenanceType) {
            intervalData.targetMaintenanceType = targetMaintenanceType;
        }

        if (type === "mileage" || type === "composite") {
            intervalData.mileageInterval = parseInt(mileageInterval);
        }

        if (type === "time" || type === "composite") {
            intervalData.timeIntervalMonths = parseInt(timeIntervalMonths);
        }

        if (type === "seasonal") {
            intervalData.season = season;
        }

        if (type === "month") {
            intervalData.specificMonth = specificMonth;
        }

        const updatedIntervals = editingId
            ? (vehicle.serviceIntervals || []).map(i => i.id === editingId ? intervalData : i)
            : [...(vehicle.serviceIntervals || []), intervalData];

        try {
            await saveSchedule(garageId, vehicle.id, updatedIntervals);
            setIsAdding(false);
            resetForm();
        } catch (err) {
            console.error("Error saving interval:", err);
            setError("Failed to save service goal. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    const handleDeleteConfirm = useCallback(async () => {
        if (!garageId || !vehicle.id || !confirmDeleteId) return;
        setConfirmDeleteId(null);
        setError("");
        const updatedIntervals = (vehicle.serviceIntervals || []).filter(
            (i) => i.id !== confirmDeleteId
        );
        try {
            await saveSchedule(garageId, vehicle.id, updatedIntervals);
        } catch (err) {
            console.error("Error removing interval:", err);
            setError("Failed to remove service goal. Please try again.");
        }
    }, [garageId, vehicle.id, vehicle.serviceIntervals, confirmDeleteId]);

    const persistIntervals = async (updatedIntervals: ServiceInterval[]) => {
        if (!garageId || !vehicle.id) return;
        setLoading(true);
        setError("");
        try {
            await saveSchedule(garageId, vehicle.id, updatedIntervals);
        } catch (err) {
            console.error("Error saving interval:", err);
            setError("Failed to save service goal. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    const handleCopyToVehicle = async (targetVehicle: Vehicle) => {
        if (!garageId || !targetVehicle.id || !copyingInterval) return;
        const newInterval = { ...copyingInterval, id: crypto.randomUUID() };
        const updatedIntervals = [...(targetVehicle.serviceIntervals ?? []), newInterval];
        try {
            await saveSchedule(garageId, targetVehicle.id, updatedIntervals);
            setCopyingInterval(null);
        } catch (err) {
            console.error("Error copying interval:", err);
            setError("Failed to copy service interval.");
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-stone-900 dark:text-white">
                    Services
                </h3>
                <button
                    onClick={() => {
                        if (isAdding) resetForm();
                        setIsAdding(!isAdding);
                        setError("");
                    }}
                    className="rounded bg-stone-900 text-white hover:bg-accent dark:bg-white dark:text-stone-900 px-4 py-2 text-sm font-semibold transition-colors dark:hover:bg-accent dark:hover:text-white"
                >
                    {isAdding ? "Cancel" : "Add service"}
                </button>
            </div>

            {error && (
                <div className="rounded bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-900/20 dark:text-red-400">
                    {error}
                </div>
            )}

            {isAdding && (
                <form onSubmit={handleAdd} className="rounded-lg border border-stone-200 bg-stone-50 p-6 dark:border-stone-700 dark:bg-stone-800/50">
                    <div className="grid gap-6 md:grid-cols-2">
                        <div>
                            <label className="block text-xs font-semibold text-stone-500 dark:text-stone-400">
                                Service
                            </label>
                            <input
                                type="text"
                                required
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="e.g. Oil Change"
                                className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-accent focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-stone-500 dark:text-stone-400">
                                Type
                            </label>
                            <select
                                value={type}
                                onChange={(e) => setType(e.target.value as IntervalType)}
                                className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-accent focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
                            >
                                {INTERVAL_TYPES.map((t) => (
                                    <option key={t.value} value={t.value}>
                                        {t.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="md:col-span-2">
                            <label className="block text-xs font-semibold text-stone-500 dark:text-stone-400">
                                Matches Log Type <span className="normal-case font-normal">(optional — improves tracking accuracy)</span>
                            </label>
                            <select
                                value={targetMaintenanceType}
                                onChange={(e) => setTargetMaintenanceType(e.target.value as MaintenanceType | "")}
                                className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-accent focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
                            >
                                <option value="">— None (use name matching) —</option>
                                {MAINTENANCE_TYPES.filter(
                                    (mt) =>
                                        mt.value === targetMaintenanceType ||
                                        isMaintenanceTypeApplicable(vehicle, mt.value),
                                ).map((mt) => (
                                    <option key={mt.value} value={mt.value}>
                                        {mt.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {(type === "mileage" || type === "composite") && (
                            <div>
                                <label className="block text-xs font-semibold text-stone-500 dark:text-stone-400">
                                    Mileage Interval
                                </label>
                                <div className="relative mt-1">
                                    <input
                                        type="number"
                                        required
                                        min="1"
                                        value={mileageInterval}
                                        onChange={(e) => setMileageInterval(e.target.value)}
                                        placeholder="e.g. 5000"
                                        className="block w-full rounded border border-stone-300 bg-white px-3 py-2 pr-12 text-sm text-stone-900 focus:border-accent focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
                                    />
                                    <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                                        <span className="text-stone-500 dark:text-stone-400 sm:text-sm">mi</span>
                                    </div>
                                </div>
                            </div>
                        )}

                        {(type === "time" || type === "composite") && (
                            <div>
                                <label className="block text-xs font-semibold text-stone-500 dark:text-stone-400">
                                    Time Interval
                                </label>
                                <div className="relative mt-1">
                                    <input
                                        type="number"
                                        required
                                        min="1"
                                        value={timeIntervalMonths}
                                        onChange={(e) => setTimeIntervalMonths(e.target.value)}
                                        placeholder="e.g. 6"
                                        className="block w-full rounded border border-stone-300 bg-white px-3 py-2 pr-16 text-sm text-stone-900 focus:border-accent focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
                                    />
                                    <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                                        <span className="text-stone-500 dark:text-stone-400 sm:text-sm">months</span>
                                    </div>
                                </div>
                            </div>
                        )}

                        {type === "seasonal" && (
                            <div>
                                <label className="block text-xs font-semibold text-stone-500 dark:text-stone-400">
                                    Season
                                </label>
                                <select
                                    value={season}
                                    onChange={(e) => setSeason(e.target.value as "spring" | "fall" | "summer" | "winter")}
                                    className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-accent focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
                                >
                                    {SEASONS.map((s) => (
                                        <option key={s.value} value={s.value}>
                                            {s.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}

                        {type === "month" && (
                            <div>
                                <label className="block text-xs font-semibold text-stone-500 dark:text-stone-400">
                                    Month
                                </label>
                                <select
                                    value={specificMonth}
                                    onChange={(e) => setSpecificMonth(parseInt(e.target.value))}
                                    className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-accent focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
                                >
                                    {MONTHS.map((m) => (
                                        <option key={m.value} value={m.value}>
                                            {m.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}

                        <div className="md:col-span-2">
                            <label className="block text-xs font-semibold text-stone-500 dark:text-stone-400">
                                Notes (Optional)
                            </label>
                            <textarea
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                placeholder="Details about parts, oil weight, etc."
                                rows={2}
                                className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-accent focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
                            />
                        </div>

                        {displayIntervals.length >= 1 && (
                            <div className="md:col-span-2">
                                <label className="block text-xs font-semibold text-stone-500 dark:text-stone-400">
                                    Covered By <span className="normal-case font-normal">(optional — logging the covering interval satisfies this one too)</span>
                                </label>
                                <select
                                    value={coveredBy}
                                    onChange={(e) => setCoveredBy(e.target.value)}
                                    className="mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-accent focus:ring-accent dark:border-stone-600 dark:bg-stone-900 dark:text-white dark:focus:border-accent"
                                >
                                    <option value="">— None —</option>
                                    {displayIntervals
                                        .filter(i => i.id !== editingId)
                                        .map(i => (
                                            <option key={i.id} value={i.id}>
                                                {i.name}
                                            </option>
                                        ))}
                                </select>
                            </div>
                        )}
                    </div>

                    <div className="mt-6 flex justify-end gap-3">
                        <button
                            type="button"
                            onClick={() => { setIsAdding(false); resetForm(); }}
                            className="rounded px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-700"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={loading}
                            className="rounded bg-stone-900 text-white hover:bg-accent dark:bg-white dark:text-stone-900 px-6 py-2 text-sm font-semibold disabled:opacity-50 dark:hover:bg-accent dark:hover:text-white"
                        >
                            {loading ? "Saving..." : editingId ? "Update" : "Save"}
                        </button>
                    </div>
                </form>
            )}

            {/* List of existing intervals */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {displayIntervals.map((interval) => (
                    <div
                        key={interval.id}
                        className="relative flex flex-col justify-between rounded-lg border border-stone-200 bg-white p-5 transition-all hover:border-stone-400 dark:border-stone-800 dark:bg-stone-900 dark:hover:border-stone-500"
                    >
                        <div>
                            <div className="flex items-center justify-between">
                                <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-700 dark:bg-stone-800 dark:text-white">
                                    {INTERVAL_TYPES.find((t) => t.value === interval.type)?.label}
                                </span>
                                <div className="-my-2.5 -mr-3 flex items-center">
                                    <button
                                        onClick={() => handleEditClick(interval)}
                                        className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-stone-500 dark:text-stone-400 hover:bg-stone-100 hover:text-stone-600 dark:hover:bg-stone-700 dark:hover:text-stone-300"
                                        title="Edit Service"
                                    >
                                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                                        </svg>
                                    </button>
                                    <button
                                        onClick={() => setCopyingInterval(copyingInterval?.id === interval.id ? null : interval)}
                                        className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-stone-500 dark:text-stone-400 hover:bg-green-50 hover:text-green-600 dark:hover:bg-green-900/20 dark:hover:text-green-400"
                                        title="Copy to another vehicle"
                                    >
                                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                                        </svg>
                                    </button>
                                    <button
                                        onClick={() => setConfirmDeleteId(interval.id)}
                                        className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-stone-500 dark:text-stone-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-900/20 dark:hover:text-red-400"
                                        title="Remove Service"
                                    >
                                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                        </svg>
                                    </button>
                                </div>
                            </div>

                            <h4 className="mt-3 text-lg font-semibold text-stone-900 dark:text-white">
                                {interval.name}
                            </h4>

                            {interval.targetMaintenanceType && (
                                <p className="mt-1 text-xs font-medium text-stone-900 dark:text-white">
                                    Tracks: {MAINTENANCE_TYPES.find(m => m.value === interval.targetMaintenanceType)?.label}
                                </p>
                            )}

                            <div className="mt-2 text-sm text-stone-600 dark:text-stone-400">
                                {interval.type === "mileage" && `Every ${interval.mileageInterval?.toLocaleString()} miles`}
                                {interval.type === "time" && `Every ${interval.timeIntervalMonths} months`}
                                {interval.type === "composite" &&
                                    `Every ${interval.mileageInterval?.toLocaleString()} mi or ${interval.timeIntervalMonths} mo`}
                                {interval.type === "seasonal" && `Every ${interval.season}`}
                                {interval.type === "month" && `Every ${MONTHS.find(m => m.value === interval.specificMonth)?.label}`}
                            </div>

                            {interval.coveredBy && (
                                <p className="mt-1 text-xs font-medium text-purple-600 dark:text-purple-400">
                                    Covered by: {displayIntervals.find(i => i.id === interval.coveredBy)?.name ?? "Unknown"}
                                </p>
                            )}

                            {interval.notes && (
                                <p className="mt-2 text-xs italic text-stone-500 dark:text-stone-400">
                                    {interval.notes}
                                </p>
                            )}
                        </div>
                    </div>
                ))}
                {displayIntervals.length === 0 && !isAdding && (
                    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-stone-300 bg-stone-50/50 p-8 text-center dark:border-stone-700 dark:bg-stone-800/50 sm:col-span-full">
                        {starterIntervals(vehicle).length > 0 ? (
                            <>
                                <p className="text-sm font-medium text-stone-700 dark:text-stone-200">
                                    Starter schedule for this {(VEHICLE_TYPE_LABELS[vehicle.type] ?? "vehicle").toLowerCase()}.
                                    The hub uses it until you save your own.
                                </p>
                                <ul className="mt-3 space-y-1 text-sm text-stone-600 dark:text-stone-300">
                                    {starterIntervals(vehicle).map((interval) => (
                                        <li key={interval.id}>{interval.name}</li>
                                    ))}
                                </ul>
                                <button
                                    type="button"
                                    onClick={() => persistIntervals(starterIntervals(vehicle).map((interval) => ({ ...interval, id: crypto.randomUUID() })))}
                                    disabled={loading}
                                    className="mt-4 rounded bg-stone-900 text-white hover:bg-accent dark:bg-white dark:text-stone-900 px-4 py-2 text-sm font-semibold disabled:opacity-50 dark:hover:bg-accent dark:hover:text-white"
                                >
                                    {loading ? "Saving..." : "Save this schedule"}
                                </button>
                            </>
                        ) : (
                            <>
                                <p className="text-sm font-medium text-stone-500 dark:text-stone-400">
                                    No schedule yet.
                                </p>
                                <button
                                    onClick={() => setIsAdding(true)}
                                    className="mt-4 text-sm font-semibold text-stone-900 underline underline-offset-4 hover:text-stone-600 dark:text-white decoration-accent"
                                >
                                    Add a service
                                </button>
                            </>
                        )}
                    </div>
                )}
            </div>

            {copyingInterval && vehicle.id && (
                <CopyDropdown
                    interval={copyingInterval}
                    allVehicles={allVehicles}
                    currentVehicleId={vehicle.id}
                    onCopy={handleCopyToVehicle}
                    onCancel={() => setCopyingInterval(null)}
                />
            )}

            {suggestions.length > 0 && !isAdding && (
                <div className="mt-8 border-t border-stone-100 pt-6 dark:border-stone-800">
                    <p className="mb-3 text-xs font-semibold text-stone-500 dark:text-stone-400">
                        Suggested for your {VEHICLE_TYPE_LABELS[vehicle.type]}
                    </p>
                    <div className="flex flex-wrap gap-2">
                        {suggestions.map(s => (
                            <button
                                key={s.name}
                                type="button"
                                disabled={loading}
                                onClick={() => {
                                    const interval: ServiceInterval = {
                                        id: crypto.randomUUID(),
                                        name: s.name,
                                        type: s.type,
                                    };
                                    if (s.targetMaintenanceType) interval.targetMaintenanceType = s.targetMaintenanceType;
                                    if (s.mileageInterval) interval.mileageInterval = s.mileageInterval;
                                    if (s.timeIntervalMonths) interval.timeIntervalMonths = s.timeIntervalMonths;
                                    if (s.season) interval.season = s.season;
                                    const base = (vehicle.serviceIntervals && vehicle.serviceIntervals.length > 0)
                                        ? vehicle.serviceIntervals
                                        : starterIntervals(vehicle);
                                    void persistIntervals([...base, interval]);
                                }}
                                className="flex min-h-11 items-center gap-1.5 rounded-full border border-dashed border-stone-300 bg-stone-100 px-3 py-1.5 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-200 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-800 dark:text-white dark:hover:bg-stone-700"
                            >
                                + {s.name}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            <ConfirmDialog
                open={confirmDeleteId !== null}
                title="Remove Service"
                description="This service interval will be removed."
                confirmLabel="Remove"
                destructive
                onConfirm={handleDeleteConfirm}
                onCancel={() => setConfirmDeleteId(null)}
            />
        </div>
    );
}
