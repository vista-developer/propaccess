import { describe, expect, it } from "vitest";
import { canCheckIn, canCheckOut, getApprovalError } from "./access-policy";

const now = new Date("2026-12-04T12:00:00.000Z");
const window = { startAt: new Date("2026-12-04T11:00:00.000Z"), endAt: new Date("2026-12-04T13:00:00.000Z") };

describe("access request and visit transitions", () => {
  it("allows active requests and explains each approval blocker", () => {
    const active = { endAt: window.endAt, propertyActive: true, ownerActive: true };
    expect(getApprovalError(active, now)).toBeUndefined();
    expect(getApprovalError({ ...active, endAt: now }, now)).toContain("visit window has ended");
    expect(getApprovalError({ ...active, propertyActive: false }, now)).toBe("The property is inactive.");
    expect(getApprovalError({ ...active, ownerActive: false }, now)).toBe("The property owner's account is inactive.");
  });

  it("never checks in without an approved, unused request inside its window", () => {
    const approved = { status: "APPROVED", ...window, hasVisit: false, propertyActive: true, ownerActive: true };
    expect(canCheckIn(approved, now)).toBe(true);
    expect(canCheckIn({ ...approved, status: "PENDING" }, now)).toBe(false);
    expect(canCheckIn({ ...approved, status: "REJECTED" }, now)).toBe(false);
    expect(canCheckIn({ ...approved, hasVisit: true }, now)).toBe(false);
    expect(canCheckIn({ ...approved, ownerActive: false }, now)).toBe(false);
    expect(canCheckIn(approved, new Date("2026-12-04T10:29:59.999Z"))).toBe(false);
    expect(canCheckIn(approved, new Date("2026-12-04T10:30:00.000Z"))).toBe(true);
    expect(canCheckIn(approved, new Date("2026-12-04T10:45:00.000Z"))).toBe(true);
    expect(canCheckIn(approved, window.endAt)).toBe(true);
    expect(canCheckIn(approved, new Date("2026-12-04T13:00:00.001Z"))).toBe(false);
  });

  it("checks out only an open checked-in visit", () => {
    expect(canCheckOut({ status: "CHECKED_IN", hasOpenVisit: true })).toBe(true);
    expect(canCheckOut({ status: "APPROVED", hasOpenVisit: true })).toBe(false);
    expect(canCheckOut({ status: "COMPLETED", hasOpenVisit: false })).toBe(false);
  });
});
