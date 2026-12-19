import { familyConfigured, grantFamily, passcodeMatches } from "@/lib/family";

/**
 * Checks the family passcode and remembers this device (signed httpOnly cookie).
 * Best-effort rate limit: 8 wrong guesses per address per 10 minutes, per server instance.
 */
const WINDOW = 10 * 60 * 1000;
const LIMIT = 8;
const misses = new Map<string, { n: number; since: number }>();

export async function POST(request: Request) {
  if (!familyConfigured()) return Response.json({ ok: false, error: "Adding memories isn't switched on yet." }, { status: 503 });

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const now = Date.now();
  const rec = misses.get(ip);
  if (rec && now - rec.since < WINDOW && rec.n >= LIMIT) {
    return Response.json({ ok: false, error: "Too many tries. Wait a few minutes and try again." }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as { passcode?: unknown } | null;
  const attempt = typeof body?.passcode === "string" ? body.passcode.slice(0, 64) : "";
  if (!passcodeMatches(attempt)) {
    const fresh = !rec || now - rec.since >= WINDOW;
    misses.set(ip, { n: fresh ? 1 : rec.n + 1, since: fresh ? now : rec.since });
    return Response.json({ ok: false, error: "That isn't the family word. Try again." }, { status: 401 });
  }
  misses.delete(ip);
  await grantFamily();
  return Response.json({ ok: true });
}
