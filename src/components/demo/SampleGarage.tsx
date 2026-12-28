"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Timestamp } from "firebase/firestore";
import { DueList } from "@/components/dashboard/DueList";
import { Verdict } from "@/components/dashboard/Verdict";
import { CONTACT_HREF } from "@/components/garage/PlanFull";
import { VehicleBoard } from "@/components/garage/VehicleBoard";
import { AppHeader, HEADER_LINK, PRIMARY_BUTTON, SECONDARY_LINK } from "@/components/layout/AppHeader";
import { BackLink } from "@/components/layout/BackLink";
import { LogJobForm, type Job } from "@/components/maintenance/LogJobForm";
import { useToast } from "@/components/ui/Toast";
import { VehicleDetailView } from "@/components/vehicles/VehicleDetailView";
import { deliverySample, householdSample, withSummary, type SampleGarageData } from "@/data/sampleGarages";
import { track } from "@/lib/demoBeacon";
import type { Vehicle } from "@/types/firestore";
import type { MaintenanceLog } from "@/types/maintenance";
import { needsWork, nextAfter, vehicleDue } from "@/utils/due";
import type { ActionItem } from "@/utils/maintenance";
import { SamplePitch, SAMPLES, type Sample } from "./SamplePitch";

const noopSubscribe = () => () => {};
/** False in the prerendered page, where "today" would be the day it was built. */
const useIsClient = () => useSyncExternalStore(noopSubscribe, () => true, () => false);

interface LoggedJob {
  vehicleId: string;
  status: Job["status"];
  logs: MaintenanceLog[];
}

function toLogs(vehicle: Vehicle, job: Job, visitId: string): MaintenanceLog[] {
  const now = Timestamp.now();
  return job.services.map((service, i) => ({
    id: `${visitId}-${i}`,
    visitId,
    maintenanceType: service.type,
    ...(service.title ? { title: service.title } : {}),
    details: service.details ?? {},
    date: Timestamp.fromDate(job.date),
    mileage: job.mileage,
    // The visit's cost, notes and photos sit on its first service, as in the app
    cost: i === 0 ? job.cost : 0,
    shop: job.shop,
    ...(i === 0 && job.notes ? { notes: job.notes } : {}),
    photos: i === 0 ? job.photos.map((p) => ({ path: p.url, url: p.url, kind: p.kind })) : [],
    receiptPaths: [],
    loggedBy: { uid: "you", name: "You" },
    siteId: vehicle.siteId ?? "",
    createdAt: now,
    updatedAt: now,
  }));
}

/** The sample garage with this visit's jobs added, the way saving them would. */
function withJobs(data: SampleGarageData, jobs: LoggedJob[]): SampleGarageData {
  if (!jobs.length) return data;
  const logs = { ...data.logs };
  const vehicles = data.vehicles.map((vehicle) => {
    const mine = jobs.filter((j) => j.vehicleId === vehicle.id);
    if (!mine.length) return vehicle;
    logs[vehicle.id!] = [...mine.flatMap((j) => j.logs), ...(data.logs[vehicle.id!] ?? [])];
    const next = mine.reduce<Vehicle>(
      (v, { status, logs: [log] }) => ({
        ...v,
        ...(status && { status: status.status, statusNote: status.statusNote }),
        currentMileage: Math.max(v.currentMileage, log.mileage),
      }),
      vehicle
    );
    return withSummary(next, logs[vehicle.id!]);
  });
  return { ...data, vehicles, logs };
}

