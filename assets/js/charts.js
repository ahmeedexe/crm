/*
 * Fernwick charts: tiny dependency-free SVG charts (line/area, bars, donut, sparkline).
 * Each chart redraws on resize, shows a tooltip on hover or keyboard focus,
 * and writes a screen-reader table with the same numbers.
 * Colours come from CSS variables (--fw-c1 … --fw-c6), so charts follow the theme.
 */
(function () {
  var NS = "http://www.w3.org/2000/svg";
  function s(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function niceMax(v) {
    if (v <= 0) return 1;
    var p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
  }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  var color = function (i) { return "var(--fw-c" + ((i % 6) + 1) + ")"; };

  function srTable(el, caption, labels, series, fmt) {
    var old = el.querySelector(".chart-sr"); if (old) old.remove();
    var wrap = document.createElement("div"); wrap.className = "chart-sr sr-only";
    var t = document.createElement("table"); wrap.appendChild(t);
    var h = "<caption>" + esc(caption) + "</caption><thead><tr><th scope=\"col\">Label</th>";
    series.forEach(function (se) { h += "<th scope=\"col\">" + esc(se.name) + "</th>"; });
    h += "</tr></thead><tbody>";
    labels.forEach(function (l, i) {
      h += "<tr><th scope=\"row\">" + esc(l) + "</th>";
      series.forEach(function (se) { h += "<td>" + esc(fmt(se.values[i])) + "</td>"; });
      h += "</tr>";
    });
    t.innerHTML = h + "</tbody>";
    el.appendChild(wrap);
  }

  function mount(el, draw) {
    var last = 0;
    function run() { var w = Math.round(el.clientWidth); if (w && w !== last) { last = w; draw(w); } }
    run();
    if (window.ResizeObserver) new ResizeObserver(function () { requestAnimationFrame(run); }).observe(el);
    el._redraw = function () { last = 0; run(); };
  }

  function tooltip(el) {
    var tip = el.querySelector(".chart-tip");
    if (!tip) { tip = document.createElement("div"); tip.className = "chart-tip"; tip.hidden = true; tip.setAttribute("aria-hidden", "true"); el.appendChild(tip); }
    return tip;
  }

  /* Line / area chart. opts: { labels, series:[{name, values, dashed, area}], format, height, caption } */
  function line(el, o) {
    var fmt = o.format || String, H = o.height || 260;
    el.classList.add("chart");
    mount(el, function (W) {
      var old = el.querySelector("svg"); if (old) old.remove();
      var pad = { t: 12, r: 12, b: 28, l: 52 };
      var all = []; o.series.forEach(function (se) { all = all.concat(se.values); });
      var max = niceMax(Math.max.apply(null, all) * 1.08), n = o.labels.length;
      var iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
      var x = function (i) { return pad.l + (n === 1 ? iw / 2 : (i * iw) / (n - 1)); };
      var y = function (v) { return pad.t + ih - (v / max) * ih; };
      var svg = s("svg", { viewBox: "0 0 " + W + " " + H, width: W, height: H, role: "img", "aria-label": o.caption || "Line chart" });
      var g = s("g", { class: "grid" }, svg), ax = s("g", { class: "axis" }, svg);
      for (var k = 0; k <= 4; k++) {
        var gy = pad.t + (ih * k) / 4;
        s("line", { x1: pad.l, x2: W - pad.r, y1: gy, y2: gy }, g);
        var tx = s("text", { x: pad.l - 10, y: gy + 4, "text-anchor": "end" }, ax); tx.textContent = (o.axisFormat || fmt)(max - (max * k) / 4);
      }
      var step = Math.ceil(n / Math.max(2, Math.floor(iw / 64)));
      o.labels.forEach(function (l, i) { if (i % step === 0 || i === n - 1) { var t = s("text", { x: x(i), y: H - 8, "text-anchor": "middle" }, ax); t.textContent = l; } });
      var defs = s("defs", {}, svg);
      o.series.forEach(function (se, si) {
        var c = se.color || color(si);
        var pts = se.values.map(function (v, i) { return [x(i), y(v)]; });
        var d = pts.map(function (p, i) {
          if (!i) return "M" + p[0] + " " + p[1];
          var p0 = pts[i - 1], cx = (p0[0] + p[0]) / 2;
          return "C" + cx + " " + p0[1] + " " + cx + " " + p[1] + " " + p[0] + " " + p[1];
        }).join(" ");
        if (se.area) {
          var id = "grad" + Math.random().toString(36).slice(2, 8);
          var lg = s("linearGradient", { id: id, x1: 0, x2: 0, y1: 0, y2: 1 }, defs);
          s("stop", { offset: "0%", "stop-color": c, "stop-opacity": ".28" }, lg);
          s("stop", { offset: "100%", "stop-color": c, "stop-opacity": "0" }, lg);
          s("path", { d: d + " L" + x(n - 1) + " " + (pad.t + ih) + " L" + x(0) + " " + (pad.t + ih) + "Z", fill: "url(#" + id + ")" }, svg);
        }
        var p = s("path", { d: d, fill: "none", stroke: c, "stroke-width": se.dashed ? 1.6 : 2.4, "stroke-linecap": "round", "stroke-dasharray": se.dashed ? "5 5" : "none" }, svg);
        if (!se.dashed && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
          var len = p.getTotalLength ? p.getTotalLength() : 0;
          if (len) { p.style.strokeDasharray = len; p.style.strokeDashoffset = len; p.getBoundingClientRect(); p.style.transition = "stroke-dashoffset 1s ease"; p.style.strokeDashoffset = 0; }
        }
      });
      var guide = s("line", { y1: pad.t, y2: pad.t + ih, stroke: "var(--fw-rule-strong)", "stroke-width": 1, visibility: "hidden" }, svg);
      var dots = o.series.map(function (se, si) { return s("circle", { r: 4.5, fill: "var(--fw-raised)", stroke: se.color || color(si), "stroke-width": 2.4, visibility: "hidden" }, svg); });
      el.insertBefore(svg, el.firstChild);
      var tip = tooltip(el);
      function show(i) {
        guide.setAttribute("x1", x(i)); guide.setAttribute("x2", x(i)); guide.setAttribute("visibility", "visible");
        var html = "<p class=\"mb-1 font-semibold\">" + esc(o.labels[i]) + "</p>";
        o.series.forEach(function (se, si) {
          dots[si].setAttribute("cx", x(i)); dots[si].setAttribute("cy", y(se.values[i])); dots[si].setAttribute("visibility", "visible");
          html += "<p class=\"flex items-center gap-2\"><span class=\"sw\" style=\"background:" + (se.color || color(si)) + "\"></span>" + esc(se.name) + "<span class=\"ms-auto ps-3 font-mono\">" + esc(fmt(se.values[i])) + "</span></p>";
        });
        tip.innerHTML = html; tip.hidden = false;
        tip.style.left = Math.min(Math.max(x(i), 80), W - 80) + "px"; tip.style.top = Math.max(y(o.series[0].values[i]) - 10, 40) + "px";
      }
      function hide() { tip.hidden = true; guide.setAttribute("visibility", "hidden"); dots.forEach(function (d) { d.setAttribute("visibility", "hidden"); }); }
      svg.addEventListener("pointermove", function (e) {
        var r = svg.getBoundingClientRect(), px = (e.clientX - r.left) * (W / r.width);
        show(Math.max(0, Math.min(n - 1, Math.round(((px - pad.l) / iw) * (n - 1)))));
      });
      svg.addEventListener("pointerleave", hide);
      el._kb = { show: show, hide: hide, n: n };
    });
    keyNav(el, o.caption);
    srTable(el, o.caption || "Chart data", o.labels, o.series, fmt);
  }

  /* Vertical bars, grouped or stacked. opts: { labels, series, stacked, format, height, caption, line } */
  function bars(el, o) {
    var fmt = o.format || String, H = o.height || 260;
    el.classList.add("chart");
    mount(el, function (W) {
      var old = el.querySelector("svg"); if (old) old.remove();
      var pad = { t: 12, r: 8, b: 28, l: 52 }, n = o.labels.length;
      var max = 0;
      for (var i = 0; i < n; i++) {
        var sum = 0;
        o.series.forEach(function (se) { sum = o.stacked ? sum + se.values[i] : Math.max(sum, se.values[i]); });
        if (o.line) sum = Math.max(sum, o.line.values[i]);
        max = Math.max(max, sum);
      }
      max = niceMax(max * 1.05);
      var iw = W - pad.l - pad.r, ih = H - pad.t - pad.b, band = iw / n;
      var y = function (v) { return pad.t + ih - (v / max) * ih; };
      var svg = s("svg", { viewBox: "0 0 " + W + " " + H, width: W, height: H, role: "img", "aria-label": o.caption || "Bar chart" });
      var g = s("g", { class: "grid" }, svg), ax = s("g", { class: "axis" }, svg);
      for (var k = 0; k <= 4; k++) {
        var gy = pad.t + (ih * k) / 4;
        s("line", { x1: pad.l, x2: W - pad.r, y1: gy, y2: gy }, g);
        var tx = s("text", { x: pad.l - 10, y: gy + 4, "text-anchor": "end" }, ax); tx.textContent = (o.axisFormat || fmt)(max - (max * k) / 4);
      }
      var step = Math.ceil(n / Math.max(2, Math.floor(iw / 48)));
      var hl = s("rect", { y: pad.t, height: ih, fill: "var(--fw-sunk)", rx: 6, visibility: "hidden" }, svg);
      o.labels.forEach(function (l, i) {
        if (i % step === 0) { var t = s("text", { x: pad.l + band * i + band / 2, y: H - 8, "text-anchor": "middle" }, ax); t.textContent = l; }
        var bw = Math.min(o.stacked ? 30 : 18, (band * .64) / (o.stacked ? 1 : o.series.length));
        var acc = 0;
        o.series.forEach(function (se, si) {
          var v = se.values[i], h = (v / max) * ih;
          var bx = o.stacked ? pad.l + band * i + (band - bw) / 2 : pad.l + band * i + (band - bw * o.series.length - 2 * (o.series.length - 1)) / 2 + si * (bw + 2);
          var by = o.stacked ? y(acc + v) : y(v);
          s("rect", { x: bx, y: by, width: bw, height: Math.max(h, 0), rx: o.stacked ? (si === o.series.length - 1 ? 4 : 0) : 4, fill: se.color || color(si) }, svg);
          acc += v;
        });
      });
      if (o.line) {
        var d = o.line.values.map(function (v, i) { return (i ? "L" : "M") + (pad.l + band * i + band / 2) + " " + y(v); }).join(" ");
        s("path", { d: d, fill: "none", stroke: o.line.color || "var(--fw-fg)", "stroke-width": 1.6, "stroke-dasharray": "4 4" }, svg);
      }
      el.insertBefore(svg, el.firstChild);
      var tip = tooltip(el);
      function show(i) {
        hl.setAttribute("x", pad.l + band * i + 2); hl.setAttribute("width", band - 4); hl.setAttribute("visibility", "visible");
        var html = "<p class=\"mb-1 font-semibold\">" + esc(o.labels[i]) + "</p>";
        o.series.concat(o.line ? [o.line] : []).forEach(function (se, si) {
          html += "<p class=\"flex items-center gap-2\"><span class=\"sw\" style=\"background:" + (se.color || color(si)) + "\"></span>" + esc(se.name) + "<span class=\"ms-auto ps-3 font-mono\">" + esc(fmt(se.values[i])) + "</span></p>";
        });
        tip.innerHTML = html; tip.hidden = false;
        tip.style.left = Math.min(Math.max(pad.l + band * i + band / 2, 80), W - 80) + "px"; tip.style.top = (pad.t + 40) + "px";
      }
      function hide() { tip.hidden = true; hl.setAttribute("visibility", "hidden"); }
      svg.addEventListener("pointermove", function (e) {
        var r = svg.getBoundingClientRect(), px = (e.clientX - r.left) * (W / r.width);
        var i = Math.floor((px - pad.l) / band); if (i >= 0 && i < n) show(i); else hide();
      });
      svg.addEventListener("pointerleave", hide);
      el._kb = { show: show, hide: hide, n: n };
    });
    keyNav(el, o.caption);
    srTable(el, o.caption || "Chart data", o.labels, o.series.concat(o.line ? [o.line] : []), fmt);
  }

  /* Donut. opts: { items:[{name,value}], format, center, sub, caption } */
  function donut(el, o) {
    var fmt = o.format || String, total = o.items.reduce(function (a, b) { return a + b.value; }, 0);
    el.classList.add("chart");
    var S = 200, R = 84, w = 22, C = 2 * Math.PI * R, acc = 0;
    var svg = s("svg", { viewBox: "0 0 " + S + " " + S, role: "img", "aria-label": o.caption || "Donut chart", class: "mx-auto max-w-[220px]" });
    s("circle", { cx: S / 2, cy: S / 2, r: R, fill: "none", stroke: "var(--fw-sunk)", "stroke-width": w }, svg);
    o.items.forEach(function (it, i) {
      var len = (it.value / total) * C;
      s("circle", { cx: S / 2, cy: S / 2, r: R, fill: "none", stroke: color(i), "stroke-width": w, "stroke-dasharray": Math.max(len - 3, 0) + " " + (C - Math.max(len - 3, 0)), "stroke-dashoffset": -acc, transform: "rotate(-90 100 100)" }, svg);
      acc += len;
    });
    var t1 = s("text", { x: 100, y: 100, "text-anchor": "middle", fill: "var(--fw-fg)", style: "font: 400 34px var(--font-serif)" }, svg); t1.textContent = o.center || fmt(total);
    var t2 = s("text", { x: 100, y: 124, "text-anchor": "middle", fill: "var(--fw-muted)", style: "font: 500 11px var(--font-mono); letter-spacing:.08em" }, svg); t2.textContent = (o.sub || "TOTAL").toUpperCase();
    el.innerHTML = ""; el.appendChild(svg);
    srTable(el, o.caption || "Chart data", o.items.map(function (i) { return i.name; }), [{ name: "Value", values: o.items.map(function (i) { return i.value; }) }], fmt);
  }

  /* Sparkline (decorative: the KPI next to it carries the number). */
  function spark(el, values, c) {
    var W = 120, H = 36, max = Math.max.apply(null, values), min = Math.min.apply(null, values), n = values.length;
    var pts = values.map(function (v, i) { return [(i * W) / (n - 1), H - 3 - ((v - min) / (max - min || 1)) * (H - 6)]; });
    var d = pts.map(function (p, i) { return (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1); }).join(" ");
    el.innerHTML = "<svg viewBox=\"0 0 " + W + " " + H + "\" class=\"h-9 w-full\" preserveAspectRatio=\"none\" aria-hidden=\"true\" focusable=\"false\"><path d=\"" + d + " L" + W + " " + H + " L0 " + H + "Z\" fill=\"" + c + "\" opacity=\".14\"/><path d=\"" + d + "\" fill=\"none\" stroke=\"" + c + "\" stroke-width=\"2\" vector-effect=\"non-scaling-stroke\" stroke-linejoin=\"round\"/></svg>";
  }

  /* Arrow keys move the tooltip when the chart has focus. */
  function keyNav(el, caption) {
    if (el._keyNav) return; el._keyNav = true;
    el.tabIndex = 0;
    el.setAttribute("role", "group");
    el.setAttribute("aria-label", (caption || "Chart") + ". Use the left and right arrow keys to read values.");
    var i = -1;
    el.addEventListener("keydown", function (e) {
      if (!el._kb) return;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        i = e.key === "ArrowRight" ? Math.min(el._kb.n - 1, i + 1) : Math.max(0, i - 1);
        el._kb.show(i);
      } else if (e.key === "Escape") el._kb.hide();
    });
    el.addEventListener("blur", function () { if (el._kb) el._kb.hide(); i = -1; });
  }

  window.FWCharts = { line: line, bars: bars, donut: donut, spark: spark };
})();
