"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { GaragePage } from "@/components/garage/GarageGate";
import { useGarage } from "@/components/garage/GarageProvider";
import { BackLink } from "@/components/layout/BackLink";
import { LogJobForm, type Job } from "@/components/maintenance/LogJobForm";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/hooks/useAuth";
import { logVisit, OfflinePhotosError } from "@/lib/firebase/firestore";
import type { Vehicle } from "@/types/firestore";
import { nextAfter } from "@/utils/due";
import { jobLogs } from "@/utils/visits";

function LogService() {
  const params = useSearchParams();
  const router = useRouter();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { garageId, garage, member, vehicles } = useGarage();
  if (!garageId || !garage || !user || !vehicles) return null;

  const requested = params.get("vehicleId");
  // With one vehicle there's nothing to pick
  const initial = vehicles.find((v) => v.id === requested) ?? (vehicles.length === 1 ? vehicles[0] : undefined);
  const back = requested && initial ? `/vehicles/detail?id=${initial.id}` : "/vehicles";

  const save = async (vehicle: Vehicle, job: Job) => {
    try {
      const { queued } = await logVisit(garageId, vehicle, user, member?.displayName ?? "", {
        ...job,
        photos: job.photos.map(({ file, kind }) => ({ file, kind })),
      });
      job.photos.forEach((p) => URL.revokeObjectURL(p.url));
      showToast(
        queued ? "Saved on this device. It syncs once you have signal." : [`Logged on ${vehicle.name}.`, nextAfter(vehicle, jobLogs(job))].filter(Boolean).join(" "),
        queued ? "info" : "success"
      );
      router.replace(`/vehicles/detail?id=${vehicle.id}`);
    } catch (error) {
      console.error("Failed to log service:", error);
      showToast(
        error instanceof OfflinePhotosError
          ? "No signal, so the photos can't upload. Try again when you have signal, or remove them to save the job now."
          : "Couldn't save. Nothing here was lost, so check your signal and try again.",
        "error"
      );
      throw error;
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <BackLink href={back}>{requested && initial ? initial.name : "Garage"}</BackLink>
      <h1 className="mb-6 mt-2 text-3xl font-display text-stone-900 dark:text-white">Log service</h1>
      {vehicles.length === 0 ? (
        <p className="text-stone-600 dark:text-stone-300">
          <Link href="/vehicles/new" className="underline underline-offset-4 decoration-accent">
            Add a vehicle
          </Link>{" "}
          first.
        </p>
      ) : (
        <LogJobForm
          vehicles={vehicles}
          sites={garage.sites}
          initialVehicleId={initial?.id}
          initialServices={[...params.getAll("service"), ...params.getAll("type")]}
          onSave={save}
          onCancel={() => router.push(back)}
        />
      )}
    </div>
  );
}

export default function NewMaintenancePage() {
  return (
    <GaragePage>
      <Suspense>
        <LogService />
      </Suspense>
    </GaragePage>
  );
}
