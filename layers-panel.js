// workspace/whereisthesun/layers-panel.js
/* SUNNY layers sidebar (opt94/opt192/opt231). An arrow tab on the left edge folds a Windy-style panel in
 * and out. Every layer is one row: icon, name, on/off switch, grouped by type. Older layers
 * keep a hidden input as their saved state (the row flips it). This panel is the only place that
 * switches map layers. Open/closed and each layer's state are saved. */
(() => {
  "use strict";
  var GROUPS = ["Weather", "Sky & Space", "Earth", "Human impact", "Ocean", "Science", "Transmission", "Travel", "Civic", "Outdoors", "History", "Fun & Games"];
  var defs = [];
  var map = null;
  var panel = null;
  var rows = {};
  var memoryState = new Map();
  function saveState(id, on) {
    try {
      localStorage.setItem("sunny-L-" + id, on ? "1" : "0");
      memoryState.delete(id);
    } catch (e) {
      keepFailure(e, ["QuotaExceededError", "SecurityError"]);
      memoryState.set(id, !!on);
    }
  }
  function saved(id, dflt) {
    if (memoryState.has(id)) return memoryState.get(id);
    try {
      var v = localStorage.getItem("sunny-L-" + id);
      return v == null ? dflt : v === "1";
    } catch (e) {
      return dflt;
    }
  }
  /* t443: a locked layer (d.lock, a password) stays off until the password is typed once on this device. A curtain, not security */
  var unlockedNow = new Set();
  var unlocked = (d) => {
    if (!d.lock || unlockedNow.has(d.id)) return true;
    try { return localStorage.getItem("sunny-unlock-" + d.id) === "1"; }
    catch (e) { keepFailure(e, ["QuotaExceededError", "SecurityError"]); return false; }
  };
  function askLock(d, done) {
    var bg = el("div", "lp-lock-bg"), box = el("form", "lp-lock");
    box.innerHTML = html`<b>${d.name}</b><small>Type the password to show this layer.</small><input type="password" autocomplete="off" aria-label="Password">
      <span class="lp-lock-err" hidden>Wrong password</span><span class="lp-lock-btns"><button type="button" class="lp-lock-no">Cancel</button><button type="submit">Unlock</button></span>`;
    bg.appendChild(box); document.body.appendChild(bg);
    var inp = mustFind(box, "input"), close = (ok) => { bg.remove(); done(ok); };
    mustFind(box, ".lp-lock-no").addEventListener("click", () => { close(false); });
    bg.addEventListener("click", (ev) => { if (ev.target === bg) close(false); });
    box.addEventListener("submit", (ev) => {
      ev.preventDefault();
      if (inp.value.trim().toLowerCase() === String(d.lock).toLowerCase()) {
        try { localStorage.setItem("sunny-unlock-" + d.id, "1"); } catch (e) { keepFailure(e, ["QuotaExceededError", "SecurityError"]); }
        unlockedNow.add(d.id);
        close(true);
      } else { mustFind(box, ".lp-lock-err").hidden = false; inp.value = ""; inp.focus(); }
    });
    setTimeout(() => { inp.focus(); }, 30);
  }
  function isOn(d) {
    if (!unlocked(d)) return false;
    return d.get ? !!d.get() : saved(d.id, false); /* opt153: every layer starts off; only a saved "1" turns it on */
  }
  function setOn(d, on) {
    if (on && !unlocked(d)) {
      askLock(d, (ok) => { if (ok) setOn(d, true); else refresh(); });
      refresh();
      return;
    }
    if (d.set) d.set(on);
    else {
      saveState(d.id, on);
      var t = document.getElementById("toggle-L-" + d.id);
      if (t) t.checked = on;
      if (map && d.apply) d.apply(map, on);
    }
    if (!on && window.SunnyInfo && window.SunnyInfo.prune) { /* t382u: its open info card goes too (some layers hide a moment later) */
      window.SunnyInfo.prune();
      setTimeout(window.SunnyInfo.prune, 400);
    }
    refresh();
  }
  function add(d) {
    if (window.SunnyLayersReset && !d.set) { try { localStorage.setItem("sunny-L-" + d.id, "0"); } catch (e) { keepFailure(e, ["QuotaExceededError", "SecurityError"]); } } /* opt153 one-time reset */
    defs.push(d);
    if (panel) build();
    if (map && d.attach) d.attach(map, isOn(d));
  }
  function refresh() {
    defs.forEach((d) => {
      var r = rows[d.id];
      if (!r) return;
      var on = isOn(d);
      r.input.checked = on;
      r.row.classList.toggle("is-on", on);
      if (d.note) r.note.textContent = d.note(map, on) || "";
    });
    var seg = document.querySelector("#overlay-seg .seg-btn.is-on");
    var cur = seg ? seg.getAttribute("data-overlay") : "";
    document.querySelectorAll(".lp-ov").forEach((b) => {
      b.classList.toggle("is-on", b.getAttribute("data-ov") === cur);
    });
    if (panel) {
      panel.querySelectorAll(".lp-sec-input").forEach((i) => {
        var path = i.dataset.section, on = !!(sectionOn[path] || sectionLit(path));
        i.checked = on;
        if (i.closest(".lp-sec")) i.closest(".lp-sec").classList.toggle("is-on", on);
      });
    }
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function overlayRow() {
    var r = el("div", "lp-row lp-seg");
    r.appendChild(el("span", "lp-ico", "\ud83d\udef0\ufe0f"));
    var w = el("span", "lp-name", "Map overlay");
    r.appendChild(w);
    var g = el("span", "lp-segs");
    [["clouds", "Clouds"], ["radar", "Radar"]].forEach((o) => {
      var b = el("button", "lp-ov", o[1]);
      b.type = "button";
      b.setAttribute("data-ov", o[0]);
      b.addEventListener("click", () => {
        var s = document.querySelector('#overlay-seg [data-overlay="' + o[0] + '"]');
        if (s) s.click();
        setTimeout(refresh, 50);
      });
      g.appendChild(b);
    });
    r.appendChild(g);
    return r;
  }
  function row(d) {
    /* opt231: every layer gets a twisty + .lp-ctrls body. Per-layer controls (year ranges,
     * legends, kids, beach size, MTG busy) mount inside and stay hidden while collapsed. */
    var r = el("div", "lp-row" + (d.kids ? " lp-par" : ""));
    r.dataset.id = d.id;
    r.title = (d.tip == null ? "" : d.tip);
    r.appendChild(el("span", "lp-ico", d.icon));
    var n = el("span", "lp-name", d.name);
    var note = el("small", "lp-note");
    n.appendChild(note);
    r.appendChild(n);
    var i = el("input");
    i.type = "checkbox";
    i.className = "lp-input";
    i.dataset.id = d.id;
    i.addEventListener("change", () => { setOn(d, i.checked); });
    var sw = el("span", "lp-sw");
    var sl = el("label", "lp-swhit"); /* switch-only hit; row click folds */
    sl.addEventListener("click", (ev) => { ev.stopPropagation(); });
    sl.appendChild(i); sl.appendChild(sw); r.appendChild(sl);
    rows[d.id] = { row: r, input: i, note: note };
    var w = el("div", "lp-fold");
    w.dataset.layer = d.id;
    var tw = el("button", "lp-twisty", "\u25b8");
    tw.type = "button";
    tw.setAttribute("aria-label", "Show " + d.name + " options");
    var box = el("div", d.kids ? "lp-ctrls lp-kids" : "lp-ctrls");
    var open = saved(d.id + "-open", !!d.open);
    var show = (o) => { box.hidden = !o; tw.textContent = o ? "\u25be" : "\u25b8"; tw.setAttribute("aria-expanded", o ? "true" : "false"); };
    show(open);
    var flip = (ev) => { ev.preventDefault(); ev.stopPropagation(); open = !open; show(open);
      try { localStorage.setItem("sunny-L-" + d.id + "-open", open ? "1" : "0"); } catch (e) { keepFailure(e, ["QuotaExceededError", "SecurityError"]); } };
    tw.addEventListener("click", flip);
    r.addEventListener("click", flip);
    r.insertBefore(tw, r.firstChild);
    if (d.kids) {
      d.kids.forEach((k) => {
        var kl = el("label", "lp-kid");
        var ki = el("input");
        ki.type = "checkbox";
        ki.dataset.kid = k.id;
        ki.checked = saved(k.id, k.dflt);
        ki.addEventListener("change", () => {
          saveState(k.id, ki.checked);
          if (ki.checked && !isOn(d)) setOn(d, true);
          if (d.kidSet) d.kidSet();
          if (d._legEl && typeof d.legend === "function") Html.fill(d._legEl, d.legend());
        });
        kl.appendChild(ki);
        kl.appendChild(document.createTextNode(" " + k.name));
        box.appendChild(kl);
      });
    }
    if (d.legend) {
      var lg = el("div", "lp-leg");
      Html.fill(lg, typeof d.legend === "function" ? d.legend() : d.legend);
      box.appendChild(lg);
      d._legEl = lg;
    }
    if (typeof d.controls === "function") {
      try { d.controls(box); } catch (e) { keepFailure(e); }
    }
    w.appendChild(r);
    w.appendChild(box);
    return w;
  }
  /* opt102: Clear all turns every overlay off (Clouds/Radar too) and saves it; base map, beaches and the tap pin stay */
  function clearAll() {
    defs.forEach((d) => { if (d.name && d.id !== "beaches" && isOn(d)) setOn(d, false); });
    var b = document.querySelector("#overlay-seg .seg-btn.is-on");
    if (b) b.click();
    setTimeout(refresh, 80);
  }
  /* opt192/opt231: Fold all collapses every group and every layer twisty (hides .lp-ctrls) */
  function foldAll() {
    if (!panel) return;
    panel.querySelectorAll(".lp-sec-fold[aria-expanded='true']").forEach((h) => { h.click(); });
    panel.querySelectorAll(".lp-twisty[aria-expanded='true']").forEach((tw) => { tw.click(); });
  }
  /* opt103: sections and sub-groups fold with twisty triangles (state saved per path, open by default).
   * PLACE moves a layer into a "Section/Sub" path without touching the layer's own file. */
  var sectionOn = {};
  function pathOf(d) {
    return PLACE[d.id] || (d.group == null ? "" : d.group);
  }
  function inSection(d, path) {
    var p = pathOf(d);
    return p === path || p.indexOf(path + "/") === 0;
  }
  function overlayOn() {
    var b = document.querySelector("#overlay-seg .seg-btn.is-on");
    return !!(b && b.getAttribute("data-overlay"));
  }
  function sectionLit(path) {
    if ((path === "Weather" || path.indexOf("Weather/") === 0) && overlayOn()) return true;
    return defs.some((d) => { return d.name && inSection(d, path) && isOn(d); });
  }
  function clearKids(d) {
    if (!d.kids) return;
    d.kids.forEach((k) => {
      saveState(k.id, false);
    });
    if (panel) {
      panel.querySelectorAll(".lp-kid input[data-kid]").forEach((i) => {
        if (d.kids.some((k) => { return k.id === i.dataset.kid; })) i.checked = false;
      });
    }
    if (d.kidSet) d.kidSet();
    if (d._legEl && typeof d.legend === "function") Html.fill(d._legEl, d.legend());
  }
  /* opt297: one switch per section; off clears every layer and kid in that section, and does not restore them */
  function setSection(path, on) {
    if (!on) {
      defs.forEach((d) => {
        if (!d.name || !inSection(d, path)) return;
        clearKids(d);
        if (isOn(d)) setOn(d, false);
      });
      if (path === "Weather" || path.indexOf("Weather/") === 0) {
        var b = document.querySelector("#overlay-seg .seg-btn.is-on");
        if (b) b.click();
      }
      Object.keys(sectionOn).forEach((k) => {
        if (k === path || k.indexOf(path + "/") === 0) sectionOn[k] = false;
      });
    } else {
      sectionOn[path] = true;
    }
    refresh();
    if (window.SunnyShare && window.SunnyShare.sync) window.SunnyShare.sync();
  }
  var PLACE = { skyglow: "Sky & Space/Tonight's sky", airbursts: "Sky & Space", nuclear: "Human impact", spacecraft: "Sky & Space", oceangarbage: "Human impact", aurora: "Sky & Space", eclipses: "Sky & Space", moon: "Sky & Space/Tonight's sky", showers: "Sky & Space/Tonight's sky",
    nightscore: "Sky & Space/Tonight's sky", goldenhour: "Sky & Space", observatories: "Sky & Space/Artificial", radioscopes: "Sky & Space/Artificial", sats: "Sky & Space/Artificial",
    craters: "Earth", meteorites: "Earth", geology: "Earth/Geology", rockage: "Earth/Geology", cratons: "Earth/Geology",
    plates: "Earth/Geology", platemotion: "Earth/Geology", quakes: "Earth/Geology", quakeslive: "Earth/Geology",
    volcanoes: "Earth/Geology", volcdue: "Earth/Geology", stations: "Science",
    forest: "Human impact" };
  var SUBS = { "Sky & Space": ["", "Tonight's sky", "Artificial"], Earth: ["", "Geology"], History: ["", "Wars"] };
  function fold(parent, path, label, lvl) {
    var key = "sunny-lp-g2-" + path; /* opt104: folded by default; Outdoors starts open (owner) */
    var open = path === "Outdoors";
    try {
      var v = localStorage.getItem(key);
      if (v != null) open = v === "1";
    } catch (e) { keepFailure(e, ["QuotaExceededError", "SecurityError"]); }
    var wrap = el("div", "lp-head lp-sec lp-l" + lvl);
    var h = el("button", "lp-sec-fold lp-fold-h lp-l" + lvl);
    h.type = "button";
    var box = el("div", "lp-grp");
    var set = (o) => {
      box.hidden = !o;
      h.textContent = (o ? "\u25be " : "\u25b8 ") + label;
      h.setAttribute("aria-expanded", o ? "true" : "false");
    };
    set(open);
    h.addEventListener("click", () => { open = !open; set(open); try { localStorage.setItem(key, open ? "1" : "0"); } catch (e) { keepFailure(e, ["QuotaExceededError", "SecurityError"]); } });
    var inp = el("input");
    inp.type = "checkbox";
    inp.className = "lp-input lp-sec-input";
    inp.dataset.section = path;
    inp.setAttribute("aria-label", label + " section");
    inp.addEventListener("change", () => { setSection(path, inp.checked); });
    inp.addEventListener("click", (ev) => { ev.stopPropagation(); });
    var sl = el("label", "lp-swhit");
    sl.addEventListener("click", (ev) => { ev.stopPropagation(); });
    sl.appendChild(inp);
    sl.appendChild(el("span", "lp-sw"));
    wrap.appendChild(h);
    wrap.appendChild(sl);
    parent.appendChild(wrap);
    parent.appendChild(box);
    return box;
  }
  function build() {
    var body = mustFind(panel, ".lp-body");
    body.textContent = "";
    rows = {};
    var where = (d) => { return (PLACE[d.id] || (d.group == null ? "" : d.group)).split("/"); };
    GROUPS.forEach((g) => {
      var list = defs.filter((d) => { return where(d)[0] === g && d.name; });
      if (!list.length && g !== "Weather") return;
      var box = fold(body, g, g, 0);
      if (g === "Weather") box.appendChild(overlayRow());
      (SUBS[g] || [""]).forEach((sub) => {
        var sl = list.filter((d) => { return (where(d)[1] || "") === sub; });
        if (!sl.length) return;
        var tgt = sub ? fold(box, g + "/" + sub, sub, 1) : box;
        sl.forEach((d) => { tgt.appendChild(row(d)); });
      });
    });
    refresh();
    try { document.dispatchEvent(new CustomEvent("sunny-layers-ready")); } catch (e) { keepFailure(e); }
  }
  function setOpen(open) {
    panel.classList.toggle("is-open", open);
    document.body.classList.toggle("lp-open", open);
    var tab = document.getElementById("lp-tab");
    tab.setAttribute("aria-expanded", open ? "true" : "false");
    tab.textContent = open ? "\u2039" : "\u203a";
    try { localStorage.setItem("sunny-lp-open", open ? "1" : "0"); } catch (e) { keepFailure(e, ["QuotaExceededError", "SecurityError"]); }
    if (open) {
      /* opt204: load deferred layer scripts the first time the blade opens */
      if (window.SunnyLayerLazy) {
        window.SunnyLayerLazy.load().then(() => { refresh(); }).catch(() => { refresh(); });
      } else refresh();
    }
  }
  function init() {
    panel = el("aside", "lp-panel");
    panel.id = "layers-panel";
    panel.setAttribute("aria-label", "Layers");
    var head = el("div", "lp-title");
    head.appendChild(el("span", "lp-title-txt", "Layers"));
    var acts = el("span", "lp-actions");
    var foldBtn = el("button", "lp-foldall", "Fold all");
    foldBtn.type = "button";
    foldBtn.title = "Collapse every section in this list";
    foldBtn.addEventListener("click", foldAll);
    var clr = el("button", "lp-clear", "Clear all");
    clr.type = "button";
    clr.title = "Turn off every overlay layer (keeps the base map, beaches and the tap pin)";
    clr.addEventListener("click", clearAll);
    acts.appendChild(foldBtn);
    acts.appendChild(clr);
    head.appendChild(acts);
    /* opt200: Marker size sticky with the title row (stays pinned while the list scrolls) */
    var msRow = el("div", "lp-msize");
    msRow.innerHTML = '<span class="lp-msize-h">Marker size</span>' +
      '<input type="range" min="0.5" max="3" step="0.25" aria-label="Marker size">' +
      '<span class="lp-msize-v">1\u00d7</span>';
    var msInp = mustFind(msRow, "input");
    var msLab = mustFind(msRow, ".lp-msize-v");
    var syncMs = (v) => {
      msInp.value = String(v);
      msLab.textContent = v + "\u00d7";
    };
    var MS = window.SunnyKit && window.SunnyKit.markerScale;
    if (MS) {
      syncMs(MS.get());
      msInp.addEventListener("input", () => { syncMs(MS.set(msInp.value)); });
      MS.onChange(syncMs);
    }
    head.appendChild(msRow);
    /* opt223: Map brightness sticky under Marker size -- basemap only */
    var brRow = el("div", "lp-msize lp-bright");
    brRow.innerHTML = '<span class="lp-msize-h">Map brightness</span>' +
      '<input type="range" min="0.3" max="1.2" step="0.05" aria-label="Map brightness">' +
      '<span class="lp-msize-v">1.0</span>';
    var brInp = mustFind(brRow, "input");
    var brLab = mustFind(brRow, ".lp-msize-v");
    var syncBr = (v) => {
      brInp.value = String(v);
      brLab.textContent = (Math.round(+v * 100) / 100).toFixed(2);
    };
    var BR = window.SunnyKit && window.SunnyKit.mapBrightness;
    if (BR) {
      syncBr(BR.get());
      brInp.addEventListener("input", () => { syncBr(BR.set(brInp.value)); });
      BR.onChange(syncBr);
    }
    head.appendChild(brRow);
    /* opt225: Relative sizing under Marker size / brightness (sticky; do not replace msRow/brRow) */
    var relRow = el("label", "lp-relsize");
    relRow.innerHTML = '<input type="checkbox" aria-label="Relative sizing"> <span>Relative sizing</span>';
    var relInp = mustFind(relRow, "input");
    var MAG = window.SunnyKit && window.SunnyKit.magnitude;
    if (MAG) {
      relInp.checked = !!MAG.getRelative();
      relInp.addEventListener("change", () => { MAG.setRelative(relInp.checked); });
      MAG.onChange((on) => {
        relInp.checked = !!on;
        setTimeout(refresh, 0);
      });
    } else {
      relInp.disabled = true;
    }
    head.appendChild(relRow);
    panel.appendChild(head);
    panel.appendChild(el("div", "lp-body"));
    var tab = el("button", "lp-tab", "\u203a");
    tab.id = "lp-tab";
    tab.type = "button";
    tab.setAttribute("aria-label", "Layers");
    tab.setAttribute("aria-controls", "layers-panel");
    tab.title = "Layers";
    tab.addEventListener("click", () => { setOpen(!panel.classList.contains("is-open")); });
    panel.appendChild(tab);
    document.body.appendChild(panel);
    build();
    var open = false;
    try { open = localStorage.getItem("sunny-lp-open") === "1"; } catch (e) { keepFailure(e, ["QuotaExceededError", "SecurityError"]); }
    setOpen(open);
    document.addEventListener("change", () => { setTimeout(refresh, 0); });
    document.addEventListener("click", () => { setTimeout(refresh, 80); });
    document.addEventListener("sunny-crown", refresh);
  }
  function attach(m) {
    map = m;
    defs.forEach((d) => { if (d.attach) d.attach(map, isOn(d)); });
    map.on("zoomend", refresh);
    refresh();
    /* opt155: a layer whose first add fell before the style was ready (and whose idle hook never fired) gets added again */
    var tries = 0, heal = setInterval(() => {
      if (++tries > 15) clearInterval(heal);
      defs.forEach((d) => {
        if (!d.apply || !d.taps || !isOn(d) || d.taps.some((id) => { return map.getLayer(id); })) return;
        try { d.apply(map, true); } catch (e) { keepFailure(e); }
      });
    }, 4000);
    setTimeout(() => { if (window.SunnyLegend) window.SunnyLegend(map); }, 0); /* opt108 legend stack */
  }
  function tapIds() {
    var out = [];
    defs.forEach((d) => { if (d.taps) out = out.concat(d.taps); });
    return out;
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
  window.SunnyLayers = { add: add, attach: attach, refresh: refresh, foldAll: foldAll, clearAll: clearAll, setSection: setSection, set: (id, on) => {
    var d = defs.filter((x) => { return x.id === id; })[0];
    if (d) setOn(d, !!on);
  }, isOn: (id) => {
    var d = defs.filter((x) => { return x.id === id; })[0];
    return d ? isOn(d) : false;
  }, list: () => {
    return defs.filter((d) => { return d.name && isOn(d); });
  }, defs: () => { return defs.slice(); }, tapIds: tapIds,
  nameOf: (lid) => { /* opt105: friendly layer name for hover labels */
    var d = defs.filter((x) => { return x.taps && x.taps.indexOf(lid) >= 0; })[0];
    return d ? d.name : "";
  }, kidSet: (kidId, on) => {
    saveState(kidId, on);
    document.querySelectorAll(".lp-kid input[data-kid]").forEach((i) => {
      if (i.dataset.kid !== kidId) return;
      if (i.checked !== !!on) i.checked = !!on;
    });
    defs.forEach((d) => {
      if (!d.kids || !d.kids.some((k) => { return k.id === kidId; })) return;
      if (d.kidSet) d.kidSet();
      if (d._legEl && typeof d.legend === "function") Html.fill(d._legEl, d.legend());
    });
    refresh();
  }, ctrlHost: (id) => {
    /* opt231: mount per-layer controls into the layer's collapsible .lp-ctrls */
    var inp = document.querySelector('.lp-input[data-id="' + id + '"]');
    if (!inp) return null;
    var fold = inp.closest(".lp-fold");
    return fold ? fold.querySelector(".lp-ctrls") : null;
  } };
})();
