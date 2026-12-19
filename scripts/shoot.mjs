// QA screenshots of every beat at phone and desktop sizes (CLAUDE.md: 390×844 and 1440×900).
// Usage: npm run build && npx next start -p 3100   then   npm run shoot -- http://localhost:3100 [options]
//   --reduced          prefers-reduced-motion (the 2D version)
//   --flat             force the 2D version (?mode=flat)
//   --memories=N       QA hook: N copies of the seed photos (break-ui: 0, 1, 60)
//   --only=phone|desktop
//   --framing=blur     the alternative desktop framing of the drive
// Output: qa/<viewport>[-variant]/<step>.png (git-ignored). Prints problems found.
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";

const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split("=")[1];
const base = process.argv.find((a) => a.startsWith("http")) ?? "http://localhost:3100";
const reduced = process.argv.includes("--reduced");
const flat = process.argv.includes("--flat");
const memories = arg("memories");
const only = arg("only");
const framing = arg("framing");
const quick = process.argv.includes("--quick"); // stop after the handoff
const stopAt = Number(arg("stop") ?? Infinity); // stop after this many scroll units
const drive = arg("drive"); // force the drive: 3d | video
const variant = [reduced && "reduced", flat && "flat", memories !== undefined && `m${memories}`, framing && framing].filter(Boolean).join("-");
const viewports = [
  { name: "phone", width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { name: "desktop", width: 1440, height: 900, deviceScaleFactor: 1 },
].filter((v) => !only || v.name === only);

const params = new URLSearchParams();
if (flat) params.set("mode", "flat");
if (memories !== undefined) params.set("qa-memories", memories);
if (framing) params.set("framing", framing);
if (drive) params.set("drive", drive);
const url = `${base}/${params.size ? `?${params}` : ""}`;

// Prefer the installed Chrome (signed; Windows Application Control blocks Playwright's own download here),
// with the GPU allowed so WebGL renders like a real device. Falls back to the bundled browser.
const launchArgs = { headless: true, args: ["--ignore-gpu-blocklist", "--enable-gpu-rasterization", "--autoplay-policy=no-user-gesture-required"] };
const browser = await chromium.launch({ ...launchArgs, channel: "chrome" }).catch(() => chromium.launch(launchArgs));
const problems = [];

for (const vp of viewports) {
  const dir = `qa/${vp.name}${variant ? `-${variant}` : ""}`;
  await mkdir(dir, { recursive: true });
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    isMobile: vp.isMobile,
    hasTouch: vp.hasTouch,
    deviceScaleFactor: vp.deviceScaleFactor,
    reducedMotion: reduced ? "reduce" : "no-preference",
  });
  const page = await context.newPage();
  page.on("console", (m) => m.type() === "error" && problems.push(`[${vp.name}] console: ${m.text().slice(0, 300)}`));
  page.on("pageerror", (e) => problems.push(`[${vp.name}] pageerror: ${e.message}`));
  page.on("requestfailed", (r) => !r.url().includes("_rsc") && problems.push(`[${vp.name}] failed: ${r.url()} ${r.failure()?.errorText}`));

  const shot = async (name) => page.screenshot({ path: `${dir}/${name}.png` });
  const scrollUnits = async (u, wait = 2200) => {
    await page.evaluate((units) => {
      const stage = document.getElementById("journey");
      const unit = stage?.offsetHeight || window.innerHeight;
      window.scrollTo(0, Math.round(units * unit));
    }, u);
    await page.mouse.wheel(0, 1);
    await page.waitForTimeout(wait);
  };

  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForTimeout(2600);
  await shot("01-gate");

  await page.mouse.wheel(0, 600);
  await page.waitForTimeout(400);
  const lockedY = await page.evaluate(() => window.scrollY);
  if (lockedY !== 0) problems.push(`[${vp.name}] gate did not hold scroll (scrollY=${lockedY})`);

  await page.getByRole("button", { name: "Begin" }).click();
  await page.waitForTimeout(900);
  await shot("02-sunrise-mid");
  await page.waitForTimeout(2800);
  await shot("03-sunrise-done");

  const journey = await page.evaluate(() => Boolean(document.getElementById("journey")));
  const focused = await page.evaluate(() => document.activeElement?.id);
  const expectFocus = journey ? "journey" : "drive";
  if (focused !== expectFocus) problems.push(`[${vp.name}] focus after Begin is on "${focused}", expected "${expectFocus}"`);

  if (journey) {
    // keep in step with src/lib/journey/layout.ts
    const DRIVE = 4;
    const SKY = 2.2;
    const HS = DRIVE + SKY;
    const TS = HS + 2.6;
    const UPM = 2.2 / 5.5; // scroll units per metre of tunnel
    const at = (m) => TS + m * UPM;
    const steps = [
      ["10-drive-a", 0.3],
      ["11-drive-b", 1.25],
      ["12-drive-c", 1.9],
      ["13-drive-d", 2.4],
      ["14-drive-e", 2.6],
      ["15-drive-f", 3.4],
      ["16-drive-end", 3.95],
      ["17-sky-a", DRIVE + SKY * 0.15],
      ["18-sky-b", DRIVE + SKY * 0.32],
      ["19-sky-read", DRIVE + SKY * 0.5],
      ["20-sky-c", DRIVE + SKY * 0.64],
      ["21-sky-punch", DRIVE + SKY * 0.72],
      ["22-sky-in", DRIVE + SKY * 0.84],
      ["23-white", HS + 2.6 * 0.06],
      ["24-tilt", HS + 2.6 * 0.3],
      ["25-bounce", HS + 2.6 * 0.48],
      ["26-roll", HS + 2.6 * 0.72],
      ["27-cup", HS + 2.6 * 0.89],
      ["28-dive", HS + 2.6 * 0.96],
      ["30-shaft", at(2.3)],
      ["31-bend", at(7.3)],
      ["32-niche-1", at(13.3)],
      ["33-niche-2", at(18.8)],
      ["34-niche-3", at(24.3)],
      ["35-chamber-approach", at(40.3)],
      ["36-chamber-beside", at(44.5)],
    ];
    for (const [name, u] of steps) {
      if ((quick && u > TS) || u > stopAt) break;
      await scrollUnits(u);
      await shot(name);
    }
    if (quick || stopAt < Infinity) {
      await context.close();
      continue;
    }
    // turn into the side chamber, then back out
    const look = page.getByRole("button", { name: "Look inside" });
    if (await look.isVisible().catch(() => false)) {
      await look.click();
      await page.waitForTimeout(2600);
      await shot("37-chamber-inside");
      await page.getByRole("button", { name: "Back to the tunnel" }).click();
      await page.waitForTimeout(1500);
    } else if (memories === undefined || Number(memories) >= 3) problems.push(`[${vp.name}] no "Look inside" beside the side chamber`);
    // walk the rest of the tunnel in 2-unit steps
    const end = await page.evaluate(() => {
      const st = document.getElementById("journey");
      return (document.documentElement.scrollHeight - window.innerHeight) / (st?.offsetHeight || window.innerHeight);
    });
    let k = 40;
    for (let u = at(50); u < end - 0.2; u += 3) {
      await scrollUnits(u);
      await shot(`${k++}-tunnel-${u.toFixed(1)}`);
    }
    await scrollUnits(end, 2600);
    await shot("60-end");

    // tap-to-view (via the keyboard index), then the add-memory sheet from the ball
    await scrollUnits(TS + 4.1);
    const opened = await page.evaluate(() => {
      const b = [...document.querySelectorAll("button")].find((x) => x.textContent?.startsWith("Open memory"));
      b?.click();
      return Boolean(b);
    });
    if (opened) {
      await page.waitForTimeout(1400);
      await shot("70-viewer");
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(800);
      await shot("71-viewer-next");
      await page.keyboard.press("Escape");
      await page.waitForTimeout(800);
    }
    const pill = page.locator(".ball-pill");
    if (await pill.count()) {
      await pill.first().click({ force: true });
      await page.waitForTimeout(1500);
      await shot("72-add-sheet");
      await page.keyboard.press("Escape");
      await page.waitForTimeout(600);
    } else problems.push(`[${vp.name}] no Add memory pill on the ball in the tunnel`);
  } else {
    const total = await page.evaluate(() => document.documentElement.scrollHeight);
    let step = 10;
    for (let y = vp.height; y < total; y += vp.height) {
      await page.evaluate((top) => window.scrollTo(0, top), y);
      await page.mouse.wheel(0, 1);
      await page.waitForTimeout(900);
      await shot(`${String(step++).padStart(2, "0")}-scroll-${y}`);
    }
  }

  const widths = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  if (widths[0] > widths[1]) problems.push(`[${vp.name}] horizontal overflow: page is ${widths[0]}px wide`);

  await context.close();
}

await browser.close();
console.log(problems.length ? problems.join("\n") : "No problems found.");
