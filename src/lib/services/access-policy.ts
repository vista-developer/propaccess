// Keep this in sync with the PostgreSQL enforceVisitApproval trigger.
const earlyCheckInMs = 30 * 60_000;

export function checkInOpensAt(startAt: Date) {
  return new Date(startAt.getTime() - earlyCheckInMs);
}

export function checkInWindow(now: Date) {
  return { startAt: { lte: new Date(now.getTime() + earlyCheckInMs) }, endAt: { gte: now } };
}

export function getApprovalError(input: { endAt: Date; propertyActive: boolean; ownerActive: boolean }, now: Date) {
  if (!(input.endAt > now)) return "The visit window has ended. A Super Admin can reschedule this request.";
  if (!input.propertyActive) return "The property is inactive.";
  if (!input.ownerActive) return "The property owner's account is inactive.";
}

export function canCheckIn(input: { status: string; startAt: Date; endAt: Date; hasVisit: boolean; propertyActive: boolean; ownerActive: boolean }, now: Date) {
  return input.status === "APPROVED" && !input.hasVisit && input.propertyActive && input.ownerActive &&
    now >= checkInOpensAt(input.startAt) && now <= input.endAt;
}

export function canCheckOut(input: { status: string; hasOpenVisit: boolean }) {
  return input.status === "CHECKED_IN" && input.hasOpenVisit;
}
