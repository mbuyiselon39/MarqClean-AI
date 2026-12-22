/**
 * Password stretching happens in the browser ("server relief"): the password
 * never leaves the device, and the server stores a salted hash of the derived
 * key. An attacker with the database must still pay the full PBKDF2 cost per
 * guess, while the Worker's CPU time stays tiny.
 */
export const KDF_ITERATIONS = 600_000;

export async function deriveAuthKey(password: string, emailAddress: string, iterations = KDF_ITERATIONS) {
  const encoder = new TextEncoder();
  const salt = await crypto.subtle.digest("SHA-256", encoder.encode(`marqclean:v1:${emailAddress.trim().toLowerCase()}`));
  const material = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, material, 256);
  return Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, "0")).join("");
}

export const MIN_PASSWORD_LENGTH = 10;

export function passwordProblem(password: string, emailAddress = "") {
  if (password.length < MIN_PASSWORD_LENGTH) return `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  if (password.length > 200) return "That password is too long.";
  if (/^(.)\1+$/.test(password)) return "Use a less predictable password.";
  const local = emailAddress.split("@")[0]?.toLowerCase();
  if (local && local.length > 3 && password.toLowerCase().includes(local)) return "Do not include your email name in the password.";
  return null;
}
