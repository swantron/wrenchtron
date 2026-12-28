"use client";

import { useMemo } from "react";
import { useToast } from "@/components/ui/Toast";
import { calendarFile } from "@/utils/calendar";
import type { VehicleDue } from "@/utils/due";
import { downloadText } from "@/utils/garageExport";

/** Hands what's due to the phone's own calendar. Nothing to add, no button. */
export function CalendarButton({ due, now, name }: { due: VehicleDue[]; now: Date; /** The file's name */ name: string }) {
  const { showToast } = useToast();
  const count = useMemo(() => calendarFile(due, now, "").count, [due, now]);
  if (!count) return null;
  const add = () => {
    const file = calendarFile(due, new Date(), window.location.origin);
    downloadText(`${name}.ics`, file.text, "text/calendar;charset=utf-8");
    showToast(`Open the file to add ${file.count === 1 ? "1 reminder" : `${file.count} reminders`} to your calendar. Add it again after you log work.`, "info");
  };
  return (
    <button
      type="button"
      onClick={add}
      className="inline-flex min-h-11 items-center text-sm font-medium text-stone-900 underline decoration-accent underline-offset-4 dark:text-white"
    >
      Add to calendar
    </button>
  );
}
