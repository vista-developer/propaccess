export const passwordMinimum = 8;

export function generatePassword() {
  // 64 symbols give each character the same probability from six random bits.
  const symbols = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%^&*";
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, byte => symbols[byte & 63]).join("");
}
