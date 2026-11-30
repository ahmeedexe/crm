/*
 * Fernwick app shell: helpers, theme, sidebar, dropdowns, dialogs, toasts,
 * command palette, keyboard shortcuts, tabs and a reusable data table.
 * Page-specific code lives in pages.js and is picked by <body data-page="…">.
 */
(function () {
  var D = window.FW_DATA || {};
  /* @icons layout-dashboard inbox calendar-days list-checks contact-round building-2 square-kanban receipt-text chart-column-big users-round settings user-plus circle-dollar-sign square-check-big moon user-round */
  var FW = (window.FW = { D: D, pages: {} });

  /* ---------- helpers ---------- */
  var $ = (FW.$ = function (sel, root) { return (root || document).querySelector(sel); });
  var $$ = (FW.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); });
  var esc = (FW.esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); });
  FW.ic = function ic(name, cls) {
    var body = (window.FW_ICONS || {})[name];
    if (body == null) { if (window.console) console.warn("Fernwick: icon \"" + name + "\" is not in icons.js. Add it to an @icons comment and rebuild."); body = ""; }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="' + (cls || "size-4") + '" aria-hidden="true" focusable="false">' + body + "</svg>";
  };
  var ic = FW.ic;
  FW.param = function (k) { return new URLSearchParams(location.search).get(k); };
  FW.store = {
    get: function (k, d) { try { var v = localStorage.getItem("fw-" + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem("fw-" + k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } }
  };

  var cur0 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
  var cur2 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2 });
  FW.fmt = {
    money: function (v) { return cur0.format(v); },
    money2: function (v) { return cur2.format(v); },
    k: function (v) { return Math.abs(v) >= 1e6 ? "$" + (v / 1e6).toFixed(v >= 1e7 ? 1 : 2).replace(/\.0+$/, "") + "M" : Math.abs(v) >= 1e3 ? "$" + Math.round(v / 1e3) + "k" : "$" + Math.round(v); },
    num: function (v) { return new Intl.NumberFormat("en-US").format(v); },
    pct: function (v) { return Math.round(v) + "%"; },
    date: function (iso, o) { return new Date(iso).toLocaleDateString("en-US", o || { month: "short", day: "numeric", year: "numeric" }); },
    short: function (iso) { return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" }); },
    time: function (iso) { return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }); },
    month: function (iso) { return new Date(iso).toLocaleDateString("en-US", { month: "short" }); },
    rel: function (iso) {
      var diff = Math.round((new Date(iso).setHours(0, 0, 0, 0) - new Date(D.today).getTime()) / 864e5);
      if (diff === 0) return "Today"; if (diff === -1) return "Yesterday"; if (diff === 1) return "Tomorrow";
      if (diff < 0 && diff > -7) return -diff + " days ago"; if (diff > 0 && diff < 7) return "In " + diff + " days";
      return FW.fmt.short(iso);
    },
    ago: function (iso) {
      var m = Math.round((Date.now() - new Date(iso).getTime()) / 6e4);
      if (m < 1) return "just now"; if (m < 60) return m + " min ago"; if (m < 1440) return Math.round(m / 60) + " h ago";
      return FW.fmt.rel(iso);
    }
  };
  FW.dayDiff = function (iso) { return Math.round((new Date(iso).setHours(0, 0, 0, 0) - new Date(D.today).getTime()) / 864e5); };

  /* lookups */
  function index(list) { var m = {}; (list || []).forEach(function (x) { m[x.id] = x; }); return m; }
  FW.by = { contact: index(D.contacts), company: index(D.companies), user: index(D.team), deal: index(D.deals), stage: index(D.stages), invoice: index(D.invoices) };
  FW.initials = function (name) { return name.split(/\s+/).map(function (p) { return p[0]; }).slice(0, 2).join(""); };
  FW.avatar = function (name, color, size) { return '<span class="avatar ' + (size || "") + " av-" + (color == null ? name.length % 8 : color) + '" aria-hidden="true">' + esc(FW.initials(name)) + "</span>"; };
  FW.userAvatar = function (id, size) { var u = FW.by.user[id]; return u ? FW.avatar(u.name, D.team.indexOf(u) % 8, size) : ""; };
  FW.logo = function (co, size) { return '<span class="logo-chip ' + (size || "") + " av-" + co.color + '" aria-hidden="true">' + esc(co.name[0]) + "</span>"; };
  var tones = { Customer: "pos", Qualified: "info", Lead: "warn", Churned: "muted", Prospect: "info", Partner: "brand", Paid: "pos", Pending: "info", Overdue: "neg", Draft: "muted", Active: "pos", Invited: "warn", High: "neg", Medium: "warn", Low: "muted", won: "pos", lost: "neg", lead: "muted", qualified: "info", proposal: "warn", negotiation: "brand" };
  FW.badge = function (label, tone) { return '<span class="badge" data-tone="' + (tone || tones[label] || "muted") + '">' + esc(label) + "</span>"; };
  FW.stageBadge = function (id) { return FW.badge(FW.by.stage[id].name, tones[id]); };

  /* demo persistence: deal stages and completed tasks survive reloads */
  var stageOv = FW.store.get("deal-stages", {});
  D.deals.forEach(function (d) { if (stageOv[d.id]) { d.stage = stageOv[d.id]; d.prob = FW.by.stage[d.stage].prob; } });
  var doneOv = FW.store.get("tasks-done", {});
  D.tasks.forEach(function (t) { if (t.id in doneOv) t.done = doneOv[t.id]; });
  FW.saveStage = function (deal, stage) { deal.stage = stage; deal.prob = FW.by.stage[stage].prob; stageOv[deal.id] = stage; FW.store.set("deal-stages", stageOv); };
  FW.saveTask = function (task, done) { task.done = done; doneOv[task.id] = done; FW.store.set("tasks-done", doneOv); updateCounts(); };

  /* ---------- toasts & announcer ---------- */
  FW.toast = function (msg, icon) {
    var box = $("[data-toasts]"); if (!box) return;
    var t = document.createElement("div"); t.className = "toast";
    t.innerHTML = ic(icon || "circle-check") + "<p>" + esc(msg) + "</p>";
    box.appendChild(t);
    setTimeout(function () { t.classList.add("is-leaving"); setTimeout(function () { t.remove(); }, 250); }, 3800);
  };
  FW.announce = function (msg) { var a = $("[data-announcer]"); if (a) { a.textContent = ""; setTimeout(function () { a.textContent = msg; }, 30); } };

  /* ---------- theme ---------- */
  function syncThemeLabels() {
    var dark = document.documentElement.classList.contains("dark");
    $$("[data-theme-toggle]").forEach(function (b) { b.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme"); });
  }
  FW.toggleTheme = function () {
    var dark = document.documentElement.classList.toggle("dark");
    try { localStorage.setItem("fw-theme", dark ? "dark" : "light"); } catch (e) { /* ignore */ }
    syncThemeLabels();
    $$(".chart").forEach(function (c) { if (c._redraw) c._redraw(); });
    document.dispatchEvent(new CustomEvent("fw:theme"));
  };
  $$("[data-theme-toggle]").forEach(function (b) { b.addEventListener("click", FW.toggleTheme); });
  syncThemeLabels();

  /* ---------- sidebar ---------- */
  var root = document.documentElement, sidebar = $("#sidebar"), backdrop = $(".sb-backdrop"), opener = $("[data-sidebar-open]");
  function openSidebar() {
    root.classList.add("sb-open"); backdrop.hidden = false; opener.setAttribute("aria-expanded", "true");
    var first = sidebar.querySelector("a,button"); if (first) first.focus();
  }
  function closeSidebar(restore) {
    if (!root.classList.contains("sb-open")) return;
    root.classList.remove("sb-open"); backdrop.hidden = true; opener.setAttribute("aria-expanded", "false");
    if (restore) opener.focus();
  }
  if (sidebar) {
    opener.addEventListener("click", openSidebar);
    $$("[data-sidebar-close]").forEach(function (b) { b.addEventListener("click", function () { closeSidebar(true); }); });
    var col = $("[data-sidebar-collapse]");
    function syncCollapse() {
      var c = root.classList.contains("sb-collapsed");
      col.setAttribute("aria-pressed", String(c));
      col.title = c ? "Expand sidebar" : "Collapse sidebar";
      col.querySelector(".sb-label").textContent = c ? "Expand sidebar" : "Collapse sidebar";
    }
    col.addEventListener("click", function () {
      root.classList.toggle("sb-collapsed");
      try { localStorage.setItem("fw-sidebar", root.classList.contains("sb-collapsed") ? "collapsed" : "open"); } catch (e) { /* ignore */ }
      syncCollapse();
      setTimeout(function () { $$(".chart").forEach(function (c) { if (c._redraw) c._redraw(); }); }, 320);
    });
    syncCollapse();
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeSidebar(true); });
  }
  function updateCounts() {
    var i = $('[data-count="inbox"]'), t = $('[data-count="tasks"]');
    if (i) i.firstChild.nodeValue = String(D.emails.filter(function (m) { return m.unread && m.folder === "inbox"; }).length);
    if (t) t.firstChild.nodeValue = String(D.tasks.filter(function (x) { return !x.done && FW.dayDiff(x.due) <= 0; }).length);
  }
  FW.updateCounts = updateCounts;
  updateCounts();

  /* ---------- dropdowns (disclosure pattern) ---------- */
  function closeDropdowns(except) {
    $$("[data-dropdown]").forEach(function (dd) {
      if (dd === except) return;
      var panel = dd.querySelector(".pop");
      if (panel && !panel.hidden) { panel.hidden = true; $$("[data-dropdown-toggle]", dd).forEach(function (b) { b.setAttribute("aria-expanded", "false"); }); }
    });
  }
  FW.closeDropdowns = closeDropdowns;
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-dropdown-toggle]");
    if (t) {
      var dd = t.closest("[data-dropdown]"), panel = dd.querySelector(".pop"), open = panel.hidden;
      closeDropdowns(dd);
      panel.hidden = !open;
      $$("[data-dropdown-toggle]", dd).forEach(function (b) { b.setAttribute("aria-expanded", String(open)); });
      if (open) { var f = panel.querySelector("a,button:not([disabled]),input"); if (f && e.detail === 0) f.focus(); }
      return;
    }
    if (!e.target.closest(".pop")) closeDropdowns();
  });
  document.addEventListener("keydown", function (e) {
    var pop = e.target.closest && e.target.closest("[data-dropdown]");
    if (e.key === "Escape" && pop) {
      var panel = pop.querySelector(".pop");
      if (panel && !panel.hidden) { closeDropdowns(); var tg = $$("[data-dropdown-toggle]", pop).filter(function (b) { return b.offsetParent; })[0]; if (tg) tg.focus(); }
    }
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && pop && e.target.closest(".pop")) {
      var items = $$(".menu-item", pop); var i = items.indexOf(e.target);
      if (i > -1) { e.preventDefault(); items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length].focus(); }
    }
  });
  document.addEventListener("focusin", function (e) { if (!e.target.closest("[data-dropdown]")) closeDropdowns(); });

  /* ---------- dialogs (native <dialog>: focus trap, Esc and inert background for free) ---------- */
  FW.open = function (id) { var d = typeof id === "string" ? document.getElementById(id) : id; if (d && !d.open) { closeDropdowns(); d.showModal(); } return d; };
  FW.close = function (id) { var d = typeof id === "string" ? document.getElementById(id) : id; if (d && d.open) d.close(); };
  document.addEventListener("click", function (e) {
    var o = e.target.closest("[data-open]"); if (o) { e.preventDefault(); FW.open(o.getAttribute("data-open")); return; }
    var c = e.target.closest("[data-close]"); if (c) { var dl = c.closest("dialog"); if (dl) dl.close(); return; }
    if (e.target.tagName === "DIALOG" && e.target.open) {
      var r = e.target.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) e.target.close();
    }
  });

  /* ---------- forms: lightweight validation for the demo ---------- */
  FW.validate = function (form) {
    var ok = true, firstBad = null;
    $$("input,select,textarea", form).forEach(function (f) {
      if (!f.willValidate || f.type === "hidden") return;
      var errEl = form.querySelector('[data-error-for="' + f.id + '"]');
      var bad = !f.checkValidity();
      f.setAttribute("aria-invalid", String(bad));
      if (errEl) {
        errEl.hidden = !bad;
        if (bad) errEl.textContent = f.validity.valueMissing ? (f.dataset.required || "This field is required.") : f.validity.typeMismatch ? "Enter a valid " + (f.type === "email" ? "email address" : "value") + "." : f.validity.tooShort ? "Use at least " + f.minLength + " characters." : f.validationMessage;
        if (errEl.id) { var db = (f.getAttribute("aria-describedby") || "").split(" ").filter(Boolean); if (db.indexOf(errEl.id) < 0) { db.push(errEl.id); f.setAttribute("aria-describedby", db.join(" ")); } }
      }
      if (bad) { ok = false; if (!firstBad) firstBad = f; }
    });
    if (firstBad) firstBad.focus();
    return ok;
  };
  $$("form[data-demo-form]").forEach(function (f) {
    f.noValidate = true;
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!FW.validate(f)) return;
      FW.toast(f.dataset.demoForm || "Saved");
      var dl = f.closest("dialog"); if (dl) dl.close();
    });
  });

  /* ---------- notifications ---------- */
  var nList = $("[data-notif-list]");
  function renderNotifs() {
    if (!nList) return;
    nList.innerHTML = D.notifications.map(function (n) {
      return '<li><a href="' + n.href + '" class="flex gap-3 border-b border-rule px-4 py-3 last:border-0 hover:bg-sunk">' +
        '<span class="grid size-8 shrink-0 place-items-center rounded-full bg-sunk text-muted">' + ic(n.icon) + "</span>" +
        '<span class="min-w-0 flex-1"><span class="block text-[0.8125rem] ' + (n.unread ? "font-semibold" : "text-muted") + '">' + esc(n.text) + "</span>" +
        '<span class="mt-0.5 block text-[0.75rem] text-muted">' + esc(n.time) + (n.unread ? '<span class="sr-only">, unread</span>' : "") + "</span></span>" +
        (n.unread ? '<span class="mt-1.5 size-2 shrink-0 rounded-full bg-info" aria-hidden="true"></span>' : "") + "</a></li>";
    }).join("");
    var unread = D.notifications.filter(function (n) { return n.unread; }).length;
    var dot = $("[data-notif-dot]"); if (dot) dot.hidden = !unread;
    var btn = dot && dot.closest("button"); if (btn) btn.setAttribute("aria-label", "Notifications, " + (unread ? unread + " unread" : "all read"));
  }
  renderNotifs();
  var readAll = $("[data-notif-readall]");
  if (readAll) readAll.addEventListener("click", function () { D.notifications.forEach(function (n) { n.unread = false; }); renderNotifs(); FW.toast("All notifications marked as read"); });

  /* ---------- command palette ---------- */
  var isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  if (isMac) $$("[data-mod-key]").forEach(function (k) { k.textContent = "⌘"; });
  var cmdk = $("#cmdk"), cInput = $("[data-cmdk-input]"), cList = $("[data-cmdk-list]"), cItems = [], cSel = 0;
  var nav = [
    ["Dashboard", "index.html", "layout-dashboard"], ["Inbox", "inbox.html", "inbox"], ["Calendar", "calendar.html", "calendar-days"],
    ["Tasks", "tasks.html", "list-checks"], ["Contacts", "contacts.html", "contact-round"], ["Companies", "companies.html", "building-2"],
    ["Deals pipeline", "deals.html", "square-kanban"], ["Invoices", "invoices.html", "receipt-text"], ["Reports", "reports.html", "chart-column-big"],
    ["Team", "team.html", "users-round"], ["Settings", "settings.html", "settings"]
  ];
  var actions = [
    { label: "Create contact", href: "contacts.html?new=1", icon: "user-plus" }, { label: "Create deal", href: "deals.html?new=1", icon: "circle-dollar-sign" },
    { label: "Create task", href: "tasks.html?new=1", icon: "square-check-big" }, { label: "Toggle dark theme", run: function () { FW.toggleTheme(); }, icon: "moon" }
  ];
  function renderCmdk() {
    var q = cInput.value.trim().toLowerCase(), groups = [];
    var match = function (s) { return !q || s.toLowerCase().indexOf(q) > -1; };
    groups.push(["Pages", nav.filter(function (n) { return match(n[0]); }).map(function (n) { return { label: n[0], href: n[1], icon: n[2] }; })]);
    groups.push(["Actions", actions.filter(function (a) { return match(a.label); })]);
    if (q) {
      groups.push(["Contacts", D.contacts.filter(function (c) { return match(c.name) || match(c.email); }).slice(0, 5).map(function (c) { return { label: c.name, meta: FW.by.company[c.company].name, href: "contact.html?id=" + c.id, icon: "user-round" }; })]);
      groups.push(["Companies", D.companies.filter(function (c) { return match(c.name); }).slice(0, 4).map(function (c) { return { label: c.name, meta: c.industry, href: "company.html?id=" + c.id, icon: "building-2" }; })]);
      groups.push(["Deals", D.deals.filter(function (d) { return match(d.name); }).slice(0, 4).map(function (d) { return { label: d.name, meta: FW.fmt.money(d.value), href: "deal.html?id=" + d.id, icon: "circle-dollar-sign" }; })]);
    }
    cItems = []; var html = "";
    groups.forEach(function (g) {
      if (!g[1].length) return;
      html += '<div role="group" aria-label="' + g[0] + '"><p class="px-3 pb-1 pt-3 kicker" aria-hidden="true">' + g[0] + "</p>";
      g[1].forEach(function (it) {
        var i = cItems.push(it) - 1;
        html += '<div id="cmdk-opt-' + i + '" role="option" class="cmdk-item" data-i="' + i + '" aria-selected="false">' + ic(it.icon) + "<span>" + esc(it.label) + "</span>" + (it.meta ? '<span class="ms-auto truncate text-[0.8125rem] text-muted">' + esc(it.meta) + "</span>" : "") + "</div>";
      });
      html += "</div>";
    });
    cList.innerHTML = html || '<div class="empty py-10"><p class="font-semibold">No results for “' + esc(q) + '”</p><p class="text-[0.8125rem] text-muted">Try a contact name, a company or a page.</p></div>';
    cSel = 0; selectCmdk(0);
  }
  function selectCmdk(i) {
    if (!cItems.length) { cInput.removeAttribute("aria-activedescendant"); return; }
    cSel = (i + cItems.length) % cItems.length;
    $$(".cmdk-item", cList).forEach(function (el) { el.setAttribute("aria-selected", String(+el.dataset.i === cSel)); });
    var el = $("#cmdk-opt-" + cSel); cInput.setAttribute("aria-activedescendant", el.id); el.scrollIntoView({ block: "nearest" });
  }
  function runCmdk(i) {
    var it = cItems[i]; if (!it) return;
    cmdk.close();
    if (it.run) it.run(); else location.href = it.href;
  }
  FW.openCmdk = function () { if (!cmdk) return; cInput.value = ""; renderCmdk(); FW.open(cmdk); cInput.focus(); };
  if (cmdk) {
    $$("[data-cmdk-open]").forEach(function (b) { b.addEventListener("click", FW.openCmdk); });
    cInput.addEventListener("input", renderCmdk);
    cInput.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") { e.preventDefault(); selectCmdk(cSel + 1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); selectCmdk(cSel - 1); }
      else if (e.key === "Enter") { e.preventDefault(); runCmdk(cSel); }
    });
    cList.addEventListener("click", function (e) { var o = e.target.closest("[data-i]"); if (o) runCmdk(+o.dataset.i); });
    cList.addEventListener("mousemove", function (e) { var o = e.target.closest("[data-i]"); if (o && +o.dataset.i !== cSel) selectCmdk(+o.dataset.i); });
  }

  /* ---------- keyboard shortcuts ---------- */
  var gPending = false, gTimer;
  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); if (cmdk && cmdk.open) cmdk.close(); else FW.openCmdk(); return; }
    var t = e.target, typing = t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
    if (typing || e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]")) return;
    if (e.key === "?") { FW.open("shortcuts"); return; }
    if (e.key === "D" && e.shiftKey) { FW.toggleTheme(); return; }
    if (e.key === "g") { gPending = true; clearTimeout(gTimer); gTimer = setTimeout(function () { gPending = false; }, 900); return; }
    if (gPending) {
      gPending = false;
      var map = { d: "index.html", c: "contacts.html", p: "deals.html", i: "inbox.html", t: "tasks.html", r: "reports.html" };
      if (map[e.key]) location.href = map[e.key];
    }
  });
  $$("[data-shortcuts-open]").forEach(function (b) { b.addEventListener("click", function () { FW.open("shortcuts"); }); });

  /* ---------- tabs (WAI-ARIA tabs with arrow-key support) ---------- */
  FW.tabs = function (list, onChange) {
    var tabs = $$('[role="tab"]', list);
    function select(tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab; t.setAttribute("aria-selected", String(on)); t.tabIndex = on ? 0 : -1;
        var p = document.getElementById(t.getAttribute("aria-controls")); if (p) p.hidden = !on;
      });
      if (focus) tab.focus();
      if (onChange) onChange(tab);
    }
    tabs.forEach(function (t) {
      t.addEventListener("click", function () { select(t); });
      t.addEventListener("keydown", function (e) {
        var i = tabs.indexOf(t), n = null;
        if (e.key === "ArrowRight" || e.key === "ArrowDown" && list.getAttribute("aria-orientation") === "vertical") n = tabs[(i + 1) % tabs.length];
        if (e.key === "ArrowLeft" || e.key === "ArrowUp" && list.getAttribute("aria-orientation") === "vertical") n = tabs[(i - 1 + tabs.length) % tabs.length];
        if (e.key === "Home") n = tabs[0]; if (e.key === "End") n = tabs[tabs.length - 1];
        if (n) { e.preventDefault(); select(n, true); }
      });
    });
    return { select: select, tabs: tabs };
  };
  $$('[role="tablist"][data-tabs]').forEach(function (l) { FW.tabs(l); });

  /* ---------- data table ----------
   * FW.table({ root, rows, columns:[{key,label,sort,render,cls}], pageSize, selectable, label, empty, onSelect })
   * returns { setQuery, setFilter, refresh, selected, clearSelection, setRows }
   */
  FW.table = function (o) {
    var st = { q: "", filters: {}, sort: o.sort || null, dir: o.dir || 1, page: 1, size: o.pageSize || 10, sel: {} };
    var rootEl = o.root;
    rootEl.innerHTML =
      '<div class="table-wrap"><table class="table"><caption class="sr-only">' + esc(o.label) + "</caption><thead><tr></tr></thead><tbody></tbody></table></div>" +
      '<div class="hidden" data-empty></div>' +
      '<div class="flex flex-wrap items-center justify-between gap-3 border-t border-rule px-4 py-3 text-[0.8125rem] text-muted sm:px-5" data-foot>' +
      '<p data-range aria-live="polite"></p><div class="flex flex-wrap items-center gap-3"><label class="flex items-center gap-2">Rows<select class="select w-auto py-1 text-[0.8125rem]" data-size><option>10</option><option>25</option><option>50</option></select></label>' +
      '<nav class="flex items-center gap-1" aria-label="' + esc(o.label) + ' pages" data-pager></nav></div></div>';
    var thead = $("thead tr", rootEl), tbody = $("tbody", rootEl);
    $("[data-size]", rootEl).value = String(st.size);
    var cols = o.columns;
    var head = "";
    if (o.selectable) head += '<th scope="col" class="w-10"><input type="checkbox" class="check" data-all aria-label="Select all rows on this page"></th>';
    cols.forEach(function (c) {
      head += '<th scope="col" class="' + (c.cls || "") + '"' + (c.sort ? ' data-col="' + c.key + '" aria-sort="none"' : "") + ">" +
        (c.sort ? '<button type="button" class="sort-btn" data-sort="' + c.key + '">' + esc(c.label) + ic("chevron-up") + "</button>" : (c.srOnly ? '<span class="sr-only">' + esc(c.label) + "</span>" : esc(c.label))) + "</th>";
    });
    thead.innerHTML = head;
    function view() {
      var rows = o.rows.filter(function (r) {
        if (st.q && o.search && !o.search(r, st.q)) return false;
        for (var k in st.filters) { var f = st.filters[k]; if (f && typeof f === "function" ? !f(r) : f && r[k] !== f) return false; }
        return true;
      });
      if (st.sort) {
        var col = cols.filter(function (c) { return c.key === st.sort; })[0];
        var val = col.sort === true ? function (r) { return r[st.sort]; } : col.sort;
        rows = rows.slice().sort(function (a, b) { var x = val(a), y = val(b); return (x > y ? 1 : x < y ? -1 : 0) * st.dir; });
      }
      return rows;
    }
    function render() {
      var rows = view(), total = rows.length, pages = Math.max(1, Math.ceil(total / st.size));
      st.page = Math.min(st.page, pages);
      var start = (st.page - 1) * st.size, slice = rows.slice(start, start + st.size);
      tbody.innerHTML = slice.map(function (r) {
        var sel = !!st.sel[r.id];
        var tr = '<tr data-id="' + esc(r.id) + '"' + (sel ? ' class="is-selected"' : "") + ">";
        if (o.selectable) tr += '<td><input type="checkbox" class="check" data-row aria-label="Select ' + esc(o.rowLabel ? o.rowLabel(r) : r.id) + '"' + (sel ? " checked" : "") + "></td>";
        cols.forEach(function (c) { tr += '<td class="' + (c.cls || "") + '">' + (c.render ? c.render(r) : esc(r[c.key])) + "</td>"; });
        return tr + "</tr>";
      }).join("");
      var empty = $("[data-empty]", rootEl);
      empty.className = total ? "hidden" : "";
      $(".table-wrap", rootEl).hidden = !total;
      empty.innerHTML = total ? "" : '<div class="empty"><span class="empty-art">' + ic(o.emptyIcon || "search-x") + '</span><p class="font-semibold">' + esc(o.emptyTitle || "No matching records") + '</p><p class="max-w-sm text-[0.875rem] text-muted">' + esc(o.emptyText || "Try a different search or clear the filters.") + "</p></div>";
      $("[data-range]", rootEl).textContent = total ? "Showing " + (start + 1) + "–" + (start + slice.length) + " of " + total : "No results";
      var pager = $("[data-pager]", rootEl), ph = '<button type="button" class="icon-btn-sm" data-goto="' + (st.page - 1) + '" aria-label="Previous page"' + (st.page === 1 ? " disabled" : "") + ">" + ic("chevron-left") + "</button>";
      for (var p = 1; p <= pages; p++) {
        if (pages > 7 && p > 2 && p < pages - 1 && Math.abs(p - st.page) > 1) { if (p === 3 || p === pages - 2) ph += '<span class="px-1" aria-hidden="true">…</span>'; continue; }
        ph += '<button type="button" class="icon-btn-sm font-mono text-[0.75rem] ' + (p === st.page ? "bg-fg! text-bg!" : "") + '" data-goto="' + p + '"' + (p === st.page ? ' aria-current="page"' : "") + ' aria-label="Page ' + p + '">' + p + "</button>";
      }
      ph += '<button type="button" class="icon-btn-sm" data-goto="' + (st.page + 1) + '" aria-label="Next page"' + (st.page === pages ? " disabled" : "") + ">" + ic("chevron-right") + "</button>";
      pager.innerHTML = ph;
      $$("th[data-col]", rootEl).forEach(function (th) { th.setAttribute("aria-sort", th.dataset.col === st.sort ? (st.dir === 1 ? "ascending" : "descending") : "none"); });
      syncAll();
      if (o.onRender) o.onRender(api);
    }
    function pageIds() { return $$("tr[data-id]", tbody).map(function (tr) { return tr.dataset.id; }); }
    function syncAll() {
      var all = $("[data-all]", rootEl); if (!all) return;
      var ids = pageIds(), n = ids.filter(function (id) { return st.sel[id]; }).length;
      all.checked = n > 0 && n === ids.length; all.indeterminate = n > 0 && n < ids.length;
      if (o.onSelect) o.onSelect(api.selected());
    }
    rootEl.addEventListener("click", function (e) {
      var s = e.target.closest("[data-sort]");
      if (s) { var k = s.dataset.sort; st.dir = st.sort === k ? -st.dir : 1; st.sort = k; render(); FW.announce("Sorted by " + s.textContent + ", " + (st.dir === 1 ? "ascending" : "descending")); $('[data-sort="' + k + '"]', rootEl).focus(); return; }
      var p = e.target.closest("[data-goto]");
      if (p && !p.disabled) { st.page = +p.dataset.goto; render(); var cur = $('[data-pager] [aria-current]', rootEl); if (cur) cur.focus(); return; }
      var tr = e.target.closest("tr[data-id]");
      if (tr && o.rowHref && !e.target.closest("a,button,input,label,select")) location.href = o.rowHref(tr.dataset.id);
    });
    rootEl.addEventListener("change", function (e) {
      if (e.target.matches("[data-size]")) { st.size = +e.target.value; st.page = 1; render(); }
      if (e.target.matches("[data-all]")) { var on = e.target.checked; pageIds().forEach(function (id) { if (on) st.sel[id] = true; else delete st.sel[id]; }); render(); }
      if (e.target.matches("[data-row]")) { var id = e.target.closest("tr").dataset.id; if (e.target.checked) st.sel[id] = true; else delete st.sel[id]; e.target.closest("tr").classList.toggle("is-selected", e.target.checked); syncAll(); }
    });
    var api = {
      setQuery: function (q) { st.q = q.trim().toLowerCase(); st.page = 1; render(); },
      setFilter: function (k, v) { st.filters[k] = v; st.page = 1; render(); },
      refresh: render,
      setRows: function (r) { o.rows = r; render(); },
      selected: function () { return Object.keys(st.sel); },
      clearSelection: function () { st.sel = {}; render(); },
      count: function () { return view().length; }
    };
    render();
    return api;
  };

  /* ---------- boot ---------- */
  document.addEventListener("DOMContentLoaded", function () {
    var page = document.body.dataset.page;
    if (FW.pages[page]) FW.pages[page]();
  });
})();
