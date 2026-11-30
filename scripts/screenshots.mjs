// Screenshots of every page (desktop light + dark, and mobile).
// Usage: npm run serve (port 8080), then npm run screenshots
// Env: BASE_URL (default http://localhost:8080), OUT_DIR (default screenshots/), PAGES (comma list), FULL=1 for full-page
import { chromium } from "playwright";
import { readdirSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const base = process.env.BASE_URL || "http://localhost:8080";
const out = process.env.OUT_DIR || `${root}screenshots/`;
mkdirSync(out, { recursive: true });
const pages = process.env.PAGES ? process.env.PAGES.split(",") : readdirSync(root).filter((f) => f.endsWith(".html"));
const modes = (process.env.MODES || "light,dark,mobile").split(",");

const browser = await chromium.launch();
const errors = [];
for (const mode of modes) {
  const mobile = mode === "mobile";
  const ctx = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
  await ctx.addInitScript((t) => { localStorage.setItem("fw-theme", t); }, mode === "dark" ? "dark" : "light");
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`${mode} ${page.url()} ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") errors.push(`${mode} ${page.url()} console: ${m.text()}`); });
  for (const p of pages) {
    await page.goto(`${base}/${p}`, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${out}${p.replace(".html", "")}-${mode}.png`, fullPage: !!process.env.FULL });
  }
  await ctx.close();
}
await browser.close();
console.log(errors.length ? errors.join("\n") : "no console errors");
console.log(`saved to ${out}`);
