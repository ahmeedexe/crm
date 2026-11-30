/*
 * Fernwick page scripts. Each FW.pages.<name> runs on the page whose <body data-page> matches.
 * All data comes from window.FW_DATA (assets/js/data.js); changes are kept in memory
 * (deal stage moves and completed tasks are also saved to localStorage).
 */
(function () {
  var FW = window.FW, D = FW.D, $ = FW.$, $$ = FW.$$, esc = FW.esc, ic = FW.ic, f = FW.fmt, by = FW.by;
  var P = FW.pages;
  var me = D.me;
  /* @icons inbox star send-horizontal file-pen archive file-text shield-check calendar-sync mail message-square signature file-spreadsheet webhook phone clipboard-list users notebook-pen arrow-right-left trophy circle-x trending-up trending-down eye-off eye arrow-right-left blocks calendar-plus circle-dollar-sign copy credit-card download info mail phone rotate-ccw send-horizontal shield star tag trash-2 upload user-minus user-plus search-x user-search hourglass triangle-alert circle-check file-pen receipt-text building-2 contact-round repeat heart-pulse layers banknote target timer scale mail-open square-check-big */

  /* ---------- shared bits ---------- */
  function fillOptions() {
    $$("[data-company-options]").forEach(function (s) { s.innerHTML = D.companies.map(function (c) { return '<option value="' + c.id + '">' + esc(c.name) + "</option>"; }).join(""); });
    $$("[data-owner-options]").forEach(function (s) { s.innerHTML = D.team.filter(function (u) { return u.status === "Active"; }).map(function (u) { return '<option value="' + u.id + '"' + (u.id === me ? " selected" : "") + ">" + esc(u.name) + "</option>"; }).join(""); });
    $$("[data-stage-options]").forEach(function (s) { s.innerHTML = D.stages.filter(function (st) { return st.id !== "lost"; }).map(function (st) { return '<option value="' + st.id + '">' + st.name + "</option>"; }).join(""); });
  }
  fillOptions();
  document.addEventListener("click", function (e) {
    var fk = e.target.closest("[data-fake]"); if (fk) FW.toast(fk.dataset.fake, "info");
  });
  function openIfNew(id) { if (FW.param("new")) setTimeout(function () { FW.open(id); }, 60); }
  function seg(group, cb) {
    var btns = $$("button", group);
    btns.forEach(function (b) {
      b.addEventListener("click", function () { btns.forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); }); cb(b); });
    });
  }
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
  function isoDate(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function userName(id) { return by.user[id] ? by.user[id].name : ""; }
  function ownerCell(id) { return '<span class="flex items-center gap-2">' + FW.userAvatar(id, "avatar-sm") + '<span class="text-[0.8125rem]">' + esc(userName(id)) + "</span></span>"; }
  function contactLink(c) { return '<a class="row-link" href="contact.html?id=' + c.id + '">' + esc(c.name) + "</a>"; }
  function companyLink(c) { return '<a class="hover:underline" href="company.html?id=' + c.id + '">' + esc(c.name) + "</a>"; }
  function setW(el, pct) { el.style.setProperty("--w", Math.max(0, Math.min(100, pct)) + "%"); }
  function bar(pct, tone) { return '<span class="progress block w-20"><span class="' + (tone || "") + '" style="--w:' + Math.round(pct) + '%"></span></span>'; }
  function kpi(o) {
    return '<div class="card card-pad flex flex-col gap-3">' +
      '<div class="flex items-center justify-between"><p class="kicker">' + esc(o.label) + "</p>" + (o.icon ? '<span class="grid size-8 place-items-center rounded-lg bg-sunk text-muted">' + ic(o.icon) + "</span>" : "") + "</div>" +
      '<div class="flex items-end justify-between gap-3"><p class="kpi-num">' + esc(o.value) + "</p>" + (o.spark ? '<div class="w-28" data-spark="' + o.spark + '"></div>' : "") + "</div>" +
      (o.delta != null ? '<p class="flex items-center gap-2 text-[0.8125rem] text-muted"><span class="delta ' + (o.delta >= 0 ? "up" : "down") + '">' + ic(o.delta >= 0 ? "trending-up" : "trending-down") + (o.delta >= 0 ? "+" : "") + o.delta + "%</span>" + esc(o.note || "vs. previous period") + "</p>" : o.note ? '<p class="text-[0.8125rem] text-muted">' + esc(o.note) + "</p>" : "") +
      "</div>";
  }
  function csvDownload(name, rows) {
    var csv = rows.map(function (r) { return r.map(function (v) { v = String(v == null ? "" : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(","); }).join("\n");
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    FW.toast("Exported " + (rows.length - 1) + " rows to " + name, "download");
  }

  /* Synthetic, deterministic history for a record */
  var tlTypes = [
    { icon: "mail", verb: "Email sent", text: ["Shared the revised proposal and pricing sheet.", "Sent the onboarding checklist.", "Followed up on the security questionnaire."] },
    { icon: "phone", verb: "Call logged", text: ["22 min call. Budget confirmed for Q1; legal review next.", "Left a voicemail about the renewal date.", "Walked through seat expansion options."] },
    { icon: "users", verb: "Meeting", text: ["Discovery meeting with the operations team.", "Quarterly business review. Health score discussed.", "Technical deep-dive with their IT director."] },
    { icon: "notebook-pen", verb: "Note", text: ["Prefers async updates over calls. Decision expected after the board meeting.", "Champion is moving teams in March; find a second sponsor.", "Asked for a case study from a similar company."] },
    { icon: "arrow-right-left", verb: "Stage changed", text: ["Qualified → Proposal", "Proposal → Negotiation", "New lead → Qualified"] },
    { icon: "file-text", verb: "Document viewed", text: ["Opened “Fernwick proposal v3.pdf” twice.", "Viewed the order form for 4 minutes.", "Downloaded the security overview."] }
  ];
  function historyFor(id, n) {
    var h = hash(id), out = [];
    for (var i = 0; i < n; i++) {
      var t = tlTypes[(h + i * 7) % tlTypes.length];
      var when = new Date(new Date(D.today).getTime() - ((i * 3 + (h % 3)) * 864e5) - ((h + i) % 9) * 36e5 + 15 * 36e5);
      out.push({ icon: t.icon, verb: t.verb, text: t.text[(h + i) % 3], by: D.team[(h + i) % 6].id, when: when.toISOString() });
    }
    return out;
  }
  function tlItem(x) {
    return '<li class="tl-item"><span class="tl-dot">' + ic(x.icon) + '</span><div class="flex flex-wrap items-baseline justify-between gap-x-3"><p class="text-[0.875rem]"><span class="font-semibold">' + esc(x.verb) + '</span> <span class="text-muted">by ' + esc(userName(x.by)) + '</span></p><time class="font-mono text-[0.75rem] text-muted" datetime="' + x.when + '">' + esc(f.rel(x.when)) + ", " + f.time(x.when) + '</time></div><p class="mt-1 text-[0.875rem] text-muted">' + esc(x.text) + "</p></li>";
  }
  function dl(rows) { return rows.map(function (r) { return '<div class="grid grid-cols-[110px_minmax(0,1fr)] gap-3"><dt class="text-muted">' + esc(r[0]) + '</dt><dd class="min-w-0 break-words">' + r[1] + "</dd></div>"; }).join(""); }
  function openDeals() { return D.deals.filter(function (d) { return d.stage !== "won" && d.stage !== "lost"; }); }
  function sum(list, k) { return list.reduce(function (a, b) { return a + (typeof k === "function" ? k(b) : b[k]); }, 0); }

  /* ======================= DASHBOARD ======================= */
  P.dashboard = function () {
    var h = new Date().getHours();
    $("[data-greeting]").textContent = h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
    $("[data-today]").textContent = f.date(D.today, { weekday: "long", month: "long", day: "numeric" });
    var due = D.tasks.filter(function (t) { return !t.done && FW.dayDiff(t.due) <= 0; });
    $("[data-due-count]").textContent = due.length + " open tasks";
    var closing = openDeals().filter(function (d) { var x = FW.dayDiff(d.close); return x >= 0 && x <= 14; });
    $("[data-closing-count]").textContent = closing.length + " deals";

    function renderKpis(range) {
      var months = range === 30 ? 1 : range === 90 ? 3 : 12;
      var m = D.monthly.slice(-months), rev = sum(m, "revenue");
      var won = D.deals.filter(function (d) { return d.stage === "won"; }).length, lost = D.deals.filter(function (d) { return d.stage === "lost"; }).length;
      var pipe = sum(openDeals(), "value");
      var adj = { 30: [12.4, 3.1, 1.8, -6], 90: [18.2, 6.4, 2.6, -9], 365: [31.5, 12.2, 4.1, -14] }[range];
      $("[data-kpis]").innerHTML =
        kpi({ label: "Revenue won", value: f.k(rev), delta: adj[0], spark: "rev", icon: "banknote", note: range === 365 ? "vs. last year" : "vs. previous period" }) +
        kpi({ label: "Open pipeline", value: f.k(pipe), delta: adj[1], spark: "pipe", icon: "layers" }) +
        kpi({ label: "Win rate", value: Math.round((won / (won + lost)) * 100 - (range === 30 ? 3 : 0)) + "%", delta: adj[2], spark: "win", icon: "target" }) +
        kpi({ label: "Avg. sales cycle", value: (range === 30 ? 31 : range === 90 ? 34 : 38) + " d", delta: adj[3], spark: "cycle", icon: "timer", note: "shorter is better" });
      var vals = D.monthly.map(function (x) { return x.revenue; });
      FWCharts.spark($('[data-spark="rev"]'), vals, "var(--fw-c1)");
      FWCharts.spark($('[data-spark="pipe"]'), vals.map(function (v, i) { return v * 1.6 + Math.sin(i) * 40000; }), "var(--fw-c4)");
      FWCharts.spark($('[data-spark="win"]'), [24, 26, 25, 28, 27, 29, 31, 30, 32, 31, 33, 34], "var(--fw-c5)");
      FWCharts.spark($('[data-spark="cycle"]'), [46, 44, 45, 41, 42, 40, 39, 38, 37, 36, 35, 34], "var(--fw-c3)");
    }
    renderKpis(90);
    seg($(".seg[aria-label='Date range']"), function (b) { renderKpis(+b.dataset.range); FW.announce("Showing " + b.textContent); });

    FWCharts.line($('[data-chart="revenue"]'), {
      labels: D.monthly.map(function (x) { return f.month(x.month); }), caption: "Revenue versus target, last 12 months",
      series: [{ name: "Revenue", values: D.monthly.map(function (x) { return x.revenue; }), area: true, color: "var(--fw-c1)" }, { name: "Target", values: D.monthly.map(function (x) { return x.target; }), dashed: true, color: "var(--fw-c3)" }],
      format: f.money, axisFormat: f.k, height: 280
    });

    var stages = D.stages.filter(function (s) { return s.id !== "won" && s.id !== "lost"; });
    var totals = stages.map(function (s) { var l = D.deals.filter(function (d) { return d.stage === s.id; }); return { s: s, n: l.length, v: sum(l, "value") }; });
    var maxV = Math.max.apply(null, totals.map(function (t) { return t.v; }));
    $("[data-pipeline]").innerHTML = totals.map(function (t, i) {
      return '<li><div class="mb-1.5 flex items-baseline justify-between gap-2 text-[0.875rem]"><span class="font-semibold">' + t.s.name + ' <span class="font-normal text-muted">· ' + t.n + ' deals</span></span><span class="font-mono">' + f.k(t.v) + '</span></div><div class="h-2.5 overflow-hidden rounded-full bg-sunk"><div class="h-full rounded-full bg-c' + (i + 1) + '" style="width:' + Math.round((t.v / maxV) * 100) + '%"></div></div></li>';
    }).join("") + '<li class="flex items-center justify-between border-t border-rule pt-4 text-[0.875rem]"><span class="text-muted">Weighted forecast</span><span class="font-serif text-2xl">' + f.k(sum(openDeals(), function (d) { return d.value * d.prob / 100; })) + "</span></li>";

    var soon = openDeals().filter(function (d) { return FW.dayDiff(d.close) >= -2; }).sort(function (a, b) { return new Date(a.close) - new Date(b.close); }).slice(0, 6);
    $("[data-closing]").innerHTML = soon.map(function (d) {
      var co = by.company[d.company];
      return '<tr><td><span class="flex items-center gap-3">' + FW.logo(co, "size-8 text-base") + '<span><a class="row-link" href="deal.html?id=' + d.id + '">' + esc(d.product) + '</a><span class="block text-[0.8125rem] text-muted">' + esc(co.name) + "</span></span></span></td><td>" + FW.stageBadge(d.stage) + "</td><td>" + ownerCell(d.owner) + '</td><td class="text-end font-mono">' + f.money(d.value) + '</td><td class="' + (FW.dayDiff(d.close) < 0 ? "font-semibold text-neg" : "") + '">' + f.rel(d.close) + "</td></tr>";
    }).join("");

    var mine = D.tasks.filter(function (t) { return FW.dayDiff(t.due) <= 0 && (!t.done); }).slice(0, 6);
    var tl = $("[data-today-tasks]");
    tl.innerHTML = mine.map(function (t) {
      return '<li class="flex items-start gap-3 px-5 py-3"><input type="checkbox" class="check mt-0.5" id="dt-' + t.id + '" data-task="' + t.id + '"' + (t.done ? " checked" : "") + '><label for="dt-' + t.id + '" class="min-w-0 flex-1 cursor-pointer text-[0.875rem]"><span class="block font-medium" data-title>' + esc(t.title) + '</span><span class="mt-0.5 flex items-center gap-2 text-[0.8125rem] text-muted">' + (FW.dayDiff(t.due) < 0 ? '<span class="font-semibold text-neg">Overdue</span>' : f.time(t.due)) + " · " + esc(t.type) + "</span></label>" + FW.badge(t.priority) + "</li>";
    }).join("");
    tl.addEventListener("change", function (e) {
      var t = D.tasks.filter(function (x) { return x.id === e.target.dataset.task; })[0]; if (!t) return;
      FW.saveTask(t, e.target.checked);
      e.target.closest("li").querySelector("[data-title]").classList.toggle("line-through", e.target.checked);
      FW.toast(e.target.checked ? "Task completed" : "Task reopened");
    });

    FWCharts.donut($('[data-chart="sources"]'), { items: D.sources, center: sum(D.sources, "value") + "%", sub: "of leads", format: function (v) { return v + "%"; }, caption: "Lead sources this quarter" });
    $("[data-sources]").innerHTML = D.sources.map(function (s, i) { return '<li class="flex items-center gap-2"><span class="sw bg-c' + (i + 1) + '"></span>' + s.name + '<span class="ms-auto font-mono text-muted">' + s.value + "%</span></li>"; }).join("");

    var leaders = D.team.filter(function (u) { return u.quota; }).map(function (u) {
      var w = sum(D.deals.filter(function (d) { return d.owner === u.id && d.stage === "won"; }), "value");
      return { u: u, won: w, pct: (w / (u.quota / 4)) * 100 };
    }).sort(function (a, b) { return b.won - a.won; }).slice(0, 5);
    $("[data-leaders]").innerHTML = leaders.map(function (l, i) {
      return '<li class="flex items-center gap-3 px-5 py-3"><span class="w-5 font-mono text-[0.75rem] text-muted">0' + (i + 1) + "</span>" + FW.userAvatar(l.u.id) + '<div class="min-w-0 flex-1"><p class="truncate text-[0.875rem] font-semibold">' + esc(l.u.name) + '</p><div class="mt-1.5 flex items-center gap-2">' + '<span class="progress flex-1"><span style="--w:' + Math.min(100, Math.round(l.pct)) + '%"></span></span><span class="font-mono text-[0.75rem] text-muted">' + Math.round(l.pct) + '%</span></div></div><span class="font-mono text-[0.875rem]">' + f.k(l.won) + "</span></li>";
    }).join("");

    var feed = [
      { icon: "trophy", verb: "Deal won", text: "Copperleaf Finance · Annual renewal, $48,500", by: "u2", when: new Date(Date.now() - 12 * 6e4).toISOString() },
      { icon: "mail", verb: "Email opened", text: "Ava Hartwell opened “Revised proposal” 3 times", by: "u1", when: new Date(Date.now() - 50 * 6e4).toISOString() },
      { icon: "phone", verb: "Call logged", text: "Pricing call with Juniper Robotics, 18 min", by: "u3", when: new Date(Date.now() - 140 * 6e4).toISOString() },
      { icon: "arrow-right-left", verb: "Stage changed", text: "Harbor & Vale moved to Negotiation", by: "u6", when: new Date(Date.now() - 220 * 6e4).toISOString() },
      { icon: "user-plus", verb: "Contact added", text: "Noor Castellanos, Head of Growth at Lumen Orchard", by: "u4", when: new Date(Date.now() - 26 * 36e5).toISOString() }
    ];
    $("[data-activity]").innerHTML = feed.map(function (x) {
      return '<li class="tl-item"><span class="tl-dot">' + ic(x.icon) + '</span><p class="text-[0.875rem]"><span class="font-semibold">' + esc(x.verb) + '</span> <span class="text-muted">· ' + esc(userName(x.by)) + '</span></p><p class="text-[0.875rem] text-muted">' + esc(x.text) + '</p><p class="mt-0.5 font-mono text-[0.75rem] text-muted">' + f.ago(x.when) + "</p></li>";
    }).join("");
  };

  /* ======================= CONTACTS ======================= */
  P.contacts = function () {
    $("[data-total]").textContent = D.contacts.length;
    $("[data-co-total]").textContent = D.companies.length;
    var owner = $('[data-filter="owner"]');
    owner.innerHTML += D.team.filter(function (u) { return u.quota; }).map(function (u) { return '<option value="' + u.id + '">' + esc(u.name) + "</option>"; }).join("");
    var bulk = $("[data-bulk]");
    var table = FW.table({
      root: $("[data-table]"), rows: D.contacts, label: "Contacts", selectable: true, pageSize: 10, sort: "name",
      rowLabel: function (r) { return r.name; },
      rowHref: function (id) { return "contact.html?id=" + id; },
      search: function (r, q) { return (r.name + " " + r.email + " " + by.company[r.company].name).toLowerCase().indexOf(q) > -1; },
      emptyIcon: "user-search", emptyTitle: "No contacts match", emptyText: "Try another name, or clear the filters to see everyone.",
      columns: [
        { key: "name", label: "Name", sort: true, render: function (r) { return '<span class="flex items-center gap-3">' + FW.avatar(r.name, r.color) + '<span class="min-w-0">' + contactLink(r) + '<span class="block text-[0.8125rem] text-muted">' + esc(r.email) + "</span></span></span>"; } },
        { key: "company", label: "Company", sort: function (r) { return by.company[r.company].name; }, render: function (r) { var c = by.company[r.company]; return companyLink(c) + '<span class="block text-[0.8125rem] text-muted">' + esc(r.title) + "</span>"; } },
        { key: "status", label: "Status", sort: true, render: function (r) { return FW.badge(r.status); } },
        { key: "owner", label: "Owner", sort: function (r) { return userName(r.owner); }, render: function (r) { return ownerCell(r.owner); } },
        { key: "score", label: "Score", sort: true, render: function (r) { return '<span class="flex items-center gap-2">' + bar(r.score) + '<span class="font-mono text-[0.75rem]">' + r.score + "</span></span>"; } },
        { key: "lastContact", label: "Last contact", sort: true, render: function (r) { return '<span class="text-muted">' + f.rel(r.lastContact) + "</span>"; } },
        { key: "tags", label: "Tags", render: function (r) { return '<span class="flex gap-1">' + r.tags.map(function (t) { return '<span class="tag">' + esc(t) + "</span>"; }).join("") + "</span>"; } }
      ],
      onSelect: function (ids) { bulk.hidden = !ids.length; $$("[data-bulk-count]").forEach(function (b) { b.textContent = ids.length; }); }
    });
    var clear = $("[data-clear]");
    function filtersActive() { clear.hidden = !$$("[data-filter]").some(function (s) { return s.value; }) && !$("[data-search]").value; }
    $("[data-search]").addEventListener("input", function (e) { table.setQuery(e.target.value); filtersActive(); });
    $$("[data-filter]").forEach(function (s) { s.addEventListener("change", function () { table.setFilter(s.dataset.filter, s.value); filtersActive(); FW.announce(table.count() + " contacts shown"); }); });
    clear.addEventListener("click", function () { $$("[data-filter]").forEach(function (s) { s.value = ""; table.setFilter(s.dataset.filter, ""); }); $("[data-search]").value = ""; table.setQuery(""); filtersActive(); $("[data-search]").focus(); });

    $("[data-assign-list]").innerHTML = D.team.filter(function (u) { return u.status === "Active"; }).map(function (u) { return '<button type="button" class="menu-item" data-assign="' + u.id + '">' + FW.userAvatar(u.id, "avatar-sm") + esc(u.name) + "</button>"; }).join("");
    $("[data-assign-list]").addEventListener("click", function (e) {
      var b = e.target.closest("[data-assign]"); if (!b) return;
      var ids = table.selected();
      ids.forEach(function (id) { by.contact[id].owner = b.dataset.assign; });
      FW.closeDropdowns(); table.clearSelection();
      FW.toast(ids.length + " contacts assigned to " + userName(b.dataset.assign));
    });
    $("[data-bulk-tag]").addEventListener("click", function () {
      var ids = table.selected();
      ids.forEach(function (id) { var c = by.contact[id]; if (c.tags.indexOf("vip") < 0) c.tags.push("vip"); });
      table.clearSelection(); FW.toast(ids.length + " contacts tagged as VIP", "tag");
    });
    $("[data-bulk-clear]").addEventListener("click", function () { table.clearSelection(); });
    $("[data-confirm-delete]").addEventListener("click", function () {
      var ids = table.selected();
      D.contacts = D.contacts.filter(function (c) { return ids.indexOf(c.id) < 0; });
      table.clearSelection(); table.setRows(D.contacts); $("[data-total]").textContent = D.contacts.length;
      FW.close("delete-modal"); FW.toast(ids.length + " contacts deleted", "trash-2");
    });
    $("[data-export]").addEventListener("click", function () {
      csvDownload("fernwick-contacts.csv", [["Name", "Email", "Phone", "Company", "Title", "Status", "Owner", "Score"]].concat(D.contacts.map(function (c) { return [c.name, c.email, c.phone, by.company[c.company].name, c.title, c.status, userName(c.owner), c.score]; })));
    });
    var form = $("[data-contact-form]");
    form.addEventListener("submit", function (e) {
      e.preventDefault(); if (!FW.validate(form)) return;
      var co = by.company[$("#cf-company").value];
      var c = { id: "c" + (Date.now() % 1e6), first: $("#cf-first").value.trim(), last: $("#cf-last").value.trim(), title: $("#cf-title").value.trim() || "—", company: co.id, email: $("#cf-email").value.trim(), phone: "—", status: $("#cf-status").value, owner: $("#cf-owner").value, source: "Website", score: 50, tags: ["new"], lastContact: new Date().toISOString(), created: new Date().toISOString(), city: co.city, country: co.country, color: 2 };
      c.name = c.first + " " + c.last;
      D.contacts.unshift(c); by.contact[c.id] = c;
      table.setRows(D.contacts); $("[data-total]").textContent = D.contacts.length;
      form.reset(); FW.close("contact-modal"); FW.toast(c.name + " added to contacts", "user-plus");
    });
    openIfNew("contact-modal");
  };

  /* ======================= CONTACT DETAIL ======================= */
  P.contact = function () {
    var c = by.contact[FW.param("id")] || D.contacts[0], co = by.company[c.company];
    document.title = c.name + " · Fernwick CRM";
    $("[data-crumb]").textContent = c.name;
    $("[data-c-avatar]").innerHTML = FW.avatar(c.name, c.color, "avatar-xl");
    $("[data-c-name]").textContent = c.name;
    $("[data-c-role]").innerHTML = esc(c.title) + " at " + companyLink(co) + " · " + FW.badge(c.status);
    $("[data-c-mail]").href = "inbox.html?to=" + encodeURIComponent(c.email);
    $("[data-call]").addEventListener("click", function () { FW.toast("Calling " + c.phone + " (demo)", "phone"); });
    $("[data-c-details]").innerHTML = dl([
      ["Email", '<a class="text-info hover:underline" href="mailto:' + esc(c.email) + '">' + esc(c.email) + "</a>"], ["Phone", esc(c.phone)],
      ["Company", companyLink(co)], ["Location", esc(c.city + ", " + c.country)], ["Owner", ownerCell(c.owner)], ["Source", esc(c.source)],
      ["Created", f.date(c.created)], ["Tags", c.tags.length ? c.tags.map(function (t) { return '<span class="tag me-1">' + esc(t) + "</span>"; }).join("") : '<span class="text-muted">None</span>']
    ]);
    $("[data-c-score]").textContent = c.score;
    var sb = $("[data-c-score-bar]"); sb.setAttribute("aria-valuenow", c.score); setW(sb.firstElementChild, c.score);
    var deals = D.deals.filter(function (d) { return d.company === c.company; });
    $("[data-c-deals]").innerHTML = deals.length ? deals.map(function (d) { return '<li class="flex items-center justify-between gap-3 px-5 py-3"><div class="min-w-0"><a class="row-link block truncate text-[0.875rem]" href="deal.html?id=' + d.id + '">' + esc(d.product) + '</a><span class="text-[0.8125rem] text-muted">' + f.money(d.value) + "</span></div>" + FW.stageBadge(d.stage) + "</li>"; }).join("") : '<li class="px-5 py-6 text-center text-[0.875rem] text-muted">No deals yet.</li>';
    var tl = $("[data-c-timeline]");
    var items = historyFor(c.id, 7);
    tl.innerHTML = items.map(tlItem).join("");
    var notes = [{ text: "Prefers a short written summary after every call. Decision expected after their board meeting.", by: "u1", when: items[1].when }, { text: "Asked for a reference customer in " + co.industry.toLowerCase() + ".", by: c.owner, when: items[4].when }];
    function renderNotes() { $("[data-c-notes]").innerHTML = notes.map(function (n) { return '<li class="rounded-xl border border-rule bg-raised p-4"><div class="mb-2 flex items-center gap-2 text-[0.8125rem]">' + FW.userAvatar(n.by, "avatar-sm") + '<span class="font-semibold">' + esc(userName(n.by)) + '</span><span class="text-muted">· ' + f.rel(n.when) + '</span></div><p class="text-[0.875rem]">' + esc(n.text) + "</p></li>"; }).join(""); }
    renderNotes();
    var nf = $("[data-note-form]");
    nf.addEventListener("submit", function (e) { e.preventDefault(); if (!FW.validate(nf)) return; notes.unshift({ text: $("#note-text").value.trim(), by: me, when: new Date().toISOString() }); nf.reset(); renderNotes(); FW.toast("Note saved"); });
    var tasks = D.tasks.filter(function (t) { return t.company === c.company; });
    $("[data-c-tasks]").innerHTML = tasks.length ? tasks.map(function (t) { return '<li class="flex items-center gap-3 px-4 py-3"><span class="grid size-8 place-items-center rounded-lg bg-sunk text-muted">' + ic(t.type === "Call" ? "phone" : t.type === "Email" ? "mail" : t.type === "Meeting" ? "users" : "square-check-big") + '</span><div class="min-w-0 flex-1"><p class="truncate text-[0.875rem] font-medium ' + (t.done ? "text-muted line-through" : "") + '">' + esc(t.title) + '</p><p class="text-[0.8125rem] text-muted">' + esc(t.type) + " · " + f.rel(t.due) + "</p></div>" + FW.badge(t.done ? "Done" : t.priority, t.done ? "pos" : null) + "</li>"; }).join("") : '<li class="empty"><span class="empty-art">' + ic("list-checks") + '</span><p class="font-semibold">No activities planned</p><p class="text-[0.875rem] text-muted">Log a call or add a task to get started.</p></li>';
    var lf = $("[data-log-form]");
    lf.addEventListener("submit", function (e) {
      e.preventDefault(); if (!FW.validate(lf)) return;
      var kind = lf.querySelector("input[name=kind]:checked").value;
      tl.insertAdjacentHTML("afterbegin", tlItem({ icon: kind === "call" ? "phone" : kind === "email" ? "mail" : "users", verb: kind === "call" ? "Call logged" : kind === "email" ? "Email sent" : "Meeting", text: $("#log-text").value.trim(), by: me, when: new Date().toISOString() }));
      lf.reset(); FW.close("log-modal"); FW.toast("Activity logged on the timeline");
    });
  };

  /* ======================= COMPANIES ======================= */
  P.companies = function () {
    var cust = D.companies.filter(function (c) { return c.status === "Customer"; });
    $("[data-co-stats]").innerHTML =
      kpi({ label: "Accounts", value: String(D.companies.length), note: cust.length + " paying customers", icon: "building-2" }) +
      kpi({ label: "Total ARR", value: f.k(sum(D.companies, "arr")), delta: 9.6, icon: "repeat" }) +
      kpi({ label: "Avg. health", value: Math.round(sum(cust, "health") / cust.length) + "/100", delta: 2.1, icon: "heart-pulse" }) +
      kpi({ label: "At risk", value: String(cust.filter(function (c) { return c.health < 60; }).length), note: "health below 60", icon: "triangle-alert" });
    var ind = $('[data-filter="industry"]');
    ind.innerHTML += Array.from(new Set(D.companies.map(function (c) { return c.industry; }))).sort().map(function (i) { return "<option>" + esc(i) + "</option>"; }).join("");
    var nContacts = function (id) { return D.contacts.filter(function (c) { return c.company === id; }).length; };
    function health(c) { if (c.health == null) return '<span class="text-muted">—</span>'; var t = c.health >= 80 ? "bg-pos!" : c.health >= 60 ? "bg-warn!" : "bg-neg!"; return '<span class="flex items-center gap-2">' + bar(c.health, t) + '<span class="font-mono text-[0.75rem]">' + c.health + "</span></span>"; }
    var table = FW.table({
      root: $("[data-table]"), rows: D.companies, label: "Companies", pageSize: 10, sort: "name",
      rowHref: function (id) { return "company.html?id=" + id; },
      search: function (r, q) { return (r.name + " " + r.domain + " " + r.city).toLowerCase().indexOf(q) > -1; },
      emptyIcon: "building-2", emptyTitle: "No companies match",
      columns: [
        { key: "name", label: "Company", sort: true, render: function (r) { return '<span class="flex items-center gap-3">' + FW.logo(r) + '<span><a class="row-link" href="company.html?id=' + r.id + '">' + esc(r.name) + '</a><span class="block text-[0.8125rem] text-muted">' + esc(r.domain) + "</span></span></span>"; } },
        { key: "industry", label: "Industry", sort: true },
        { key: "status", label: "Status", sort: true, render: function (r) { return FW.badge(r.status); } },
        { key: "people", label: "People", sort: function (r) { return nContacts(r.id); }, cls: "text-end", render: function (r) { return '<span class="font-mono">' + nContacts(r.id) + "</span>"; } },
        { key: "arr", label: "ARR", sort: true, cls: "text-end", render: function (r) { return '<span class="font-mono">' + (r.arr ? f.money(r.arr) : "—") + "</span>"; } },
        { key: "health", label: "Health", sort: function (r) { return r.health || 0; }, render: health },
        { key: "owner", label: "Owner", sort: function (r) { return userName(r.owner); }, render: function (r) { return ownerCell(r.owner); } }
      ],
      onRender: function () { renderGrid(); }
    });
    var grid = $("[data-grid]");
    function renderGrid() {
      if (!grid || grid.hidden) return;
      var q = ($("[data-search]").value || "").toLowerCase(), st = $('[data-filter="status"]').value, inds = ind.value;
      var rows = D.companies.filter(function (r) { return (!q || r.name.toLowerCase().indexOf(q) > -1) && (!st || r.status === st) && (!inds || r.industry === inds); });
      grid.innerHTML = rows.length ? rows.map(function (r) {
        return '<article class="rounded-xl border border-rule bg-raised p-5 transition-shadow hover:shadow-card"><div class="flex items-start justify-between gap-3">' + FW.logo(r, "size-11 text-xl") + FW.badge(r.status) + '</div><h2 class="mt-4 font-semibold"><a class="row-link" href="company.html?id=' + r.id + '">' + esc(r.name) + '</a></h2><p class="text-[0.8125rem] text-muted">' + esc(r.industry + " · " + r.city) + '</p><dl class="mt-4 grid grid-cols-3 gap-2 border-t border-rule pt-4 text-[0.8125rem]"><div><dt class="text-muted">ARR</dt><dd class="font-mono">' + (r.arr ? f.k(r.arr) : "—") + '</dd></div><div><dt class="text-muted">People</dt><dd class="font-mono">' + nContacts(r.id) + '</dd></div><div><dt class="text-muted">Health</dt><dd class="font-mono">' + (r.health || "—") + "</dd></div></dl></article>";
      }).join("") : '<div class="empty sm:col-span-2 xl:col-span-3 2xl:col-span-4"><span class="empty-art">' + ic("building-2") + '</span><p class="font-semibold">No companies match</p></div>';
    }
    $("[data-search]").addEventListener("input", function (e) { table.setQuery(e.target.value); });
    $$("[data-filter]").forEach(function (s) { s.addEventListener("change", function () { table.setFilter(s.dataset.filter, s.value); }); });
    seg($(".seg[aria-label='Layout']"), function (b) {
      var g = b.dataset.layout === "grid";
      grid.hidden = !g; $("[data-table]").hidden = g; renderGrid();
    });
  };

  /* ======================= COMPANY DETAIL ======================= */
  P.company = function () {
    var co = by.company[FW.param("id")] || D.companies[0];
    document.title = co.name + " · Fernwick CRM";
    $("[data-crumb]").textContent = co.name;
    $("[data-co-logo]").innerHTML = FW.logo(co, "size-16 rounded-2xl text-3xl");
    $("[data-co-name]").textContent = co.name;
    $("[data-co-meta]").innerHTML = FW.badge(co.status) + '<span>' + esc(co.industry) + "</span><span aria-hidden=\"true\">·</span><span>" + esc(co.city + ", " + co.country) + "</span>";
    var deals = D.deals.filter(function (d) { return d.company === co.id; });
    var people = D.contacts.filter(function (c) { return c.company === co.id; });
    var invs = D.invoices.filter(function (i) { return i.company === co.id; });
    var invTotal = function (i) { return sum(i.lines, function (l) { return l.qty * l.price; }) * (1 + i.taxRate); };
    $("[data-co-kpis]").innerHTML =
      kpi({ label: "ARR", value: co.arr ? f.k(co.arr) : "—", note: co.status === "Customer" ? "Renews in " + (3 + hash(co.id) % 9) + " months" : "Not a customer yet", icon: "repeat" }) +
      kpi({ label: "Open pipeline", value: f.k(sum(deals.filter(function (d) { return d.stage !== "won" && d.stage !== "lost"; }), "value")), note: deals.length + " deals in total", icon: "layers" }) +
      kpi({ label: "People", value: String(people.length), note: "contacts on file", icon: "contact-round" }) +
      kpi({ label: "Billed to date", value: f.k(sum(invs, invTotal)), note: invs.length + " invoices", icon: "receipt-text" });
    $("[data-co-deals]").innerHTML = deals.length ? deals.map(function (d) { return '<tr><td><a class="row-link" href="deal.html?id=' + d.id + '">' + esc(d.product) + "</a></td><td>" + FW.stageBadge(d.stage) + "</td><td>" + ownerCell(d.owner) + '</td><td class="text-end font-mono">' + f.money(d.value) + "</td><td>" + f.short(d.close) + "</td></tr>"; }).join("") : '<tr><td colspan="5" class="py-8 text-center text-muted">No deals with this company yet.</td></tr>';
    $("[data-co-people]").innerHTML = people.map(function (c) { return '<li class="flex items-center gap-3 bg-surface px-5 py-4">' + FW.avatar(c.name, c.color) + '<div class="min-w-0"><a class="row-link block truncate text-[0.875rem]" href="contact.html?id=' + c.id + '">' + esc(c.name) + '</a><p class="truncate text-[0.8125rem] text-muted">' + esc(c.title) + "</p></div></li>"; }).join("");
    $("[data-co-timeline]").innerHTML = historyFor(co.id, 6).map(tlItem).join("");
    $("[data-co-details]").innerHTML = dl([["Website", '<span class="break-all">' + esc(co.domain) + "</span>"], ["Industry", esc(co.industry)], ["Employees", esc(co.size)], ["Location", esc(co.city + ", " + co.country)], ["Owner", ownerCell(co.owner)], ["Since", f.date(co.created)]]);
    var hv = co.health == null ? null : co.health;
    $("[data-co-health]").innerHTML = hv == null ? '<p class="text-[0.875rem] text-muted">Health is tracked once the company becomes a customer.</p>' :
      '<div class="flex items-end gap-2"><p class="kpi-num">' + hv + '</p><p class="pb-1 text-[0.8125rem] text-muted">/ 100</p></div><ul class="mt-4 space-y-3 text-[0.8125rem]">' +
      [["Product usage", Math.min(100, hv + 6)], ["Support sentiment", Math.max(20, hv - 9)], ["Billing", invs.some(function (i) { return i.status === "Overdue"; }) ? 45 : 96], ["Engagement", hv]].map(function (r) { return '<li><div class="mb-1 flex justify-between"><span>' + r[0] + '</span><span class="font-mono">' + r[1] + '</span></div><span class="progress block"><span style="--w:' + r[1] + '%"></span></span></li>'; }).join("") + "</ul>";
    $("[data-co-invoices]").innerHTML = invs.length ? invs.slice(0, 5).map(function (i) { return '<li class="flex items-center justify-between gap-3 px-5 py-3 text-[0.875rem]"><a class="row-link font-mono text-[0.8125rem]" href="invoice.html?id=' + i.id + '">' + i.id + '</a><span class="font-mono">' + f.money(invTotal(i)) + "</span>" + FW.badge(i.status) + "</li>"; }).join("") : '<li class="px-5 py-6 text-center text-[0.875rem] text-muted">No invoices yet.</li>';
    var fb = $("[data-follow]");
    fb.addEventListener("click", function () { var on = fb.getAttribute("aria-pressed") !== "true"; fb.setAttribute("aria-pressed", String(on)); fb.querySelector("span").textContent = on ? "Following" : "Follow"; FW.toast(on ? "You will get updates about " + co.name : "Unfollowed " + co.name, "star"); });
  };

  /* ======================= DEALS: KANBAN + TABLE ======================= */
  P.deals = function () {
    var board = $("[data-board]"), q = "", owner = "";
    var ownerSel = $("[data-owner]");
    ownerSel.innerHTML += D.team.filter(function (u) { return u.quota; }).map(function (u) { return '<option value="' + u.id + '">' + esc(u.name) + "</option>"; }).join("");
    function visible(d) { return (!owner || d.owner === owner) && (!q || (d.name + " " + by.company[d.company].name).toLowerCase().indexOf(q) > -1); }
    function summary() {
      var o = openDeals();
      $("[data-open-total]").textContent = f.money(sum(o, "value"));
      $("[data-open-count]").textContent = o.length;
      $("[data-weighted]").textContent = f.money(sum(o, function (d) { return d.value * d.prob / 100; }));
    }
    function card(d) {
      var co = by.company[d.company], late = FW.dayDiff(d.close) < 0 && d.stage !== "won" && d.stage !== "lost";
      return '<article class="deal-card" tabindex="0" data-deal="' + d.id + '" aria-roledescription="Draggable deal" aria-describedby="drag-help" aria-label="' + esc(d.name + ", " + f.money(d.value) + ", " + by.stage[d.stage].name) + '">' +
        '<div class="flex items-start justify-between gap-2"><span class="flex min-w-0 items-center gap-2">' + FW.logo(co, "size-6 rounded-md text-[0.8125rem]") + '<span class="truncate text-[0.8125rem] text-muted">' + esc(co.name) + "</span></span>" +
        '<span class="dot mt-1.5 ' + (d.priority === "High" ? "bg-neg" : d.priority === "Medium" ? "bg-warn" : "bg-rule-strong") + '" title="' + d.priority + ' priority"></span></div>' +
        '<h3 class="mt-2 text-[0.875rem] font-semibold leading-snug"><a href="deal.html?id=' + d.id + '" class="hover:underline" draggable="false" tabindex="-1">' + esc(d.product) + "</a></h3>" +
        '<p class="mt-2 font-serif text-[1.375rem] leading-none">' + f.money(d.value) + "</p>" +
        '<div class="mt-3 flex items-center justify-between border-t border-dashed border-rule pt-2.5 text-[0.75rem]"><span class="flex items-center gap-1 ' + (late ? "font-semibold text-neg" : "text-muted") + '">' + ic("calendar", "size-3.5") + f.rel(d.close) + "</span>" + FW.userAvatar(d.owner, "avatar-sm") + "</div></article>";
    }
    function render() {
      board.innerHTML = D.stages.map(function (s) {
        var list = D.deals.filter(function (d) { return d.stage === s.id && visible(d); });
        return '<section class="lane" data-lane="' + s.id + '" aria-labelledby="lane-' + s.id + '"><div class="lane-head"><span class="dot ' + ({ lead: "bg-c6", qualified: "bg-c4", proposal: "bg-c5", negotiation: "bg-c2", won: "bg-c1", lost: "bg-c3" })[s.id] + '"></span><h2 id="lane-' + s.id + '" class="text-[0.875rem] font-semibold">' + s.name + '</h2><span class="sb-count bg-raised! text-muted!">' + list.length + '</span><span class="ms-auto font-mono text-[0.75rem] text-muted">' + f.k(sum(list, "value")) + '</span></div><div class="lane-body" data-lane-body>' +
          (list.length ? list.map(card).join("") : '<p class="rounded-xl border border-dashed border-rule-strong px-3 py-6 text-center text-[0.8125rem] text-muted">Drop a deal here</p>') + "</div></section>";
      }).join("") + '<p id="drag-help" class="sr-only">Press Space to pick up, arrow keys to move between stages, Space to drop, Escape to cancel. Press Enter to open the deal.</p>';
      summary();
      if (table) table.refresh();
    }
    function move(id, stage, silent) {
      var d = by.deal[id]; if (!d || d.stage === stage) return;
      var from = by.stage[d.stage].name;
      FW.saveStage(d, stage);
      render();
      var msg = d.product + " moved from " + from + " to " + by.stage[stage].name;
      if (!silent) FW.toast(msg, stage === "won" ? "trophy" : "arrow-right-left");
      FW.announce(msg);
    }

    /* Pointer drag & drop (mouse, pen, and touch after a short press) */
    var drag = null;
    function laneAt(x, y) { var el = document.elementFromPoint(x, y); return el && el.closest("[data-lane]"); }
    function startDrag(st, e) {
      st.active = true;
      var r = st.card.getBoundingClientRect();
      st.dx = st.x0 - r.left; st.dy = st.y0 - r.top;
      st.ghost = st.card.cloneNode(true); st.ghost.className = "drag-ghost"; st.ghost.removeAttribute("tabindex"); st.ghost.setAttribute("aria-hidden", "true");
      st.ghost.style.width = r.width + "px";
      document.body.appendChild(st.ghost);
      st.card.classList.add("is-dragging");
      position(e);
    }
    function position(e) {
      drag.ghost.style.left = e.clientX - drag.dx + "px"; drag.ghost.style.top = e.clientY - drag.dy + "px";
      var lane = laneAt(e.clientX, e.clientY);
      $$(".lane").forEach(function (l) { l.classList.toggle("is-over", l === lane); });
      drag.lane = lane;
      var rect = board.getBoundingClientRect();
      if (e.clientX > rect.right - 60) board.scrollLeft += 12; else if (e.clientX < rect.left + 60) board.scrollLeft -= 12;
    }
    board.addEventListener("pointerdown", function (e) {
      var c = e.target.closest(".deal-card"); if (!c || e.button > 0) return;
      drag = { card: c, id: c.dataset.deal, x0: e.clientX, y0: e.clientY, active: false, touch: e.pointerType === "touch", pid: e.pointerId };
      if (drag.touch) drag.timer = setTimeout(function () { if (drag && !drag.active) { drag.armed = true; c.classList.add("is-lifted"); if (navigator.vibrate) navigator.vibrate(10); } }, 280);
    });
    document.addEventListener("pointermove", function (e) {
      if (!drag || e.pointerId !== drag.pid) return;
      var dist = Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0);
      if (!drag.active) {
        if (drag.touch && !drag.armed) { if (dist > 8) { clearTimeout(drag.timer); drag = null; } return; }
        if (dist > 5) startDrag(drag, e); else return;
      }
      position(e);
    });
    document.addEventListener("touchmove", function (e) { if (drag && (drag.active || drag.armed)) e.preventDefault(); }, { passive: false });
    function endDrag(cancel) {
      if (!drag) return;
      clearTimeout(drag.timer);
      var d = drag; drag = null;
      d.card.classList.remove("is-lifted");
      if (!d.active) return;
      d.ghost.remove(); d.card.classList.remove("is-dragging");
      $$(".lane").forEach(function (l) { l.classList.remove("is-over"); });
      board._suppress = true; setTimeout(function () { board._suppress = false; }, 50);
      if (!cancel && d.lane) move(d.id, d.lane.dataset.lane);
    }
    document.addEventListener("pointerup", function () { endDrag(false); });
    document.addEventListener("pointercancel", function () { endDrag(true); });
    board.addEventListener("click", function (e) {
      if (board._suppress) { e.preventDefault(); return; }
      var c = e.target.closest(".deal-card"); if (c && !e.target.closest("a")) location.href = "deal.html?id=" + c.dataset.deal;
    });

    /* Keyboard: Space lifts, arrows move, Space/Enter drops, Escape cancels */
    var lifted = null;
    board.addEventListener("keydown", function (e) {
      var c = e.target.closest(".deal-card"); if (!c) return;
      var order = D.stages.map(function (s) { return s.id; }), d = by.deal[c.dataset.deal];
      if (!lifted && e.key === "Enter") { location.href = "deal.html?id=" + d.id; return; }
      if (!lifted && e.key === " ") { e.preventDefault(); lifted = { id: d.id, origin: d.stage, stage: d.stage }; c.classList.add("is-lifted"); FW.announce("Picked up " + d.product + ". Current stage " + by.stage[d.stage].name + "."); return; }
      if (!lifted) return;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        var i = order.indexOf(lifted.stage) + (e.key === "ArrowRight" ? 1 : -1);
        if (i < 0 || i >= order.length) return;
        lifted.stage = order[i];
        $$(".lane").forEach(function (l) { l.classList.toggle("is-over", l.dataset.lane === lifted.stage); });
        FW.announce("Over " + by.stage[lifted.stage].name);
      } else if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        var id = lifted.id, st = lifted.stage; lifted = null;
        if (st !== by.deal[id].stage) move(id, st); else { render(); FW.announce("Dropped in the same stage"); }
        var again = $('[data-deal="' + id + '"]'); if (again) again.focus();
      } else if (e.key === "Escape") {
        e.preventDefault(); e.stopPropagation(); var id2 = lifted.id; lifted = null; render(); FW.announce("Move cancelled");
        var el = $('[data-deal="' + id2 + '"]'); if (el) el.focus();
      }
    });

    /* Table view */
    var table = null;
    table = FW.table({
      root: $("[data-table]"), rows: D.deals, label: "Deals", pageSize: 10, sort: "close",
      rowHref: function (id) { return "deal.html?id=" + id; },
      emptyIcon: "circle-dollar-sign", emptyTitle: "No deals match",
      search: function (r, q2) { return (r.name + " " + by.company[r.company].name).toLowerCase().indexOf(q2) > -1; },
      columns: [
        { key: "product", label: "Deal", sort: true, render: function (r) { return '<a class="row-link" href="deal.html?id=' + r.id + '">' + esc(r.product) + '</a><span class="block text-[0.8125rem] text-muted">' + esc(by.company[r.company].name) + "</span>"; } },
        { key: "stage", label: "Stage", sort: function (r) { return D.stages.indexOf(by.stage[r.stage]); }, render: function (r) { return FW.stageBadge(r.stage); } },
        { key: "value", label: "Value", sort: true, cls: "text-end", render: function (r) { return '<span class="font-mono">' + f.money(r.value) + "</span>"; } },
        { key: "prob", label: "Probability", sort: true, render: function (r) { return '<span class="flex items-center gap-2">' + bar(r.prob) + '<span class="font-mono text-[0.75rem]">' + r.prob + "%</span></span>"; } },
        { key: "close", label: "Close date", sort: function (r) { return r.close; }, render: function (r) { return f.date(r.close); } },
        { key: "priority", label: "Priority", sort: true, render: function (r) { return FW.badge(r.priority); } },
        { key: "owner", label: "Owner", sort: function (r) { return userName(r.owner); }, render: function (r) { return ownerCell(r.owner); } }
      ]
    });
    render();
    $("[data-search]").addEventListener("input", function (e) { q = e.target.value.trim().toLowerCase(); table.setQuery(q); render(); });
    ownerSel.addEventListener("change", function () { owner = ownerSel.value; table.setFilter("owner", owner); render(); });
    function setView(v) {
      $("[data-board-view]").hidden = v !== "board"; $("[data-table-view]").hidden = v !== "table";
      $$("[data-view]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.view === v)); });
    }
    seg($(".seg[aria-label='View']"), function (b) { setView(b.dataset.view); });
    if (FW.param("view") === "table") setView("table");

    var close = $("#nd-close"); var dflt = new Date(D.today); dflt.setDate(dflt.getDate() + 30); close.value = isoDate(dflt);
    var form = $("[data-deal-form]");
    form.addEventListener("submit", function (e) {
      e.preventDefault(); if (!FW.validate(form)) return;
      var co = by.company[$("#nd-company").value], st = $("#nd-stage").value;
      var d = { id: "d" + (Date.now() % 1e6), name: $("#nd-name").value.trim(), product: $("#nd-name").value.trim(), company: co.id, contact: D.contacts.filter(function (c) { return c.company === co.id; })[0].id, owner: $("#nd-owner").value, value: +$("#nd-value").value, stage: st, prob: by.stage[st].prob, close: new Date($("#nd-close").value + "T12:00").toISOString(), created: new Date().toISOString(), priority: "Medium", source: "Website" };
      D.deals.unshift(d); by.deal[d.id] = d;
      render(); form.reset(); close.value = isoDate(dflt); FW.close("deal-drawer");
      FW.toast("Deal created in " + by.stage[st].name, "circle-dollar-sign");
      var el = $('[data-deal="' + d.id + '"]'); if (el) el.scrollIntoView({ block: "nearest", inline: "nearest" });
    });
    openIfNew("deal-drawer");
  };

  /* ======================= DEAL DETAIL ======================= */
  P.deal = function () {
    var d = by.deal[FW.param("id")] || D.deals[2], co = by.company[d.company];
    document.title = d.product + " · " + co.name + " · Fernwick CRM";
    $("[data-crumb]").textContent = d.product;
    $("[data-deal-name]").textContent = d.product;
    $("[data-deal-sub]").innerHTML = companyLink(co) + " · Owner " + esc(userName(d.owner));
    $("[data-quote]").textContent = 2000 + hash(d.id) % 900;
    function renderHead() {
      $("[data-deal-badges]").innerHTML = FW.stageBadge(d.stage) + FW.badge(d.priority + " priority", d.priority === "High" ? "neg" : d.priority === "Medium" ? "warn" : "muted");
      var order = ["lead", "qualified", "proposal", "negotiation", "won"], idx = order.indexOf(d.stage);
      $("[data-stepper]").innerHTML = order.map(function (s, i) {
        var done = d.stage !== "lost" && i < idx, cur = i === idx;
        return '<li><button type="button" data-step="' + s + '" class="group w-full text-start"' + (cur ? ' aria-current="step"' : "") + '><span class="block h-1.5 rounded-full ' + (done || cur ? "bg-brand" : "bg-sunk group-hover:bg-rule-strong") + '"></span><span class="mt-2 flex items-center gap-1.5 text-[0.8125rem] ' + (cur ? "font-semibold" : "text-muted") + '">' + (done ? ic("check", "size-3.5") : "") + by.stage[s].name + (cur ? '<span class="sr-only"> (current stage)</span>' : "") + "</span></button></li>";
      }).join("");
      $("[data-stepper]").className = "grid gap-2 grid-cols-2 sm:grid-cols-5";
      $("[data-deal-kpis]").innerHTML = kpi({ label: "Deal value", value: f.money(d.value), note: "Annual contract value" }) + kpi({ label: "Probability", value: d.prob + "%", note: "Weighted " + f.money(d.value * d.prob / 100) }) +
        kpi({ label: d.stage === "won" ? "Closed" : "Expected close", value: f.short(d.close), note: (function (x) { return d.stage === "won" || d.stage === "lost" ? f.date(d.close) : x < 0 ? "Past due, update the date" : x === 0 ? "Today" : "In " + x + " days"; })(FW.dayDiff(d.close)) });
    }
    renderHead();
    $("[data-stepper]").addEventListener("click", function (e) { var b = e.target.closest("[data-step]"); if (!b) return; FW.saveStage(d, b.dataset.step); renderHead(); FW.toast("Stage set to " + by.stage[d.stage].name, "arrow-right-left"); $('[data-step="' + d.stage + '"]').focus(); });
    $$("[data-mark]").forEach(function (b) { b.addEventListener("click", function () { FW.saveStage(d, b.dataset.mark); renderHead(); FW.toast(b.dataset.mark === "won" ? "Deal marked as won. Nice work!" : "Deal marked as lost", b.dataset.mark === "won" ? "trophy" : "circle-x"); }); });

    var a = Math.round(d.value * 0.72 / 100) * 100, b2 = Math.round(d.value * 0.18 / 100) * 100;
    var lines = [{ p: d.product, s: "12-month term", q: 1, u: a }, { p: "Onboarding package", s: "Remote, 4 sessions", q: 1, u: b2 }, { p: "Support plus", s: "Priority support", q: 1, u: d.value - a - b2 }];
    $("[data-lines]").innerHTML = lines.map(function (l) { return '<tr><td><span class="font-semibold">' + esc(l.p) + '</span><span class="block text-[0.8125rem] text-muted">' + esc(l.s) + '</span></td><td class="text-end font-mono">' + l.q + '</td><td class="text-end font-mono">' + f.money(l.u) + '</td><td class="text-end font-mono">' + f.money(l.u * l.q) + "</td></tr>"; }).join("");
    $("[data-lines-total]").textContent = f.money(d.value);

    var tl = $("[data-deal-timeline]");
    tl.innerHTML = historyFor(d.id, 6).map(tlItem).join("");
    var nf = $("[data-note-form]");
    nf.addEventListener("submit", function (e) { e.preventDefault(); if (!FW.validate(nf)) return; tl.insertAdjacentHTML("afterbegin", tlItem({ icon: "notebook-pen", verb: "Note", text: $("#dnote").value.trim(), by: me, when: new Date().toISOString() })); nf.reset(); FW.toast("Note posted"); });

    var c = by.contact[d.contact];
    $("[data-deal-details]").innerHTML = dl([["Company", companyLink(co)], ["Primary contact", c ? contactLink(c) : "—"], ["Owner", ownerCell(d.owner)], ["Source", esc(d.source)], ["Created", f.date(d.created)], ["Close date", f.date(d.close)]]);
    var roles = ["Champion", "Decision maker", "Finance", "Technical evaluator"];
    var ppl = D.contacts.filter(function (x) { return x.company === d.company; }).slice(0, 4);
    $("[data-deal-people]").innerHTML = ppl.map(function (p, i) { return '<li class="flex items-center gap-3 px-5 py-3">' + FW.avatar(p.name, p.color) + '<div class="min-w-0 flex-1"><a class="row-link block truncate text-[0.875rem]" href="contact.html?id=' + p.id + '">' + esc(p.name) + '</a><p class="truncate text-[0.8125rem] text-muted">' + esc(p.title) + "</p></div>" + FW.badge(roles[i], i === 0 ? "brand" : "muted") + "</li>"; }).join("");
    var files = [["Proposal v3.pdf", "1.2 MB", "file-text"], ["Order form (draft).docx", "86 KB", "file-pen"], ["Security overview.pdf", "640 KB", "shield-check"]];
    function renderFiles() { $("[data-files]").innerHTML = files.map(function (x) { return '<li class="flex items-center gap-3 px-5 py-3"><span class="grid size-9 place-items-center rounded-lg bg-sunk text-muted">' + ic(x[2]) + '</span><div class="min-w-0 flex-1"><p class="truncate text-[0.875rem] font-medium">' + esc(x[0]) + '</p><p class="text-[0.75rem] text-muted">' + x[1] + '</p></div><button type="button" class="icon-btn-sm" aria-label="Download ' + esc(x[0]) + '" data-fake="Downloads are disabled in the demo">' + ic("download") + "</button></li>"; }).join(""); }
    renderFiles();
    $("[data-upload]").addEventListener("click", function () { files.unshift(["Meeting notes " + f.short(new Date().toISOString()) + ".pdf", "212 KB", "file-text"]); renderFiles(); FW.toast("File uploaded (demo)", "upload"); });
  };

  /* ======================= TASKS ======================= */
  P.tasks = function () {
    var scope = "all", q = "";
    var groupsEl = $("[data-groups]");
    function group(t) {
      if (t.done) return "done";
      var x = FW.dayDiff(t.due);
      return x < 0 ? "overdue" : x === 0 ? "today" : x <= 7 ? "week" : "later";
    }
    var names = { overdue: ["Overdue", "neg"], today: ["Today", "info"], week: ["Next 7 days", "muted"], later: ["Later", "muted"], done: ["Completed", "pos"] };
    function render() {
      var list = D.tasks.filter(function (t) {
        if (scope === "mine" && t.assignee !== me) return false;
        if (scope === "high" && t.priority !== "High") return false;
        return !q || t.title.toLowerCase().indexOf(q) > -1;
      }).sort(function (a, b) { return new Date(a.due) - new Date(b.due); });
      var html = "";
      ["overdue", "today", "week", "later", "done"].forEach(function (g) {
        var items = list.filter(function (t) { return group(t) === g; });
        if (!items.length) return;
        html += '<section aria-labelledby="g-' + g + '"><h2 id="g-' + g + '" class="flex items-center gap-2 border-b border-rule bg-sunk/50 px-4 py-2 text-[0.8125rem] font-semibold">' + names[g][0] + '<span class="badge plain" data-tone="' + names[g][1] + '">' + items.length + "</span></h2><ul>" +
          items.map(function (t) {
            var co = by.company[t.company];
            return '<li class="group flex items-center gap-3 border-b border-rule px-4 py-3 last:border-b-0 hover:bg-sunk/50"><input type="checkbox" class="check size-[18px]" id="t-' + t.id + '" data-task="' + t.id + '"' + (t.done ? " checked" : "") + '><div class="min-w-0 flex-1"><label for="t-' + t.id + '" class="block cursor-pointer truncate text-[0.875rem] font-medium ' + (t.done ? "text-muted line-through" : "") + '">' + esc(t.title) + '</label><p class="mt-0.5 flex flex-wrap items-center gap-x-2 text-[0.8125rem] text-muted"><span class="inline-flex items-center gap-1">' + ic(t.type === "Call" ? "phone" : t.type === "Email" ? "mail" : t.type === "Meeting" ? "users" : "square-check-big", "size-3.5") + esc(t.type) + '</span><span aria-hidden="true">·</span>' + (co ? companyLink(co) : "") + "</p></div>" +
              '<span class="hidden sm:inline">' + FW.badge(t.priority) + "</span>" + '<span class="w-24 text-end text-[0.8125rem] ' + (g === "overdue" ? "font-semibold text-neg" : "text-muted") + '">' + f.rel(t.due) + "</span>" + FW.userAvatar(t.assignee, "avatar-sm") + "</li>";
          }).join("") + "</ul></section>";
      });
      groupsEl.innerHTML = html || '<div class="empty"><span class="empty-art">' + ic("list-checks") + '</span><p class="font-semibold">Nothing here</p><p class="max-w-xs text-[0.875rem] text-muted">No tasks match this view. Enjoy the quiet, or add a new one.</p><button type="button" class="btn-outline btn-sm mt-2" data-open="task-modal">' + ic("plus") + "New task</button></div>";
      var open = D.tasks.filter(function (t) { return !t.done; }).length;
      $("[data-open-tasks]").textContent = open; $("[data-done-tasks]").textContent = D.tasks.length - open;
      var wk = D.tasks.filter(function (t) { var x = FW.dayDiff(t.due); return x >= -7 && x <= 7; }), pct = Math.round((wk.filter(function (t) { return t.done; }).length / (wk.length || 1)) * 100);
      $("[data-week-pct]").textContent = pct + "%"; var wb = $("[data-week-bar]"); wb.setAttribute("aria-valuenow", pct); setW(wb.firstElementChild, pct);
      $("[data-by-type]").innerHTML = ["Call", "Email", "Meeting", "To-do"].map(function (ty) { var n = D.tasks.filter(function (t) { return t.type === ty && !t.done; }).length; return '<li class="flex items-center justify-between"><span>' + ty + 's</span><span class="font-mono text-muted">' + n + " open</span></li>"; }).join("");
    }
    render();
    groupsEl.addEventListener("change", function (e) {
      var t = D.tasks.filter(function (x) { return x.id === e.target.dataset.task; })[0]; if (!t) return;
      FW.saveTask(t, e.target.checked); render();
      FW.toast(e.target.checked ? "Completed: " + t.title.split(" · ")[0] : "Task reopened");
      var el = $("#t-" + t.id); if (el) el.focus();
    });
    seg($(".seg[aria-label='Show']"), function (b) { scope = b.dataset.scope; render(); });
    $("[data-search]").addEventListener("input", function (e) { q = e.target.value.trim().toLowerCase(); render(); });
    function add(title, due, pri, type, who) {
      D.tasks.unshift({ id: "t" + (Date.now() % 1e6), title: title, due: due, priority: pri, type: type, assignee: who, done: false, company: null, contact: null });
      render(); FW.updateCounts();
    }
    $("[data-quick-add]").addEventListener("submit", function (e) {
      e.preventDefault(); var inp = $("#quick-task"), v = inp.value.trim(); if (!v) return;
      var d = new Date(D.today); d.setHours(17, 0, 0, 0); add(v, d.toISOString(), "Medium", "To-do", me); inp.value = ""; FW.toast("Task added for today");
    });
    $("#tk-due").value = isoDate(new Date(D.today));
    var form = $("[data-task-form]");
    form.addEventListener("submit", function (e) {
      e.preventDefault(); if (!FW.validate(form)) return;
      add($("#tk-title").value.trim(), new Date($("#tk-due").value + "T12:00").toISOString(), $("#tk-pri").value, $("#tk-type").value, $("#tk-owner").value);
      form.reset(); $("#tk-due").value = isoDate(new Date(D.today)); FW.close("task-modal"); FW.toast("Task created");
    });
    openIfNew("task-modal");
  };

  /* ======================= CALENDAR ======================= */
  P.calendar = function () {
    var view = "month", cursor = new Date(D.today), host = $("[data-cal]");
    var labels = { call: "Call", meeting: "Meeting", demo: "Demo", deadline: "Deadline" };
    function sameDay(a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
    function startOfWeek(d) { var x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }
    function evOn(day) { return D.events.filter(function (e) { return sameDay(new Date(e.start), day); }).sort(function (a, b) { return new Date(a.start) - new Date(b.start); }); }
    function evLabel(e) { return labels[e.type] + ": " + e.title + ", " + f.date(e.start, { weekday: "long", month: "long", day: "numeric" }) + " at " + f.time(e.start); }
    var dows = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    function render() {
      var today = new Date(D.today), html = "";
      if (view === "month") {
        var first = new Date(cursor.getFullYear(), cursor.getMonth(), 1), start = startOfWeek(first);
        $("[data-cal-title]").textContent = first.toLocaleDateString("en-US", { month: "long", year: "numeric" });
        html = '<div class="min-w-[720px]"><div class="cal-grid border-b border-rule bg-sunk/50" aria-hidden="true">' + dows.map(function (d) { return '<div class="px-2 py-2 text-[0.75rem] font-semibold text-muted">' + d + "</div>"; }).join("") + '</div><ol class="cal-grid">';
        for (var i = 0; i < 42; i++) {
          var day = new Date(start); day.setDate(start.getDate() + i);
          var evs = evOn(day), out = day.getMonth() !== cursor.getMonth(), isT = sameDay(day, today);
          html += '<li class="cal-cell' + (out ? " is-out" : "") + (isT ? " is-today" : "") + (i % 7 === 6 ? " border-e-0" : "") + '"><p class="cal-day"' + (isT ? ' aria-current="date"' : "") + '><span aria-hidden="true">' + day.getDate() + '</span><span class="sr-only">' + f.date(day.toISOString(), { weekday: "long", month: "long", day: "numeric" }) + (evs.length ? ", " + evs.length + " events" : "") + "</span></p>" +
            evs.slice(0, 3).map(function (e) { return '<button type="button" class="ev ev-' + e.type + '" data-ev="' + e.id + '" aria-label="' + esc(evLabel(e)) + '"><span class="truncate">' + esc(e.title.split(" · ")[0]) + "</span></button>"; }).join("") +
            (evs.length > 3 ? '<button type="button" class="px-1.5 text-[0.75rem] font-semibold text-muted hover:text-fg" data-more="' + day.toISOString() + '">+' + (evs.length - 3) + " more</button>" : "") + "</li>";
        }
        html += "</ol></div>";
      } else {
        var ws = startOfWeek(cursor), we = new Date(ws); we.setDate(ws.getDate() + 6);
        $("[data-cal-title]").textContent = f.short(ws.toISOString()) + " – " + f.date(we.toISOString());
        var H0 = 8, H1 = 19, PX = 64;
        html = '<div class="week-grid min-w-[760px]"><div class="border-b border-e border-rule"></div>';
        for (var dI = 0; dI < 7; dI++) { var dd = new Date(ws); dd.setDate(ws.getDate() + dI); var t2 = sameDay(dd, today); html += '<div class="border-b border-e border-rule px-2 py-2 text-center last:border-e-0"><p class="text-[0.75rem] font-semibold text-muted">' + dows[dI] + '</p><p class="mx-auto mt-0.5 grid size-8 place-items-center rounded-full font-serif text-xl ' + (t2 ? "bg-brand text-on-brand" : "") + '"' + (t2 ? ' aria-current="date"' : "") + ">" + dd.getDate() + "</p></div>"; }
        html += '<div class="relative border-e border-rule">';
        for (var h = H0; h < H1; h++) html += '<div class="relative border-b border-rule text-end" style="height:' + PX + 'px"><span class="absolute -top-2 end-2 bg-surface px-1 font-mono text-[0.6875rem] text-muted">' + (h > 12 ? h - 12 + " PM" : h === 12 ? "12 PM" : h + " AM") + "</span></div>";
        html += "</div>";
        for (var c = 0; c < 7; c++) {
          var cd = new Date(ws); cd.setDate(ws.getDate() + c);
          html += '<div class="relative border-e border-rule last:border-e-0' + (sameDay(cd, today) ? " bg-accent/8" : "") + '">';
          for (var h2 = H0; h2 < H1; h2++) html += '<div class="border-b border-dashed border-rule" style="height:' + PX + 'px"></div>';
          var dayEvs = evOn(cd).slice().sort(function (a, b) { return new Date(a.start) - new Date(b.start); });
          // Overlap layout: events that overlap share the column side by side
          var lanes = [], cluster = [], clusterEnd = 0;
          function flush() { var n = 0; cluster.forEach(function (x) { n = Math.max(n, x.lane + 1); }); cluster.forEach(function (x) { x.cols = n; }); cluster = []; lanes = []; }
          dayEvs.forEach(function (e) {
            var st = +new Date(e.start), en = +new Date(e.end);
            if (cluster.length && st >= clusterEnd) flush();
            var lane = 0; while (lanes[lane] > st) lane++;
            lanes[lane] = en; e._lane = { lane: lane }; cluster.push(e._lane); clusterEnd = Math.max(clusterEnd, en);
          });
          flush();
          html += '<ul aria-label="' + f.date(cd.toISOString(), { weekday: "long", month: "long", day: "numeric" }) + '">' + dayEvs.map(function (e) {
            var s = new Date(e.start), en = new Date(e.end), top = ((s.getHours() + s.getMinutes() / 60) - H0) * PX, hh = Math.max(22, ((en - s) / 36e5) * PX - 2), short = (en - s) < 45 * 6e4 || e._lane.cols > 1;
            var parts = e.title.split(" · ");
            var inner = short
              ? '<span class="block truncate font-semibold">' + esc(parts[0]) + '</span><span class="sr-only">, ' + f.time(e.start) + "</span>"
              : '<span class="block font-mono text-[0.6875rem] text-muted">' + f.time(e.start) + '</span><span class="block truncate font-semibold">' + esc(parts[0]) + '</span><span class="block truncate text-muted">' + esc(parts[1] || "") + "</span>";
            return '<li><button type="button" class="week-ev ev-' + e.type + '" data-ev="' + e.id + '" data-top="' + top + '" data-height="' + hh + '" data-lane="' + e._lane.lane + '" data-cols="' + e._lane.cols + '" title="' + esc(e.title) + " · " + f.time(e.start) + '"><span class="sr-only">' + labels[e.type] + ', </span>' + inner + "</button></li>";
          }).join("") + "</ul></div>";
        }
        html += "</div>";
      }
      host.innerHTML = html;
      $$(".week-ev", host).forEach(function (b) { b.style.setProperty("--h", b.dataset.top + "px"); b.style.setProperty("--w", b.dataset.height + "px"); var n = +b.dataset.cols || 1; b.style.setProperty("--x", (100 / n * +b.dataset.lane) + "%"); b.style.setProperty("--cw", (100 / n) + "%"); });
      if (view === "week") host.scrollTop = 0;
      $("[data-cal-live]").textContent = $("[data-cal-title]").textContent;
    }
    function shift(n) { if (view === "month") cursor = new Date(cursor.getFullYear(), cursor.getMonth() + n, 1); else cursor.setDate(cursor.getDate() + 7 * n); render(); }
    $("[data-cal-prev]").addEventListener("click", function () { shift(-1); });
    $("[data-cal-next]").addEventListener("click", function () { shift(1); });
    $("[data-cal-today]").addEventListener("click", function () { cursor = new Date(D.today); render(); });
    seg($(".seg[aria-label='Calendar view']"), function (b) { view = b.dataset.calView; render(); });
    var current = null;
    host.addEventListener("click", function (e) {
      var m = e.target.closest("[data-more]");
      if (m) { cursor = new Date(m.dataset.more); view = "week"; $$("[data-cal-view]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.calView === "week")); }); render(); return; }
      var b = e.target.closest("[data-ev]"); if (!b) return;
      var ev = D.events.filter(function (x) { return x.id === b.dataset.ev; })[0]; current = ev;
      var c = by.contact[ev.contact];
      $("[data-ev-type]").textContent = labels[ev.type];
      $("[data-ev-title]").textContent = ev.title;
      $("[data-ev-body]").innerHTML = dl([["When", f.date(ev.start, { weekday: "long", month: "long", day: "numeric" }) + "<br>" + f.time(ev.start) + " – " + f.time(ev.end)], ["Where", esc(ev.location || "—")], ["With", c ? contactLink(c) + '<span class="block text-muted">' + esc(by.company[c.company].name) + "</span>" : "—"], ["Organiser", ownerCell(ev.owner)], ["Agenda", "Review open questions, confirm next steps and owners."]]);
      FW.open("event-drawer");
    });
    $("[data-ev-delete]").addEventListener("click", function () { if (!current) return; D.events = D.events.filter(function (x) { return x !== current; }); FW.close("event-drawer"); render(); renderAgenda(); FW.toast("Event deleted", "trash-2"); });
    function renderAgenda() {
      var now = Date.now();
      $("[data-agenda]").innerHTML = D.events.filter(function (e) { return new Date(e.start).getTime() > now; }).sort(function (a, b) { return new Date(a.start) - new Date(b.start); }).slice(0, 6).map(function (e) {
        return '<li class="flex gap-3 px-5 py-3"><div class="w-12 shrink-0 text-center"><p class="font-mono text-[0.6875rem] uppercase text-muted">' + new Date(e.start).toLocaleDateString("en-US", { weekday: "short" }) + '</p><p class="font-serif text-2xl leading-none">' + new Date(e.start).getDate() + '</p></div><div class="min-w-0 border-s-[3px] ps-3 ' + ({ call: "border-c4", meeting: "border-c1", demo: "border-c5", deadline: "border-c3" })[e.type] + '"><p class="truncate text-[0.875rem] font-semibold">' + esc(e.title.split(" · ")[0]) + '</p><p class="truncate text-[0.8125rem] text-muted">' + f.time(e.start) + " · " + esc(e.title.split(" · ")[1] || "") + "</p></div></li>";
      }).join("");
    }
    render(); renderAgenda();
    $("#ev-date").value = isoDate(new Date(D.today));
    var form = $("[data-event-form]");
    form.addEventListener("submit", function (e) {
      e.preventDefault(); if (!FW.validate(form)) return;
      var s = new Date($("#ev-date").value + "T" + $("#ev-time").value);
      D.events.push({ id: "e" + Date.now(), title: $("#ev-name").value.trim(), type: $("#ev-kind").value, start: s.toISOString(), end: new Date(s.getTime() + +$("#ev-dur").value * 6e4).toISOString(), contact: null, owner: me, location: "Video call" });
      cursor = new Date(s); render(); renderAgenda(); form.reset(); $("#ev-date").value = isoDate(new Date(D.today)); $("#ev-time").value = "10:00";
      FW.close("event-modal"); FW.toast("Event added to your calendar", "calendar-plus");
    });
    openIfNew("event-modal");
  };

  /* ======================= INBOX ======================= */
  P.inbox = function () {
    var folder = "inbox", q = "", sel = null;
    var folders = [["inbox", "Inbox", "inbox"], ["starred", "Starred", "star"], ["sent", "Sent", "send-horizontal"], ["drafts", "Drafts", "file-pen"], ["archive", "Archive", "archive"]];
    var listEl = $("[data-list]"), pane = $("[data-read-pane]"), listPane = $("[data-list-pane]");
    var lg = matchMedia("(min-width: 64rem)");
    function inFolder(m, fd) { return fd === "starred" ? m.starred && m.folder !== "archive" : m.folder === fd; }
    function renderFolders() {
      $("[data-folders]").innerHTML = folders.map(function (fd) {
        var unread = D.emails.filter(function (m) { return inFolder(m, fd[0]) && m.unread; }).length;
        return '<li><button type="button" class="sb-link w-full text-muted! hover:bg-sunk! hover:text-fg! ' + (fd[0] === folder ? "bg-sunk! text-fg!" : "") + '" data-folder="' + fd[0] + '"' + (fd[0] === folder ? ' aria-current="true"' : "") + ">" + ic(fd[2]) + fd[1] + (unread ? '<span class="sb-count bg-brand! text-on-brand!">' + unread + '<span class="sr-only"> unread</span></span>' : "") + "</button></li>";
      }).join("");
      $("[data-folder-select]").innerHTML = folders.map(function (fd) { return '<option value="' + fd[0] + '"' + (fd[0] === folder ? " selected" : "") + ">" + fd[1] + "</option>"; }).join("");
      FW.updateCounts();
    }
    function renderList() {
      var list = D.emails.filter(function (m) { var c = by.contact[m.contact]; return inFolder(m, folder) && (!q || (m.subject + " " + m.preview + " " + (c ? c.name : "")).toLowerCase().indexOf(q) > -1); }).sort(function (a, b) { return new Date(b.date) - new Date(a.date); });
      listEl.innerHTML = list.length ? '<ul aria-label="Messages in ' + folder + '">' + list.map(function (m) {
        var c = by.contact[m.contact];
        return '<li><button type="button" class="mail-row' + (m.unread ? " is-unread" : "") + '" data-mail="' + m.id + '"' + (sel === m.id ? ' aria-current="true"' : "") + ">" + FW.avatar(c.name, c.color) +
          '<span class="min-w-0 flex-1"><span class="flex items-baseline gap-2"><span class="mail-from truncate text-[0.875rem]">' + (folder === "sent" ? "To: " : "") + esc(c.name) + '</span><span class="ms-auto shrink-0 font-mono text-[0.6875rem] text-muted">' + f.ago(m.date) + "</span></span>" +
          '<span class="mail-subj block truncate text-[0.8125rem]">' + (m.starred ? '<span class="me-1 text-warn">' + ic("star", "inline size-3.5 align-[-2px] fill-current") + '<span class="sr-only">Starred. </span></span>' : "") + esc(m.subject) + "</span>" +
          '<span class="mt-0.5 block truncate text-[0.8125rem] text-muted">' + esc(m.preview) + "</span>" + (m.unread ? '<span class="sr-only">, unread</span>' : "") + "</span></button></li>";
      }).join("") + "</ul>" : '<div class="empty"><span class="empty-art">' + ic(q ? "search-x" : "inbox") + '</span><p class="font-semibold">' + (q ? "No messages found" : "All clear") + '</p><p class="text-[0.875rem] text-muted">' + (q ? "Try a different search." : "Nothing in this folder right now.") + "</p></div>";
    }
    function renderPane() {
      var m = D.emails.filter(function (x) { return x.id === sel; })[0];
      if (!m) { pane.innerHTML = '<div class="empty m-auto"><span class="empty-art">' + ic("mail-open") + '</span><p class="font-semibold">Select a message</p><p class="text-[0.875rem] text-muted">Conversations are linked to contacts and deals automatically.</p></div>'; return; }
      var c = by.contact[m.contact], co = by.company[c.company];
      pane.innerHTML = '<div class="flex items-center gap-1 border-b border-rule px-3 py-2"><button type="button" class="icon-btn lg:hidden" data-back aria-label="Back to messages">' + ic("arrow-left") + '</button>' +
        '<button type="button" class="icon-btn" data-act="archive" aria-label="Archive">' + ic("archive") + '</button><button type="button" class="icon-btn" data-act="unread" aria-label="Mark as unread">' + ic("mail") + '</button><button type="button" class="icon-btn" data-act="star" aria-pressed="' + m.starred + '" aria-label="Star">' + ic("star", "size-[18px]" + (m.starred ? " fill-current text-warn" : "")) + '</button><button type="button" class="icon-btn" data-act="delete" aria-label="Delete">' + ic("trash-2") + '</button><button type="button" class="btn-primary btn-sm ms-auto" data-act="reply">' + ic("reply") + "Reply</button></div>" +
        '<div class="min-h-0 flex-1 overflow-y-auto p-5 scrollbar-thin sm:p-8"><h2 class="font-serif text-[1.75rem] leading-tight">' + esc(m.subject) + "</h2>" + (m.label ? '<p class="mt-2">' + FW.badge(m.label, m.label === "Renewal" ? "pos" : m.label === "Proposal" ? "warn" : "info") + "</p>" : "") +
        '<div class="mt-5 flex items-center gap-3 border-b border-rule pb-5">' + FW.avatar(c.name, c.color, "size-10") + '<div class="min-w-0 flex-1"><p class="text-[0.875rem]"><a class="row-link" href="contact.html?id=' + c.id + '">' + esc(c.name) + '</a> <span class="block break-all text-[0.8125rem] text-muted">' + esc(c.email) + '</span></p><p class="text-[0.8125rem] text-muted">' + esc(c.title) + " · " + companyLink(co) + ' · <time class="font-mono text-[0.75rem]" datetime="' + m.date + '">' + f.date(m.date) + ", " + f.time(m.date) + "</time></p></div></div>" +
        '<div class="max-w-2xl space-y-4 py-6 text-[0.9375rem] leading-relaxed">' + m.body.map(function (p) { return "<p>" + esc(p).replace(/\n/g, "<br>") + "</p>"; }).join("") + "</div>" +
        '<div class="max-w-2xl rounded-xl border border-rule bg-sunk/50 p-4"><p class="kicker mb-2">CRM context</p><p class="text-[0.875rem]">' + esc(c.name) + " is " + ({ Lead: "a <strong>lead</strong>", Qualified: "a <strong>qualified lead</strong>", Customer: "a <strong>customer</strong>", Churned: "a <strong>churned customer</strong>" }[c.status] || "a <strong>" + esc(c.status.toLowerCase()) + "</strong>") + " owned by " + esc(userName(c.owner)) + ". " + (D.deals.filter(function (d) { return d.company === co.id && d.stage !== "won" && d.stage !== "lost"; }).length) + ' open deals with <a class="font-semibold underline underline-offset-2" href="company.html?id=' + co.id + '">' + esc(co.name) + "</a>.</p></div></div>";
    }
    function showPane(on) {
      if (lg.matches) { pane.classList.add("lg:flex"); return; }
      pane.classList.toggle("hidden", !on); pane.classList.toggle("flex", on); listPane.classList.toggle("hidden", on);
    }
    function open(id, focus) {
      sel = id; var m = D.emails.filter(function (x) { return x.id === id; })[0]; if (m.unread) { m.unread = false; renderFolders(); }
      renderList(); renderPane(); showPane(true);
      if (focus || !lg.matches) pane.focus();
    }
    listEl.addEventListener("click", function (e) { var b = e.target.closest("[data-mail]"); if (b) open(b.dataset.mail); });
    $("[data-folders]").addEventListener("click", function (e) { var b = e.target.closest("[data-folder]"); if (!b) return; folder = b.dataset.folder; sel = null; renderFolders(); renderList(); renderPane(); });
    $("[data-folder-select]").addEventListener("change", function (e) { folder = e.target.value; sel = null; renderFolders(); renderList(); });
    $("[data-search]").addEventListener("input", function (e) { q = e.target.value.trim().toLowerCase(); renderList(); });
    pane.addEventListener("click", function (e) {
      var b = e.target.closest("[data-act],[data-back]"); if (!b) return;
      var m = D.emails.filter(function (x) { return x.id === sel; })[0];
      if (b.hasAttribute("data-back")) { showPane(false); var r = $('[data-mail="' + sel + '"]'); if (r) r.focus(); return; }
      var act = b.dataset.act;
      if (act === "reply") { $("#cm-to").value = by.contact[m.contact].email; $("#cm-subj").value = "Re: " + m.subject.replace(/^Re: /, ""); FW.open("compose"); $("#cm-body").focus(); return; }
      if (act === "star") { m.starred = !m.starred; renderList(); renderPane(); renderFolders(); FW.toast(m.starred ? "Starred" : "Star removed", "star"); return; }
      if (act === "unread") { m.unread = true; sel = null; renderFolders(); renderList(); renderPane(); showPane(false); FW.toast("Marked as unread", "mail"); return; }
      if (act === "archive" || act === "delete") { if (act === "archive") m.folder = "archive"; else D.emails = D.emails.filter(function (x) { return x !== m; }); sel = null; renderFolders(); renderList(); renderPane(); showPane(false); FW.toast(act === "archive" ? "Conversation archived" : "Conversation deleted", act === "archive" ? "archive" : "trash-2"); }
    });
    $("[data-email-list]").innerHTML = D.contacts.slice(0, 60).map(function (c) { return '<option value="' + esc(c.email) + '">' + esc(c.name) + "</option>"; }).join("");
    var form = $("[data-compose-form]");
    form.addEventListener("submit", function (e) {
      e.preventDefault(); if (!FW.validate(form)) return;
      var to = $("#cm-to").value.trim(), c = D.contacts.filter(function (x) { return x.email === to; })[0] || D.contacts[0];
      D.emails.push({ id: "m" + Date.now(), contact: c.id, subject: $("#cm-subj").value.trim(), preview: $("#cm-body").value.trim().slice(0, 120), body: [$("#cm-body").value.trim()], folder: "sent", date: new Date().toISOString(), unread: false, starred: false, label: "" });
      form.reset(); FW.close("compose"); renderList(); FW.toast("Message sent to " + to, "send-horizontal");
    });
    renderFolders(); renderList();
    var first = D.emails.filter(function (m) { return m.folder === "inbox"; }).sort(function (a, b) { return new Date(b.date) - new Date(a.date); })[0];
    if (lg.matches && first) { sel = first.id; first.unread = false; renderFolders(); renderList(); }
    renderPane();
    var to = FW.param("to"); if (to) { $("#cm-to").value = to; FW.open("compose"); $("#cm-subj").focus(); }
  };

  /* ======================= REPORTS ======================= */
  P.reports = function () {
    var period = 12;
    function render() {
      var m = D.monthly.slice(-period), labels = m.map(function (x) { return f.month(x.month); });
      var rev = sum(m, "revenue"), deals = sum(m, "deals");
      $("[data-r-kpis]").innerHTML =
        kpi({ label: "Revenue", value: f.k(rev), delta: period === 12 ? 24.8 : 14.2, icon: "banknote" }) +
        kpi({ label: "Deals won", value: String(deals), delta: period === 12 ? 11.0 : 6.3, icon: "trophy" }) +
        kpi({ label: "Avg. deal size", value: f.k(rev / deals), delta: period === 12 ? 9.1 : 4.6, icon: "scale" }) +
        kpi({ label: "Win rate", value: (period === 12 ? 31 : 33) + "%", delta: period === 12 ? 3.4 : 1.9, icon: "target" });
      FWCharts.bars($('[data-chart="stacked"]'), { labels: labels, stacked: true, caption: "Revenue by month: new business and expansion versus target", format: f.money, axisFormat: f.k, height: 290,
        series: [{ name: "New business", values: m.map(function (x) { return x.newBiz; }), color: "var(--fw-c1)" }, { name: "Expansion", values: m.map(function (x) { return x.expansion; }), color: "var(--fw-c2)" }],
        line: { name: "Target", values: m.map(function (x) { return x.target; }), color: "var(--fw-fg)" } });
      var wr = [24, 26, 25, 28, 27, 29, 31, 30, 32, 31, 33, 34].slice(-period);
      FWCharts.line($('[data-chart="winrate"]'), { labels: labels, caption: "Win rate by month", series: [{ name: "Win rate", values: wr, area: true, color: "var(--fw-c5)" }], format: function (v) { return Math.round(v) + "%"; }, height: 220 });
      var k = period / 12, steps = [["Leads", 1240], ["Qualified", 612], ["Proposal", 318], ["Negotiation", 142], ["Won", 61]];
      $("[data-funnel]").innerHTML = steps.map(function (s, i) {
        var n = Math.round(s[1] * k), pct = Math.round((s[1] / steps[0][1]) * 100), conv = i ? Math.round((s[1] / steps[i - 1][1]) * 100) : 100;
        return '<li><div class="mb-1 flex items-baseline justify-between text-[0.875rem]"><span class="font-semibold">' + s[0] + '</span><span class="font-mono">' + f.num(n) + '</span></div><div class="h-7 rounded-md bg-sunk"><div class="flex h-full items-center rounded-md bg-c' + (i + 1) + ' px-2 font-mono text-[0.6875rem] font-semibold ' + (i === 0 ? "text-on-brand" : "text-[#15201c]") + '" style="width:' + Math.max(pct, 9) + '%">' + pct + "%</div></div>" + (i ? '<p class="mt-1 text-[0.75rem] text-muted">' + conv + "% from " + steps[i - 1][0].toLowerCase() + "</p>" : "") + "</li>";
      }).join("");
    }
    render();
    seg($(".seg[aria-label='Period']"), function (b) { period = +b.dataset.period; render(); FW.announce("Showing " + b.textContent); });
    FWCharts.donut($('[data-chart="donut"]'), { items: D.sources, center: "1,240", sub: "leads", format: function (v) { return v + "%"; }, caption: "Share of leads by source" });
    $("[data-sources]").innerHTML = D.sources.map(function (s, i) { return '<li class="flex items-center gap-2"><span class="sw bg-c' + (i + 1) + '"></span>' + s.name + '<span class="ms-auto font-mono text-muted">' + s.value + "%</span></li>"; }).join("");
    $("[data-cycle]").innerHTML = [["Under $10k", 18], ["$10k – $50k", 34], ["$50k – $100k", 52], ["Over $100k", 71]].map(function (r, i) {
      return '<li><div class="mb-1.5 flex justify-between text-[0.875rem]"><span>' + r[0] + '</span><span class="font-mono">' + r[1] + ' days</span></div><div class="h-2.5 rounded-full bg-sunk"><div class="h-full rounded-full bg-c' + (i + 1) + '" style="width:' + Math.round(r[1] / 80 * 100) + '%"></div></div></li>';
    }).join("");
    var reps = D.team.filter(function (u) { return u.quota; }).map(function (u) {
      var mine = D.deals.filter(function (d) { return d.owner === u.id; }), won = mine.filter(function (d) { return d.stage === "won"; }), lost = mine.filter(function (d) { return d.stage === "lost"; });
      var w = sum(won, "value");
      return { u: u, won: w, n: won.length, rate: won.length + lost.length ? Math.round(won.length / (won.length + lost.length) * 100) : 0, avg: won.length ? w / won.length : 0, pct: Math.round(w / (u.quota / 4) * 100) };
    }).sort(function (a, b) { return b.pct - a.pct; });
    $("[data-reps]").innerHTML = reps.map(function (r) {
      return '<tr><td><span class="flex items-center gap-3">' + FW.userAvatar(r.u.id) + '<span><span class="block font-semibold">' + esc(r.u.name) + '</span><span class="text-[0.8125rem] text-muted">' + esc(r.u.role) + '</span></span></span></td><td class="text-end font-mono">' + f.money(r.won) + '</td><td class="text-end font-mono">' + r.n + '</td><td class="text-end font-mono">' + r.rate + '%</td><td class="text-end font-mono">' + f.money(r.avg) + '</td><td><span class="flex items-center gap-2"><span class="progress flex-1"><span class="' + (r.pct >= 100 ? "bg-pos!" : "") + '" style="--w:' + Math.min(100, r.pct) + '%"></span></span><span class="w-12 text-end font-mono text-[0.75rem]">' + r.pct + "%</span></span></td></tr>";
    }).join("");
    $("[data-export]").addEventListener("click", function () {
      csvDownload("fernwick-revenue.csv", [["Month", "Revenue", "New business", "Expansion", "Target", "Deals won"]].concat(D.monthly.slice(-period).map(function (x) { return [f.date(x.month, { month: "short", year: "numeric" }), x.revenue, x.newBiz, x.expansion, x.target, x.deals]; })));
    });
    $("[data-print]").addEventListener("click", function () { window.print(); });
  };

  /* ======================= INVOICES ======================= */
  function invTotals(i) { var sub = sum(i.lines, function (l) { return l.qty * l.price; }), tax = Math.round(sub * i.taxRate * 100) / 100; return { sub: sub, tax: tax, total: sub + tax }; }
  P.invoices = function () {
    var all = D.invoices;
    var by4 = function (s) { return all.filter(function (i) { return i.status === s; }); };
    var tot = function (l) { return sum(l, function (i) { return invTotals(i).total; }); };
    $("[data-inv-kpis]").innerHTML =
      kpi({ label: "Outstanding", value: f.k(tot(by4("Pending").concat(by4("Overdue")))), note: by4("Pending").length + by4("Overdue").length + " invoices open", icon: "hourglass" }) +
      kpi({ label: "Overdue", value: f.k(tot(by4("Overdue"))), note: by4("Overdue").length + " need a reminder", icon: "triangle-alert" }) +
      kpi({ label: "Paid", value: f.k(tot(by4("Paid"))), delta: 12.6, icon: "circle-check" }) +
      kpi({ label: "Drafts", value: String(by4("Draft").length), note: "ready to send", icon: "file-pen" });
    var table = FW.table({
      root: $("[data-table]"), rows: all, label: "Invoices", pageSize: 10, sort: "issued", dir: -1,
      rowHref: function (id) { return "invoice.html?id=" + id; },
      emptyIcon: "receipt-text", emptyTitle: "No invoices here",
      search: function (r, q) { return (r.id + " " + by.company[r.company].name).toLowerCase().indexOf(q) > -1; },
      columns: [
        { key: "id", label: "Invoice", sort: true, render: function (r) { return '<a class="row-link font-mono text-[0.8125rem]" href="invoice.html?id=' + r.id + '">' + r.id + "</a>"; } },
        { key: "company", label: "Customer", sort: function (r) { return by.company[r.company].name; }, render: function (r) { var c = by.company[r.company]; return '<span class="flex items-center gap-2.5">' + FW.logo(c, "size-7 rounded-md text-sm") + companyLink(c) + "</span>"; } },
        { key: "issued", label: "Issued", sort: true, render: function (r) { return f.date(r.issued); } },
        { key: "due", label: "Due", sort: true, render: function (r) { return '<span class="' + (r.status === "Overdue" ? "font-semibold text-neg" : "") + '">' + f.date(r.due) + "</span>"; } },
        { key: "total", label: "Amount", sort: function (r) { return invTotals(r).total; }, cls: "text-end", render: function (r) { return '<span class="font-mono">' + f.money2(invTotals(r).total) + "</span>"; } },
        { key: "status", label: "Status", sort: true, render: function (r) { return FW.badge(r.status); } },
        { key: "act", label: "Actions", srOnly: true, cls: "text-end", render: function (r) { return '<a class="icon-btn-sm" href="invoice.html?id=' + r.id + '" aria-label="View ' + r.id + '">' + ic("eye") + "</a>"; } }
      ]
    });
    seg($("[data-status-seg]"), function (b) { table.setFilter("status", b.dataset.status); });
    $("[data-search]").addEventListener("input", function (e) { table.setQuery(e.target.value); });
    openIfNew("invoice-modal");
  };

  P.invoice = function () {
    var inv = by.invoice[FW.param("id")] || D.invoices[0], co = by.company[inv.company], c = by.contact[inv.contact], t = invTotals(inv);
    document.title = "Invoice " + inv.id + " · Fernwick CRM";
    $("[data-crumb]").textContent = inv.id; $("[data-inv-h1]").textContent = "Invoice " + inv.id;
    function render() {
      $("[data-invoice]").innerHTML =
        '<header class="flex flex-wrap items-start justify-between gap-6 border-b border-rule pb-8"><div class="flex items-center gap-3"><svg class="size-11" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#11302a"/><path d="M16 26V11.5M16 15.5c-3.2-.2-5.6-2.1-6.6-5.3 3.3-.3 5.8 1.6 6.6 5.3Zm0 4.2c3.2-.2 5.6-2.1 6.6-5.3-3.3-.3-5.8 1.6-6.6 5.3Zm0-8.2c1.8-1.6 2.6-3.6 2.2-6-2.2 1.1-3 3.4-2.2 6Z" fill="none" stroke="#c6ef62" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg><div><p class="font-serif text-2xl leading-none">Fernwick Demo Co.</p><p class="mt-1 text-[0.8125rem] text-muted">12 Fern Street, Suite 4 · Portland, OR 97201</p></div></div>' +
        '<div class="text-end"><p class="font-serif text-4xl leading-none">Invoice</p><p class="mt-2 font-mono text-[0.875rem]">' + inv.id + '</p><p class="mt-2">' + FW.badge(inv.status) + "</p></div></header>" +
        '<div class="grid gap-6 border-b border-rule py-8 sm:grid-cols-3"><div class="min-w-0"><p class="kicker mb-2">Billed to</p><p class="font-semibold">' + esc(co.name) + '</p><p class="text-[0.875rem] text-muted">Attn: ' + esc(c.name) + "<br>" + esc(co.city + ", " + co.country) + "<br>" + '<span class="break-all">' + esc(c.email) + '</span></p></div><div><p class="kicker mb-2">Issued</p><p>' + f.date(inv.issued) + '</p><p class="kicker mb-2 mt-4">Due</p><p class="' + (inv.status === "Overdue" ? "font-semibold text-neg" : "") + '">' + f.date(inv.due) + '</p></div><div class="sm:text-end"><p class="kicker mb-2 sm:justify-end">Amount due</p><p class="font-serif text-4xl">' + (inv.status === "Paid" ? f.money2(0) : f.money2(t.total)) + '</p><p class="text-[0.8125rem] text-muted">USD · Net 30</p></div></div>' +
        '<div class="table-wrap py-6"><table class="table"><caption class="sr-only">Invoice line items</caption><thead><tr><th scope="col" class="ps-0">Description</th><th scope="col" class="text-end">Qty</th><th scope="col" class="text-end">Unit price</th><th scope="col" class="pe-0 text-end">Amount</th></tr></thead><tbody>' +
        inv.lines.map(function (l) { return '<tr><td class="ps-0"><span class="font-semibold">' + esc(l.item) + '</span><span class="block text-[0.8125rem] text-muted">' + esc(l.detail) + '</span></td><td class="text-end font-mono">' + l.qty + '</td><td class="text-end font-mono">' + f.money2(l.price) + '</td><td class="pe-0 text-end font-mono">' + f.money2(l.qty * l.price) + "</td></tr>"; }).join("") + "</tbody></table></div>" +
        '<div class="flex justify-end"><dl class="w-full max-w-xs space-y-2 text-[0.875rem]"><div class="flex justify-between"><dt class="text-muted">Subtotal</dt><dd class="font-mono">' + f.money2(t.sub) + '</dd></div><div class="flex justify-between"><dt class="text-muted">Tax (8%)</dt><dd class="font-mono">' + f.money2(t.tax) + '</dd></div><div class="flex justify-between border-t border-rule pt-2 text-base font-semibold"><dt>Total</dt><dd class="font-mono">' + f.money2(t.total) + "</dd></div>" + (inv.status === "Paid" ? '<div class="flex justify-between text-pos"><dt>Paid</dt><dd class="font-mono">−' + f.money2(t.total) + "</dd></div>" : "") + "</dl></div>" +
        '<footer class="mt-10 grid gap-6 border-t border-rule pt-6 text-[0.8125rem] text-muted sm:grid-cols-2"><div><p class="kicker mb-2">Payment details</p><p>Bank transfer to Fernwick Demo Co.<br>Account: DEMO-0000-0000 (sample only)<br>Reference: ' + inv.id + '</p></div><div><p class="kicker mb-2">Notes</p><p>Thank you for your business. Questions about this invoice? Write to billing@fernwick.example.</p></div></footer>';
    }
    render();
    $("[data-print]").addEventListener("click", function () { window.print(); });
    $("[data-send]").addEventListener("click", function () { FW.toast("Invoice sent to " + c.email + " (demo)", "send-horizontal"); });
    $("[data-paid]").addEventListener("click", function () { inv.status = "Paid"; render(); FW.toast("Invoice marked as paid"); });
  };

  /* ======================= TEAM ======================= */
  P.team = function () {
    function render() {
      $("[data-member-count]").textContent = D.team.length;
      $("[data-members]").innerHTML = D.team.map(function (u, i) {
        var won = sum(D.deals.filter(function (d) { return d.owner === u.id && d.stage === "won"; }), "value");
        return '<li class="card card-pad relative flex flex-col"><div class="flex items-start justify-between">' + FW.avatar(u.name, i % 8, "avatar-lg") +
          '<div class="relative" data-dropdown><button type="button" class="icon-btn-sm" aria-expanded="false" aria-controls="m-' + u.id + '" data-dropdown-toggle aria-label="Actions for ' + esc(u.name) + '">' + ic("ellipsis") + '</button><div id="m-' + u.id + '" class="pop" hidden><button type="button" class="menu-item" data-role="' + u.id + '">' + ic("shield") + 'Make admin</button><button type="button" class="menu-item" data-fake="Message sent (demo)">' + ic("message-square") + 'Send message</button><div class="menu-sep"></div><button type="button" class="menu-item text-neg" data-remove="' + u.id + '"' + (u.access === "Owner" ? " disabled" : "") + ">" + ic("user-minus") + "Remove from workspace</button></div></div></div>" +
          '<h2 class="mt-4 font-semibold">' + esc(u.name) + '</h2><p class="text-[0.875rem] text-muted">' + esc(u.role) + '</p><p class="mt-1 truncate font-mono text-[0.75rem] text-muted">' + esc(u.email) + "</p>" +
          '<div class="mt-4 flex flex-wrap gap-1.5">' + FW.badge(u.access, u.access === "Owner" ? "brand" : u.access === "Admin" ? "info" : "muted") + FW.badge(u.status) + '<span class="tag">' + esc(u.team) + "</span></div>" +
          '<dl class="mt-auto grid grid-cols-2 gap-2 border-t border-rule pt-4 text-[0.8125rem]"><div><dt class="text-muted">Won (QTD)</dt><dd class="font-mono">' + (u.quota ? f.k(won) : "—") + '</dd></div><div><dt class="text-muted">Quota</dt><dd class="font-mono">' + (u.quota ? f.k(u.quota) : "—") + "</dd></div></dl></li>";
      }).join("");
    }
    render();
    $("[data-members]").addEventListener("click", function (e) {
      var r = e.target.closest("[data-role]"), x = e.target.closest("[data-remove]");
      if (r) { by.user[r.dataset.role].access = "Admin"; render(); FW.toast(userName(r.dataset.role) + " is now an admin", "shield"); }
      if (x && !x.disabled) { var n = userName(x.dataset.remove); D.team = D.team.filter(function (u) { return u.id !== x.dataset.remove; }); render(); FW.toast(n + " removed from the workspace", "user-minus"); }
    });
    var perms = [["View contacts, companies and deals", 1, 1, 1, 1], ["Create and edit records", 1, 1, 1, 0], ["Delete records", 1, 1, 0, 0], ["Export data", 1, 1, 0, 0], ["Manage pipelines and fields", 1, 1, 0, 0], ["Invite and remove people", 1, 1, 0, 0], ["Billing and plan", 1, 0, 0, 0]];
    $("[data-perms]").innerHTML = perms.map(function (p) { return "<tr><th scope=\"row\" class=\"border-b border-rule px-4 py-3 text-start text-[0.875rem] font-normal\">" + p[0] + "</th>" + p.slice(1).map(function (v) { return '<td class="text-center">' + (v ? '<span class="inline-grid size-6 place-items-center rounded-full bg-pos/12 text-pos">' + ic("check", "size-3.5") + '<span class="sr-only">Allowed</span></span>' : '<span class="text-muted">' + ic("minus", "inline size-4") + '<span class="sr-only">Not allowed</span></span>') + "</td>"; }).join("") + "</tr>"; }).join("");
    var form = $("[data-invite-form]");
    form.addEventListener("submit", function (e) {
      e.preventDefault(); if (!FW.validate(form)) return;
      var u = { id: "u" + Date.now(), name: $("#iv-name").value.trim(), email: $("#iv-email").value.trim(), role: "New teammate", access: $("#iv-role").value, status: "Invited", quota: 0, team: "Mid-market" };
      D.team.push(u); by.user[u.id] = u; render(); form.reset(); FW.close("invite-modal"); FW.toast("Invite sent to " + u.email, "mail");
    });
  };

  /* ======================= SETTINGS ======================= */
  P.settings = function () {
    var links = $$("[data-set]");
    function show(id, focus) {
      if (!document.getElementById(id) || !document.getElementById(id).hasAttribute("data-panel")) id = "profile";
      $$("[data-panel]").forEach(function (p) { p.hidden = p.id !== id; });
      links.forEach(function (a) { if (a.dataset.set === id) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
      if (focus) document.getElementById(id).focus();
    }
    links.forEach(function (a) { a.addEventListener("click", function (e) { e.preventDefault(); history.replaceState(null, "", "#" + a.dataset.set); show(a.dataset.set, true); }); });
    window.addEventListener("hashchange", function () { show(location.hash.slice(1)); });
    show(location.hash.slice(1) || "profile");
    $("[data-ws-stages]").innerHTML = D.stages.map(function (s, i) { return '<li class="flex items-center gap-2 rounded-lg border border-rule bg-raised px-3 py-1.5 text-[0.8125rem]"><span class="font-mono text-muted">' + (i + 1) + "</span>" + s.name + '<span class="font-mono text-muted">' + s.prob + "%</span></li>"; }).join("");
    var ev = [["A deal is assigned to me", 1, 1, 1], ["A deal I own changes stage", 1, 1, 0], ["Someone mentions me", 1, 1, 1], ["A task is due", 0, 1, 1], ["An invoice becomes overdue", 1, 1, 0], ["Weekly pipeline summary", 1, 0, 0]];
    $("[data-notif-matrix]").innerHTML = ev.map(function (r, i) { return '<tr><th scope="row" class="border-b border-rule px-4 py-3 text-start text-[0.875rem] font-normal">' + r[0] + "</th>" + ["Email", "In app", "Mobile push"].map(function (ch, j) { return '<td class="text-center"><input type="checkbox" class="check" aria-label="' + ch + ": " + r[0] + '"' + (r[j + 1] ? " checked" : "") + "></td>"; }).join("") + "</tr>"; }).join("");
    $("[data-bill-history]").innerHTML = [0, 1, 2, 3, 4].map(function (k) { var d = new Date(D.today); d.setMonth(d.getMonth() - k, 1); return "<tr><td>" + f.date(d.toISOString()) + "</td><td>Growth plan · 8 seats</td><td class=\"text-end font-mono\">$312.00</td><td>" + FW.badge("Paid") + '</td><td class="text-end"><button type="button" class="btn-ghost btn-sm" data-fake="Receipts are disabled in the demo">' + ic("download") + 'Receipt<span class="sr-only"> for ' + f.date(d.toISOString()) + "</span></button></td></tr>"; }).join("");
    var ints = [["Calendar sync", "Two-way sync with any CalDAV calendar.", "calendar-sync", 1], ["Email (IMAP/SMTP)", "Log sent and received mail on contacts.", "mail", 1], ["Team chat", "Post won deals and mentions to a channel.", "message-square", 0], ["E-signature", "Send order forms for signature from a deal.", "signature", 0], ["Accounting export", "Push paid invoices to your ledger as CSV.", "file-spreadsheet", 1], ["Webhooks", "Send record changes to your own endpoint.", "webhook", 0], ["Telephony", "Click-to-call and automatic call logging.", "phone", 0], ["Forms", "Turn website form submissions into leads.", "clipboard-list", 1]];
    $("[data-integrations]").innerHTML = ints.map(function (x, i) { return '<li class="flex items-start gap-4 bg-surface p-5"><span class="grid size-10 shrink-0 place-items-center rounded-xl bg-sunk text-fg">' + ic(x[2], "size-5") + '</span><div class="min-w-0 flex-1"><label for="int-' + i + '" class="font-semibold">' + x[0] + '</label><p class="text-[0.8125rem] text-muted">' + x[1] + '</p></div><input id="int-' + i + '" type="checkbox" role="switch" class="switch" data-int="' + esc(x[0]) + '"' + (x[3] ? " checked" : "") + "></li>"; }).join("");
    $("[data-integrations]").addEventListener("change", function (e) { var s = e.target.closest("[data-int]"); if (s) FW.toast(s.dataset.int + (s.checked ? " connected" : " disconnected"), "blocks"); });
    $$("[data-copy]").forEach(function (b) { b.addEventListener("click", function () { var v = $(b.dataset.copy).value; if (navigator.clipboard) navigator.clipboard.writeText(v).catch(function () {}); FW.toast("API key copied", "copy"); }); });
    $$("[data-plan]").forEach(function (b) { b.addEventListener("click", function () { FW.close("plans-modal"); FW.toast("Plan change to " + b.dataset.plan + " requested (demo)", "credit-card"); }); });
    var rn = new Date(D.today); rn.setMonth(rn.getMonth() + 3, 1); $("[data-renew]").textContent = f.date(rn.toISOString());
    $("[data-reset]").addEventListener("click", function () { try { localStorage.removeItem("fw-deal-stages"); localStorage.removeItem("fw-tasks-done"); } catch (e) { /* ignore */ } FW.toast("Demo data reset. Reloading…", "rotate-ccw"); setTimeout(function () { location.reload(); }, 900); });
  };

  /* ======================= AUTH ======================= */
  function authCommon() {
    $$("[data-reveal]").forEach(function (b) {
      b.addEventListener("click", function () {
        var inp = document.getElementById(b.dataset.reveal), show = inp.type === "password";
        inp.type = show ? "text" : "password"; b.setAttribute("aria-pressed", String(show)); b.setAttribute("aria-label", show ? "Hide password" : "Show password");
        b.innerHTML = ic(show ? "eye-off" : "eye", "size-[18px]");
      });
    });
    $$("[data-auth-form]").forEach(function (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault(); if (!FW.validate(form)) return;
        var btn = form.querySelector("[type=submit]"); btn.disabled = true; btn.textContent = "One moment…";
        FW.toast(form.dataset.authForm && document.body.dataset.page === "signup" ? "Workspace created. Taking you in…" : "Signed in. Loading your dashboard…");
        setTimeout(function () { location.href = form.dataset.authForm; }, 900);
      });
    });
  }
  P.login = authCommon;
  P.signup = function () {
    authCommon();
    var p = $("#s-pass"), bars = $$("[data-strength] span"), label = $("[data-strength-label]");
    p.addEventListener("input", function () {
      var v = p.value, s = (v.length >= 8) + (/[A-Z]/.test(v) && /[a-z]/.test(v)) + /\d/.test(v) + /[^A-Za-z0-9]/.test(v);
      var tone = ["bg-neg", "bg-neg", "bg-warn", "bg-info", "bg-pos"][s];
      bars.forEach(function (b, i) { b.className = "h-1 rounded-full " + (i < s ? tone : "bg-sunk"); });
      label.textContent = !v ? "At least 8 characters." : ["Too short", "Weak", "Fair", "Good", "Strong"][s] + " password";
    });
  };
  P.forgot = function () {
    var form = $("[data-forgot-form]");
    form.addEventListener("submit", function (e) {
      e.preventDefault(); if (!FW.validate(form)) return;
      $("[data-sent-to]").textContent = $("#f-email").value.trim();
      $('[data-step="request"]').hidden = true; var s = $('[data-step="sent"]'); s.hidden = false; s.focus();
    });
    $("[data-resend]").addEventListener("click", function () { FW.toast("Reset email sent again", "mail"); });
  };
})();
