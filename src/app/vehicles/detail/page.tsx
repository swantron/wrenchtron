"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarButton } from "@/components/dashboard/CalendarButton";
import { GaragePage } from "@/components/garage/GarageGate";
import { useGarage } from "@/components/garage/GarageProvider";
import { PlanFull } from "@/components/garage/PlanFull";
import { StatusControl } from "@/components/garage/StatusControl";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/layout/AppHeader";
import { BackLink } from "@/components/layout/BackLink";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { ServiceIntervalManager } from "@/components/vehicles/ServiceIntervalManager";
import { VehicleDetailView } from "@/components/vehicles/VehicleDetailView";
import { useAuth } from "@/hooks/useAuth";
import { useGarageDue } from "@/hooks/useGarageDue";
import { useVehicleLogs } from "@/hooks/useVehicleLogs";
import { archiveVehicle, deleteLogs, deleteVehicle, unarchiveVehicle, updateVehicle } from "@/lib/firebase/firestore";
import { roomLeft } from "@/utils/plan";
import type { Visit } from "@/utils/visits";

const DAY_MS = 24 * 60 * 60 * 1000;

type Pending = { kind: "visit"; visit: Visit } | { kind: "archive" } | { kind: "restore" } | { kind: "delete" };

const DANGER =
  "inline-flex min-h-11 items-center rounded border border-red-300 px-4 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-900/20";

