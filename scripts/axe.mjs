// Accessibility check with axe-core on every page, light and dark, plus key UI states.
// Usage: npm run serve (port 8080), then npm run qa:axe     Env: BASE_URL
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const base = process.env.BASE_URL || "http://localhost:8080";
const pages = [...readdirSync(root).filter((f) => f.endsWith(".html")), "documentation/index.html"];
const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const states = [
  ["index.html", "notifications open", async (p) => p.click('[aria-controls="notif-pop"]')],
  ["index.html", "user menu open", async (p) => p.click('[aria-controls="user-pop"]')],
  ["index.html", "command palette", async (p) => { await p.keyboard.press("Control+k"); await p.keyboard.type("bri"); }],
  ["contacts.html", "add contact modal + errors", async (p) => { await p.click('[data-open="contact-modal"]'); await p.click('#contact-modal [type=submit]'); }],
  ["contacts.html", "bulk selection", async (p) => p.click("[data-all]")],
  ["deals.html", "table view", async (p) => p.click('[data-view="table"]')],
  ["deals.html", "new deal drawer", async (p) => p.click('[data-open="deal-drawer"]')],
  ["calendar.html", "week view", async (p) => p.click('[data-cal-view="week"]')],
  ["calendar.html", "event drawer", async (p) => p.click("[data-ev]")],
  ["companies.html", "card layout", async (p) => p.click('[data-layout="grid"]')],
  ["settings.html#billing", "billing", async () => {}],
  ["settings.html#integrations", "integrations", async () => {}],
  ["settings.html#notifications", "notifications", async () => {}],
  ["contact.html", "notes tab", async (p) => p.click("#tab-notes")],
];
const browser = await chromium.launch();
let total = 0;
async function check(page, label) {
  const r = await new AxeBuilder({ page }).withTags(tags).analyze();
  total += r.violations.length;
  console.log(label, r.violations.length ? "\n  " + r.violations.map((v) => `${v.id} (${v.impact}) x${v.nodes.length}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`).join("\n  ") : "OK");
}
for (const theme of ["light", "dark"]) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 860 } });
  await ctx.addInitScript((t) => localStorage.setItem("fw-theme", t), theme);
  const page = await ctx.newPage();
  for (const pg of pages) {
    await page.goto(`${base}/${pg}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(500);
    await check(page, `${theme} ${pg}`);
  }
  for (const [pg, name, act] of states) {
    await page.goto(`${base}/${pg}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(400);
    await act(page);
    await page.waitForTimeout(400);
    await check(page, `${theme} ${pg} [${name}]`);
  }
  await ctx.close();
}
const m = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const mp = await m.newPage();
for (const pg of ["index.html", "contacts.html", "inbox.html", "deals.html"]) {
  await mp.goto(`${base}/${pg}`, { waitUntil: "networkidle" });
  if (pg === "index.html") await mp.click("[data-sidebar-open]");
  await mp.waitForTimeout(400);
  await check(mp, `mobile ${pg}${pg === "index.html" ? " [sidebar open]" : ""}`);
}
await browser.close();
console.log(total ? `\n${total} violation groups` : "\nAll pages pass: 0 axe violations");
process.exitCode = total ? 1 : 0;