/** Both demos: the app's own screens over sample data that lives in the page. */
export function SampleGarage({ sample }: { sample: Sample }) {
  const isClient = useIsClient();
  const router = useRouter();
  const { showToast } = useToast();
  const params = useSearchParams();
  const { path } = SAMPLES[sample];

  const [now] = useState(() => new Date());
  const base = useMemo(
    () => (isClient ? (sample === "delivery" ? deliverySample(now) : householdSample()) : null),
    [isClient, sample, now]
  );
  const [jobs, setJobs] = useState<LoggedJob[]>([]);
  const data = useMemo(() => base && withJobs(base, jobs), [base, jobs]);
  const due = useMemo(() => (data?.vehicles ?? []).map((v) => vehicleDue(v)), [data]);

  // Links sent before the demos shared a page say ?van=
  const vehicleId = params.get("vehicle") ?? params.get("van");
  const tab = params.get("tab");
  const isDue = tab === "due";
  const logging = params.has("log");
  const vehicle = data?.vehicles.find((v) => v.id === vehicleId);
  const hasOwnButton = logging || !!vehicleId;

  useEffect(() => {
    if (isClient) track("open", vehicleId ?? undefined);
  }, [isClient]); // eslint-disable-line react-hooks/exhaustive-deps -- once per page load
  useEffect(() => {
    if (logging) track("log_open", vehicleId ?? undefined);
    else if (vehicleId) track("van", vehicleId);
  }, [vehicleId, logging]);

  const url = (query: Record<string, string>) => `${path}?${new URLSearchParams(query)}`;
  const logUrl = (id?: string) => url({ ...(id ? { vehicle: id } : {}), log: "1" });
  const itemUrl = (...items: ActionItem[]) =>
    [logUrl(items[0].vehicleId), ...items.map((i) => new URLSearchParams({ service: i.targetMaintenanceType ?? i.serviceName }))].join("&");

  const save = async (target: Vehicle, job: Job) => {
    track("log_saved", `${job.services.map((s) => s.title ?? s.type).join("+")}:${job.photos.length}`);
    const logs = toLogs(target, job, `yours-${jobs.length}`);
    setJobs((current) => [...current, { vehicleId: target.id!, status: job.status, logs }]);
    showToast([`Logged on ${target.name}.`, nextAfter(target, logs)].filter(Boolean).join(" "), "success");
    router.replace(url({ vehicle: target.id! }));
  };

  let body: React.ReactNode;
  if (!data) {
    body = <SamplePitch sample={sample} />;
  } else if (logging) {
    body = (
      <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
        <BackLink href={vehicle ? url({ vehicle: vehicle.id! }) : path}>{vehicle?.name ?? "Garage"}</BackLink>
        <h1 className="mb-6 mt-2 text-3xl font-display text-stone-900 dark:text-white">Log service</h1>
        <LogJobForm
          key={vehicleId}
          vehicles={data.vehicles}
          sites={data.sites}
          initialVehicleId={vehicle?.id}
          initialServices={params.getAll("service")}
          onSave={save}
          onCancel={() => router.push(vehicle ? url({ vehicle: vehicle.id! }) : path)}
          note="This is a demo. What you log stays in this tab and is gone when you close it."
        />
      </div>
    );
  } else if (vehicle) {
    body = (
      <VehicleDetailView
        key={vehicle.id}
        vehicle={vehicle}
        logs={data.logs[vehicle.id!] ?? []}
        sites={data.sites}
        showNames={data.sites.length > 0}
        back={<BackLink href={path}>Garage</BackLink>}
        actions={
          <Link href={logUrl(vehicle.id)} className={PRIMARY_BUTTON}>
            Log service
          </Link>
        }
        onPhotoView={(photo) => track("photo", photo)}
        logHrefFor={itemUrl}
      />
    );
  } else {
    body = (
      <>
        {!isDue && <SamplePitch sample={sample} />}
        <div className={`mx-auto max-w-6xl px-4 sm:px-6 ${isDue ? "py-8" : ""}`}>
          {isDue ? (
            <div className="max-w-4xl">
              <h1 className="mb-8 font-display text-4xl text-stone-900 dark:text-white sm:text-5xl">What&rsquo;s due</h1>
              <DueList due={due} now={now} hrefFor={itemUrl} />
            </div>
          ) : (
            <>
            <div className="mb-8">
              <Verdict due={due} as="h2" />
            </div>
            <VehicleBoard
              boardKey={`demo-${sample}`}
              due={due}
              sites={data.sites}
              hrefFor={(id) => url({ vehicle: id })}
              logHrefFor={logUrl}
              now={now}
              onPhotoView={(photo) => track("photo", photo)}
            />
            </>
          )}
          <SampleFooter sample={sample} />
        </div>
      </>
    );
  }

  return (
    <div className="min-h-screen bg-paper text-stone-900 dark:text-stone-100">
      <AppHeader
        home="/"
        context={<span className="hidden truncate text-sm text-stone-500 sm:inline dark:text-stone-400">Sample garage</span>}
        tabs={[
          { href: path, label: "Garage", active: !isDue },
          { href: url({ tab: "due" }), label: "Due", active: isDue, count: due.filter(needsWork).length },
        ]}
      >
        {/* A vehicle's page and the form have their own button, which leaves phones room for this */}
        <Link href="/login" className={hasOwnButton ? HEADER_LINK : SECONDARY_LINK}>
          Sign in
        </Link>
        {!hasOwnButton && (
          <Link href={logUrl()} className={PRIMARY_BUTTON}>
            Log service
          </Link>
        )}
      </AppHeader>
      <main className="pb-10">{body}</main>
    </div>
  );
}

function SampleFooter({ sample }: { sample: Sample }) {
  const other = SAMPLES[sample === "delivery" ? "household" : "delivery"];
  const link =
    "inline-flex min-h-11 items-center text-sm font-medium text-stone-900 underline underline-offset-4 decoration-accent dark:text-white";
  return (
    <div className="mt-16 border-t border-stone-200 pt-8 dark:border-stone-800">
      <h2 className="text-lg font-semibold text-stone-900 dark:text-white">Track your own vehicles</h2>
      <p className="mt-1 max-w-xl text-stone-600 dark:text-stone-300">
        Add one, or paste a list. It&apos;s free for up to 10 vehicles, and you can invite
              whoever does the work.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
        <Link href="/login" className={PRIMARY_BUTTON}>
          Start your garage
        </Link>
        <Link href={other.path} className={link}>
          {other.invite}
        </Link>
        <a href={CONTACT_HREF} onClick={() => track("contact")} className={link}>
          Get in touch
        </a>
      </div>
    </div>
  );
}
