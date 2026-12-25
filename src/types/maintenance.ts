import { Timestamp } from "firebase/firestore";

export type MaintenanceType =
  | "oil_change"
  | "tire_rotation"
  | "tire_replacement"
  | "brake_pads"
  | "brake_rotors"
  | "air_filter"
  | "cabin_filter"
  | "spark_plugs"
  | "transmission_fluid"
  | "coolant_flush"
  | "battery"
  | "wiper_blades"
  | "alignment"
  | "inspection"
  | "blade_sharpening"
  | "blade_replacement"
  | "belt_replacement"
  | "summerize"
  | "winterize"
  | "other";

export interface OilChangeDetails {
  oilType?: string;
  oilWeight?: string;
  oilBrand?: string;
  oilQuantity?: number;
  filterBrand?: string;
  filterPartNumber?: string;
}

export interface TireDetails {
  positions?: string[];
  brand?: string;
  model?: string;
  size?: string;        // e.g. "235/65R17"
  treadDepth?: string;  // e.g. "8/32"
  pressure?: number;    // PSI
}

export interface PartDetails {
  brand?: string;
  partNumber?: string;
}

export interface BrakeDetails {
  position?: string;    // Front, Rear, All
  brand?: string;
  padType?: string;     // Ceramic, Semi-metallic, etc.
  padThickness?: string; // e.g. "10mm"
  rotorReplaced?: boolean;
  fluidFlushed?: boolean;
}

export interface GenericDetails {
  [key: string]: string | number | boolean | undefined;
}

export type MaintenanceDetails =
  | OilChangeDetails
  | TireDetails
  | BrakeDetails
  | PartDetails
  | GenericDetails;

export type PhotoKind = "odometer" | "part" | "invoice" | "tire" | "brake" | "damage" | "other";

export interface LogPhoto {
  path: string;
  /** Download URL, saved at upload so lists don't resolve every thumbnail. */
  url: string;
  kind: PhotoKind;
  caption?: string;
}

export interface LoggedBy {
  uid: string;
  name: string;
}

export interface MaintenanceLog {
  id?: string;
  /** Groups the services from one visit. */
  visitId?: string;
  /** Shown instead of the maintenance type, e.g. "Damage report". */
  title?: string;
  loggedBy?: LoggedBy;
  siteId?: string;
  photos?: LogPhoto[];
  maintenanceType: MaintenanceType;
  date: Timestamp;
  mileage: number; // 0 when not recorded
  cost: number; // in cents
  shop?: string;
  notes?: string;
  /** Attachments from before photos had labels. New logs use `photos`. */
  receiptPaths: string[];
  details: MaintenanceDetails;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