function VehicleDetail() {
  const vehicleId = useSearchParams().get("id");
  const router = useRouter();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { garageId, garage, vehicles, archived, canManage } = useGarage();
  const vehicle = vehicles?.find((v) => v.id === vehicleId) ?? archived.find((v) => v.id === vehicleId);
  const logs = useVehicleLogs(garageId, vehicle ? vehicleId : null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const { due, now } = useGarageDue();
  const mine = useMemo(() => due.filter((d) => d.vehicle.id === vehicleId), [due, vehicleId]);

  if (!garageId || !garage || !user) return null;
  if (!vehicle) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <p className="text-stone-600 dark:text-stone-300">{busy ? "Deleting…" : "That vehicle isn't in this garage."}</p>
        <BackLink href="/vehicles">Garage</BackLink>
      </div>
    );
  }
  const isArchived = !!vehicle.isArchived;

  // Managers can change anything; whoever logged a visit can fix it the same day
  const canChange = (visit: Visit) =>
    canManage ||
    visit.logs.every(
      // A pending createdAt is a log from moments ago
      (l) => l.loggedBy?.uid === user.uid && (l.createdAt?.toMillis?.() ?? Date.now()) > Date.now() - DAY_MS
    );

  const confirm = async () => {
    const action = pending;
    setPending(null);
    if (!action) return;
    setBusy(true);
    try {
      if (action.kind === "visit") {
        const restored = await deleteLogs(garageId, vehicle, logs ?? [], action.visit.logs.map((l) => l.id!), canManage);
        showToast(
          restored === "in_service" ? "Deleted. It's back in service." : restored ? "Deleted. Its status was put back." : "Deleted.",
          "success"
        );
      } else if (action.kind === "archive") {
        await archiveVehicle(garageId, vehicle.id!);
        showToast(`Archived ${vehicle.name}.`, "success");
        router.replace("/vehicles");
      } else if (action.kind === "restore") {
        await unarchiveVehicle(garageId, vehicle.id!);
        showToast(`${vehicle.name} is back in the garage.`, "success");
      } else {
        await deleteVehicle(garageId, vehicle.id!);
        showToast(`Deleted ${vehicle.name}.`, "success");
        router.replace("/vehicles");
      }
    } catch (error) {
      console.error(`Couldn't ${action.kind}:`, error);
      showToast("That didn't work. Please try again.", "error");
    } finally {
      setBusy(false);
    }
  };

  const jobs = logs?.length ?? 0;
  const DIALOG: Record<Pending["kind"], { title: string; description: string; confirmLabel: string; destructive?: boolean }> = {
    visit: {
      title: "Delete this entry?",
      description: "It comes out of the history for good, and what's due is worked out again from the rest.",
      confirmLabel: "Delete",
      destructive: true,
    },
    archive: {
      title: `Archive ${vehicle.name}?`,
      description: "It leaves the garage but keeps its history. You can restore it any time.",
      confirmLabel: "Archive",
    },
    restore: { title: `Restore ${vehicle.name}?`, description: "It goes back in the garage.", confirmLabel: "Restore" },
    delete: {
      title: `Delete ${vehicle.name}?`,
      description: `This deletes the vehicle and its whole history (${jobs} ${jobs === 1 ? "entry" : "entries"}) for good. To keep the history, archive it instead.`,
      confirmLabel: "Delete",
      destructive: true,
    },
  };

  return (
    <>
      <VehicleDetailView
        key={vehicle.id}
        vehicle={vehicle}
        logs={logs}
        sites={garage.sites}
        showNames={!!logs?.some((l) => l.loggedBy && l.loggedBy.uid !== user.uid)}
        back={<BackLink href={isArchived ? "/vehicles/archived" : "/vehicles"}>{isArchived ? "Archived" : "Garage"}</BackLink>}
        actions={
          isArchived ? (
            canManage && roomLeft(garage) > 0 && (
              <button onClick={() => setPending({ kind: "restore" })} disabled={busy} className={PRIMARY_BUTTON}>
                Restore
              </button>
            )
          ) : (
            <>
              {canManage && (
                <Link href={`/vehicles/edit?id=${vehicle.id}`} className={SECONDARY_BUTTON}>
                  Edit
                </Link>
              )}
              <Link href={`/maintenance/new?vehicleId=${vehicle.id}`} className={PRIMARY_BUTTON}>
                Log service
              </Link>
            </>
          )
        }
        status={!isArchived && <StatusControl garageId={garageId} vehicle={vehicle} />}
        editHref={(log) => `/maintenance/edit?vehicleId=${vehicle.id}&logId=${log.id}`}
        logHrefFor={isArchived ? null : undefined}
        // Archived vehicles aren't in the garage's due list, so they get no button
        scheduleAction={<CalendarButton due={mine} now={now} name={`${vehicle.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-due`} />}
        onOdometer={
          isArchived
            ? undefined
            : async (miles) => {
                try {
                  const sent = await updateVehicle(garageId, vehicle.id!, { currentMileage: miles });
                  if (!sent) showToast("Saved on this device. It syncs once you have signal.", "info");
                } catch (error) {
                  console.error("Failed to save the odometer:", error);
                  showToast("Couldn't save that. Please try again.", "error");
                  throw error;
                }
              }
        }
        canChange={(visit) => !isArchived && canChange(visit)}
        onDelete={(visit) => setPending({ kind: "visit", visit })}
        onResolveRecalls={
          canManage && !isArchived
            ? (campaigns) => {
                updateVehicle(garageId, vehicle.id!, { resolvedRecalls: campaigns }).catch((error) => {
                  console.error("Failed to save recalls:", error);
                  showToast("Couldn't save that. Please try again.", "error");
                });
              }
            : undefined
        }
      >
        {isArchived && canManage && roomLeft(garage) === 0 && (
          <div className="mt-10 max-w-xl">
            <PlanFull garage={garage} />
          </div>
        )}
        {canManage && !isArchived && (
          <details className="group mt-12 border-t border-stone-200 pt-6 dark:border-stone-800">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-display text-2xl text-stone-900 dark:text-white [&::-webkit-details-marker]:hidden">
              Change the schedule
              <span aria-hidden className="text-base text-stone-500 transition-transform group-open:rotate-180 dark:text-stone-400">▾</span>
            </summary>
            <div className="mt-6">
              <ServiceIntervalManager vehicle={vehicle} />
            </div>
          </details>
        )}
        {canManage && (
          <div className="mt-12 flex flex-wrap gap-3 border-t border-stone-200 pt-8 dark:border-stone-800">
            {!isArchived && (
              <button onClick={() => setPending({ kind: "archive" })} disabled={busy} className={SECONDARY_BUTTON}>
                Archive
              </button>
            )}
            <button onClick={() => setPending({ kind: "delete" })} disabled={busy} className={DANGER}>
              Delete
            </button>
          </div>
        )}
      </VehicleDetailView>
      <ConfirmDialog
        open={!!pending}
        {...DIALOG[pending?.kind ?? "visit"]}
        onConfirm={confirm}
        onCancel={() => setPending(null)}
      />
    </>
  );
}

export default function VehicleDetailPage() {
  return (
    <GaragePage>
      <Suspense>
        <VehicleDetail />
      </Suspense>
    </GaragePage>
  );
}
