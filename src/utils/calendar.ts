import type { Vehicle } from "@/types/firestore";
import { dailyMiles, hasNoRecord, itemFace, logHref, serviceLabel, type VehicleDue } from "@/utils/due";
import { nextDueDate, type ActionItem } from "@/utils/maintenance";

// Reminders without a server: the jobs as calendar events, so the phone's own
// calendar does the reminding. A copy, not a feed. Each job keeps its id, so
// calendars that match on it move the old event instead of adding another.

const DAY_MS = 24 * 60 * 60 * 1000;

/** The day to put a job on. Miles become a date at the rate it's driven; anything already due is tomorrow. */
export function reminderDay(item: ActionItem, vehicle: Vehicle, now: Date): Date | undefined {
  if (hasNoRecord(item)) return undefined;
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (item.status === "overdue") return tomorrow;
  const byMiles =
    item.remainingMiles !== undefined ? new Date(now.getTime() + (item.remainingMiles / dailyMiles(vehicle)) * DAY_MS) : undefined;
  const dates = [nextDueDate(item), byMiles].filter((d) => d !== undefined);
  // In season with nothing to count: it's due now
  if (!dates.length) return item.status === "due_soon" ? tomorrow : undefined;
  const first = new Date(Math.min(...dates.map((d) => d.getTime())));
  const day = new Date(first.getFullYear(), first.getMonth(), first.getDate());
  return day < tomorrow ? tomorrow : day;
}

const pad = (n: number) => String(n).padStart(2, "0");
const dateValue = (d: Date) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
const escape = (text: string) => text.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");

/** Lines over 75 bytes continue on the next, after a space (RFC 5545). Never splits a character. */
function fold(line: string): string {
  const bytes = new TextEncoder();
  let out = "";
  let length = 0;
  for (const char of line) {
    const size = bytes.encode(char).length;
    if (length + size > 74) {
      out += "\r\n ";
      length = 1;
    }
    out += char;
    length += size;
  }
  return out;
}

export interface CalendarFile {
  text: string;
  count: number;
}

/** An .ics of every job with a date in the next year: a reminder a week ahead, and one that morning. */
export function calendarFile(due: VehicleDue[], now: Date, origin: string): CalendarFile {
  const horizon = new Date(now.getFullYear() + 1, now.getMonth(), now.getDate());
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, "");
  const events = due.flatMap(({ vehicle, items }) =>
    items.flatMap((item) => {
      const day = reminderDay(item, vehicle, now);
      if (!day || day > horizon) return [];
      const { big, small } = itemFace(item, vehicle);
      const summary = `${vehicle.name}: ${serviceLabel(item.serviceName).replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())}`;
      const next = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
      const alarm = (trigger: string) => ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${escape(summary)}`, `TRIGGER:${trigger}`, "END:VALARM"];
      return [
        [
          "BEGIN:VEVENT",
          `UID:${item.id}@wrenchtron.com`,
          `DTSTAMP:${stamp}`,
          // Later copies win
          `SEQUENCE:${Math.floor(now.getTime() / 60_000)}`,
          `DTSTART;VALUE=DATE:${dateValue(day)}`,
          `DTEND;VALUE=DATE:${dateValue(next)}`,
          `SUMMARY:${escape(summary)}`,
          `DESCRIPTION:${escape(`${[big, small].filter(Boolean).join(", ")}\nLog it: ${origin}${logHref(item)}`)}`,
          "TRANSP:TRANSPARENT",
          ...alarm("-P7D"),
          ...alarm("PT9H"),
          "END:VEVENT",
        ],
      ];
    })
  );
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Wrenchtron//Due//EN", ...events.flat(), "END:VCALENDAR"];
  return { text: lines.map(fold).join("\r\n") + "\r\n", count: events.length };
}
