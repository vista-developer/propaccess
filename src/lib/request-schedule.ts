import { dubaiDateTimeInput } from "./format-date";

export const requestDurations = [
  { minutes: 30, label: "30 minutes" },
  { minutes: 60, label: "1 hour" },
  { minutes: 90, label: "1 hour 30 min" },
  { minutes: 120, label: "2 hours" },
] as const;

export function defaultRequestStart(now: Date) {
  return dubaiDateTimeInput(new Date(now.getTime() + 24 * 60 * 60_000));
}

export function requestWindow(start: string, minutes: number) {
  // The datetime-local control represents Dubai time regardless of the device's zone.
  const startMs = Date.parse(start + "+04:00");
  if (!Number.isFinite(startMs)) return { startAt: "", endAt: "" };
  return {
    startAt: new Date(startMs).toISOString(),
    endAt: new Date(startMs + minutes * 60_000).toISOString(),
  };
}
