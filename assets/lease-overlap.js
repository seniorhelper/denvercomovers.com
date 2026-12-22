/* Lobbylane lease overlap calculator. Runs in the browser: no network, nothing stored.
   Method: daily rent = monthly rent / days in that calendar month, added up day by day.
   All three options are priced over the same run of dates so the totals can be compared.
   Every money figure is typed by the visitor. The example button uses the AAMD Q2 2026 metro average rent
   ($1,776, shown and sourced on the page) for both homes and leaves the storage lines empty. */
(function () {
  "use strict";
  var root = document.getElementById("lease-overlap");
  if (!root) { return; }
  var form = root.querySelector("form.ut-in");
  var out = root.querySelector(".lo-out"), msg = root.querySelector(".lo-msg"), flags = root.querySelector(".ut-flags");
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var MS = 86400000;
  function ord(y, m, d) { return Math.round(Date.UTC(y, m, d) / MS); }
  function dt(o) { return new Date(o * MS); }
  function fmt(o) { var d = dt(o); return DAY[d.getUTCDay()] + ", " + MON[d.getUTCMonth()] + " " + d.getUTCDate(); }
  function iso(o) { return dt(o).toISOString().slice(0, 10); }
  function dim(o) { var d = dt(o); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); }
  function parse(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); if (!m) { return null; }
    var o = ord(+m[1], +m[2] - 1, +m[3]); return iso(o) === s ? o : null;
  }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  function money(n) { return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function round(n) { return Math.round(n * 100) / 100; }
  function el(t, c, x) { var e = document.createElement(t); if (c) { e.className = c; } if (x != null) { e.textContent = x; } return e; }
  function clear(n) { while (n.firstChild) { n.removeChild(n.firstChild); } }
  function raw(n) { return form.elements[n].value.trim(); }
  function amount(n) { var s = raw(n); if (s === "") { return form.elements[n].validity && form.elements[n].validity.badInput ? NaN : null; } var v = Number(s); return isFinite(v) && v >= 0 ? v : NaN; }
  function rent(monthly, a, b) { var t = 0; for (var d = a; d <= b; d++) { t += monthly / dim(d); } return round(t); }

  function read() {
    var v = { oe: parse(raw("old_end")), ns: parse(raw("new_start")), n: Number(raw("overlap")), how: form.elements.how.value,
      or: amount("old_rent"), nr: amount("new_rent"), st: amount("storage"), ha: amount("handling"), hn: amount("nights"), hp: amount("night_price") };
    if (v.oe === null || v.ns === null) { return "Pick the last day of the old lease and the first day of the new one."; }
    if (Math.abs(v.ns - v.oe) > 90) { return "Those two dates are more than 90 days apart. This tool compares leases that meet within about three months."; }
    if (raw("overlap") === "" || v.n !== Math.floor(v.n) || v.n < 2 || v.n > 60) { return "Days of overlap should be a whole number from 2 to 60."; }
    if (v.or === null || v.nr === null) { return "Type both monthly rents to see the three options priced."; }
    if (!(v.or > 0) || !(v.nr > 0)) { return "Rents should be numbers above zero."; }
    if ([v.st, v.ha, v.hn, v.hp].some(function (x) { return x !== null && isNaN(x); })) { return "Storage, handling and hotel lines should be numbers, zero or higher, or left blank."; }
    if (v.hn !== null && (v.hn !== Math.floor(v.hn) || v.hn > 90)) { return "Hotel nights should be a whole number up to 90."; }
    return v;
  }

  function compute(v) {
    var have = v.oe - v.ns + 1;
    function leases(n) {
      if (have >= n) { return { oe: v.oe, ns: v.ns }; }
      return v.how === "extend" ? { oe: v.ns + n - 1, ns: v.ns } : { oe: v.oe, ns: v.oe - n + 1 };
    }
    var A = leases(v.n), B = { oe: v.oe, ns: v.ns }, C = leases(1), all = [A, B, C];
    var w0 = Math.min(A.ns, B.ns, C.ns, v.oe), w1 = Math.max(A.oe, B.oe, C.oe, v.ns);
    all.forEach(function (o) { o.old = o.oe >= w0 ? rent(v.or, w0, o.oe) : 0; o.neu = rent(v.nr, o.ns, w1); o.both = Math.max(0, o.oe - o.ns + 1); o.extra = 0; });
    B.needed = have < 1;
    B.hotel = (v.hn || 0) * (v.hp || 0);
    B.extra = (v.st || 0) + (v.ha || 0) + B.hotel;
    B.priced = v.st !== null && !(v.hn > 0 && v.hp === null);
    all.forEach(function (o) { o.total = round(o.old + o.neu + o.extra); });
    return { have: have, A: A, B: B, C: C, w0: w0, w1: w1 };
  }

  function bar(cls, a, b, r, label) {
    var line = el("div", "lo-line"), track = el("span", "lo-track"), span = r.w1 - r.w0 + 1;
    line.appendChild(el("span", "lo-lab", label));
    if (b >= a) {
      var i = el("span", "lo-bar " + cls);
      i.style.setProperty("--l", ((a - r.w0) / span * 100).toFixed(2) + "%");
      i.style.setProperty("--w", ((b - a + 1) / span * 100).toFixed(2) + "%");
      track.appendChild(i);
    }
    line.appendChild(track); return line;
  }

  function card(r, o, title, dates, rows, risks, tag) {
    var c = el("section", "lo-card" + (tag ? " low" : ""));
    var h = el("h3", "", title); c.appendChild(h);
    if (tag) { c.appendChild(el("p", "lo-tag", tag)); }
    c.appendChild(el("p", "lo-dates", dates));
    var pic = el("div", "lo-pic"); pic.setAttribute("aria-hidden", "true");
    pic.appendChild(bar("old", r.w0, o.oe, r, "Old home")); pic.appendChild(bar("new", o.ns, r.w1, r, "New home")); c.appendChild(pic);
    var dl = el("dl", "lo-sum");
    rows.forEach(function (x) { var d = el("div", x[2] || ""); d.appendChild(el("dt", "", x[0])); d.appendChild(el("dd", "", x[1])); dl.appendChild(d); });
    c.appendChild(dl);
    c.appendChild(el("p", "lo-rh", "What it risks"));
    var ul = el("ul", "lo-risk"); risks.forEach(function (x) { ul.appendChild(el("li", "", x)); }); c.appendChild(ul);
    return c;
  }

  function render() {
    clear(flags); clear(out);
    var v = read();
    root.removeAttribute("data-summary");
    if (typeof v === "string") { msg.textContent = v; msg.hidden = false; out.hidden = true; root.querySelector(".lo-window").textContent = ""; return; }
    msg.hidden = true; out.hidden = false;
    var r = compute(v), gap = v.ns - v.oe;
    function flag(c, t) { flags.appendChild(el("li", c, t)); }
    if (r.have >= 1) { flag("good", "Your dates already overlap by " + plural(r.have, "day") + ". You do not need storage to bridge them." + (r.have >= v.n ? " Rent is the same whether you use one of those days or all of them." : "")); }
    else if (gap === 1) { flag("warn", "One night with no home: the old lease ends " + fmt(v.oe) + " and the new one starts " + fmt(v.ns) + ". A same-day turn needs both sets of keys on one day, so ask for a one-day change."); }
    else { flag("warn", plural(gap, "night") + " with no home between " + fmt(v.oe) + " and " + fmt(v.ns) + ". Your belongings and you both need somewhere to be."); }
    root.querySelector(".lo-window").textContent = "Each total covers the same dates: " + fmt(r.w0) + " through " + fmt(r.w1) + ". Old rent " + money(v.or) + " a month, new rent " + money(v.nr) + " a month.";

    var priced = [["A", r.A.total], ["C", r.C.total]]; if (r.B.needed && r.B.priced) { priced.push(["B", r.B.total]); }
    var low = Math.min.apply(null, priced.map(function (p) { return p[1]; }));
    var winners = priced.filter(function (p) { return p[1] === low; });
    var ready = !r.B.needed || r.B.priced;
    function tag(k) { return ready && winners.length === 1 && winners[0][0] === k ? "Lowest total on your numbers" : ""; }
    function change(o) {
      if (o.ns !== v.ns) { return "New lease starts " + fmt(o.ns) + " instead of " + fmt(v.ns) + ". Old lease ends " + fmt(o.oe) + "."; }
      if (o.oe !== v.oe) { return "Old lease runs to " + fmt(o.oe) + " instead of " + fmt(v.oe) + ". New lease starts " + fmt(o.ns) + "."; }
      return "Your dates as entered: new lease from " + fmt(o.ns) + ", old lease to " + fmt(o.oe) + ".";
    }
    out.appendChild(card(r, r.A, "Overlap the leases", change(r.A), [
      ["Old rent, prorated", money(r.A.old)], ["New rent, prorated", money(r.A.neu)], ["Days with both homes", String(r.A.both)], ["Total", money(r.A.total), "tot"]],
      ["One of the two landlords has to agree to the dates in writing.", "You pay for days you may not use.", "Still book each building's elevator. Two days means two reservations."], tag("A")));

    var bRows = r.B.needed ? [
      ["Old rent, prorated", money(r.B.old)], ["New rent, prorated", money(r.B.neu)],
      ["Storage", v.st === null ? "Add your quote" : money(v.st)], ["Extra handling", v.ha === null ? "Not entered" : money(v.ha)],
      ["Hotel", v.hn ? (v.hp === null ? "Add a nightly price" : plural(v.hn, "night") + ", " + money(r.B.hotel)) : "Not entered"],
      [r.B.priced ? "Total" : "Total so far", money(r.B.total), "tot"]] : [["Total", "Not needed", "tot"]];
    out.appendChild(card(r, r.B, "Bridge with storage", r.B.needed ? "Leases stay as entered: out by " + fmt(v.oe) + ", in from " + fmt(v.ns) + "." : "There is no gap to bridge.", bRows,
      ["Everything is loaded and unloaded twice, so there are more chances for damage.", "Ask how the mover's coverage works while goods sit in storage.", "A storage minimum or a late new unit can add to the quote you typed."], tag("B")));

    out.appendChild(card(r, r.C, "Same-day turn", change(r.C), [
      ["Old rent, prorated", money(r.C.old)], ["New rent, prorated", money(r.C.neu)], ["Days with both homes", String(r.C.both)], ["Total", money(r.C.total), "tot"]],
      ["You need elevator slots at both buildings on one day, in the right order.", "Cleaning and the walk-through have to fit behind the crew.", "On an hourly move, a late key or a held elevator runs on your clock."], tag("C")));

    var diff = round(r.A.total - r.C.total);
    root.querySelector(".lo-diff").textContent = diff > 0 ? "The longer overlap costs " + money(diff) + " more in rent than a same-day turn. That is the price of the extra " + plural(r.A.both - r.C.both, "day") + "." : "";
    root.setAttribute("data-summary", ("Lease dates: old lease ends " + fmt(v.oe) + ", new lease starts " + fmt(v.ns) + ". " + (r.have >= 1 ? "Leases overlap by " + plural(r.have, "day") + "." : plural(gap, "night") + " between leases.") + " Deciding between a " + v.n + "-day overlap, storage and a same-day move.").slice(0, 600));
    root.setAttribute("data-date", iso(v.oe));
  }

  form.addEventListener("input", render); form.addEventListener("change", render);
  form.addEventListener("submit", function (e) { e.preventDefault(); render(); });
  root.querySelector(".lo-example").addEventListener("click", function () { form.elements.old_rent.value = "1776"; form.elements.new_rent.value = "1776"; render(); });
  root.querySelector(".lo-print").addEventListener("click", function () { window.print(); });
  root.querySelector(".lo-send").addEventListener("click", function () {
    var f = document.querySelector("#quote form[data-lead]");
    if (!f) { location.href = "#quote"; return; }
    var s = root.getAttribute("data-summary"), t = new Date(), today = t.getFullYear() + "-" + ("0" + (t.getMonth() + 1)).slice(-2) + "-" + ("0" + t.getDate()).slice(-2);
    var qc = document.getElementById("quote"), tip = qc.querySelector(".tool-prefilled");
    if (s) {
      f.elements.notes.value = s;
      if (root.getAttribute("data-date") >= today) { f.elements.move_date.value = root.getAttribute("data-date"); }
      if (tip) { tip.hidden = false; }
    }
    qc.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    setTimeout(function () { f.elements.name.focus({ preventScroll: true }); }, 350);
  });
  var now = new Date();
  if (!raw("old_end")) { form.elements.old_end.value = iso(ord(now.getFullYear(), now.getMonth() + 2, 0)); }
  if (!raw("new_start")) { form.elements.new_start.value = iso(ord(now.getFullYear(), now.getMonth() + 2, 1)); }
  render();
})();
