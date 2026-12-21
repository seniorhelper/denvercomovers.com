/* Lobbylane move-day access planner: curb, elevator and insurance-certificate deadlines for both buildings.
   Pure client-side. City facts (checked December 2026):
   - Meter bagging requests take up to 72 hours to process; submit at least 1 week ahead (Denver DOTI Street Occupancy page and Street Parking page).
   - Meters are free on Sundays and these listed city holidays: New Year's Day, MLK Day (3rd Mon Jan), Presidents' Birthday (3rd Mon Feb),
     Cesar Chavez Day (last Mon Mar), Memorial Day (last Mon May), Juneteenth (Jun 19), Independence Day (Jul 4), Labor Day (1st Mon Sep),
     Veterans Day (Nov 11), Thanksgiving (4th Thu Nov), Christmas (Dec 25) (Denver Street Parking page).
   - Containers, dumpsters and roll-offs in the right of way require a permit (DOTI Right-of-Way permits list, DOTIPT-104.1). */
(function () {
  "use strict";
  var root = document.getElementById("access-planner");
  if (!root) { return; }
  var form = root.querySelector("form.lb-in");
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  function fmt(d) { return DAY[d.getDay()] + " " + MON[d.getMonth()] + " " + d.getDate(); }
  function add(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function iso(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function v(n) { var f = form.elements[n]; if (!f) { return ""; } if (f.length && !f.tagName) { for (var i = 0; i < f.length; i++) { if (f[i].checked) { return f[i].value; } } return ""; } return f.type === "checkbox" ? (f.checked ? f.value : "") : f.value; }

  function nthWeekday(y, m, wd, n) { var d = new Date(y, m, 1); var off = (wd - d.getDay() + 7) % 7; return new Date(y, m, 1 + off + (n - 1) * 7); }
  function lastWeekday(y, m, wd) { var d = new Date(y, m + 1, 0); var off = (d.getDay() - wd + 7) % 7; return new Date(y, m + 1, 0 - off); }
  function holiday(d) {
    var y = d.getFullYear(), k = iso(d);
    var list = [
      [new Date(y, 0, 1), "New Year's Day"], [nthWeekday(y, 0, 1, 3), "Martin Luther King Jr. Day"], [nthWeekday(y, 1, 1, 3), "Presidents' Birthday"],
      [lastWeekday(y, 2, 1), "Cesar Chavez Day"], [lastWeekday(y, 4, 1), "Memorial Day"], [new Date(y, 5, 19), "Juneteenth"], [new Date(y, 6, 4), "Independence Day"],
      [nthWeekday(y, 8, 1, 1), "Labor Day"], [new Date(y, 10, 11), "Veterans Day"], [nthWeekday(y, 10, 4, 4), "Thanksgiving Day"], [new Date(y, 11, 25), "Christmas Day"]
    ];
    for (var i = 0; i < list.length; i++) { if (iso(list[i][0]) === k) { return list[i][1]; } }
    return "";
  }

  var CURB = { dock: "Building dock or lot", meter: "Metered street", rpp: "Residential permit block", alley: "Alley", drive: "Driveway or private lot" };
  var LIFT = { none: "No elevator (walk-up or ground floor)", shared: "Shared passenger elevator", freight: "Freight elevator by reservation" };

  function sideTasks(side, label, move, today, out) {
    var curb = v(side + "_curb"), lift = v(side + "_lift"), coi = v(side + "_coi");
    var nd = parseInt(v(side + "_days"), 10);
    var t = [];
    t.push({ d: today, k: "now", txt: label + ": ask management for the move policy in writing (allowed days and hours, fees, deposit, protection rules)." });
    if (lift === "freight" || lift === "shared") {
      t.push({ d: today, k: "now", txt: label + ": reserve the " + (lift === "freight" ? "freight elevator" : "elevator") + " for " + fmt(move) + " and ask how long the slot is and whether it is yours alone." });
    }
    if (coi === "yes" || coi === "unsure") {
      var due = !isNaN(nd) && nd > 0 ? add(move, -nd) : null;
      t.push({ d: due || today, k: due && due < today ? "late" : "coi", txt: label + ": " + (coi === "unsure" ? "ask whether the building needs a certificate of insurance from the mover. If so, " : "") +
        "send the building's exact certificate wording to the mover; it comes from the mover's insurance agent, so it is not instant." + (due ? " The building's deadline (" + nd + " days before) is " + fmt(due) + "; give move notice by then too." : " Ask the building how many days ahead it must arrive.") });
    }
    if (!isNaN(nd) && nd > 0 && coi === "no") {
      var nb = add(move, -nd);
      t.push({ d: nb, k: nb < today ? "late" : "date", txt: label + ": building notice period is " + nd + " day" + (nd > 1 ? "s" : "") + "; notice is due by " + fmt(nb) + "." });
    }
    if (curb === "meter") {
      var bag = add(move, -7);
      t.push({ d: bag, k: bag < today ? "late" : "city", txt: label + ": request meter bagging through Denver by " + fmt(bag) + ". The city says requests take up to 72 hours to process and should go in at least a week ahead." });
    }
    if (curb === "rpp") {
      t.push({ d: today, k: "city", txt: label + ": read the posted visitor time limits on the block. A truck is a visitor; ask the city whether a permit would let it stay longer." });
    }
    if (curb === "alley") {
      t.push({ d: today, k: "now", txt: label + ": check alley width and trash pickup day, and confirm with management that alley loading is allowed." });
    }
    if (curb === "dock") {
      t.push({ d: today, k: "now", txt: label + ": get the dock hours and the maximum truck length and height, and pass them to the mover." });
    }
    t.forEach(function (x) { out.push(x); });
    return { curb: curb, lift: lift, coi: coi };
  }

  function render() {
    var list = root.querySelector(".lb-list"), head = root.querySelector(".lb-flags");
    while (list.firstChild) { list.removeChild(list.firstChild); }
    while (head.firstChild) { head.removeChild(head.firstChild); }
    var dv = v("move_date");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dv)) { root.querySelector(".lb-count").textContent = "Pick a move date."; return; }
    var p = dv.split("-"), move = new Date(+p[0], +p[1] - 1, +p[2]);
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var days = Math.round((move - today) / 86400000);
    if (days < 0) { root.querySelector(".lb-count").textContent = "That date has passed."; return; }
    root.querySelector(".lb-count").textContent = days === 0 ? "Move day is today" : days + " day" + (days > 1 ? "s" : "") + " to move day";
    var tasks = [];
    var a = sideTasks("out", "Moving out", move, today, tasks);
    var b = sideTasks("in", "Moving in", move, today, tasks);
    if (v("container")) {
      tasks.push({ d: today, k: "city", txt: "Portable container on the street: Denver's right-of-way permit list says containers, dumpsters and roll-offs require a permit. Apply through Denver E-Permits before it is delivered." });
    }
    tasks.push({ d: add(move, -2), k: "date", txt: "Both buildings: reconfirm elevator times and send the mover this access sheet (dock height, truck spot, slot times)." });
    tasks.push({ d: move, k: "day", txt: "Move day: one person owns the curb, meets the truck and keeps the permit or meter confirmation on a phone. Photograph lobby, halls and elevator before the first box moves." });
    tasks.sort(function (x, y) { return x.d - y.d; });

    function flag(cls, txt) { var li = document.createElement("li"); li.className = cls; li.textContent = txt; head.appendChild(li); }
    var hol = holiday(move);
    if (move.getDay() === 0 || hol) { flag("good", (hol ? hol : "Sunday") + ": Denver meters are free" + (hol ? " on this listed city holiday" : " on Sundays") + ". Free does not mean empty, and both buildings must allow the move that day."); }
    var last = new Date(move.getFullYear(), move.getMonth() + 1, 0).getDate();
    if (last - move.getDate() <= 2 || move.getDate() <= 1) { flag("warn", "Month-end turnover: elevator slots and loading zones fill first around the 1st. Book both buildings today."); }
    if ((a.curb === "meter" || b.curb === "meter") && days < 7) { flag("bad", "Under a week out: the city asks for meter bagging requests at least a week ahead. Call Denver 311 now and plan a backup curb spot."); }
    var late = tasks.filter(function (x) { return x.k === "late"; }).length;
    if (late) { flag("bad", late + " deadline" + (late > 1 ? "s have" : " has") + " already passed. Call the building today and ask what is still possible."); }
    if (!head.firstChild) { flag("good", "No timing conflicts found for this date. Work down the list."); }

    tasks.forEach(function (x, i) {
      var li = document.createElement("li"); li.className = "lb-t " + (x.k !== "late" && +x.d <= +today ? "now" : x.k);
      var d = document.createElement("span"); d.className = "lb-d"; d.textContent = x.k === "late" ? "Past due" : (x.k === "now" || +x.d <= +today) ? "Now" : fmt(x.d);
      var cb = document.createElement("input"); cb.type = "checkbox"; cb.id = "lb-t" + i;
      var lb = document.createElement("label"); lb.htmlFor = cb.id; lb.textContent = x.txt;
      li.appendChild(d); li.appendChild(cb); li.appendChild(lb); list.appendChild(li);
    });
    // access sheet
    var sheet = root.querySelector(".lb-sheet-body");
    while (sheet.firstChild) { sheet.removeChild(sheet.firstChild); }
    [["Moving out", "out", a], ["Moving in", "in", b]].forEach(function (s) {
      var col = document.createElement("div"); col.className = "lb-col";
      var h = document.createElement("h4"); h.textContent = s[0]; col.appendChild(h);
      var dl = document.createElement("dl");
      [["Truck spot", CURB[s[2].curb]], ["Elevator", LIFT[s[2].lift]], ["Insurance certificate", s[2].coi === "yes" ? "Required" : s[2].coi === "no" ? "Not required" : "Ask the building"]].forEach(function (r) {
        var dt = document.createElement("dt"); dt.textContent = r[0]; var dd = document.createElement("dd"); dd.textContent = r[1]; dl.appendChild(dt); dl.appendChild(dd);
      });
      col.appendChild(dl); sheet.appendChild(col);
    });
    root.querySelector(".lb-sheet-date").textContent = fmt(move) + ", " + move.getFullYear();
    var sum = "Access planner, move " + fmt(move) + ". Out: " + CURB[a.curb] + "; " + LIFT[a.lift] + "; COI " + a.coi + ". In: " + CURB[b.curb] + "; " + LIFT[b.lift] + "; COI " + b.coi + "." + (v("container") ? " Container on street." : "");
    root.setAttribute("data-summary", sum.slice(0, 600));
    root.setAttribute("data-date", dv);
  }

  form.addEventListener("change", render);
  form.addEventListener("input", render);
  form.addEventListener("submit", function (e) { e.preventDefault(); render(); });
  root.querySelector(".lb-print").addEventListener("click", function () { window.print(); });
  root.querySelector(".lb-send").addEventListener("click", function () {
    var f = document.querySelector("#quote form[data-lead]");
    if (!f) { location.href = "#quote"; return; }
    if (f.elements.notes) { f.elements.notes.value = root.getAttribute("data-summary") || ""; }
    if (f.elements.move_date && root.getAttribute("data-date")) { f.elements.move_date.value = root.getAttribute("data-date"); }
    var qc = document.getElementById("quote"), tip = qc.querySelector(".lb-prefilled"); if (tip) { tip.hidden = false; }
    qc.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    if (f.elements.name) { setTimeout(function () { f.elements.name.focus({ preventScroll: true }); }, 350); }
  });
  var di = form.elements.move_date, now = new Date();
  di.min = iso(now);
  if (!di.value) { di.value = iso(add(now, 21)); }
  render();
})();
