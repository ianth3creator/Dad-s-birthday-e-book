import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { safeEqual, sign } from "@/lib/family";

/**
 * /admin: one password (ADMIN_PASSCODE), checked on the server. A correct entry sets a signed httpOnly
 * cookie for five days. Simpler than an identity provider, and enough for one person editing captions.
 */
export const ADMIN_COOKIE = "admin";
export const ADMIN_MAX_AGE = 60 * 60 * 24 * 5;

export const adminConfigured = () => Boolean(process.env.ADMIN_PASSCODE && process.env.SESSION_SECRET);

export function adminPasscodeMatches(attempt: string) {
  const expected = (process.env.ADMIN_PASSCODE ?? "").trim();
  return Boolean(expected) && safeEqual(attempt.trim(), expected);
}

export const adminCookieValue = () => {
  const issued = String(Date.now());
  return `${issued}.${sign(`admin:${issued}`)}`;
};

export async function isAdmin(): Promise<boolean> {
  // the expiry check compares against the current time, so it only runs per request
  await connection();
  if (!adminConfigured()) return false;
  const raw = (await cookies()).get(ADMIN_COOKIE)?.value;
  const [issued, mac] = raw?.split(".") ?? [];
  if (!issued || !mac || !safeEqual(mac, sign(`admin:${issued}`))) return false;
  return Date.now() - Number(issued) < ADMIN_MAX_AGE * 1000;
}

export async function requireAdmin() {
  if (!(await isAdmin())) throw new Error("Unauthorized");
}
