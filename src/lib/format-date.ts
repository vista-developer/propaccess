const dateTime = new Intl.DateTimeFormat("en-AE", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dubai" });
const day = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Dubai", year: "numeric", month: "2-digit", day: "2-digit" });

export function dubaiDay(value: Date) { return day.format(value); }

export function formatDateTime(value: Date | string) { return dateTime.format(new Date(value)); }
