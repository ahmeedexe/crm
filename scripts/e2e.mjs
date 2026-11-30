// End-to-end interaction checks in Chromium, Firefox and WebKit.
// Usage: npm run serve (port 8080), then npm run qa:e2e     Env: BASE_URL, BROWSERS=chromium,firefox,webkit
import { chromium, firefox, webkit } from "playwright";
const U = (process.env.BASE_URL || "http://localhost:8080") + "/";
const engines = { chromium, firefox, webkit };
const results = {};
for (const name of (process.env.BROWSERS || "chromium,firefox,webkit").split(",")) {
  const b = await engines[name].launch();
  const ctx = await b.newContext({ viewport: { width: 1366, height: 860 } });
  const p = await ctx.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(`${p.url()} ${e.message}`));
  p.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") errors.push(`${p.url()} console ${m.text()}`); });
  const c = {};
  const t = async (k, fn) => { try { c[k] = !!(await fn()); } catch (e) { c[k] = "ERR " + e.message.split("\n")[0]; } };
  const mod = name === "webkit" ? "Meta" : "Control";

  await t("theme toggle + persist", async () => { await p.goto(U + "index.html"); await p.click("[data-theme-toggle]"); await p.reload(); const d = await p.evaluate(() => document.documentElement.classList.contains("dark")); await p.click("[data-theme-toggle]"); return d; });
  await t("sidebar collapse + persist", async () => { await p.click("[data-sidebar-collapse]"); await p.reload(); const v = await p.evaluate(() => document.documentElement.classList.contains("sb-collapsed")); await p.click("[data-sidebar-collapse]"); return v; });
  await t("command palette search + enter", async () => { await p.keyboard.press(mod + "+k"); await p.keyboard.type("Brightfold"); await p.waitForTimeout(100); const opts = await p.$$eval("[role=option]", (e) => e.length); await p.keyboard.press("ArrowDown"); await p.keyboard.press("Enter"); await p.waitForURL(/(company|contact|deal)\.html/); return opts > 1; });
  await t("notifications mark all read", async () => { await p.goto(U + "index.html"); await p.click('[aria-controls="notif-pop"]'); await p.click("[data-notif-readall]"); return p.$eval("[data-notif-dot]", (e) => e.hidden); });
  await t("dropdown closes on Escape", async () => { await p.click('[aria-controls="user-pop"]'); await p.keyboard.press("Escape"); return p.$eval("#user-pop", (e) => e.hidden); });
  await t("dashboard task checkbox", async () => { const cb = p.locator("[data-today-tasks] input").first(); await cb.check(); const ok = await cb.isChecked(); await cb.uncheck(); return ok; });

  await p.goto(U + "contacts.html");
  await t("contacts search", async () => { await p.fill("[data-search]", "hartwell"); await p.waitForTimeout(100); const n = await p.$$eval("tbody tr", (e) => e.length); await p.fill("[data-search]", ""); return n >= 1 && n < 10; });
  await t("contacts filter + clear", async () => { await p.selectOption('[data-filter="status"]', "Churned"); const all = await p.$$eval("tbody .badge", (e) => e.every((x) => x.textContent === "Churned")); await p.click("[data-clear]"); return all; });
  await t("contacts sort", async () => { await p.click('[data-sort="score"]'); await p.click('[data-sort="score"]'); const s = await p.getAttribute('th[data-col="score"]', "aria-sort"); const first = await p.$$eval("tbody tr td:nth-child(6) .font-mono", (e) => e.slice(0, 3).map((x) => +x.textContent)); return s === "descending" && first[0] >= first[1] && first[1] >= first[2]; });
  await t("contacts pagination", async () => { await p.click('[aria-label="Next page"]'); return (await p.textContent("[data-range]")).startsWith("Showing 11"); });
  await t("bulk select + tag", async () => { await p.check("[data-all]"); const shown = await p.$eval("[data-bulk]", (e) => !e.hidden); await p.click("[data-bulk-tag]"); return shown && (await p.$eval("[data-bulk]", (e) => e.hidden)); });
  await t("add contact validation + save", async () => { await p.click('[data-open="contact-modal"]'); await p.click("#contact-modal [type=submit]"); const errs = await p.$$eval("#contact-modal .err:not([hidden])", (e) => e.length); await p.fill("#cf-first", "Test"); await p.fill("#cf-last", "Person"); await p.fill("#cf-email", "test@demo.example"); await p.click("#contact-modal [type=submit]"); return errs === 3 && (await p.textContent("[data-total]")) === "141"; });
  await t("contact detail tabs", async () => { await p.goto(U + "contact.html?id=c5"); await p.click("#tab-notes"); await p.fill("#note-text", "Hello"); await p.click("[data-note-form] [type=submit]"); return (await p.$$eval("[data-c-notes] li", (e) => e.length)) === 3; });

  await p.goto(U + "deals.html"); await p.evaluate(() => localStorage.removeItem("fw-deal-stages")); await p.reload();
  await t("kanban keyboard move", async () => { const id = await p.getAttribute('[data-lane="lead"] .deal-card', "data-deal"); await p.focus(`[data-deal="${id}"]`); await p.keyboard.press("Space"); await p.keyboard.press("ArrowRight"); await p.keyboard.press("Space"); return (await p.$(`[data-lane="qualified"] [data-deal="${id}"]`)) !== null; });
  await t("kanban pointer drag", async () => {
    const card = p.locator('[data-lane="qualified"] .deal-card').first(); const id = await card.getAttribute("data-deal");
    const from = await card.boundingBox(); const to = await p.locator('[data-lane="proposal"] .lane-body').boundingBox();
    await p.mouse.move(from.x + 40, from.y + 20); await p.mouse.down(); await p.mouse.move(from.x + 80, from.y + 40, { steps: 4 }); await p.mouse.move(to.x + 60, to.y + 60, { steps: 12 }); await p.mouse.up();
    await p.waitForTimeout(100); return (await p.$(`[data-lane="proposal"] [data-deal="${id}"]`)) !== null;
  });
  await t("kanban move persists", async () => { await p.reload(); const n = await p.$$eval('[data-lane="proposal"] .deal-card', (e) => e.length); await p.evaluate(() => localStorage.removeItem("fw-deal-stages")); return n >= 12; });
  await t("deals table view", async () => { await p.click('[data-view="table"]'); return p.isVisible("[data-table] tbody tr"); });
  await t("new deal drawer", async () => { await p.click('[data-open="deal-drawer"]'); await p.fill("#nd-name", "QA deal"); await p.click("#deal-drawer [type=submit]"); return (await p.$$eval("tbody tr", (e) => e.length)) > 0 && !(await p.$eval("#deal-drawer", (e) => e.open)); });
  await t("deal stage stepper", async () => { await p.goto(U + "deal.html?id=d3"); await p.click('[data-step="negotiation"]'); const cur = await p.getAttribute('[data-step="negotiation"]', "aria-current"); await p.evaluate(() => localStorage.removeItem("fw-deal-stages")); return cur === "step"; });

  await p.goto(U + "tasks.html"); await p.evaluate(() => localStorage.removeItem("fw-tasks-done")); await p.reload();
  await t("task complete", async () => { const before = +(await p.textContent("[data-done-tasks]")); await p.locator("[data-groups] input[type=checkbox]").first().click(); const after = +(await p.textContent("[data-done-tasks]")); await p.evaluate(() => localStorage.removeItem("fw-tasks-done")); return after === before + 1; });
  await t("task quick add", async () => { const before = +(await p.textContent("[data-open-tasks]")); await p.fill("#quick-task", "Call the QA team"); await p.press("#quick-task", "Enter"); return +(await p.textContent("[data-open-tasks]")) === before + 1; });
  await t("task filter empty state", async () => { await p.fill("[data-search]", "zzzz"); return p.isVisible("[data-groups] .empty"); });

  await p.goto(U + "calendar.html");
  await t("calendar month -> week", async () => { await p.click('[data-cal-view="week"]'); return (await p.$$(".week-grid")).length === 1; });
  await t("calendar next/prev", async () => { const a = await p.textContent("[data-cal-title]"); await p.click("[data-cal-next]"); const b2 = await p.textContent("[data-cal-title]"); await p.click("[data-cal-prev]"); return a !== b2 && (await p.textContent("[data-cal-title]")) === a; });
  await t("calendar event drawer", async () => { await p.click('[data-cal-view="month"]'); await p.locator("[data-ev]").first().click(); return p.$eval("#event-drawer", (e) => e.open); });

  await p.goto(U + "inbox.html");
  await t("inbox open message", async () => { await p.locator("[data-mail]").nth(2).click(); return (await p.textContent("[data-read-pane] h2")).length > 5; });
  await t("inbox folder + search", async () => { await p.click('[data-folder="sent"]'); const n = await p.$$eval("[data-mail]", (e) => e.length); await p.click('[data-folder="inbox"]'); return n === 5; });
  await t("inbox compose validation", async () => { await p.locator("nav [data-open=compose]").click(); await p.click("#compose [type=submit]"); return (await p.$$eval("#compose .err:not([hidden])", (e) => e.length)) === 3; });

  await t("reports period toggle", async () => { await p.goto(U + "reports.html"); await p.click('[data-period="6"]'); return (await p.$$eval('[data-chart="stacked"] .chart-sr tbody tr', (e) => e.length)) === 6; });
  await t("invoices status filter", async () => { await p.goto(U + "invoices.html"); await p.click('[data-status="Overdue"]'); return p.$$eval("tbody .badge", (e) => e.length > 0 && e.every((x) => x.textContent === "Overdue")); });
  await t("invoice mark paid", async () => { await p.goto(U + "invoice.html?id=FW-2026-0156"); await p.click("[data-paid]"); return (await p.textContent("[data-invoice] .badge")) === "Paid"; });
  await t("team invite", async () => { await p.goto(U + "team.html"); await p.click('[data-open="invite-modal"]'); await p.fill("#iv-email", "new@fernwick.example"); await p.fill("#iv-name", "New Person"); await p.click("#invite-modal [type=submit]"); return (await p.textContent("[data-member-count]")) === "9"; });
  await t("settings hash nav", async () => { await p.goto(U + "settings.html#billing"); const v = await p.isVisible("#billing"); await p.click('[data-set="integrations"]'); return v && (await p.isVisible("#integrations")) && !(await p.isVisible("#billing")); });
  await t("signup validation", async () => { await p.goto(U + "signup.html"); await p.click("[type=submit]"); return (await p.$$eval(".err:not([hidden])", (e) => e.length)) === 5; });
  await t("forgot password flow", async () => { await p.goto(U + "forgot-password.html"); await p.fill("#f-email", "mara@fernwick.example"); await p.click("[type=submit]"); return p.isVisible('[data-step="sent"]'); });
  await t("login redirects", async () => { await p.goto(U + "login.html"); await p.click("[type=submit]"); await p.waitForURL(/index\.html/, { timeout: 4000 }); return true; });

  const m = await b.newContext({ viewport: { width: 390, height: 844 }, ...(name !== "firefox" ? { isMobile: true, hasTouch: true } : {}) });
  const mp = await m.newPage();
  await t("mobile sidebar open/Esc", async () => { await mp.goto(U + "index.html"); await mp.click("[data-sidebar-open]"); const open = await mp.evaluate(() => document.documentElement.classList.contains("sb-open")); await mp.keyboard.press("Escape"); return open && !(await mp.evaluate(() => document.documentElement.classList.contains("sb-open"))); });
  await t("mobile inbox list -> pane -> back", async () => { await mp.goto(U + "inbox.html"); await mp.locator("[data-mail]").first().click(); const pane = await mp.isVisible("[data-read-pane]"); await mp.click("[data-back]"); return pane && (await mp.isVisible("[data-list]")); });
  await t("mobile no horizontal overflow", async () => { for (const pg of ["index.html", "contacts.html", "deals.html", "calendar.html", "settings.html", "invoice.html"]) { await mp.goto(U + pg); if (await mp.evaluate(() => document.documentElement.scrollWidth > innerWidth)) return false; } return true; });
  results[name] = { version: b.version(), passed: Object.values(c).filter((v) => v === true).length, total: Object.keys(c).length, failed: Object.entries(c).filter(([, v]) => v !== true), errors };
  await b.close();
}
console.log(JSON.stringify(results, null, 1));
