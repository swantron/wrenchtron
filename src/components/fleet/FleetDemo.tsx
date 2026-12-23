"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AppHeader, PRIMARY_BUTTON, SECONDARY_LINK } from "@/components/layout/AppHeader";
import { DemoLogSheet, type DemoLogEntry } from "@/components/fleet/DemoLogSheet";
import {
  FleetOverview,
  Lightbox,
  summarize,
  useBoardQuery,
  useIsClient,
  VanDetail,
  type LightboxState,
} from "@/components/fleet/FleetBoard";
import { FleetPitch } from "@/components/fleet/FleetPitch";
import { track } from "@/lib/demoBeacon";
import { generateFleet, FLEET_LOCATIONS, type FleetLocation, type FleetVan } from "@/data/fleetDemoData";

const CONTACT_HREF = "mailto:joe@swantron.com?subject=Wrenchtron%20for%20our%20fleet";

const DEMO_TABS = [
  { href: "/demo/fleet", label: "Board", active: true },
  { href: "/demo", label: "Garage", active: false },
];

function FleetHeader({ onLog }: { onLog: () => void }) {
  return (
    <AppHeader
      home="/"
      context={<span className="hidden text-sm text-stone-500 sm:inline dark:text-stone-400">Sample fleet</span>}
      tabs={DEMO_TABS}
    >
      <a href={CONTACT_HREF} onClick={() => track("contact")} className={SECONDARY_LINK}>
        Get in touch
      </a>
      <button onClick={onLog} className={PRIMARY_BUTTON}>
        Log a job
      </button>
    </AppHeader>
  );
}

const DEMO_INTRO = <FleetPitch />;

const DEMO_FOOTER = (
  <div className="mt-16 border-t border-stone-200 pt-8 dark:border-stone-800">
    <h2 className="text-lg font-semibold text-stone-900 dark:text-white">Want this for your fleet?</h2>
    <p className="mt-1 max-w-xl text-stone-600 dark:text-stone-300">
      Paste your vans and the schedule comes from the VIN. Your team logs the work, with photos, from their phones.
    </p>
    <Link
      href="/login?next=/fleet/new"
      className="mt-4 inline-flex min-h-11 items-center rounded bg-stone-900 px-4 text-sm font-medium text-white hover:bg-accent dark:bg-white dark:text-stone-900 dark:hover:bg-accent dark:hover:text-white"
    >
      Start a fleet
    </Link>
    <a
      href={CONTACT_HREF}
      onClick={() => track("contact")}
      className="ml-5 inline-flex min-h-11 items-center text-sm font-medium text-stone-900 underline underline-offset-4 dark:text-white decoration-accent"
    >
      Get in touch
    </a>
  </div>
);

