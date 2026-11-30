/*
 * Fernwick demo data. Every person, company, email address and number here is FICTIONAL.
 * Domains use the reserved ".example" TLD and phone numbers use the 555-01xx fiction range.
 * Records are generated from a fixed seed, so the demo looks the same on every load.
 * Dates are relative to today so the calendar, tasks and "due" labels always look current.
 *
 * Replace this file with your own API calls: every page reads from window.FW_DATA.
 */
(function () {
  var seed = 20261130;
  function rnd() { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }
  function pick(a) { return a[Math.floor(rnd() * a.length)]; }
  function int(min, max) { return Math.floor(rnd() * (max - min + 1)) + min; }
  var DAY = 864e5;
  var today = new Date(); today.setHours(0, 0, 0, 0);
  function day(offset, h, m) { var d = new Date(today.getTime() + offset * DAY); d.setHours(h || 0, m || 0, 0, 0); return d.toISOString(); }

  var team = [
    { id: "u1", name: "Mara Okafor", role: "Head of Sales", email: "mara@fernwick.example", access: "Owner", status: "Active", quota: 420000, team: "Leadership" },
    { id: "u2", name: "Theo Lindqvist", role: "Account Executive", email: "theo@fernwick.example", access: "Admin", status: "Active", quota: 260000, team: "Mid-market" },
    { id: "u3", name: "Priya Raman", role: "Account Executive", email: "priya@fernwick.example", access: "Member", status: "Active", quota: 260000, team: "Enterprise" },
    { id: "u4", name: "Jonah Abernathy", role: "Sales Development Rep", email: "jonah@fernwick.example", access: "Member", status: "Active", quota: 120000, team: "Mid-market" },
    { id: "u5", name: "Sofia Marchetti", role: "Customer Success Lead", email: "sofia@fernwick.example", access: "Admin", status: "Active", quota: 180000, team: "Success" },
    { id: "u6", name: "Kenji Watanabe-Ross", role: "Account Executive", email: "kenji@fernwick.example", access: "Member", status: "Active", quota: 260000, team: "Enterprise" },
    { id: "u7", name: "Amara Diallo", role: "Sales Operations", email: "amara@fernwick.example", access: "Admin", status: "Active", quota: 0, team: "Operations" },
    { id: "u8", name: "Felix Brandt", role: "Sales Development Rep", email: "felix@fernwick.example", access: "Member", status: "Invited", quota: 120000, team: "Mid-market" }
  ];
  var sellers = team.filter(function (u) { return u.quota > 0 && u.status === "Active"; });

  var companyNames = ["Brightfold Studio", "Alderbank Freight", "Cobalt & Pine", "Driftwood Analytics", "Emberline Foods", "Foxglove Health", "Granitepeak Systems", "Harbor & Vale", "Inkwell Press", "Juniper Robotics", "Kettleworks Coffee", "Lumen Orchard", "Meridian Bay Hotels", "Nettlefield Farms", "Oakhurst Legal", "Pebblestone Labs", "Quillmark Media", "Saltmarsh Energy", "Tidewater Marine", "Umberfield Textiles", "Vantor Mobility", "Willowmere Schools", "Yellowpine Outdoor", "Zephyrine Audio", "Copperleaf Finance", "Mosswood Architecture", "Brackenridge Wines", "Halcyon Ridge Resorts", "Ironbark Construction", "Larkspur Botanicals", "Silverbirch Insurance", "Thistledown Pets", "Glasshouse Digital", "Mapleton Dental", "Quayside Ceramics", "Northwind Paper Co."];
  var industries = ["Software", "Logistics", "Retail", "Healthcare", "Manufacturing", "Hospitality", "Media", "Energy", "Education", "Financial services", "Food & beverage", "Professional services"];
  var cities = [["Portland", "USA"], ["Austin", "USA"], ["Denver", "USA"], ["Toronto", "Canada"], ["Leeds", "UK"], ["Bristol", "UK"], ["Dublin", "Ireland"], ["Lyon", "France"], ["Rotterdam", "Netherlands"], ["Melbourne", "Australia"], ["Wellington", "New Zealand"], ["Cape Town", "South Africa"], ["Tunis", "Tunisia"], ["Lisbon", "Portugal"]];
  var sizes = ["1–10", "11–50", "51–200", "201–500", "501–1,000", "1,000+"];
  function slug(s) { return s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "").slice(0, 18); }

  var companies = companyNames.map(function (name, i) {
    var c = pick(cities);
    var status = i < 15 ? "Customer" : i < 29 ? "Prospect" : i < 33 ? "Partner" : "Churned";
    return {
      id: "co" + (i + 1), name: name, domain: slug(name) + ".example", industry: pick(industries), size: pick(sizes),
      city: c[0], country: c[1], owner: pick(sellers).id, status: status,
      arr: status === "Customer" ? int(18, 240) * 1000 : status === "Partner" ? int(8, 40) * 1000 : 0,
      health: status === "Customer" ? int(48, 98) : null, created: day(-int(40, 720)), color: i % 8
    };
  });

  var first = ["Ava", "Liam", "Noor", "Mateo", "Elena", "Rafael", "Yuki", "Owen", "Leila", "Dmitri", "Hana", "Caleb", "Ines", "Tobias", "Zara", "Marcus", "Freya", "Omar", "Clara", "Jasper", "Amelia", "Idris", "Nadia", "Rowan", "Selin", "Hugo", "Maya", "Ezra", "Lucia", "Kofi", "Greta", "Samir", "Wren", "Anika", "Bastian", "Iris", "Malik", "Tessa", "Arjun", "Olive"];
  var last = ["Hartwell", "Moreau", "Castellanos", "Nakamura", "Okonkwo", "Lindgren", "Bellweather", "Ferreira", "Kowalczyk", "Ashby", "Haddad", "Vasquez", "Thornbury", "Mbeki", "Sørensen", "Quinlan", "Petrovic", "Achebe", "Delacroix", "Whitlock", "Fairbanks", "Ivanova", "Larkin", "Montague", "Osei", "Pemberton", "Rasmussen", "Stroud", "Takahashi", "Underhill", "Valdez", "Winslow"];
  var titles = ["CEO", "COO", "Head of Operations", "VP Marketing", "Procurement Manager", "IT Director", "Finance Director", "Office Manager", "Head of Growth", "Product Lead", "Founder", "Operations Analyst", "CTO", "Customer Experience Lead"];
  var sources = ["Website", "Referral", "Outbound", "Event", "Partner", "Webinar"];
  var tagPool = ["decision-maker", "champion", "newsletter", "trial", "renewal", "vip", "technical", "budget-holder"];
  var contacts = [];
  for (var i = 0; i < 140; i++) {
    var co = companies[i % companies.length];
    var fn = first[(i * 7) % first.length], ln = last[(i * 11 + Math.floor(i / 3)) % last.length];
    var st = co.status === "Customer" ? pick(["Customer", "Customer", "Qualified"]) : co.status === "Churned" ? "Churned" : pick(["Lead", "Lead", "Qualified"]);
    var tags = []; if (rnd() > .45) tags.push(pick(tagPool)); if (rnd() > .7) { var t = pick(tagPool); if (tags.indexOf(t) < 0) tags.push(t); }
    contacts.push({
      id: "c" + (i + 1), first: fn, last: ln, name: fn + " " + ln, title: pick(titles), company: co.id,
      email: fn.toLowerCase().replace(/[^a-z]/g, "") + "." + ln.toLowerCase().replace(/[^a-z]/g, "") + "@" + co.domain,
      phone: "+1 (" + pick(["202", "312", "415", "503", "617", "720"]) + ") 555-01" + String(int(0, 99)).padStart(2, "0"),
      status: st, owner: co.owner, source: pick(sources), score: int(12, 98), tags: tags,
      lastContact: day(-int(0, 60), int(8, 17), pick([0, 15, 30, 45])), created: day(-int(60, 500)), city: co.city, country: co.country, color: (i * 3) % 8
    });
  }

  var stages = [
    { id: "lead", name: "New lead", prob: 10 }, { id: "qualified", name: "Qualified", prob: 25 },
    { id: "proposal", name: "Proposal", prob: 50 }, { id: "negotiation", name: "Negotiation", prob: 75 },
    { id: "won", name: "Won", prob: 100 }, { id: "lost", name: "Lost", prob: 0 }
  ];
  var products = ["Growth plan", "Enterprise plan", "Onboarding package", "Analytics add-on", "Seat expansion", "Annual renewal", "Support plus", "Data migration"];
  var deals = [];
  var stageCycle = ["lead", "qualified", "proposal", "negotiation", "won", "lead", "qualified", "proposal", "won", "lost", "negotiation", "qualified"];
  for (var d = 0; d < 64; d++) {
    var dc = companies[(d * 5) % companies.length];
    var dContacts = contacts.filter(function (c) { return c.company === dc.id; });
    var stg = stageCycle[d % stageCycle.length];
    var product = pick(products);
    deals.push({
      id: "d" + (d + 1), name: dc.name.replace(/ (Studio|Co\.|Systems|Labs)$/, "") + " · " + product, company: dc.id,
      contact: dContacts.length ? dContacts[d % dContacts.length].id : contacts[0].id, owner: pick(sellers).id,
      value: int(6, 96) * 1000 + pick([0, 250, 500, 750]), stage: stg, product: product,
      prob: stages.filter(function (s) { return s.id === stg; })[0].prob,
      close: stg === "won" || stg === "lost" ? day(-int(2, 150)) : day(int(-4, 75)),
      created: day(-int(10, 200)), priority: pick(["Low", "Medium", "Medium", "High"]), source: pick(sources)
    });
  }

  var taskTitles = ["Send revised proposal", "Follow up on pricing questions", "Prepare QBR deck", "Call to confirm renewal terms", "Share security questionnaire", "Book onboarding kickoff", "Review contract redlines", "Update forecast notes", "Send case study", "Schedule product demo", "Confirm budget owner", "Draft mutual action plan", "Intro to customer success", "Check invoice status", "Collect feedback after trial"];
  var tasks = [];
  for (var t2 = 0; t2 < 42; t2++) {
    var tc = contacts[(t2 * 9) % contacts.length];
    var offset = t2 < 4 ? -int(1, 6) : t2 < 13 ? 0 : t2 < 34 ? int(1, 21) : -int(1, 20);
    tasks.push({
      id: "t" + (t2 + 1), title: taskTitles[t2 % taskTitles.length] + " · " + companies.filter(function (c) { return c.id === tc.company; })[0].name,
      due: day(offset, int(9, 17), pick([0, 30])), priority: pick(["Low", "Medium", "High"]), contact: tc.id, company: tc.company,
      assignee: t2 % 3 === 0 ? "u1" : pick(sellers).id, done: t2 >= 34, type: pick(["Call", "Email", "To-do", "Meeting"])
    });
  }

  var evTitles = { call: ["Discovery call", "Pricing call", "Check-in call", "Renewal call"], meeting: ["Quarterly business review", "Onboarding kickoff", "Pipeline review", "Team stand-up"], demo: ["Product demo", "Analytics walkthrough", "Technical deep-dive"], deadline: ["Proposal due", "Contract signature", "Quote expires"] };
  var events = [];
  for (var e = 0; e < 70; e++) {
    var type = pick(["call", "call", "meeting", "meeting", "demo", "deadline"]);
    var ec = contacts[(e * 13) % contacts.length];
    var off = int(-24, 34), h = type === "deadline" ? 17 : int(8, 16), m = pick([0, 30]);
    var wd = new Date(today.getTime() + off * DAY).getDay();
    if (wd === 6) off += 2; else if (wd === 0) off += 1;
    var dur = type === "deadline" ? 30 : pick([30, 45, 60, 90]);
    var start = new Date(today.getTime() + off * DAY); start.setHours(h, m, 0, 0);
    events.push({
      id: "e" + (e + 1), title: pick(evTitles[type]) + " · " + companies.filter(function (c) { return c.id === ec.company; })[0].name,
      type: type, start: start.toISOString(), end: new Date(start.getTime() + dur * 6e4).toISOString(), contact: ec.id,
      owner: pick(sellers).id, location: type === "meeting" ? pick(["Video call", "Client office", "HQ, Room Fern"]) : type === "deadline" ? "" : "Video call"
    });
  }

  var mailSubjects = [
    ["Re: Revised proposal for Q1 rollout", "Thanks for sending this over. The team reviewed the seat count and we would like to add the analytics add-on before we sign."],
    ["Security questionnaire, completed", "Attached is the completed questionnaire. Our IT director has two follow-up questions about data retention."],
    ["Can we move Thursday's demo?", "Something came up on our side. Would Friday at 2 PM work for you and Theo instead?"],
    ["Invoice FW-2026-0142", "Our finance team flagged that the PO number is missing from the invoice. Could you resend it with PO 88-1204?"],
    ["Great kickoff today", "Thank you for a well-run session. I have shared the onboarding checklist with our ops team."],
    ["Pricing for 40 additional seats", "We are expanding the support team in January. What would 40 more seats look like on the annual plan?"],
    ["Intro: our new procurement lead", "Looping in our new procurement lead, who will handle the renewal from here on."],
    ["Feedback after the trial", "Overall the team liked the pipeline view. The reporting exports were the one thing people asked about."],
    ["Contract redlines attached", "Legal returned the redlines. Most are minor, but clause 7.2 needs a conversation."],
    ["Quick question about the API", "Does the webhook support retries? Our engineers want to plan the integration this sprint."],
    ["Renewal: next steps", "We are happy to renew. Could you send the updated order form so I can route it for signature?"],
    ["Lunch & learn next month?", "Our marketing team would love a short session on campaign attribution. Any dates in the second week?"]
  ];
  var emails = [];
  for (var m2 = 0; m2 < 30; m2++) {
    var mc = contacts[(m2 * 17 + 3) % contacts.length], s = mailSubjects[m2 % mailSubjects.length];
    var folder = m2 < 20 ? "inbox" : m2 < 25 ? "sent" : m2 < 27 ? "drafts" : "archive";
    var when = new Date(Date.now() - (m2 * 7 + int(0, 6)) * 36e5 * (m2 < 6 ? 0.5 : 1.6));
    emails.push({
      id: "m" + (m2 + 1), contact: mc.id, subject: s[0], preview: s[1], folder: folder, date: when.toISOString(),
      unread: folder === "inbox" && m2 < 6, starred: m2 % 5 === 1, label: pick(["", "", "Renewal", "Proposal", "Support"]),
      body: [s[1], "Let me know what works best, and thanks again for your help so far.", "Best regards,\n" + mc.first]
    });
  }

  var invoices = [];
  var invStatus = ["Draft", "Pending", "Pending", "Paid", "Overdue", "Paid", "Paid", "Pending"];
  for (var v = 0; v < 28; v++) {
    var ic = companies[(v * 3) % 18];
    var lines = [];
    var n = int(1, 3);
    for (var l = 0; l < n; l++) lines.push({ item: products[(v + l * 3) % products.length], detail: pick(["12-month term", "Billed annually", "One-time", "Per seat, per month"]), qty: pick([1, 1, 5, 10, 25]), price: pick([49, 89, 240, 1200, 2400, 4800]) });
    var issue = -(1 + v * 6 + int(0, 3)); // newer numbers are more recent
    invoices.push({
      id: "FW-2026-" + String(160 - v).padStart(4, "0"), company: ic.id, contact: contacts.filter(function (c) { return c.company === ic.id; })[0].id,
      issued: day(Math.min(issue, -1)), due: day(Math.min(issue, -1) + 30), status: v < 8 ? invStatus[v] : (v % 7 === 3 ? "Overdue" : "Paid"), lines: lines, taxRate: 0.08
    });
  }

  var notifications = [
    { icon: "trophy", text: "Theo Lindqvist won Copperleaf Finance · Annual renewal ($48,500)", time: "12 min ago", unread: true, href: "deals.html" },
    { icon: "at-sign", text: "Priya Raman mentioned you on Juniper Robotics", time: "40 min ago", unread: true, href: "company.html?id=co10" },
    { icon: "file-text", text: "Invoice FW-2026-0156 is 3 days overdue", time: "2 h ago", unread: true, href: "invoice.html?id=FW-2026-0156" },
    { icon: "calendar-clock", text: "Product demo with Harbor & Vale starts in 1 hour", time: "2 h ago", unread: true, href: "calendar.html" },
    { icon: "user-plus", text: "Felix Brandt accepted the workspace invite", time: "Yesterday", unread: false, href: "team.html" },
    { icon: "mail", text: "Ava Hartwell replied to “Revised proposal”", time: "Yesterday", unread: false, href: "inbox.html" }
  ];

  // 12 months of revenue (thousands of dollars), ending with the current month.
  var monthly = [];
  for (var k = 11; k >= 0; k--) {
    var dt = new Date(today.getFullYear(), today.getMonth() - k, 1);
    var base = 182 + (11 - k) * 14 + Math.round(Math.sin(k * 1.3) * 22);
    monthly.push({ month: dt.toISOString(), revenue: base * 1000, target: (190 + (11 - k) * 12) * 1000, newBiz: Math.round(base * .62) * 1000, expansion: Math.round(base * .38) * 1000, deals: int(9, 22) });
  }

  window.FW_DATA = {
    today: today.toISOString(), me: "u1", team: team, companies: companies, contacts: contacts, stages: stages, deals: deals,
    tasks: tasks, events: events, emails: emails, invoices: invoices, notifications: notifications, monthly: monthly,
    sources: [{ name: "Website", value: 34 }, { name: "Referral", value: 22 }, { name: "Outbound", value: 18 }, { name: "Events", value: 12 }, { name: "Partners", value: 9 }, { name: "Webinars", value: 5 }]
  };
})();
/* Keep invoice statuses consistent with today's date. */
(function (D) {
  var now = new Date(D.today).getTime();
  D.invoices.forEach(function (inv) {
    var due = new Date(inv.due).getTime();
    if (inv.status === "Pending" && due < now) inv.status = "Overdue";
    else if (inv.status === "Overdue" && due >= now) inv.status = "Pending";
  });
})(window.FW_DATA);
