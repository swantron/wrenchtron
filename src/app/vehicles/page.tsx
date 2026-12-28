"use client";

import Link from "next/link";
import { Sticker } from "@/components/brand/Sticker";
import { Verdict } from "@/components/dashboard/Verdict";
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
          <p className="text-sm text-stone-500 wrap-anywhere dark:text-stone-400">
            {garage.name}, {count} {count === 1 ? "vehicle" : "vehicles"}
            {count >= limit * 0.8 && ` of ${limit}`}
          </p>
          {count > 0 ? (
            <Verdict due={due} />
          ) : (
            <h1 className="font-display text-4xl text-stone-900 dark:text-white sm:text-5xl">Nothing in the garage yet</h1>
          )}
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
        <div className="flex max-w-2xl flex-col items-start gap-6 sm:flex-row">
          <Sticker face={{ tone: "blank", service: "Oil change", big: "No record" }} size="lg" className="shrink-0 -rotate-2" />
          {canManage ? (
            <div>
              <p className="text-lg text-stone-700 dark:text-stone-200">
                Add a car, a mower, anything you keep running. Each one gets a sticker like this. Log its last service and
                the sticker fills in with the next one.
              </p>
              <p className="mt-3 text-stone-600 dark:text-stone-300">
                Have a list already?{" "}
                <Link href="/vehicles/import" className="underline decoration-accent underline-offset-4">
                  Paste it in
                </Link>
                .
              </p>
            </div>
          ) : (
            <p className="text-lg text-stone-700 dark:text-stone-200">A manager hasn&apos;t added any vehicles yet.</p>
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