export function FleetDemo() {
  const isClient = useIsClient();
  const { params: searchParams, show } = useBoardQuery();
  const [lightbox, setLightbox] = useState<LightboxState | null>(null);
  const closeLightbox = useCallback(() => setLightbox(null), []);
  const [sheet, setSheet] = useState<{ vanId?: string } | null>(null);
  const [entries, setEntries] = useState<DemoLogEntry[]>([]);
  // Where to go once the sheet's history entry is gone
  const afterSheet = useRef<string | null>(null);

  const { now, fleet } = useMemo(() => {
    const now = new Date();
    return { now, fleet: isClient ? generateFleet(now) : [] };
  }, [isClient]);

  // Jobs logged in this visit, on top of the sample fleet
  const vans = useMemo(
    () =>
      fleet.map((van) => {
        const mine = entries.filter((e) => e.vanId === van.id);
        if (!mine.length) return van;
        const merged = mine.reduce<FleetVan>(
          (v, e) => ({
            ...v,
            ...e.status,
            ...(e.status?.status === "in_service" && { statusNote: undefined }),
            currentMileage: Math.max(v.currentMileage, e.log.mileage),
          }),
          van
        );
        return { ...merged, logs: [...mine.map((e) => e.log).reverse(), ...van.logs] };
      }),
    [fleet, entries]
  );
  const summaries = useMemo(() => vans.map((van) => summarize(van, now)), [vans, now]);

  const selectedId = searchParams.get("van");
  const locParam = searchParams.get("loc");
  const location = FLEET_LOCATIONS.find((l) => l === locParam) ?? null;
  const selected = summaries.find((s) => s.van.id === selectedId);

  const pitchSeen = isClient && window.sessionStorage.getItem("wrenchtron-fleet-pitch-seen") === "1";
  useEffect(() => {
    if (!isClient) return;
    try {
      window.sessionStorage.setItem("wrenchtron-fleet-pitch-seen", "1");
    } catch {
      // Private mode can reject sessionStorage. The pitch stays.
    }
  }, [isClient]);
  useEffect(() => {
    if (isClient) track("open", selectedId ?? undefined);
  }, [isClient]); // eslint-disable-line react-hooks/exhaustive-deps -- once per page load
  useEffect(() => {
    if (selectedId) track("van", selectedId);
  }, [selectedId]);

  const navigate = (params: { van?: string | null; loc?: FleetLocation | null }) => {
    const next = new URLSearchParams();
    const loc = params.loc === undefined ? location : params.loc;
    if (loc) next.set("loc", loc);
    if (params.van) next.set("van", params.van);
    const qs = next.toString();
    show(`/demo/fleet${qs ? `?${qs}` : ""}`, !!params.van);
  };

  const closeSheet = useCallback(() => {
    setSheet(null);
    const vanId = afterSheet.current;
    afterSheet.current = null;
    // Show the van the job was logged on, unless that's where we already are
    if (vanId && vanId !== selectedId) {
      show(`/demo/fleet?van=${vanId}`, true);
    } else if (vanId) {
      window.scrollTo({ top: 0 });
    }
  }, [selectedId, show]);

  const openSheet = (vanId?: string) => {
    track("log_open", vanId);
    setSheet({ vanId });
  };

  const saveEntry = (entry: DemoLogEntry) => {
    track("log_saved", `${entry.log.title ?? entry.log.maintenanceType}:${entry.log.photos.length}`);
    setEntries((current) => [...current, entry]);
    afterSheet.current = entry.vanId;
  };

  return (
    <div className="min-h-screen bg-paper text-stone-900 dark:text-stone-100">
      <FleetHeader onLog={() => openSheet(selected?.van.id)} />
      <main className="mx-auto max-w-6xl px-4 pb-10 pt-8 sm:px-6 sm:pt-10">
        {!isClient ? (
          <FleetPitch />
        ) : (
          <>
            {selected && (
              <VanDetail
                summary={selected}
                onBack={() => navigate({ van: null })}
                onOpen={setLightbox}
                onLog={() => openSheet(selected.van.id)}
              />
            )}
            {/* Stays mounted under a van page so search, filters and sort survive the trip */}
            <div hidden={!!selected}>
              <FleetOverview
                summaries={summaries}
                now={now}
                sites={FLEET_LOCATIONS}
                location={location}
                onLocation={(loc) => navigate({ loc: FLEET_LOCATIONS.find((l) => l === loc) ?? null })}
                onSelect={(van) => navigate({ van })}
                onOpen={setLightbox}
                intro={
                  pitchSeen ? (
                    <p className="mb-5 text-sm text-stone-500 dark:text-stone-400">
                      Demo Delivery Co. — sample vans, drawn photos
                    </p>
                  ) : (
                    DEMO_INTRO
                  )
                }
                footer={DEMO_FOOTER}
                recentNote="Photos come in with every job, from every site. The ones in this demo are drawn stand-ins."
              />
            </div>
          </>
        )}
      </main>
      {sheet && (
        <DemoLogSheet
          vans={vans}
          initialVanId={sheet.vanId}
          onSave={saveEntry}
          onClose={closeSheet}
        />
      )}
      {lightbox && <Lightbox state={lightbox} onClose={closeLightbox} onView={(id) => track("photo", id)} />}
    </div>
  );
}
