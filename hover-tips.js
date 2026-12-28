// workspace/whereisthesun/hover-tips.js
/* SUNNY desktop hover (opt100). Only on mouse devices (hover:hover and pointer:fine).
 * t417u: hover opens nothing. Over a map item that a click would open, the cursor turns into a hand.
 * SunnyHoverTip.label(feature, update) still names an item (name and type, from loaded data); modules may
 * add names via window.SunnyHoverExt(feature, update). Buttons get a title for the browser tooltip. */
(() => {
  "use strict";
  if (!window.matchMedia || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  var SKIP = { ofm: 1, "iem-vis": 1, "vis-fill-east": 1, "vis-fill-west": 1, "sky-grid": 1, "sunh-omt": 1 }, SKIPL = { "sky-night": 1, "sky-grid-line": 1 };
  var nice = (s) => String((s == null ? "" : s))
    .replace(/^(w|pack)-/, "").replace(/[-_]+/g, " ").replace(/\b(dot|dots|sym|pts|fill|line|layer)\b/g, "").trim().replace(/^./, (c) => c.toUpperCase());
  var PK = { sub: "Subduction edge", conv: "Collision edge", div: "Spreading edge", tr: "Transform edge" };
  /* layers whose features carry the name under their own keys, or whose id makes a poor type word */
  var OWN = {
    "plate-edge": (p) => [PK[p.k] || "Plate edge", ((p.pair == null ? "" : p.pair)).replace("-", " / ") + (p.v ? " \u00b7 " + p.v + " mm a year" : "")],
    "pipe-line": (p) => [p.n || (p.s ? p.s + " pipeline" : "Pipeline") + " (no name in OSM)", p.o ? "Operator " + p.o : "Undersea pipeline"],
    "pipe-hit": (p) => [p.n || (p.s ? p.s + " pipeline" : "Pipeline") + " (no name in OSM)", p.o ? "Operator " + p.o : "Undersea pipeline"],
    "sat-trk": (p) => [p.name || "Satellite", "Orbit track"],
    "volc-due": (p) => [p.name || "Volcano", "Volcano \u00b7 eruption may be due"],
    "acc-ring": (p) => [p.name || p.n || "Accelerator ring", "Particle accelerator"],
    "craton-line": (p) => [p.n || "Craton", "Craton \u00b7 " + ((p.t == null ? "" : p.t))],
    "craton-fill": (p) => [p.n || "Craton", "Craton \u00b7 " + ((p.t == null ? "" : p.t))],
    "quake-old": (p) => ["M " + (+p.m).toFixed(1) + " earthquake", String(p.t).slice(0, 4) + (p.d ? " \u00b7 " + p.d + " km deep" : "")],
    "eclipse-centre": (p) => [((p.kind == null ? "" : p.kind)) + " solar eclipse " + ((p.date == null ? "" : p.date)), "Centre line" + (p.dur ? " \u00b7 " + p.dur : "")],
    "eclipse-fill": (p) => [((p.kind == null ? "" : p.kind)) + " solar eclipse " + ((p.date == null ? "" : p.date)), "Eclipse path" + (p.dur ? " \u00b7 up to " + p.dur : "")],
    "eclipse-line": (p) => [((p.kind == null ? "" : p.kind)) + " solar eclipse " + ((p.date == null ? "" : p.date)), "Eclipse path" + (p.dur ? " \u00b7 up to " + p.dur : "")],
    "obs-cluster": (p) => [p.point_count + " places", "Observatories \u00b7 tap cluster"],
    "storm-track": (p) => [(p.n || "Storm") + (p.y ? " " + p.y : ""), "Storm track"]
  };
  var label = (f, upd) => {
    upd = upd || (() => {});
    var ex = window.SunnyHoverExt && window.SunnyHoverExt(f, upd);
    if (ex) return ex;
    var cp = f.properties || {}, src = window.map && f.source && window.map.getSource(f.source);
    if (cp.cluster_id != null && cp.point_count <= 4 && src && src.getClusterLeaves) { /* opt172: small cluster hover lists the real names */
      var lf = (window.SunnyLeafName || {})[f.source]; /* optional per-source resolver: props => Promise<name> */
      Promise.resolve(src.getClusterLeaves(cp.cluster_id, 4, 0)).then((lv) => Promise.all((lv == null ? [] : lv).map((x) => {
        var q = x.properties || {}; return q.name || q.n || (lf ? lf(q).catch(() => "") : ""); }))).then((ns) => {
        ns = ns.filter(Boolean);
        if (ns.length) upd(html`<b>${ns.flatMap((n, i) => i ? [html`<br>`, n] : [n])}</b><br><small>${cp.point_count + " places \u00b7 tap cluster"}</small>`);
      }).catch((e) => { keepFailure(e); });
    }
    var reg = window.SunnyHoverName && window.SunnyHoverName[f.layer.id];
    if (reg) { /* async name from the layer's detail file; the hint shows until it arrives */
      reg(f).then((r) => { if (r) upd(html`<b>${r[0]}</b><br><small>${r[1]}</small>`); }).catch((e) => { keepFailure(e); });
      return html`<b>${(window.SunnyLayers && window.SunnyLayers.nameOf && window.SunnyLayers.nameOf(f.layer.id)) || nice(f.layer.id)}</b>`;
    }
    var own = OWN[f.layer.id] && OWN[f.layer.id](f.properties || {});
    if (own) return html`<b>${own[0]}</b><br><small>${own[1]}</small>`;
    var p = f.properties || {};
    var name = p.name || p.n || p.title || p.NAME || p.Name || p.label || (p.nm == null ? "" : p.nm);
    if (typeof name !== "string" || name.length < 2) name = "";
    /* the item's own name first; the layer's short label is only a type hint, or the title when there is no name */
    if (f.layer.id === "famous-star") return html`<b>${name}</b><br><small>Famous</small>`;
    var type = (window.SunnyLayers && window.SunnyLayers.nameOf && window.SunnyLayers.nameOf(f.layer.id)) || nice(f.layer.id) || nice(f.source); /* opt105 */
    if (p.point_count) return html`<b>${p.point_count} places</b><br><small>${type} \u00b7 tap cluster</small>`;
    var kind = p.k || p.cat || (p.type == null ? "" : p.type); if (String(kind).length < 3) kind = "";
    if (!name) kind = ""; /* a bare code ("found", "div") is not a name */
    return html`<b>${name || type}</b>${name ? html`<br><small>${type + (kind && kind !== name ? " \u00b7 " + nice(kind) : "")}</small>` : ""}`;
  };
  var hook = () => {
    var m = window.map;
    if (!m || !m.on || !m.getCanvas) return setTimeout(hook, 500);
    var cv = m.getCanvas(), dragging = false, raf = 0;
    m.on("dragstart", () => { dragging = true; });
    m.on("dragend", () => { dragging = false; });
    var le = null; /* the last move wins: a move during a pending frame is not dropped */
    m.on("mousemove", (ev) => {
      le = ev;
      if (dragging || raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        var e = le;
        var fs = [];
        try { fs = m.queryRenderedFeatures([[e.point.x - 6, e.point.y - 6], [e.point.x + 6, e.point.y + 6]]); } catch (x) { fs = []; }
        if (window.SunnyTapSnap) fs = window.SunnyTapSnap.near(m, e.point, fs);
        var ok = fs.filter((g) => g.layer && !SKIP[g.source] && !SKIPL[g.layer.id] && g.layer.type !== "raster");
        var f = ok.find((g) => /circle|symbol/.test(g.layer.type)) || ok.find((g) => g.layer.type === "line") || ok[0]; /* dots win over lines, lines over areas */
        var pk = window.SunnyTapSnap && window.SunnyTapSnap.pick(m, e.point);
        if (pk && !SKIPL[pk.layer.id]) f = pk; /* opt169: hover names the item a tap here would open */
        if (f && f.layer.id === "famous-star") { /* opt166: the star stands for the dot under it; name that dot, as a tap does */
          var dot = ok.find((g) => g !== f && g.layer.type === "circle"); if (dot) f = dot;
        }
        /* t417u: hover never opens anything; a hand cursor says a click here opens a card */
        var aur = false;
        if (!f && window.SunnyAurora) { var ll = m.unproject(e.point); aur = window.SunnyAurora.at(ll.lng, ll.lat) >= 5; }
        cv.style.cursor = f || aur ? "pointer" : "";
      });
    });
    cv.addEventListener("mouseleave", () => { cv.style.cursor = ""; });
  };
  /* Buttons: give a title from aria-label or text, so the browser shows its own tooltip. */
  var titles = () => {
    document.querySelectorAll("button,[role=button],.maplibregl-ctrl button").forEach((b) => {
      if (b.title) return;
      var t = b.getAttribute("aria-label") || ((b.textContent == null ? "" : b.textContent)).trim();
      if (t && t.length < 40) b.title = t;
      else if (!t && b.dataset && b.dataset.tip) b.title = b.dataset.tip;
    });
  };
  window.SunnyHoverTip = { label: label };
  window.SunnyHoverName = window.SunnyHoverName || {};
  window.addEventListener("load", () => { hook(); titles(); setInterval(titles, 3000); });
})();
