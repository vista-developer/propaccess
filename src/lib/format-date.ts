const dateTime = new Intl.DateTimeFormat("en-AE", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dubai" });

export function formatDateTime(value: Date | string) { return dateTime.format(new Date(value)); }
