import { expect, it } from "vitest";
import { defaultRequestStart, requestWindow } from "./request-schedule";
import { requestSchema } from "./validators/access";

const request = {
  propertyId: "00000000-0000-4000-8000-000000000003",
  visitorName: "Sam", visitorPhone: "+971501234567", purpose: "Viewing",
};

it("defaults to the same minute tomorrow in Dubai across the new year", () => {
  expect(defaultRequestStart(new Date("2026-12-30T20:15:59Z"))).toBe("2027-01-01T00:15");
});

it("computes the end across Dubai midnight and clears it with the start", () => {
  expect(requestWindow("2026-12-31T23:30", 120)).toEqual({
    startAt: "2026-12-31T19:30:00.000Z", endAt: "2026-12-31T21:30:00.000Z",
  });
  expect(requestWindow("", 30)).toEqual({ startAt: "", endAt: "" });
});

it.each([30, 60, 90, 120])("accepts a %i-minute request", minutes => {
  expect(requestSchema.safeParse({ ...request, ...requestWindow("2099-01-01T23:30", minutes) }).success).toBe(true);
});

it.each([-30, 0, 15, 45, 119, 121, 150])("rejects a submitted %i-minute request", minutes => {
  expect(requestSchema.safeParse({ ...request, ...requestWindow("2099-01-01T23:30", minutes) }).success).toBe(false);
});
