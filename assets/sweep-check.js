/* Lobbylane sweep-day check: compares a move date and loading window with the street sweeping
   sign the user copies for each building. Pure client-side; nothing is looked up or sent. */
(function () {
  "use strict";
  var root = document.getElementById("sweep-check");
  if (!root) { return; }
  var form = root.querySelector("form.ss-in");
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var DAYL = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var WK = ["", "1st", "2nd", "3rd", "4th", "every"];
  function fmt(d) { return DAY[d.getDay()] + " " + MON[d.getMonth()] + " " + d.getDate(); }
  function hr(h) { h = +h; return (h % 12 || 12) + (h < 12 ? " a.m." : " p.m."); }
  function iso(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function val(n) { var f = form.elements[n]; return f ? f.value : ""; }
  function weeks(side) {
    var out = [];
    Array.prototype.forEach.call(form.querySelectorAll('input[name="' + side + '_wk"]'), function (c) { if (c.checked) { out.push(+c.value); } });
    return out;
  }
  function inSeason(m, m1, m2) { return m1 <= m2 ? (m >= m1 && m <= m2) : (m >= m1 || m <= m2); }
  function sweepDates(y, m, wd, wks) {
    var out = [], d = new Date(y, m, 1), n = 0;
    while (d.getMonth() === m) {
      if (d.getDay() === wd) { n++; if (wks.indexOf(5) > -1 || wks.indexOf(n) > -1) { out.push(new Date(d)); } }
      d = new Date(y, m, d.getDate() + 1);
    }
    return out;
  }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) { e.className = cls; } if (txt) { e.textContent = txt; } return e; }
  function clear(n) { while (n.firstChild) { n.removeChild(n.firstChild); } }

  function side(sideKey, label, move, start, end) {
    var has = val(sideKey + "_has");
    var box = form.querySelector('.ss-side[data-side="' + sideKey + '"] .ss-sign');
    box.hidden = has !== "yes";
    var r = { label: label, has: has, dates: [], clash: false, text: "" };
    if (has !== "yes") { return r; }
    var wd = +val(sideKey + "_day"), f = +val(sideKey + "_from"), t = +val(sideKey + "_to");
    var m1 = +val(sideKey + "_m1"), m2 = +val(sideKey + "_m2"), wks = weeks(sideKey);
    r.win = [f, t]; r.wd = wd; r.wks = wks;
    r.season = inSeason(move.getMonth(), m1, m2);
    if (!wks.length) { r.nowk = true; return r; }
    if (t <= f) { r.badhours = true; return r; }
    r.dates = r.season ? sweepDates(move.getFullYear(), move.getMonth(), wd, wks) : [];
    var onDay = r.dates.some(function (d) { return iso(d) === iso(move); });
    r.onDay = onDay;
    r.clash = onDay && start < t && end > f;
    r.text = (wks.indexOf(5) > -1 ? "every " : wks.map(function (w) { return WK[w]; }).join(" and ") + " ") + DAYL[wd] + ", " + hr(f) + " to " + hr(t);
    return r;
  }

  function render() {
    var flags = root.querySelector(".ss-flags"), list = root.querySelector(".ss-list"), todo = root.querySelector(".ss-do");
    clear(flags); clear(list); clear(todo);
    var dv = val("move_date");
    function flag(cls, txt) { var li = el("li", cls, txt); flags.appendChild(li); }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dv)) { flag("warn", "Pick a move date."); return; }
    var p = dv.split("-"), move = new Date(+p[0], +p[1] - 1, +p[2]);
    var start = +val("start"), end = Math.min(24, start + (+val("len")));
    var a = side("out", "Moving out", move, start, end), b = side("in", "Moving in", move, start, end);
    var clashes = [];
    [a, b].forEach(function (s) {
      if (s.has === "unsure") { flag("warn", s.label + ": sign not checked yet. Walk the block and copy any sweeping sign before you book."); return; }
      if (s.has === "no") { return; }
      if (s.nowk) { flag("warn", s.label + ": tick the week of the month shown on the sign."); return; }
      if (s.badhours) { flag("warn", s.label + ": the end time must be after the start time."); return; }
      if (!s.season) { flag("good", s.label + ": " + MON[move.getMonth()] + " is outside the months on your sign. No sweep that month."); return; }
      if (s.clash) { clashes.push(s); flag("bad", s.label + ": the sweep (" + hr(s.win[0]) + " to " + hr(s.win[1]) + ") overlaps your loading window on " + fmt(move) + "."); }
      else if (s.onDay) { flag("warn", s.label + ": there is a sweep on " + fmt(move) + ", outside your loading window. Keep the crew's start time, and keep the truck off that curb during " + hr(s.win[0]) + " to " + hr(s.win[1]) + "."); }
      else { flag("good", s.label + ": no sweep on " + fmt(move) + "."); }
      s.dates.forEach(function (d) {
        var li = el("li", "ss-t" + (iso(d) === iso(move) ? (s.clash ? " clash" : " same") : ""));
        li.appendChild(el("span", "ss-d", fmt(d)));
        li.appendChild(el("span", "", s.label + ": " + hr(s.win[0]) + " to " + hr(s.win[1])));
        list.appendChild(li);
      });
    });
    if (!list.firstChild) { list.appendChild(el("li", "ss-none", "No sweeps from the signs you entered in " + MON[move.getMonth()] + ".")); }
    if (!flags.firstChild) { flag("good", "Nothing to plan around. Keep the sign photos for moving day."); }

    function add(t) { todo.appendChild(el("li", "", t)); }
    if (clashes.length) {
      var latest = Math.max.apply(null, clashes.map(function (s) { return s.win[1]; }));
      add("Start the crew at " + hr(latest) + " or later, after the sweep ends, if both buildings allow it.");
      var alt = [], d;
      for (var i = 1; i <= 10 && alt.length < 3; i++) {
        [1, -1].forEach(function (sg) {
          d = new Date(move.getFullYear(), move.getMonth(), move.getDate() + sg * i);
          var ok = [a, b].every(function (s) { if (s.has !== "yes" || !s.text) { return true; } var ds = sweepDates(d.getFullYear(), d.getMonth(), s.wd, s.wks); var mo = +val(s === a ? "out_m1" : "in_m1"), mt = +val(s === a ? "out_m2" : "in_m2"); return !inSeason(d.getMonth(), mo, mt) || !ds.some(function (x) { return iso(x) === iso(d); }); });
          if (ok && alt.length < 3 && d >= new Date(new Date().setHours(0, 0, 0, 0)) && alt.indexOf(fmt(d)) < 0) { alt.push(fmt(d)); }
        });
      }
      if (alt.length) { add("Or move the date. Closest days with no sweep on your signs: " + alt.join(", ") + "."); }
      add("Tell the mover the sweep hours in your quote request so the arrival time and the carry are planned.");
    } else {
      add("Put the sweep days in your quote request anyway; a mover may plan a second day or a later start.");
    }
    add("If you need a reserved curb spot, request meter bagging at least a week ahead and mention any sweep that day.");
    add("Photograph both signs and keep the photos with your permit or meter confirmation on moving day.");

    var sum = "Sweep check, move " + fmt(move) + ", crew " + hr(start) + " for about " + val("len") + " hrs. " +
      [a, b].map(function (s) { return s.label + ": " + (s.has === "yes" && s.text ? s.text + (s.clash ? " (CLASH)" : "") : s.has === "no" ? "no sign" : "sign not checked"); }).join(". ").replace(/\.$/, "") + ".";
    root.setAttribute("data-summary", sum.slice(0, 600));
    root.setAttribute("data-date", dv);
  }

  form.addEventListener("change", render);
  form.addEventListener("input", render);
  form.addEventListener("submit", function (e) { e.preventDefault(); render(); });
  root.querySelector(".ss-print").addEventListener("click", function () { window.print(); });
  root.querySelector(".ss-send").addEventListener("click", function () {
    var f = document.querySelector("#quote form[data-lead]");
    if (!f) { location.href = "#quote"; return; }
    if (f.elements.notes) { f.elements.notes.value = root.getAttribute("data-summary") || ""; }
    if (f.elements.move_date && root.getAttribute("data-date")) { f.elements.move_date.value = root.getAttribute("data-date"); }
    var qc = document.getElementById("quote"), tip = qc.querySelector(".tool-prefilled"); if (tip) { tip.hidden = false; }
    qc.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    if (f.elements.name) { setTimeout(function () { f.elements.name.focus({ preventScroll: true }); }, 350); }
  });
  var di = form.elements.move_date, now = new Date();
  if (!di.value) { var d0 = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 21); di.value = iso(d0); }
  render();
})();
