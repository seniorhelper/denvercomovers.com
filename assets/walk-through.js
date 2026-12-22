/* Lobbylane walk-through photo checklist. Runs in the browser: no network. The record is kept only in this
   browser's localStorage under the key below, until the visitor presses Clear. No photos are read or stored. */
(function () {
  "use strict";
  var root = document.getElementById("walk-through");
  if (!root) { return; }
  var KEY = "lobbylane-walk-through-v1";
  var form = root.querySelector("form.wt-top"), host = root.querySelector(".wt-rooms"), sum = root.querySelector(".wt-sum"), note = root.querySelector(".wt-saved");
  var COND = ["Not checked", "Same as move-in", "Light wear", "Needs cleaning", "Damage to report"];
  var BASE = [["walls", "Walls and ceiling: each wall, straight on"], ["floor", "Floor or carpet: whole floor, then edges and doorways"], ["windows", "Windows, screens and blinds: open and closed"], ["door", "Door, lock and trim"], ["lights", "Lights, switches and outlets"]];
  var ROOMS = {
    entry: ["Entry and hall", [["front", "Front door, lock and peephole, both sides"], ["alarms", "Thermostat, smoke and carbon monoxide alarms"], ["closet", "Coat closet: shelf, rod and floor"]]],
    living: ["Living and dining area", [["fixtures", "Built-ins, ceiling fan or fireplace, if any"]]],
    kitchen: ["Kitchen", [["counters", "Counters, sink and faucet, with the water running"], ["cabinets", "Cabinets and drawers, open"], ["stove", "Stove, oven interior and hood"], ["fridge", "Fridge and freezer, inside and behind the door seals"], ["dish", "Dishwasher and microwave, open"]]],
    bed: ["Bedroom", [["closet", "Closet: shelves, rods, doors and floor"]]],
    bath: ["Bathroom", [["tub", "Tub or shower, tile, caulk and drain"], ["toilet", "Toilet, sink and faucet, plus the floor around them"], ["vanity", "Vanity, mirror and medicine cabinet, open"], ["fan", "Exhaust fan, towel bars and hooks"]]],
    laundry: ["Laundry", [["machines", "Washer and dryer, drums, lint trap and hoses"]]],
    balcony: ["Balcony or patio", [["deck", "Deck floor, rail and drain"], ["slider", "Sliding door, track and screen"]]],
    storage: ["Storage unit or parking space", [["space", "Space empty and swept, with the unit number showing"], ["gate", "Door, lock or gate"]]],
    keys: ["Keys and handover", [["keys", "Door keys laid out and counted"], ["fobs", "Fobs, garage remotes and parking tags"], ["mail", "Mailbox key and mailbox, empty"], ["meters", "Any meters you can see, with the numbers readable"]]]
  };
  var NOBASE = { balcony: 1, storage: 1, keys: 1 };
  var state = { meta: { beds: "1", baths: "1" }, items: {}, dates: {} }, canSave = true, asked = false;

  function el(t, c, x) { var e = document.createElement(t); if (c) { e.className = c; } if (x != null) { e.textContent = x; } return e; }
  function clear(n) { while (n.firstChild) { n.removeChild(n.firstChild); } }
  function today() { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function obj(x) { return x && typeof x === "object" && !Array.isArray(x) ? x : {}; }
  function load() {
    try {
      var s = JSON.parse(window.localStorage.getItem(KEY) || "null");
      if (s) { state.meta = obj(s.meta); state.items = obj(s.items); state.dates = obj(s.dates); note.textContent = "Saved in this browser only."; }
    } catch (e) { /* unreadable or blocked: start with an empty record */ }
  }
  function save() {
    try { window.localStorage.setItem(KEY, JSON.stringify(state)); canSave = true; } catch (e) { canSave = false; }
    note.textContent = canSave ? "Saved in this browser only." : "This browser is blocking storage. Print before you close the page or the record is lost.";
  }
  function rooms() {
    var m = state.meta, list = [["entry", "entry"], ["living", "living"], ["kitchen", "kitchen"]], i, b = Number(m.beds), t = Number(m.baths);
    for (i = 1; i <= b; i++) { list.push(["bed" + i, "bed", i]); }
    for (i = 1; i <= t; i++) { list.push(["bath" + i, "bath", i]); }
    ["laundry", "balcony", "storage"].forEach(function (k) { if (m[k]) { list.push([k, k]); } });
    list.push(["keys", "keys"]);
    return list.map(function (x) {
      var def = ROOMS[x[1]], many = x[1] === "bed" ? b > 1 : x[1] === "bath" ? t > 1 : false;
      return { id: x[0], name: def[0] + (many ? " " + x[2] : ""), items: (NOBASE[x[1]] ? [] : BASE).concat(def[1]) };
    });
  }
  function rec(id) { if (!state.items[id] || typeof state.items[id] !== "object") { state.items[id] = { c: 0, p: false, n: "" }; } return state.items[id]; }
  function peek(id) { return obj(state.items[id]); }

  function tally() {
    var all = 0, shot = 0, seen = 0, issues = [];
    rooms().forEach(function (r) {
      var n = 0;
      r.items.forEach(function (it) { var x = peek(r.id + "." + it[0]); all++; if (x.p) { shot++; n++; } if (x.c > 0) { seen++; } if (x.c >= 3) { issues.push(r.name + ", " + it[1].split(":")[0].toLowerCase() + ": " + COND[x.c].toLowerCase()); } });
      var c = host.querySelector('[data-count-for="' + r.id + '"]'); if (c) { c.textContent = n + " of " + r.items.length + " photographed"; }
    });
    sum.querySelector(".wt-num").textContent = shot + " of " + all + " items photographed, " + seen + " checked.";
    var ul = sum.querySelector(".wt-issues"); clear(ul);
    issues.forEach(function (t) { ul.appendChild(el("li", "", t)); });
    sum.querySelector(".wt-issue-h").hidden = !issues.length;
    sum.querySelector(".wt-fill").style.setProperty("--w", (all ? shot / all * 100 : 0).toFixed(1) + "%");
  }

  function row(r, it) {
    var id = r.id + "." + it[0], x = peek(id), base = "wt-" + r.id + "-" + it[0];
    var li = el("li", "wt-row");
    var name = el("p", "wt-name", it[1]); name.id = base + "-t"; li.appendChild(name);
    var cl = el("label", "wt-c", "Condition"); cl.htmlFor = base + "-c";
    var s = el("select"); s.id = base + "-c"; s.setAttribute("aria-describedby", name.id);
    COND.forEach(function (c, i) { var o = el("option", "", c); o.value = String(i); s.appendChild(o); });
    s.value = COND[x.c] ? String(x.c) : "0"; cl.appendChild(s); li.appendChild(cl);
    var pl = el("label", "wt-p"), cb = el("input"); cb.type = "checkbox"; cb.id = base + "-p"; cb.checked = !!x.p; cb.setAttribute("aria-describedby", name.id);
    pl.appendChild(cb); pl.appendChild(document.createTextNode(" Photo taken")); li.appendChild(pl);
    var nl = el("label", "wt-n", "Note"); nl.htmlFor = base + "-n";
    var n = el("input"); n.type = "text"; n.id = base + "-n"; n.maxLength = 200; n.value = typeof x.n === "string" ? x.n : ""; n.setAttribute("aria-describedby", name.id);
    var pv = el("span", "wt-pv", n.value); nl.appendChild(n); nl.appendChild(pv); li.appendChild(nl);
    s.addEventListener("change", function () { rec(id).c = Number(s.value); save(); tally(); });
    cb.addEventListener("change", function () {
      rec(id).p = cb.checked;
      if (cb.checked && !state.dates[r.id]) { state.dates[r.id] = today(); var d = document.getElementById("wt-date-" + r.id); if (d) { d.value = state.dates[r.id]; } }
      save(); tally();
    });
    n.addEventListener("input", function () { rec(id).n = n.value; pv.textContent = n.value; save(); });
    return li;
  }

  function draw() {
    var open = {}; Array.prototype.forEach.call(host.querySelectorAll("details"), function (d) { open[d.id] = d.open; });
    var first = !host.firstChild; clear(host);
    rooms().forEach(function (r, i) {
      var d = el("details", "wt-room"); d.id = "wt-room-" + r.id; d.open = first ? i === 0 : !!open[d.id];
      var s = el("summary"); s.appendChild(el("span", "wt-rn", r.name)); var c = el("span", "wt-rc"); c.setAttribute("data-count-for", r.id); s.appendChild(c); d.appendChild(s);
      var dl = el("label", "wt-rd", "Date photographed"), di = el("input"); di.type = "date"; di.id = "wt-date-" + r.id; di.value = typeof state.dates[r.id] === "string" ? state.dates[r.id] : "";
      di.addEventListener("change", function () { state.dates[r.id] = di.value; save(); });
      dl.htmlFor = di.id; dl.appendChild(di); d.appendChild(dl);
      var ul = el("ul", "wt-list"); r.items.forEach(function (it) { ul.appendChild(row(r, it)); }); d.appendChild(ul); host.appendChild(d);
    });
    tally();
  }
  function fill() {
    Array.prototype.forEach.call(form.elements, function (f) {
      if (!f.name) { return; }
      var v = state.meta[f.name];
      if (f.type === "checkbox") { f.checked = !!v; } else if (f.tagName === "SELECT") { f.value = v == null ? "1" : String(v); if (f.selectedIndex < 0) { f.value = "1"; } state.meta[f.name] = f.value; } else { f.value = typeof v === "string" ? v : ""; }
    });
  }
  form.addEventListener("submit", function (e) { e.preventDefault(); });
  form.addEventListener("input", function (e) {
    var f = e.target; if (!f.name) { return; }
    state.meta[f.name] = f.type === "checkbox" ? f.checked : f.value; save();
    if (f.type === "checkbox" || f.tagName === "SELECT") { draw(); }
  });
  function openAll() { Array.prototype.forEach.call(host.querySelectorAll("details"), function (d) { d.open = true; }); }
  window.addEventListener("beforeprint", openAll);
  root.querySelector(".wt-print").addEventListener("click", function () { openAll(); window.print(); });
  root.querySelector(".wt-open").addEventListener("click", openAll);
  var clr = root.querySelector(".wt-clear");
  function calmDown() { asked = false; clr.textContent = "Clear"; }
  clr.addEventListener("click", function () {
    if (!asked) { asked = true; clr.textContent = "Press again to erase everything"; return; }
    state = { meta: { beds: "1", baths: "1" }, items: {}, dates: {} };
    try { window.localStorage.removeItem(KEY); } catch (e) { /* nothing was stored */ }
    clear(host); fill(); draw(); calmDown(); note.textContent = "Cleared. Nothing is stored now.";
  });
  clr.addEventListener("blur", calmDown);
  load(); fill(); draw();
})();
