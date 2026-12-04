import { describe, expect, it } from "vitest";
import { optionalInternationalPhoneSchema } from "./phone";

describe("visitor phone validation", () => {
  it("accepts an empty field or normalizes a valid international number", () => {
    expect(optionalInternationalPhoneSchema.parse(" ")).toBe("");
    expect(optionalInternationalPhoneSchema.parse("+971 50 123 4567")).toBe("+971501234567");
    expect(optionalInternationalPhoneSchema.parse("+44 20 7946 0018")).toBe("+442079460018");
  });

  it.each(["+971", "0501234567", "+971 00 123 4567", "Call +971 50 123 4567", "+44 20 7946 0018 ext. 5"])("rejects %s", (number) => {
    expect(optionalInternationalPhoneSchema.safeParse(number).success).toBe(false);
  });
});
