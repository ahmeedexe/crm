# Fernwick: CRM admin dashboard HTML template

Version 1.0.0 · Static HTML · Tailwind CSS v4 · vanilla JavaScript · light and dark themes

Fernwick is a CRM and sales dashboard template. It has 19 pages, working demo interactions and fictional demo data, with no framework and no backend.

## Quick start
1. Unzip and open `index.html`, or run a local server: `npx http-server . -p 8080`.
2. Full guide: `documentation/index.html`.

## Pages
Dashboard, contacts, contact detail, companies, company detail, deals (pipeline board + table), deal detail, tasks, calendar (month/week), inbox, reports, invoices, invoice detail (printable), team, settings (profile, workspace, notifications, billing, integrations), login, sign-up, forgot password, 404.

## Build (optional)
```
npm install
npm run build        # pages + JS + icons + CSS
npm run watch:css    # while editing styles
npm run validate     # html-validate
```
Sources live in `src/` (pages, partials, CSS, JS). `build.mjs` assembles the pages into the package root.

## What is a demo and what is not
- All people, companies, emails, phone numbers and figures are fictional.
- There is no backend. Forms validate and show a confirmation, but nothing is sent or stored on a server.
- Deal stage moves and completed tasks are saved in the browser's localStorage so the demo feels real; Settings → Workspace → Reset demo clears them.
- Every page has `<meta name="robots" content="noindex">` because an admin app should not be indexed. Remove it from `src/partials/head.html` if you need indexing.

## Licence
The template is licensed to you under the terms of the marketplace you bought it from. Third-party parts keep their own licences: see `CREDITS.md` and `licenses/`.
