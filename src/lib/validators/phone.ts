import { parsePhoneNumberFromString } from "libphonenumber-js/max";
import { z } from "zod";

const requiredMessage = "Enter the agent's phone number.";
export const agentPhoneSchema = z.string({ error: requiredMessage }).trim().min(1, requiredMessage).max(40).transform((value, context) => {
  const phone = value.startsWith("+") ? parsePhoneNumberFromString(value, { extract: false }) : undefined;
  if (!phone?.isValid() || phone.ext) {
    context.addIssue({ code: "custom", message: "Enter a valid phone number with its country code." });
    return z.NEVER;
  }

  return phone.number;
});
