import { Timestamp } from "firebase/firestore";
import type { LogPhoto, LoggedBy, MaintenanceDetails, MaintenanceType } from "@/types/maintenance";

export type VehicleType =
  | "auto"
  | "motorcycle"
  | "atv"
  | "utv"
  | "mower"
  | "snowblower"
  | "boat"
  | "other";

/** Powertrain affects which maintenance types apply. Undefined = legacy gas. */
export type Powertrain = "gas" | "electric" | "hybrid";

export type VehicleStatus = "in_service" | "at_shop" | "down";

/** The latest log for one kind of service, copied onto the vehicle. */
export interface SummaryEntry {
  date: Timestamp;
  mileage: number;
  logId: string;
  /** The log's own type, on entries kept by interval. */
  type?: MaintenanceType;
  shop?: string;
  details?: MaintenanceDetails;
}

/** Latest log per service type, so lists work out what's due without reading any logs. */
export type ServiceSummary = Partial<Record<MaintenanceType, SummaryEntry>>;

/** The vehicle's most recent visit, so Recent work needs no log queries either. */
export interface LastVisit {
  visitId: string;
  date: Timestamp;
  mileage: number;
  types: MaintenanceType[];
  title?: string;
  shop: string;
  loggedBy: LoggedBy;
  siteId: string;
  notes?: string;
  photos: LogPhoto[];
}

export interface Vehicle {
  id?: string;
  name: string;
  type: VehicleType;
  /** Gas, electric, or hybrid. Omitted for legacy vehicles (treated as gas). */
  powertrain?: Powertrain;
  year: number;
  make: string;
  model: string;
  trim?: string;
  engine?: string;
  transmission?: string;
  drivetrain?: string;
  vin?: string;
  licensePlate?: string;
  currentMileage: number;
  estimatedAnnualMileage?: number; // For predictive maintenance
  photoPath?: string;
  /** Download URL saved with the photo, so everyone in the garage can see it. */
  photoUrl?: string;
  isActive: boolean;
  isArchived?: boolean;
  archivedAt?: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  serviceIntervals?: ServiceInterval[];
  resolvedRecalls?: string[]; // NHTSA campaign numbers

  // Only used by garages with sites or a team
  siteId?: string;
  /** Schedule preset the intervals came from (src/data/fleetSchedules.ts). */
  scheduleId?: string;
  /** Missing means in service. */
  status?: VehicleStatus;
  statusNote?: string;
  /** The logged visit that last set the status, and what it replaced, so deleting that visit puts it back. */
  statusVisitId?: string;
  statusBefore?: { status: VehicleStatus; statusNote?: string };

  // Kept in step with the logs by src/lib/firebase/firestore.ts
  serviceSummary?: ServiceSummary;
  /** Same, by interval id, for services tracked by name (e.g. "Carb Kit") rather than by type. */
  intervalSummary?: Record<string, SummaryEntry>;
  lastVisit?: LastVisit;
}

export type IntervalType = "mileage" | "time" | "seasonal" | "composite" | "month";

export interface ServiceInterval {
  id: string;
  name: string;
  type: IntervalType;
  targetMaintenanceType?: MaintenanceType; // Used to match against log entries

  // Triggers
  mileageInterval?: number;
  timeIntervalMonths?: number;
  season?: "spring" | "fall" | "summer" | "winter";

  // Notes
  notes?: string;

  // Covered-by: id of another ServiceInterval that satisfies this one when logged
  coveredBy?: string;

  // Refinement fields
  isOptional?: boolean;
  isComponentBased?: boolean;
  componentInstallationType?: MaintenanceType;
  totalLifeMileage?: number;
  specificMonth?: number; // 0-11 (Jan-Dec)
}
