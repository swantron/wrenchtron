"use client";

import Link from "next/link";
import { GaragePage } from "@/components/garage/GarageGate";
import { useGarage } from "@/components/garage/GarageProvider";
import { ManagersOnly } from "@/components/garage/ManagersOnly";
import { PlanFull } from "@/components/garage/PlanFull";
import { BackLink } from "@/components/layout/BackLink";
import { VehicleForm } from "@/components/vehicles/VehicleForm";
import { roomLeft } from "@/utils/plan";

function NewVehicle() {
  const { garage } = useGarage();
  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <BackLink href="/vehicles">Garage</BackLink>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-stone-900 dark:text-white">Add a vehicle</h1>
      <p className="mb-6 mt-1 text-sm text-stone-600 dark:text-stone-300">
        Adding several?{" "}
        <Link href="/vehicles/import" className="underline underline-offset-4 decoration-accent">
          Paste a list
        </Link>
        .
      </p>
      {garage && roomLeft(garage) === 0 ? <PlanFull garage={garage} /> : <VehicleForm />}
    </div>
  );
}

export default function NewVehiclePage() {
  return (
    <GaragePage>
      <ManagersOnly>
        <NewVehicle />
      </ManagersOnly>
    </GaragePage>
  );
}
