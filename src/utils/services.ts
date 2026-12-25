import type { ServiceInterval, Vehicle } from "@/types/firestore";
import type { MaintenanceType } from "@/types/maintenance";
import { TYPE_LABELS } from "@/utils/export";
import { isMaintenanceTypeApplicable } from "@/utils/maintenance";
import { withSchedule } from "@/utils/starterSchedule";

/** Something you can tick on the log form. */
export interface ServiceOption {
  key: string;
  label: string;
  type: MaintenanceType;
  /** Shown in history instead of the type's name. */
  title?: string;
}

export const DAMAGE: ServiceOption = { key: "damage", label: "Damage / issue", type: "other", title: "Damage report" };

const ORDER: MaintenanceType[] = [
  "oil_change", "tire_rotation", "tire_replacement", "brake_pads", "brake_rotors", "inspection", "air_filter",
  "cabin_filter", "spark_plugs", "battery", "belt_replacement", "wiper_blades", "alignment", "transmission_fluid",
  "coolant_flush", "blade_sharpening", "blade_replacement", "summerize", "winterize",
];
const EVERYDAY: MaintenanceType[] = ["oil_change", "tire_rotation", "tire_replacement", "brake_pads", "inspection"];

const option = (type: MaintenanceType): ServiceOption => ({ key: type, label: TYPE_LABELS[type], type });
/** Services on the schedule by name only, like "Carb Kit". The title is what ties the log back to it. */
const named = (interval: ServiceInterval): ServiceOption => ({
  key: `named:${interval.name}`,
  label: interval.name,
  type: "other",
  title: interval.name,
});

/** What can be logged on this vehicle: its own schedule and the everyday jobs first, the rest behind "More". */
export function serviceOptions(vehicle: Vehicle): { main: ServiceOption[]; more: ServiceOption[] } {
  const intervals = withSchedule(vehicle).serviceIntervals ?? [];
  const scheduled = new Set(intervals.map((i) => i.targetMaintenanceType));
  const types = ORDER.filter((type) => isMaintenanceTypeApplicable(vehicle, type));
  const isMain = (type: MaintenanceType) => scheduled.has(type) || EVERYDAY.includes(type);
  const byNameOnly = intervals.filter((i) => !i.targetMaintenanceType && i.name.toLowerCase() !== "recall");
  return {
    main: [...types.filter(isMain).map(option), ...byNameOnly.map(named), DAMAGE, option("other")],
    more: types.filter((type) => !isMain(type)).map(option),
  };
}
