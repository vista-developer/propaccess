import { describe, expect, it } from "vitest";
import { agentPhoneSchema } from "./phone";

describe("agent phone validation", () => {
  it("normalizes a valid international number", () => {
    expect(agentPhoneSchema.parse("+971 50 123 4567")).toBe("+971501234567");
    expect(agentPhoneSchema.parse("+44 20 7946 0018")).toBe("+442079460018");
  });

  it.each([undefined, "", " ", "+971", "0501234567", "+971 00 123 4567", "Call +971 50 123 4567", "+44 20 7946 0018 ext. 5"])("rejects %s", (number) => {
    expect(agentPhoneSchema.safeParse(number).success).toBe(false);
  });
});
