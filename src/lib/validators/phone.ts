import { parsePhoneNumberFromString } from "libphonenumber-js/max";
import { z } from "zod";

export const optionalInternationalPhoneSchema = z.string().trim().max(40).transform((value, context) => {
  if (!value) return "";

  const phone = value.startsWith("+") ? parsePhoneNumberFromString(value, { extract: false }) : undefined;
  if (!phone?.isValid() || phone.ext) {
    context.addIssue({ code: "custom", message: "Enter a valid phone number with its country code." });
    return z.NEVER;
  }

  return phone.number;
});
