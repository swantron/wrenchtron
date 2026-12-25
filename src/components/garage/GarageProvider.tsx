"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { listVehicles, subscribeToGarage, subscribeToMember, subscribeToMemberships } from "@/lib/firebase/garage";
import { subscribeToVehicles } from "@/lib/firebase/firestore";
import { ensureOwnGarage } from "@/lib/firebase/moveGarage";
import type { Garage, GarageMember, GarageMembership } from "@/types/garage";
import type { Vehicle } from "@/types/firestore";

// Same key as when only fleets could be switched, so nobody's choice is lost
const ACTIVE_KEY = "activeFleetId";

export type GarageState =
  | "loading"
  /** Vehicles from the old version are being copied into the user's garage. */
  | "moving"
  /** That copy (or making the first garage) couldn't finish; `retry` picks it up again. */
  | "stalled"
  /** The user's in no garage. */
  | "none"
  /** They were in this one, but have been removed. */
  | "no_access"
  | "ready";

export interface GarageContextType {
  state: GarageState;
  memberships: GarageMembership[];
  garageId: string | null;
  garage: Garage | null;
  /** The signed-in user's member doc — the source of truth for their role. */
  member: GarageMember | null;
  /** Owners and managers. Techs log work and set status. */
  canManage: boolean;
  /** Everything not archived, or null while loading. */
  vehicles: Vehicle[] | null;
  archived: Vehicle[];
  /**
   * Whether this garage is run like a fleet: it has sites, or something is off
   * the road, or there's more than a household's worth. Shows site and status
   * controls a family would never use.
   */
  isFleet: boolean;
  setActiveGarage: (garageId: string) => void;
  retry: () => void;
}

const GarageContext = createContext<GarageContextType | undefined>(undefined);

/** Above this, a list reads better than cards. */
export const CARD_LIMIT = 12;

/** Pages that need a garage. Someone opening an invite or a guide shouldn't get an empty one made for them. */
const NEEDS_GARAGE = /^\/(vehicles|maintenance|hub|people)(\/|$)/;

function readStoredId(): string | null {
  try {
    return typeof window === "undefined" ? null : localStorage.getItem(ACTIVE_KEY);
  } catch {
    return null;
  }
}

const NO_VEHICLES: Vehicle[] = [];

