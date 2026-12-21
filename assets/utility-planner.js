/* Lobbylane Denver utility start/stop planner. Pure client-side; nothing is sent.
   Provider facts (checked December 2026):
   - Xcel Energy: online start, stop and transfer page (co.my.xcelenergy.com/s/moving).
   - Denver Water: start/stop by phone with Customer Care, weekdays 7:30 a.m. to 5:30 p.m.; for rentals the
     landlord/owner name stays on the account and tenants can be added (landlord-tenant policy).
   - Denver trash, recycling and compost: collection day lookup on denvergov.org; multifamily buildings are covered
     by Denver's Universal Recycling and Composting Ordinance pages.
   - USPS: file up to 90 days before the move; allow at least 7 to 10 business days; forwarding lasts 12 months.
   Lead times marked "suggested" are Lobbylane planning buffers, not provider rules. */
(function () {
  "use strict";
  var root = document.getElementById("utility-planner");
  if (!root) { return; }
  var form = root.querySelector("form.ut-in");
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var L = {
    xcel: "https://co.my.xcelenergy.com/s/moving",
    water: "https://www.denverwater.org/business/services-and-information/start-or-stop-service",
    tenant: "https://www.denverwater.org/residential/services-and-information/landlord-tenant-water-service-policy",
    trash: "https://www.denvergov.org/My-Property/Recycle-Compost-Trash/Trash-Recycle-Compost-Schedules-and-Reminders",
    urco: "https://denvergov.org/My-Property/Recycle-Compost-Trash/Universal-Recycling-Composting/Multifamily",
    xfinity: "https://www.xfinity.com/support/articles/transferring-service-to-a-new-location",
    quantum: "https://www.quantumfiber.com/local/co/denver/guide-to-moving-and-transferring-utilities",
    usps: "https://www.usps.com/manage/forward.htm",
    bulky: "/trash-and-donations/"
  };
  function fmt(d) { return DAY[d.getDay()] + " " + MON[d.getMonth()] + " " + d.getDate(); }
  function add(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function iso(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function weekday(d) { while (d.getDay() === 0 || d.getDay() === 6) { d = add(d, -1); } return d; }
  function v(n) { var f = form.elements[n]; if (!f) { return ""; } if (f.length && !f.tagName) { for (var i = 0; i < f.length; i++) { if (f[i].checked) { return f[i].value; } } return ""; } return f.value; }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) { e.className = cls; } if (txt) { e.textContent = txt; } return e; }
  function clear(n) { while (n.firstChild) { n.removeChild(n.firstChild); } }

  function render() {
    var list = root.querySelector(".ut-list"), head = root.querySelector(".ut-flags");
    clear(list); clear(head);
    var dv = v("move_date");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dv)) { head.appendChild(el("li", "warn", "Pick a move date.")); return; }
    var p = dv.split("-"), M = new Date(+p[0], +p[1] - 1, +p[2]);
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var days = Math.round((M - today) / 86400000);
    var from = v("from"), to = v("to"), type = v("type"), ten = v("tenure"), gas = v("gas"), net = v("net");
    var T = [];
    function task(d, cat, txt, link, linkTxt, sug) { T.push({ d: d, cat: cat, txt: txt, link: link, lt: linkTxt, sug: !!sug }); }

    // Internet
    if (net === "building") {
      task(add(M, -21), "Internet", "Ask management which internet service the building includes and how to activate it before you arrive.", "", "", true);
    } else if (net === "transfer") {
      task(add(M, -21), "Internet", "Start the move with your current provider and book the new install for " + fmt(add(M, -1)) + " or move day. Ask management which providers are wired into the unit.", L.xfinity, "Xfinity: transfer to a new location", true);
    } else {
      task(add(M, -21), "Internet", "Ask management which providers serve the unit, compare, then book the install for " + fmt(add(M, -1)) + " or move day.", L.quantum, "Quantum Fiber: Denver moving guide", true);
    }
    // Power and gas
    var pg = gas === "no" ? "electric service" : gas === "unsure" ? "electric (and gas, if the unit has gas appliances in your name)" : "electric and gas";
    var stop = from === "denver" || from === "metro";
    task(add(M, -14), "Power and gas", (to === "denver" ? "Xcel Energy serves Denver. " : "Confirm the electric and gas provider for the new address with the landlord, HOA or listing. ") +
      "Schedule " + pg + " to start at the new place on " + fmt(add(M, -1)) + (stop ? " and to stop at the old place on " + fmt(add(M, 1)) : "") + ", so neither home goes dark on moving day.", L.xcel, "Xcel Energy: start, stop or transfer", true);
    if (from === "far") { task(add(M, -14), "Old home", "Stop power, gas and water with your old providers for " + fmt(add(M, 1)) + ".", "", "", true); }
    // Water
    if (to === "denver") {
      if (ten === "rent") {
        task(weekday(add(M, -14)), "Water", (type === "building" ? "In many buildings water is billed through the property. " : "") + "Check your lease. Denver Water keeps the landlord's or owner's name on a rental account, and tenants can be added. Ask the landlord which applies before you call.", L.tenant, "Denver Water: landlord-tenant policy", true);
      } else if (type === "building") {
        task(weekday(add(M, -14)), "Water", "Ask the HOA or manager how water is billed for your unit. If the account is yours, call Denver Water Customer Care (weekdays 7:30 a.m. to 5:30 p.m.) with the service address, billing address, phone and date.", L.water, "Denver Water: start or stop service", true);
      } else {
        task(weekday(add(M, -14)), "Water", "Call Denver Water Customer Care (weekdays 7:30 a.m. to 5:30 p.m.) to start service on " + fmt(M) + ". Have the service address, billing address, a phone number and the date ready.", L.water, "Denver Water: start or stop service", true);
      }
    } else {
      task(weekday(add(M, -14)), "Water", "Water providers differ by city. The landlord, HOA or your new city's website will name yours; set the start for " + fmt(M) + ".", "", "", true);
    }
    if (from === "denver" && ten === "own") {
      task(weekday(add(M, -14)), "Old home", "Owner leaving a Denver Water account: call Customer Care (weekdays) to stop service at the old address on " + fmt(add(M, 1)) + ".", L.water, "Denver Water: start or stop service", true);
    }
    // Trash
    if (to === "denver" && type === "house") {
      task(add(M, -7), "Trash and recycling", "Look up the collection day for the new address on Denver's schedules page, and set a reminder for your first pickup week.", L.trash, "Denver: collection schedules and reminders", true);
    } else if (to === "denver") {
      task(add(M, -7), "Trash and recycling", "Ask the property where trash, recycling and compost go, and whether boxes go to a separate spot. Denver's recycling and composting ordinance covers multifamily buildings.", L.urco, "Denver: URCO for multifamily buildings", true);
    } else {
      task(add(M, -7), "Trash and recycling", "Trash service varies by city. Ask the landlord or HOA who collects and on which day.", "", "", true);
    }
    task(add(M, -14), "Big items", "Book a bulky-item or donation pickup for anything not making the move, before the last week fills up.", L.bulky, "Lobbylane: trash and donations", true);
    // USPS
    var open = add(M, -90), by = add(M, -14);
    task(open > today ? open : today, "Mail", "Mail forwarding opens: USPS takes requests up to 90 days before the move. File by " + fmt(by) + "; USPS asks you to allow at least 7 to 10 business days after approval. Forwarding lasts 12 months.", L.usps, "USPS: change of address", false);
    task(add(M, -2), "Confirm", "Check every start and stop date against your confirmation emails, and save the confirmation numbers in one note.", "", "", false);
    task(M, "Move day", "Test water, power, stove and heat at the new place while the crew is still there, and note any meter readings you can see at both homes.", "", "", false);
    task(add(M, 1), "After", "Confirm the old accounts closed, and give your landlord or HOA your forwarding address in writing for deposits and final bills.", "", "", false);
    T.sort(function (x, y) { return x.d - y.d; });

    var late = 0;
    T.forEach(function (x) {
      var past = x.d < today && x.cat !== "After";
      if (past) { late++; }
      var li = el("li", "ut-t" + (past ? " late" : +x.d === +today ? " now" : ""));
      li.appendChild(el("span", "ut-d", past ? "Do now" : +x.d === +today ? "Today" : fmt(x.d)));
      var body = el("div", "ut-b");
      var h = el("p", "ut-c", x.cat + (x.sug ? " · suggested date" : ""));
      body.appendChild(h);
      body.appendChild(el("p", "", x.txt));
      if (x.link) { var a = el("a", "", x.lt); a.href = x.link; if (x.link.charAt(0) !== "/") { a.rel = "noopener"; } body.appendChild(a); }
      li.appendChild(body); list.appendChild(li);
    });
    function flag(cls, t) { head.appendChild(el("li", cls, t)); }
    if (days < 0) { flag("bad", "That date has passed. Pick your move date."); }
    else {
      flag(days < 14 ? "warn" : "good", days === 0 ? "Move day is today." : days + " day" + (days > 1 ? "s" : "") + " to move day.");
      if (late) { flag("bad", late + " step" + (late > 1 ? "s are" : " is") + " already past the suggested date. Do those first, starting with internet and power."); }
      if (M.getDay() === 0 || M.getDay() === 6) { flag("warn", "Weekend move: Denver Water takes phone requests on weekdays only, so make that call by Friday."); }
    }
    root.querySelector(".ut-printdate").textContent = fmt(M) + ", " + M.getFullYear();
    var lab = { denver: "Denver", metro: "another metro city", far: "out of state", none: "no current utilities" };
    var sum = "Utility plan for move " + fmt(M) + ": from " + lab[from] + " to " + lab[to] + " " + (type === "building" ? "apartment/condo building" : "house or small building") + ", " + (ten === "rent" ? "renting" : "owning") + ". Internet booking by " + fmt(add(M, -21)) + "; power start " + fmt(add(M, -1)) + ".";
    root.setAttribute("data-summary", sum.slice(0, 600));
    root.setAttribute("data-date", dv);
  }

  form.addEventListener("change", render);
  form.addEventListener("input", render);
  form.addEventListener("submit", function (e) { e.preventDefault(); render(); });
  root.querySelector(".ut-print").addEventListener("click", function () { window.print(); });
  root.querySelector(".ut-send").addEventListener("click", function () {
    var f = document.querySelector("#quote form[data-lead]");
    if (!f) { location.href = "#quote"; return; }
    if (f.elements.notes) { f.elements.notes.value = root.getAttribute("data-summary") || ""; }
    if (f.elements.move_date && root.getAttribute("data-date")) { f.elements.move_date.value = root.getAttribute("data-date"); }
    var qc = document.getElementById("quote"), tip = qc.querySelector(".tool-prefilled"); if (tip) { tip.hidden = false; }
    qc.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    if (f.elements.name) { setTimeout(function () { f.elements.name.focus({ preventScroll: true }); }, 350); }
  });
  var di = form.elements.move_date, now = new Date();
  if (!di.value) { di.value = iso(add(now, 30)); }
  render();
})();
