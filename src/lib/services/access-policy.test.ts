import { describe, expect, it } from "vitest";
import { canApproveRequest, canCheckIn, canCheckOut } from "./access-policy";

const now = new Date("2026-12-04T12:00:00.000Z");
const window = { startAt: new Date("2026-12-04T11:00:00.000Z"), endAt: new Date("2026-12-04T13:00:00.000Z") };

describe("access request and visit transitions", () => {
  it("approves only active property windows that have not ended", () => {
    expect(canApproveRequest({ endAt: window.endAt, propertyActive: true, ownerActive: true }, now)).toBe(true);
    expect(canApproveRequest({ endAt: now, propertyActive: true, ownerActive: true }, now)).toBe(false);
    expect(canApproveRequest({ endAt: window.endAt, propertyActive: false, ownerActive: true }, now)).toBe(false);
  });

  it("never checks in without an approved, unused request inside its window", () => {
    const approved = { status: "APPROVED", ...window, hasVisit: false, propertyActive: true, ownerActive: true };
    expect(canCheckIn(approved, now)).toBe(true);
    expect(canCheckIn({ ...approved, status: "PENDING" }, now)).toBe(false);
    expect(canCheckIn({ ...approved, status: "REJECTED" }, now)).toBe(false);
    expect(canCheckIn({ ...approved, hasVisit: true }, now)).toBe(false);
    expect(canCheckIn({ ...approved, ownerActive: false }, now)).toBe(false);
    expect(canCheckIn(approved, new Date("2026-12-04T10:59:59.000Z"))).toBe(false);
    expect(canCheckIn(approved, new Date("2026-12-04T13:00:01.000Z"))).toBe(false);
  });

  it("checks out only an open checked-in visit", () => {
    expect(canCheckOut({ status: "CHECKED_IN", hasOpenVisit: true })).toBe(true);
    expect(canCheckOut({ status: "APPROVED", hasOpenVisit: true })).toBe(false);
    expect(canCheckOut({ status: "COMPLETED", hasOpenVisit: false })).toBe(false);
  });
});
