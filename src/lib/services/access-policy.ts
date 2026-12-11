export function getApprovalError(input: { endAt: Date; propertyActive: boolean; ownerActive: boolean }, now: Date) {
  if (!(input.endAt > now)) return "The visit window has ended. Ask the requester to submit a new request with a future time.";
  if (!input.propertyActive) return "The property is inactive.";
  if (!input.ownerActive) return "The property owner's account is inactive.";
}

export function canCheckIn(input: { status: string; startAt: Date; endAt: Date; hasVisit: boolean; propertyActive: boolean; ownerActive: boolean }, now: Date) {
  return input.status === "APPROVED" && !input.hasVisit && input.propertyActive && input.ownerActive && now >= input.startAt && now <= input.endAt;
}

export function canCheckOut(input: { status: string; hasOpenVisit: boolean }) {
  return input.status === "CHECKED_IN" && input.hasOpenVisit;
}
