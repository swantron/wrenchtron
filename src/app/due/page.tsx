"use client";

import Link from "next/link";
import { CalendarButton } from "@/components/dashboard/CalendarButton";
import { DueList } from "@/components/dashboard/DueList";
import { GaragePage } from "@/components/garage/GarageGate";
import { useGarage } from "@/components/garage/GarageProvider";
import { useGarageDue } from "@/hooks/useGarageDue";

function Due() {
  const { due, now } = useGarageDue();
  const { canManage } = useGarage();
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6">
        <h1 className="font-display text-4xl text-stone-900 dark:text-white sm:text-5xl">What&rsquo;s due</h1>
        <CalendarButton due={due} now={now} name="whats-due" />
      </div>
      {due.length ? (
        <DueList due={due} now={now} />
      ) : (
        <p className="text-stone-600 dark:text-stone-300">
          Nothing in the garage yet.{" "}
          {canManage && (
            <Link href="/vehicles/new" className="font-medium text-stone-900 underline decoration-accent underline-offset-4 dark:text-white">
              Add a vehicle
            </Link>
          )}
        </p>
      )}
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
