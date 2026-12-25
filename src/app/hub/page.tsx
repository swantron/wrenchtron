"use client";

import { useMemo, useState } from "react";
import { HubPanels, type HubPanel } from "@/components/dashboard/HubPanels";
import { GaragePage } from "@/components/garage/GarageGate";
import { useGarageDue } from "@/hooks/useGarageDue";
import { allItems } from "@/utils/due";

function Hub() {
  const { due } = useGarageDue();
  const items = useMemo(() => allItems(due), [due]);
  const [panel, setPanel] = useState<HubPanel>("overview");
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight text-stone-900 dark:text-white sm:text-3xl">Hub</h1>
      <p className="mb-8 mt-1 text-sm text-stone-500 dark:text-stone-400">What&apos;s due</p>
      <HubPanels panel={panel} onPanel={setPanel} items={items} />
    </div>
  );
}

export default function HubPage() {
  return (
    <GaragePage>
      <Hub />
    </GaragePage>
  );
}
