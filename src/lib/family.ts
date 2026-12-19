import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

/**
 * Family passcode (BRIEF.md §8): one short word in FAMILY_PASSCODE, checked on the server.
 * A correct entry sets a signed, long-lived httpOnly cookie, so each device asks only once.
 */

export const FAMILY_COOKIE = "family";
const ONE_YEAR = 60 * 60 * 24 * 365;

const secret = () => process.env.SESSION_SECRET ?? "";
export const familyConfigured = () => Boolean(process.env.FAMILY_PASSCODE && secret());

export function sign(value: string) {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}

export function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export function passcodeMatches(attempt: string) {
  const expected = (process.env.FAMILY_PASSCODE ?? "").trim().toLowerCase();
  return Boolean(expected) && safeEqual(attempt.trim().toLowerCase(), expected);
}

export async function grantFamily() {
  const issued = String(Date.now());
  (await cookies()).set(FAMILY_COOKIE, `${issued}.${sign(issued)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ONE_YEAR,
  });
}

export async function isFamily() {
  if (!familyConfigured()) return false;
  const raw = (await cookies()).get(FAMILY_COOKIE)?.value;
  if (!raw) return false;
  const [issued, mac] = raw.split(".");
  return Boolean(issued && mac && safeEqual(mac, sign(issued)));
}
