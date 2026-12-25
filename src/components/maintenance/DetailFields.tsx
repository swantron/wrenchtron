"use client";

import type {
  BrakeDetails,
  MaintenanceDetails,
  MaintenanceType,
  OilChangeDetails,
  PartDetails,
  TireDetails,
} from "@/types/maintenance";
import { BrakeFields } from "./BrakeFields";
import { OilChangeFields } from "./OilChangeFields";
import { PartFields } from "./PartFields";
import { TireFields } from "./TireFields";

const PART_TYPES: MaintenanceType[] = [
  "air_filter", "cabin_filter", "spark_plugs", "wiper_blades", "battery", "blade_sharpening", "blade_replacement",
  "belt_replacement", "summerize", "winterize",
];

export function hasDetailFields(type: MaintenanceType): boolean {
  return /^(oil_change|tire_|brake_)/.test(type) || PART_TYPES.includes(type);
}

/** The extra fields a service has: oil weight, tire positions, pad thickness, part numbers. */
export function DetailFields({
  type,
  details,
  onChange,
}: {
  type: MaintenanceType;
  details: MaintenanceDetails;
  onChange: (details: MaintenanceDetails) => void;
}) {
  if (type === "oil_change") return <OilChangeFields details={details as OilChangeDetails} onChange={onChange} />;
  if (type.startsWith("tire_")) return <TireFields details={details as TireDetails} onChange={onChange} />;
  if (type.startsWith("brake_")) return <BrakeFields details={details as BrakeDetails} onChange={onChange} />;
  if (PART_TYPES.includes(type)) return <PartFields details={details as PartDetails} onChange={onChange} />;
  return null;
}

/** Firestore refuses undefined, and blanks aren't worth keeping. */
export function cleanDetails(details: MaintenanceDetails | undefined): MaintenanceDetails {
  return Object.fromEntries(
    Object.entries(details ?? {}).filter(
      ([, value]) => value !== undefined && value !== "" && value !== false && !Number.isNaN(value) && !(Array.isArray(value) && !value.length)
    )
  ) as MaintenanceDetails;
}
