"use client";

import { CalendarButton } from "@/components/dashboard/CalendarButton";
import { DueList } from "@/components/dashboard/DueList";
import { GaragePage } from "@/components/garage/GarageGate";
import { useGarageDue } from "@/hooks/useGarageDue";

function Due() {
  const { due, now } = useGarageDue();
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6">
        <h1 className="font-display text-4xl text-stone-900 dark:text-white sm:text-5xl">What&rsquo;s due</h1>
        <CalendarButton due={due} now={now} name="whats-due" />
      </div>
      <DueList due={due} now={now} />
    </div>
  );
}

export default function DuePage() {
  return (
    <GaragePage>
      <Due />
    </GaragePage>
  );
}
