export function canApproveRequest(input: { endAt: Date; propertyActive: boolean; ownerActive: boolean }, now: Date) {
  return input.endAt > now && input.propertyActive && input.ownerActive;
}

export function canCheckIn(input: { status: string; startAt: Date; endAt: Date; hasVisit: boolean; propertyActive: boolean; ownerActive: boolean }, now: Date) {
  return input.status === "APPROVED" && !input.hasVisit && input.propertyActive && input.ownerActive && now >= input.startAt && now <= input.endAt;
}

export function canCheckOut(input: { status: string; hasOpenVisit: boolean }) {
  return input.status === "CHECKED_IN" && input.hasOpenVisit;
}
