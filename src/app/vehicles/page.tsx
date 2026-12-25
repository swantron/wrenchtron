"use client";

import Link from "next/link";
import { GaragePage } from "@/components/garage/GarageGate";
import { GarageExport } from "@/components/garage/GarageExport";
import { useGarage } from "@/components/garage/GarageProvider";
import { VehicleBoard } from "@/components/garage/VehicleBoard";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/layout/AppHeader";
import { useGarageDue } from "@/hooks/useGarageDue";
import { vehicleLimit } from "@/utils/plan";

function GarageHome() {
  const { garageId, garage, vehicles, archived, canManage } = useGarage();
  const { due, now } = useGarageDue();
  if (!garage || !garageId || !vehicles) return null;
  const count = vehicles.length;
  const limit = vehicleLimit(garage);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-stone-900 wrap-anywhere dark:text-white sm:text-3xl">{garage.name}</h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            {count} {count === 1 ? "vehicle" : "vehicles"}
            {count >= limit * 0.8 && ` of ${limit}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {archived.length > 0 && (
            <Link href="/vehicles/archived" className={SECONDARY_BUTTON}>
              Archived
            </Link>
          )}
          {canManage && (
            <Link href="/vehicles/new" className={count ? SECONDARY_BUTTON : PRIMARY_BUTTON}>
              Add vehicle
            </Link>
          )}
          {count > 0 && (
            <Link href="/maintenance/new" className={PRIMARY_BUTTON}>
              Log service
            </Link>
          )}
        </div>
      </div>

      {count === 0 ? (
        <div className="max-w-lg py-8">
          <h2 className="text-lg font-semibold text-stone-900 dark:text-white">Nothing here yet</h2>
          {canManage ? (
            <p className="mt-1 text-stone-600 dark:text-stone-300">
              Add a car, a mower, anything you keep running. Have a list already?{" "}
              <Link href="/vehicles/import" className="underline underline-offset-4 decoration-accent">
                Paste it in
              </Link>
              .
            </p>
          ) : (
            <p className="mt-1 text-stone-600 dark:text-stone-300">A manager hasn&apos;t added any vehicles yet.</p>
          )}
        </div>
      ) : (
        <VehicleBoard
          key={garageId}
          boardKey={garageId}
          due={due}
          sites={garage.sites}
          hrefFor={(id) => `/vehicles/detail?id=${id}`}
          logHrefFor={(id) => `/maintenance/new?vehicleId=${id}`}
          now={now}
        />
      )}

      {canManage && count > 0 && <GarageExport garageId={garageId} garage={garage} vehicles={[...vehicles, ...archived]} />}
    </div>
  );
}

export default function VehiclesPage() {
  return (
    <GaragePage>
      <GarageHome />
    </GaragePage>
  );
}
