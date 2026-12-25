import type { Timestamp } from "firebase/firestore";

// Everything lives in a garage: a household is one with a few vehicles, a
// company fleet is one with many, plus sites and a team. Stored under
// fleets/{garageId} (the collection's original name). See GARAGES.md.

export type GarageRole = "owner" | "manager" | "tech";

export interface GarageSite {
  id: string;
  name: string;
}

/** Billing state. Set by an admin (console), never by members. */
export interface GaragePlan {
  status: "pilot" | "active" | "lapsed";
  /** Vehicles allowed, archived ones not counted. */
  vanLimit: number;
  paidThrough?: Timestamp;
}

export interface Garage {
  id?: string;
  name: string;
  ownerUid: string;
  sites: GarageSite[];
  /** Every vehicle that isn't archived. Security rules count this to hold the plan's limit. */
  vehicleIds?: string[];
  plan?: GaragePlan;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface GarageMember {
  uid: string;
  role: GarageRole;
  email: string;
  displayName: string;
  invitedBy?: string;
  joinedAt: Timestamp;
}

/** Keyed by lowercased email so security rules can look it up from the auth token. */
export interface GarageInvite {
  email: string;
  role: Exclude<GarageRole, "owner">;
  /** Shown on the join page — the invitee can't read the garage until they've joined. */
  fleetName?: string;
  invitedBy: string;
  invitedByName?: string;
  createdAt: Timestamp;
}

/** Pointer from a user to a garage they belong to: users/{uid}/fleetMemberships/{garageId}. */
export interface GarageMembership {
  fleetId: string;
  fleetName: string;
  role: GarageRole;
  joinedAt: Timestamp;
  /** Set on a user's own garage while their vehicles are being copied in from the old location. */
  moving?: boolean;
}