export function GarageProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const needsGarage = NEEDS_GARAGE.test(usePathname() ?? "");
  const [pointers, setPointers] = useState<{ uid: string; list: GarageMembership[]; fromServer: boolean } | null>(null);
  const [chosenId, setChosenId] = useState<string | null>(readStoredId);
  // What came of making sure the user's own garage exists, per attempt
  const [own, setOwn] = useState<{ key: string; result: "ready" | "none" | "failed" } | null>(null);
  const [attempt, setAttempt] = useState(0);
  // Keyed by garage id so a stale snapshot from the previous garage never shows
  const [garageState, setGarageState] = useState<{ garageId: string; garage: Garage | null } | null>(null);
  const [memberState, setMemberState] = useState<{ garageId: string; member: GarageMember | null } | null>(null);
  const [vehicleState, setVehicleState] = useState<{ garageId: string; vehicles: Vehicle[] } | null>(null);

  useEffect(() => {
    if (!user) return;
    return subscribeToMemberships(
      user.uid,
      (list, fromServer) => setPointers({ uid: user.uid, list, fromServer }),
      () => setPointers({ uid: user.uid, list: [], fromServer: false })
    );
  }, [user]);

  const current = pointers && user && pointers.uid === user.uid ? pointers : null;
  const ownPointer = current?.list.find((m) => m.fleetId === user?.uid);
  const memberships = useMemo(() => (current?.list ?? []).filter((m) => !m.moving), [current]);

  // The user's own garage: made on first use, and filled from the old location
  const ownPending = !!user && !!current && (!ownPointer || !!ownPointer.moving);
  const create = needsGarage && memberships.length === 0;
  const ownKey = user ? `${user.uid}:${create}:${attempt}` : "";
  const canCheck = ownPending && !!current?.fromServer;
  useEffect(() => {
    if (!user || !canCheck) return;
    let active = true;
    ensureOwnGarage(user, { create }).then(
      (result) => active && setOwn({ key: ownKey, result }),
      (error) => {
        console.error("Couldn't set up the garage:", error);
        if (active) setOwn({ key: ownKey, result: "failed" });
      }
    );
    return () => {
      active = false;
    };
  }, [user, canCheck, create, ownKey]);

  const garageId = (memberships.find((m) => m.fleetId === chosenId) ?? memberships[0])?.fleetId ?? null;
  // Rejoining rewrites the pointer; resubscribe so a listener denied while the
  // user was out of the garage gets another try.
  const joinedAt = memberships.find((m) => m.fleetId === garageId)?.joinedAt?.toMillis?.() ?? 0;

  useEffect(() => {
    if (!garageId || !user) return;
    const unsubGarage = subscribeToGarage(
      garageId,
      (garage) => setGarageState({ garageId, garage }),
      () => setGarageState({ garageId, garage: null })
    );
    const unsubMember = subscribeToMember(
      garageId,
      user.uid,
      (member) => setMemberState({ garageId, member }),
      () => setMemberState({ garageId, member: null })
    );
    return () => {
      unsubGarage();
      unsubMember();
    };
  }, [garageId, user, joinedAt]);

  const isMember = memberState?.garageId === garageId && !!memberState.member;
  useEffect(() => {
    if (!garageId || !isMember) return;
    return subscribeToVehicles(
      garageId,
      (vehicles) => setVehicleState({ garageId, vehicles }),
      () => setVehicleState({ garageId, vehicles: [] })
    );
  }, [garageId, isMember, joinedAt]);

  const setActiveGarage = useCallback((id: string) => {
    setChosenId(id);
    try {
      localStorage.setItem(ACTIVE_KEY, id);
    } catch {
      // Private mode — the choice just won't persist
    }
  }, []);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  const ready = !!garageId && garageState?.garageId === garageId && memberState?.garageId === garageId;
  const garage = ready ? garageState!.garage : null;
  const member = ready ? memberState!.member : null;
  const canManage = !!member && member.role !== "tech";
  const all = vehicleState?.garageId === garageId ? vehicleState.vehicles : null;
  const vehicles = useMemo(() => all?.filter((v) => !v.isArchived) ?? null, [all]);
  const archived = useMemo(() => all?.filter((v) => v.isArchived) ?? NO_VEHICLES, [all]);

  // Garages from before the plan limit don't list their vehicles yet
  const listed = garage?.vehicleIds;
  useEffect(() => {
    if (!garageId || !canManage || !vehicles || !garage) return;
    const missing = vehicles
      .filter((v) => (v.createdAt?.toMillis?.() ?? Infinity) < Date.now() - 60_000)
      .map((v) => v.id!)
      .filter((id) => !(listed ?? []).includes(id));
    // Only for garages that never had a list. Later gaps are a write still in flight.
    if (missing.length && !listed?.length) {
      listVehicles(garageId, missing).catch((error) => console.error("Couldn't list vehicles:", error));
    }
  }, [garageId, canManage, vehicles, garage, listed]);

  const ownResult = own?.key === ownKey ? own.result : null;
  let state: GarageState;
  if (!current) state = "loading";
  else if (garageId) state = !ready ? "loading" : garage && member ? "ready" : "no_access";
  else if (ownResult === "failed") state = "stalled";
  else if (ownPointer?.moving) state = current.fromServer ? "moving" : "stalled";
  else if (ownResult === "none") state = "none";
  else state = "loading";

  const isFleet =
    !!garage?.sites.length ||
    (vehicles?.length ?? 0) > CARD_LIMIT ||
    !!vehicles?.some((v) => v.status && v.status !== "in_service");

  const value: GarageContextType = {
    state,
    memberships,
    garageId,
    garage,
    member,
    canManage,
    vehicles,
    archived,
    isFleet,
    setActiveGarage,
    retry,
  };
  return <GarageContext.Provider value={value}>{children}</GarageContext.Provider>;
}

export function useGarage() {
  const context = useContext(GarageContext);
  if (context === undefined) throw new Error("useGarage must be used within a GarageProvider");
  return context;
}
