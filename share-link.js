// workspace/whereisthesun/share-link.js
/* SUNNY share link (opt192/opt193/opt198): chain button copies camera + layers + kids + filters + selection,
 * plus base map, time span, cloud opacity and layer year/class filters
 * into a short #s= hash. Opening restores after layers load. Unknown ids are ignored. */
(() => {
  "use strict";
  var VER = 1;
  var pending = null;
  var toastEl = null;
  var restoring = false;
  function r4(n) { return Math.round(Number(n) * 10000) / 10000; }
  function r2(n) { return Math.round(Number(n) * 100) / 100; }
  function mapOk() { return typeof map !== "undefined" && map && map.getCenter; }
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "share-toast";
      toastEl.setAttribute("role", "status");
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add("is-on");
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(() => { toastEl.classList.remove("is-on"); }, 1600);
  }
  function overlayMode() {
    try {
      if (localStorage.getItem("sunny-overlay-none") === "1") return "none";
    } catch (e) { keepFailure(e, ["QuotaExceededError", "SecurityError"]); }
    var b = document.querySelector("#overlay-seg .seg-btn.is-on");
    return b ? (b.getAttribute("data-overlay") || "") : "";
  }
  function setOverlay(mode) {
    try {
      if (mode === "none") {
        var on = document.querySelector("#overlay-seg .seg-btn.is-on");
        if (on) on.click();
        return;
      }
      if (!mode) return;
      var s = document.querySelector('#overlay-seg [data-overlay="' + mode + '"]');
      /* opt242: the seg button toggles; clicking the mode that is already on would turn it off */
      if (s && !s.classList.contains("is-on")) s.click();
    } catch (e) { keepFailure(e); }
  }
  /* layer filters stored per layer; box is the blade control that owns them */
  var FILTERS = [
    { id: "airbursts", key: "sunny-air-year", box: ".air-year-range" },
    { id: "nuclear", key: "sunny-nuclear-year", box: ".nuclear-year-range" },
    { id: "oilspills", key: "sunny-oil-year", box: ".oil-year-range" },
    { id: "spacecraft", key: "sunny-sc-year", box: ".sc-year-range" },
    { id: "forest", key: "sunny-forest-year", box: ".forest-year-range" },
    { id: "oceangarbage", key: "sunny-og-class", box: ".og-class-range" }
  ];
  function segPick(seg, attr, val) {
    var b = document.querySelector("#" + seg + " [" + attr + '="' + val + '"]');
    if (b && !b.classList.contains("is-on")) b.click();
  }
  function segOn(seg, attr) {
    var b = document.querySelector("#" + seg + " .seg-btn.is-on");
    return b ? b.getAttribute(attr) : "";
  }
  function collectFilters(on) {
    var y = {};
    FILTERS.forEach((F) => {
      if (!on[F.id]) return;
      try {
        var v = localStorage.getItem(F.key);
        if (v != null) y[F.id] = v;
      } catch (e) { keepFailure(e, ["QuotaExceededError", "SecurityError"]); }
    });
    return Object.keys(y).length ? y : null;
  }
  function applyFilters(y) {
    FILTERS.forEach((F) => {
      if (y[F.id] == null) return;
      var v = String(y[F.id]);
      try { localStorage.setItem(F.key, v); } catch (e) { keepFailure(e, ["QuotaExceededError", "SecurityError"]); }
      var box = document.querySelector(F.box);
      if (!box) return;
      var ins = box.querySelectorAll('input[type="range"]');
      var p = v.split(",");
      if (!ins.length) return;
      ins[0].value = p[0];
      if (ins[1] && p[1] != null) ins[1].value = p[1];
      ins[ins.length - 1].dispatchEvent(new Event("input", { bubbles: true }));
    });
  }
  function cloudPct() {
    try {
      var v = localStorage.getItem("sunny-cloud-opacity");
      if (v != null && isFinite(Number(v))) return Number(v);
    } catch (e) { keepFailure(e, ["QuotaExceededError", "SecurityError"]); }
    var el = document.getElementById("cloud-opacity");
    return el && !el.disabled ? Number(el.value) : NaN;
  }
  function applyCloudPct(pct) {
    var el = document.getElementById("cloud-opacity");
    if (el && !el.disabled) {
      el.value = String(pct);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      return;
    }
    /* radar holds the slider; the saved value comes back when clouds return */
    try { localStorage.setItem("sunny-cloud-opacity", String(pct)); } catch (e) { keepFailure(e, ["QuotaExceededError", "SecurityError"]); }
    if (typeof cloudOpacitySavedForRadar !== "undefined") cloudOpacitySavedForRadar = pct;
  }
  function collectKids(defs, has) {
    var out = [];
    defs.forEach((d) => {
      if (!d.kids || !window.SunnyLayers.isOn(d.id)) return;
      if (has) has.any = true;
      d.kids.forEach((k) => {
        var on = false;
        try {
          var v = localStorage.getItem("sunny-L-" + k.id);
          on = v == null ? !!k.dflt : v === "1";
        } catch (e) { on = !!k.dflt; }
        if (on) out.push(k.id);
      });
    });
    return out;
  }
  function featKey(props) {
    if (!props) return "";
    if (props.id != null && props.id !== "") return "id:" + String(props.id);
    if (props.vn != null && props.vn !== "") return "vn:" + String(props.vn);
    if (props.name != null && props.name !== "") return "name:" + String(props.name);
    return "";
  }
  function captureSelection() {
    var info = window.SunnyInfo && window.SunnyInfo.selection && window.SunnyInfo.selection();
    if (!info || !mapOk()) return null;
    var pt = map.project([info.lng, info.lat]);
    var taps = (window.SunnyLayers && window.SunnyLayers.tapIds()) || [];
    var layers = taps.filter((id) => { return map.getLayer && map.getLayer(id); });
    var feats = [];
    try {
      if (layers.length) feats = map.queryRenderedFeatures(pt, { layers: layers });
      if (!feats.length && layers.length) {
        feats = map.queryRenderedFeatures([[pt.x - 10, pt.y - 10], [pt.x + 10, pt.y + 10]], { layers: layers });
      }
    } catch (e) { keepFailure(e); }
    var f = feats[0];
    var o = { g: [r4(info.lng), r4(info.lat)] };
    if (f) {
      o.l = f.layer && (f.layer.id == null ? "" : f.layer.id);
      var k = featKey(f.properties);
      if (k) o.k = k;
    }
    return o;
  }
  function buildState() {
    if (!mapOk() || !window.SunnyLayers) return null;
    var c = map.getCenter();
    var st = {
      v: VER,
      c: [r4(c.lat), r4(c.lng), r2(map.getZoom()), r2(map.getBearing() || 0), r2(map.getPitch() || 0)]
    };
    var layers = window.SunnyLayers.list().map((d) => { return d.id; }).filter(Boolean);
    if (layers.length) st.l = layers;
    var has = { any: false };
    var kids = collectKids(window.SunnyLayers.defs(), has);
    /* opt242: k is written whenever a shared layer has sub-switches, even if none are on, so "all off" travels too */
    if (kids.length || has.any) st.k = kids;
    /* opt242: always say which overlay is on; a fresh visitor starts with none, so a missing value cannot mean Clouds */
    st.o = overlayMode() || "none";
    var bm = segOn("basemap-seg", "data-basemap");
    if (bm) st.bm = bm;
    var hb = Number(segOn("range-seg", "data-range"));
    if (hb) st.h = hb;
    var op = cloudPct();
    if (isFinite(op)) st.op = Math.round(op);
    var on = {};
    (layers == null ? [] : layers).forEach((id) => { on[id] = true; });
    var y = collectFilters(on);
    if (y) st.y = y;
    if (window.SunnyMtg) {
      var mf = window.SunnyMtg.getFilter && window.SunnyMtg.getFilter();
      var mb = window.SunnyMtg.getBusyRange && window.SunnyMtg.getBusyRange();
      var f = {};
      if (mf) f.mtg = mf;
      if (mb && (mb[0] !== 0 || mb[1] !== 4)) f.mb = [mb[0]|0, mb[1]|0];
      if (Object.keys(f).length) st.f = f;
    }
    if (window.SunnyBeachIcons && window.SunnyBeachIcons.getScale) {
      var bi = window.SunnyBeachIcons.getScale();
      if (bi && bi !== 1) st.bi = bi;
      var ms = window.SunnyKit && window.SunnyKit.markerScale && window.SunnyKit.markerScale.get();
      if (ms && ms !== 1) st.ms = ms;
      var br = window.SunnyKit && window.SunnyKit.mapBrightness && window.SunnyKit.mapBrightness.get();
      if (br && br !== 1) st.br = br;
      var Mag = window.SunnyKit && window.SunnyKit.magnitude;
      if (Mag && !Mag.getRelative()) st.rs = 0; /* default on -- only encode when off */
    }
    var sel = captureSelection();
    if (sel) st.s = sel;
    return st;
  }
  /* Compact URL-safe payload: JSON -> base64url */
  function encode(st) {
    var json = JSON.stringify(st);
    var b64 = btoa(unescape(encodeURIComponent(json))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
    return b64;
  }
  function decode(raw) {
    try {
      var b64 = String(raw).replace(/-/g, "+").replace(/_/g, "/");
      while (b64.length % 4) b64 += "=";
      var json = decodeURIComponent(escape(atob(b64)));
      var st = JSON.parse(json);
      if (!st || st.v !== VER || !st.c || st.c.length < 3) return null;
      return st;
    } catch (e) { keepFailure(e, ["SyntaxError", "InvalidCharacterError", "URIError"]); return null; }
  }
  function parseHash() {
    try {
      var h = (location.hash == null ? "" : location.hash);
      if (h.charAt(0) === "#") h = h.slice(1);
      if (!h) return null;
      var sp = new URLSearchParams(h.indexOf("s=") >= 0 ? h : "");
      var raw = sp.get("s");
      if (!raw && /^[A-Za-z0-9_-]+$/.test(h) && h.length > 8) raw = h;
      if (!raw) return null;
      return decode(raw);
    } catch (e) { keepFailure(e, ["SyntaxError", "InvalidCharacterError", "URIError"]); return null; }
  }
  function writeHash(st) {
    var enc = encode(st);
    var next = "#s=" + enc;
    try { history.replaceState(history.state, "", location.pathname + location.search + next); } catch (e) {
      location.hash = next;
    }
    return location.href.split("#")[0] + next;
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(() => { return true; }).catch(() => { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }
  function fallbackCopy(text) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return !!ok;
    } catch (e) { keepFailure(e); return false; }
  }
  function shareOrCopy(url) {
    if (navigator.share && /Mobi|Android|iPhone|iPad/i.test((navigator.userAgent == null ? "" : navigator.userAgent))) {
      return navigator.share({ url: url, title: "SUNNY" }).then(() => { return "shared"; }).catch(() => {
        return copyText(url).then((ok) => { return ok ? "copied" : "fail"; });
      });
    }
    return copyText(url).then((ok) => { return ok ? "copied" : "fail"; });
  }
  function onShareClick(ev) {
    if (ev) { ev.preventDefault(); ev.stopPropagation(); }
    var st = buildState();
    if (!st) { toast("Map not ready"); return; }
    var url = writeHash(st);
    shareOrCopy(url).then((how) => {
      if (how === "shared") toast("Link ready");
      else if (how === "copied") toast("Link copied");
      else toast("Could not copy");
    });
  }
  function applyLayers(st) {
    if (!window.SunnyLayers) return;
    var want = {};
    (st.l == null ? [] : st.l).forEach((id) => { want[id] = true; });
    window.SunnyLayers.defs().forEach((d) => {
      if (!d.name || d.id === "beaches") return;
      var on = !!want[d.id];
      if (window.SunnyLayers.isOn(d.id) !== on) window.SunnyLayers.set(d.id, on);
    });
    if (Array.isArray(st.k)) {
      /* Turn listed kids on; leave others as saved defaults for off layers */
      var kidOn = {};
      st.k.forEach((id) => { kidOn[id] = true; });
      window.SunnyLayers.defs().forEach((d) => {
        if (!d.kids || !want[d.id]) return;
        d.kids.forEach((k) => {
          window.SunnyLayers.kidSet(k.id, !!kidOn[k.id]);
        });
      });
    }
    if (st.bm) segPick("basemap-seg", "data-basemap", st.bm);
    if (st.h) segPick("range-seg", "data-range", st.h);
    if (st.op != null && isFinite(Number(st.op))) applyCloudPct(Math.max(0, Math.min(100, Math.round(Number(st.op)))));
    if (st.o) setOverlay(st.o);
    if (st.y) applyFilters(st.y);
    if (st.f && window.SunnyMtg) {
      if (st.f.mtg && window.SunnyMtg.setFilter) {
        try { window.SunnyMtg.setFilter(st.f.mtg); } catch (e) { keepFailure(e); }
      }
      if (st.f.mb && window.SunnyMtg.setBusyRange && st.f.mb.length === 2) {
        try { window.SunnyMtg.setBusyRange(st.f.mb[0], st.f.mb[1]); } catch (e) { keepFailure(e); }
      }
    }
    if (st.bi != null && window.SunnyBeachIcons && window.SunnyBeachIcons.setScale) {
      try { window.SunnyBeachIcons.setScale(st.bi); } catch (e) { keepFailure(e); }
    }
    if (st.ms != null && window.SunnyKit && window.SunnyKit.markerScale) {
      try { window.SunnyKit.markerScale.set(st.ms); } catch (e) { keepFailure(e); }
    }
    if (st.br != null && window.SunnyKit && window.SunnyKit.mapBrightness) {
      try { window.SunnyKit.mapBrightness.set(st.br); } catch (e) { keepFailure(e); }
    }
    if (st.rs != null && window.SunnyKit && window.SunnyKit.magnitude) {
      try { window.SunnyKit.magnitude.setRelative(st.rs !== 0); } catch (e) { keepFailure(e); }
    }
  }
  function matchFeat(f, key) {
    if (!key) return true;
    var cur = featKey(f.properties);
    return cur === key;
  }
  function trySelect(sel, attempt) {
    if (!sel || !sel.g || !mapOk()) return;
    if (attempt > 24) return;
    var lng = Number(sel.g[0]), lat = Number(sel.g[1]);
    if (!isFinite(lng) || !isFinite(lat)) return;
    var pt = map.project([lng, lat]);
    var taps = (window.SunnyLayers && window.SunnyLayers.tapIds()) || [];
    var layers = taps.filter((id) => { return map.getLayer && map.getLayer(id); });
    if (sel.l && map.getLayer(sel.l)) layers = [sel.l];
    var feats = [];
    try {
      if (layers.length) {
        feats = map.queryRenderedFeatures([[pt.x - 12, pt.y - 12], [pt.x + 12, pt.y + 12]], { layers: layers });
      }
    } catch (e) { keepFailure(e); }
    if (sel.k) feats = feats.filter((f) => { return matchFeat(f, sel.k); });
    if (!feats.length) {
      setTimeout(() => { trySelect(sel, attempt + 1); }, 400);
      return;
    }
    try {
      map.fire("click", { lngLat: { lng: lng, lat: lat }, point: pt, features: feats });
    } catch (e) { keepFailure(e); }
  }
  function applyState(st) {
    if (!st || restoring || !mapOk()) return;
    restoring = true;
    try {
      var lat = Number(st.c[0]), lng = Number(st.c[1]), z = Number(st.c[2]);
      var bearing = st.c.length > 3 ? Number(st.c[3]) : 0;
      var pitch = st.c.length > 4 ? Number(st.c[4]) : 0;
      if (isFinite(lat) && isFinite(lng) && isFinite(z)) {
        try {
          map.jumpTo({ center: [lng, lat], zoom: z, bearing: bearing == null ? 0 : bearing, pitch: pitch == null ? 0 : pitch });
        } catch (e) { keepFailure(e); }
      }
      applyLayers(st);
      var waits = 0;
      function after() {
        waits++;
        if (waits < 3) {
          map.once("idle", after);
          return;
        }
        if (st.s) trySelect(st.s, 0);
        restoring = false;
      }
      if (map.loaded()) map.once("idle", after);
      else map.once("load", () => { map.once("idle", after); });
      /* safety unlock */
      setTimeout(() => { restoring = false; if (st.s) trySelect(st.s, 0); }, 8000);
    } catch (e) { restoring = false; }
  }
  function bootRestore() {
    pending = parseHash();
    if (!pending) return;
    var n = 0;
    function tick() {
      n++;
      if (!mapOk() || !window.SunnyLayers) {
        if (n < 200) setTimeout(tick, 100);
        return;
      }
      /* opt204: wait for deferred layer scripts so share ids still restore */
      if (window.SunnyLayerLazy && !window.SunnyLayerLazy.ready()) {
        window.SunnyLayerLazy.load().then(() => { setTimeout(tick, 50); }).catch(() => { setTimeout(tick, 50); });
        return;
      }
      if (window.SunnyLayers.defs().length) {
        applyState(pending);
        return;
      }
      if (n < 200) setTimeout(tick, 100);
    }
    tick();
  }
  function bind() {
    var b = document.getElementById("btn-share");
    if (b) b.addEventListener("click", onShareClick);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => { bind(); bootRestore(); });
  else { bind(); bootRestore(); }
  function syncHash() {
    if (restoring) return;
    var h = (location.hash == null ? "" : location.hash);
    if (h.indexOf("s=") < 0) return;
    var st = buildState();
    if (st) writeHash(st);
  }
  window.SunnyShare = { build: buildState, apply: applyState, parse: parseHash, sync: syncHash };
})();
