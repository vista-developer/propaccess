const dateTime = new Intl.DateTimeFormat("en-AE", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dubai" });
const day = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Dubai", year: "numeric", month: "2-digit", day: "2-digit" });
const clock = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dubai", hourCycle: "h23", hour: "2-digit", minute: "2-digit" });

export function dubaiDay(value: Date) { return day.format(value); }

export function dubaiDateTimeInput(value: Date | string) {
  const date = new Date(value);
  return dubaiDay(date) + "T" + clock.format(date);
}

export function formatDateTime(value: Date | string) { return dateTime.format(new Date(value)); }
