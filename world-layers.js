// workspace/whereisthesun/world-layers.js
/* SUNNY opt99 world layers: Ocean, research stations and Transmission. Progressive: each layer loads
 * a tiny points file (data/world/<name>.p.json, built by tools/build-world.js) and one detail shard on tap.
 *   Seafloor     trenches, seamounts, guyots, ridges, canyons, abyssal plains, hydrothermal vents (Wikidata, CC0)
 *   Cables       submarine cables, TeleGeography Submarine Cable Map (CC BY-NC-SA 3.0), lines + details on tap
 *   Platforms    offshore platforms still standing (BOEM, public domain) plus oil platforms on Wikidata
 *   OSM undersea pipelines and platforms, zoom 9+, (Overpass, ODbL)
 *   Stations     research stations (Wikidata) and Antarctic facilities (COMNAP)
 *   Transmission tall TV and radio masts (opt102: data/world/masts.*, dot size by height; opt105 Towers with types and tiles), radio telescopes
 *                and radar sites (Wikidata) */
(() => {
  "use strict";
  var K = window.SunnyKit, L = window.SunnyLayers, P = window.SunnyPoints;
  /* live OpenStreetMap (Overpass) tiles can take a minute or more; the row says so, and says when the servers did not answer */
  function osmNote(loader) {
    var st = loader ? loader.state() : "";
    if (st === "loading") return "Loading OpenStreetMap detail (can take a minute)\u2026";
    return st === "failed" ? "OpenStreetMap servers did not answer; trying again in 30 s" : "";
  }
  if (!K || !L || !P) return;
  var NOW = new Date().getFullYear();
  var BASE = "data/world/";
  var V = "opt298"; /* bump when tools/build-world.js or build-cables.js output changes */
  var meta = {};
  var cap = (s) => { s = String(K.text(s)); return s.charAt(0).toUpperCase() + s.slice(1); };
  var age = (verb, y) => {
    if (y === "" || y == null || isNaN(+y)) return "";
    var n = NOW - +y;
    return verb + " " + (y) + (n > 0 ? " \u00b7 " + n + " year" + (n === 1 ? "" : "s") + " old" : "");
  };
  var src = (r, dflt) => {
    if (r.qid) return ["Wikidata " + r.qid, "https://www.wikidata.org/wiki/" + r.qid];
    return dflt;
  };
  var wikiLine = (r) => { return r.wiki && r.wiki !== "manned" ? html`<a data-href="https://en.wikipedia.org/wiki/${encodeURIComponent(r.wiki)}" target="_blank" rel="noopener">Wikipedia article</a>` : ""; };
  function idle(map, id, layer, fn) {
    map.on("idle", () => { if (L.isOn(id) && !map.getLayer(layer)) fn(map, true); });
  }
  /* shared points source per file; layers per category */
  var hoverOf = {};
  function pointLayer(o) {
    o.layers.forEach((l) => { hoverOf[l.id] = o; });
    /* opt113: kids: true gives each map layer its own switch under the row (saved as sunny-L-<id>-<layer id>) */
    /* opt199: per-sublayer visibility via SunnyKit.kids (zero kids on -> all hidden) */
    var kidVis = (map, on) => {
      o.layers.forEach((l) => {
        var show = !o.kids ? !!on : K.kids.layerOn(on, o.id + "-" + l.id, l.dflt !== false);
        K.vis(map, [l.id], show);
      });
    };
    function apply(map, on) {
      K.vis(map, (o.extraIds == null ? [] : o.extraIds), on);
      kidVis(map, on);
      if (!on) return;
      K.loadJson(BASE + o.file + ".p.json?h=" + (o.v || V)).then((d) => {
        meta[o.file] = d;
        var sid = "w-" + o.file;
        if (!map.getSource(sid)) map.addSource(sid, { type: "geojson", data: K.fc(P.toFeatures(d)), attribution: o.attrib });
        o.layers.forEach((l) => {
          if (map.getLayer(l.id)) return;
          var radBase = o.radius || K.size({ stops: [[1, l.r || 2.5], [8, (l.r || 2.5) * 2.2], [14, (l.r || 2.5) * 2.8]] });
          var filt = l.filter || ["in", ["get", "k"], ["literal", l.codes]];
          var spec = { id: l.id, type: "circle", source: sid, filter: filt, paint: {
            "circle-radius": K.markerScale.bind(map, l.id, "circle-radius", radBase),
            "circle-color": l.color, "circle-stroke-color": "#101418", "circle-stroke-width": 0.8 } };
          /* t406u: a layer with an emoji draws round emoji badges (badge-kit.js) instead of dots */
          if (l.emoji) {
            spec = { id: l.id, type: "symbol", source: sid, filter: filt, layout: { "icon-image": window.SunnyBadge.image(map, "b-" + l.id, l.emoji, l.color),
              "icon-allow-overlap": true, "icon-size": K.markerScale.bind(map, l.id, "icon-size", badgeSize(), { layout: true }) } };
            /* o.scale: per-feature size factor; bigger badges sort under smaller ones */
            if (o.scale) spec.layout["symbol-sort-key"] = ["-", 0, o.scale()];
            /* a faded badge (l.opacity) marks places that are no longer in use; o.fade dims some features */
            if (l.opacity || o.fade) spec.paint = { "icon-opacity": l.opacity || o.fade() };
          }
          if (K.gz(l.minzoom || 0)) spec.minzoom = l.minzoom;
          map.addLayer(spec, K.before(map));
        });
        if (o.extra) o.extra(map);
        K.vis(map, (o.extraIds == null ? [] : o.extraIds), L.isOn(o.id));
        kidVis(map, L.isOn(o.id));
      }).catch((e) => { keepFailure(e); });
    }
    /* badge size curve; o.scale() (a data expression) multiplies every stop */
    function badgeSize() {
      var S = o.scale ? o.scale() : 1;
      return ["interpolate", ["linear"], ["zoom"], 2, S === 1 ? 0.42 : ["*", 0.42, S], 8, S === 1 ? 0.62 : ["*", 0.62, S], 14, S === 1 ? 0.85 : ["*", 0.85, S]];
    }
    /* re-read o.scale / o.fade after a mode change */
    o.restyle = () => {
      if (!pMap) return;
      o.layers.forEach((l) => {
        if (!l.emoji || !pMap.getLayer(l.id)) return;
        try {
          pMap.setLayoutProperty(l.id, "icon-size", K.markerScale.bind(pMap, l.id, "icon-size", badgeSize(), { layout: true }));
          if (o.scale) pMap.setLayoutProperty(l.id, "symbol-sort-key", ["-", 0, o.scale()]);
          if (o.fade && !l.opacity) pMap.setPaintProperty(l.id, "icon-opacity", o.fade());
        } catch (e) { keepFailure(e); }
      });
    };
    var taps = o.layers.map((l) => { return l.id; });
    var pMap = null;
    /* opt220: with kids, legend lists only enabled kids (function); empty when all off */
    var kidList = o.kids ? o.layers.map((l) => { return { id: o.id + "-" + l.id, name: l.name, dflt: l.dflt !== false, color: l.color, emoji: l.emoji }; }) : undefined;
    var leg = o.legend;
    if (o.kids && typeof o.legend !== "function") {
      leg = () => {
        var foot = o.foot ? o.foot() : "";
        if (o.layers[0].emoji) return html`${window.SunnyBadge.keys(K.kids.active(kidList).map((k) => { return [k.color, k.name, k.emoji]; }))}${foot}`;
        return html`${K.kids.legKeys(kidList, (k) => { return k.name ? [k.color, "dot", k.name] : null; })}${foot}`;
      };
    }
    L.add({ id: o.id, name: o.name, icon: o.icon, group: o.group, tip: o.tip, taps: taps, dflt: o.dflt, apply: apply, legend: leg, lock: o.lock,
      kids: kidList,
      kidSet: o.kids ? () => { if (pMap) kidVis(pMap, L.isOn(o.id)); } : undefined,
      attach: (map, on) => {
        pMap = map;
        idle(map, o.id, taps[0], apply);
        taps.forEach((t) => {
          map.on("click", t, (e) => {
            var f = e.features[0];
            var pp = K.show(map, f.geometry.coordinates, "", [P.skeleton(o.name)], o.src);
            P.detail(BASE + o.file, meta[o.file], f.properties.i, o.v || V).then((r) => {
              if (pp.isOpen()) pp.setHTML(K.card(o.title ? o.title(r) : r.name, o.lines(r, f.properties.k), o.srcOf ? o.srcOf(r) : src(r, o.src)));
            }).catch(() => { if (pp.isOpen()) pp.setHTML(K.card(o.name, ["Could not load details. Tap again when online."], o.src)); });
          });
        });
        apply(map, on);
      } });
  }
  var place = (r) => { return [r.country].filter(Boolean).map(K.esc).join(""); };
  /* Ocean: seafloor features */
  var SEA_KIND = { trench: "Oceanic trench", vent: "Hydrothermal vent", seamount: "Seamount", feature: "" };
  pointLayer({ id: "seafloor", file: "seafloor", name: "Seafloor features", icon: "\ud83c\udf0a", group: "Ocean",
    tip: "Ocean trenches, seamounts, ridges, canyons and hydrothermal vents (Wikidata)",
    attrib: 'Seafloor: <a href="https://www.wikidata.org/" target="_blank" rel="noopener">Wikidata</a>', src: ["Wikidata", "https://www.wikidata.org/"],
    legend: K.legKeys([["#1b3fa8", "dot", "oceanic trench"], ["#ff4fa3", "dot", "hydrothermal vent"], ["#3fb6c9", "dot", "seamount, ridge or other feature"]]),
    layers: [{ id: "sea-trench", codes: ["trench"], color: "#1b3fa8", r: 3.5 }, { id: "sea-vent", codes: ["vent"], color: "#ff4fa3", r: 3.5 },
      { id: "sea-mount", codes: ["seamount", "feature"], color: "#3fb6c9", r: 2.2 }],
    lines: (r, k) => {
      return [(cap(r.kind || SEA_KIND[k])), place(r), r.depth !== "" ? "Depth " + Number(r.depth).toLocaleString() + " m" : "",
        r.height !== "" ? "Rises " + Number(r.height).toLocaleString() + " m" : "", wikiLine(r)];
    } });
  /* Ocean: offshore platforms */
  pointLayer({ id: "platforms", file: "platforms", name: "Offshore platforms", icon: "\ud83d\udee2\ufe0f", group: "Ocean",
    tip: "Offshore oil and gas platforms still standing: US federal waters (BOEM), named platforms worldwide (Wikidata); Canada adds Grand Banks and Scotian Shelf fields and FPSOs (Wikidata) and Beaufort Sea platforms (OSM)",
    attrib: 'Platforms: <a href="https://www.data.boem.gov/" target="_blank" rel="noopener">BOEM</a>, Wikidata', src: ["BOEM platform structures", "https://www.data.boem.gov/Main/PlatformStructures.aspx"],
    legend: K.legKeys([["#ffcc33", "dot", "offshore platform still standing"]]),
    layers: [{ id: "plat-dot", codes: ["boem", "wd", "osm"], color: "#ffcc33", r: 2 }],
    lines: (r, k) => {
      return [(k === "boem" ? BT[r.kind] || "Structure type " + r.kind : cap(r.kind)), place(r), age("Installed", r.year),
        r.depth !== "" ? "Water depth " + (r.depth) + " m" : "", r.operator ? "Operator " + (r.operator) : "",
        r.wiki === "manned" ? "Crewed around the clock" : "", wikiLine(r)];
    } });
  /* research stations */
  pointLayer({ id: "stations", file: "stations", name: "Research stations", icon: "\ud83d\udd2c", group: "Science",
    tip: "Research stations worldwide (Wikidata) and every Antarctic station and camp (COMNAP)",
    legend: K.legKeys([["#e8f6ff", "dot", "polar station or camp"], ["#7fd1a8", "dot", "other research station"]]),
    attrib: 'Stations: <a href="https://www.comnap.aq/" target="_blank" rel="noopener">COMNAP</a>, Wikidata', src: ["COMNAP Antarctic facilities", "https://github.com/PolarGeospatialCenter/comnap-antarctic-facilities"],
    layers: [{ id: "stn-polar", codes: ["polar"], color: "#e8f6ff", r: 3.2 }, { id: "stn-other", codes: ["other"], color: "#7fd1a8", r: 2.6 }],
    lines: (r) => {
      return [(cap(r.kind)), place(r), age("Opened", r.year), r.operator ? "Run by " + (r.operator) : "",
        r.height !== "" ? "Height " + (r.height) + " m" : "", wikiLine(r)];
    } });
  /* opt111 Science: particle accelerators (with the LHC ring) and research labs (tools/build-science.js) */
  var ring = (lat, lon, km) => {
    var c = [];
    for (var a = 0; a <= 360; a += 5) c.push([lon + km / (111.32 * Math.cos(lat * Math.PI / 180)) * Math.cos(a * Math.PI / 180), lat + km / 110.57 * Math.sin(a * Math.PI / 180)]);
    return c;
  };
  var sciLines = (r) => {
    return [(cap(r.kind)), place(r), age("Opened", r.year), r.operator ? "Run by " + (r.operator) : "", wikiLine(r)];
  };
  var WD = 'Science: <a href="https://www.wikidata.org/" target="_blank" rel="noopener">Wikidata</a>';
  pointLayer({ id: "accelerators", file: "accelerators", name: "Particle accelerators", icon: "\u269b\ufe0f", group: "Science", dflt: true,
    tip: "Particle accelerators and the big accelerator labs (CERN, Fermilab, SLAC, DESY, KEK, TRIUMF, Brookhaven), Wikidata", attrib: WD,
    src: ["Wikidata", "https://www.wikidata.org/"], legend: K.legKeys([["#ff4fa3", "dot", "accelerator lab"], ["#ffa6d2", "dot", "accelerator"],
      ["#ff4fa3", "line", "LHC ring, 27 km"]]),
    layers: [{ id: "acc-lab", codes: ["lab"], color: "#ff4fa3", r: 4 }, { id: "acc-dot", codes: ["acc"], color: "#ffa6d2", r: 2.8 }],
    extraIds: ["acc-ring"],
    extra: (map) => {
      if (map.getLayer("acc-ring")) return;
      map.addSource("w-acc-ring", { type: "geojson", data: K.fc([{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: ring(46.2726, 6.0661, 4.24) } }]) });
      map.addLayer({ id: "acc-ring", type: "line", source: "w-acc-ring", paint: { "line-color": "#ff4fa3", "line-width": 2, "line-opacity": 0.9 } }, K.before(map));
    },
    lines: sciLines });
  /* labs by field (tools/classify-labs.js): one class per lab from its Wikidata field of work, type and name */
  var LABS = [["space", "Physics & space", "#b48cff"], ["life", "Life sciences & medicine", "#ff6b8a"], ["earth", "Earth, climate & ocean", "#3fb6c9"],
    ["eng", "Engineering, tech & computing", "#ffb347"], ["chem", "Chemistry & materials", "#f5e663"], ["agri", "Agriculture & food", "#9be564"],
    ["soc", "Social sciences", "#5fb8ff"], ["rel", "Religion & humanities", "#d9a6ff"], ["mil", "Military & defence", "#a0a0a0"], ["other", "Other or not known", "#e8e8e8"]];
  pointLayer({ id: "labs", file: "labs", name: "Research labs & centres", icon: "\ud83e\uddea", group: "Science", dflt: true, kids: true,
    tip: "Laboratories, research centres and well-known research institutes by field (Wikidata)", attrib: WD, src: ["Wikidata", "https://www.wikidata.org/"],
    legend: K.legKeys(LABS.map((c) => { return [c[2], "dot", c[1]]; })),
    layers: LABS.map((c) => { return { id: "lab-" + c[0], codes: [c[0]], color: c[2], r: 2.4, name: c[1] }; }),
    lines: (r) => { return sciLines(r).concat(r.field ? ["Field: " + (r.field)] : []); } });
  var OSMA = '<a href="https://www.wikidata.org/" target="_blank" rel="noopener">Wikidata</a>, ' +
    '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">\u00a9 OpenStreetMap</a>';
  var osmSrc = (r) => {
    if (r.qid) return ["Wikidata " + r.qid, "https://www.wikidata.org/wiki/" + r.qid];
    var t = { n: "node", w: "way", r: "relation" }[String(K.text(r.osm)).charAt(0)];
    return ["OpenStreetMap (ODbL)", t ? "https://www.openstreetmap.org/" + t + "/" + String(r.osm).slice(1) : "https://www.openstreetmap.org/"];
  };
  var wikiOsm = (w) => {
    var m = /^([a-z]{2,3}):(.+)$/.exec(K.text(w));
    return m ? html`<a data-data-href="https://${m[1]}.wikipedia.org/wiki/${encodeURIComponent(m[2])}" target="_blank" rel="noopener">Wikipedia article</a>` : "";
  };
  /* History: one place per point, in the first group that claims it (tools/build-history.js) */
  var HIST = [["wonder", "Ancient Wonders (original sites)", "#ffd34d", 5], ["new7", "New 7 Wonders", "#ffb000", 5], ["whs", "UNESCO World Heritage", "#3f8cff", 3],
    ["temple", "Temples & shrines, 800+ years", "#c08bff", 2.8], ["c200", "Castles & forts, under 200 years", "#f6d6a8", 2.4],
    ["c500", "Castles & forts, 201\u2013500 years", "#e8a25c", 2.4], ["c1000", "Castles & forts, 501\u20131,000 years", "#c46a2a", 2.6],
    ["c1500", "Castles & forts, 1,001\u20131,500 years", "#8e3b1a", 2.8], ["cold", "Castles & forts, over 1,500 years", "#5a1d0c", 3],
    ["cnone", "Castles & forts, age not known", "#9a9a9a", 2.2],
    ["tower", "Towers", "#6f7f99", 2.3], ["broch", "Brochs", "#b07a2a", 2.6],
    ["hillfort", "Hillforts", "#5e8a3a", 2.5], ["abbey", "Abbeys, priories & monasteries", "#8d6bb8", 2.5],
    ["battle", "Battlefields", "#c4544a", 2.6], ["stone", "Standing stones & circles", "#7d838f", 2.4],
    ["cairn", "Cairns", "#9a8060", 2.4], ["roman", "Roman sites", "#b55a32", 2.5],
    ["kirk", "Parish churches & kirks", "#5b7c9a", 2.5],
    ["religious", "Chapels, crosses & religious ruins", "#9b7eb8", 2.4],
    ["burial", "Burial sites, kirkyards & graveyards", "#8a6e55", 2.4],
    ["manor", "Manors, country houses & estates", "#a67c52", 2.4],
    ["ruins", "Ruins", "#8a8a7a", 2.3],
    ["industrial", "Industrial heritage (mills, mines, kilns)", "#6b6b6b", 2.3],
    ["digs", "Archaeological digs & settlements", "#7fc6a4", 2.4],
    ["site", "Other ancient sites", "#b0b0b0", 2.2],
    ["nhsca", "National Historic Sites of Canada", "#e53935", 2.6]];
  /* opt166: for a designation (monument, park, historic site...) the Wikidata date is when it was designated, not built */
  var DESIG = /archaeolog|monument|park|historic site|historic district|heritage|reserve|protected|landmark|national historic/i;
  pointLayer({ id: "history", file: "history", name: "Heritage & ancient sites", icon: "\ud83c\udfdb\ufe0f", group: "History", dflt: true, kids: true,
    tip: "World Heritage, the Wonders, temples, castles and forts by age, towers, brochs, hillforts, abbeys, " +
      "battlefields, standing stones, cairns, Roman sites, parish churches and kirks, chapels and crosses, " +
      "burial sites and kirkyards, manors, ruins, industrial heritage, archaeological digs, a small other group, " +
      "and National Historic Sites of Canada. Each place listed once (Wikidata, with OpenStreetMap for the United Kingdom)", attrib: OSMA,
    src: ["Wikidata", "https://www.wikidata.org/"], srcOf: osmSrc, legend: K.legKeys(HIST.map((h) => { return [h[2], "dot", h[1]]; })),
    layers: HIST.map((h) => { return { id: "hist-" + h[0], codes: [h[0]], color: h[2], r: h[3], name: h[1] }; }),
    lines: (r) => { return [(cap(r.kind)), place(r), (+r.year >= 0 && DESIG.test(K.text(r.kind)) ? (r.year ? "Designated or founded " + (r.year) + " (Wikidata; not the build date)" : "") :
      +r.year < 0 ? "Built about " + (-r.year) + " BC \u00b7 " + (NOW - r.year) + " years old" : age("Built", r.year)), wikiLine(r)]; } });
  /* t388u: ghost towns and abandoned places (tools/build-wrecks-ghost.js): Wikidata worldwide, OpenStreetMap adds Canada.
   * Ruins stay with Historic plaques & sites */
  pointLayer({ id: "ghost", file: "ghost", name: "Ghost towns & abandoned places", icon: "\ud83c\udfda\ufe0f", group: "History",
    tip: "Ghost towns and abandoned villages worldwide (Wikidata), with abandoned camps and settlements in Canada from OpenStreetMap. " +
      "Ruins are under Ancient cities, ruins & digs and, in Canada, Historic plaques & sites",
    attrib: OSMA, src: ["Wikidata", "https://www.wikidata.org/"], srcOf: osmSrc,
    title: (r) => { return r.name || "Abandoned place"; },
    legend: html`${K.legKeys([["#c9a27e", "dot", "ghost town or abandoned village"], ["#8d8d8d", "dot", "other abandoned place, Canada (camp, hamlet, farm\u2026)"]])}
      <div class="ls-row"><small>Wikidata worldwide; OpenStreetMap adds Canada</small></div>}`,
    layers: [{ id: "ghost-town", codes: ["t"], color: "#c9a27e", r: 3 }, { id: "ghost-other", codes: ["a"], color: "#8d8d8d", r: 2.2 }],
    lines: (r, k) => {
      return [k === "t" ? "Ghost town or abandoned village" : "Abandoned place" + (r.kind ? " (" + (String(r.kind).replace(/_/g, " ")) + ")" : ""),
        r.date ? "Abandoned " + (r.date) : "", (r.desc), wikiOsm(r.wiki)];
    } });
  /* t397u-t398u: ancient places and Viking sites (tools/build-ancient.js, Wikidata; OpenStreetMap adds runestones and Viking-tagged
   * places), each place once; Heritage & ancient sites, Ghost towns and the Wars rows keep theirs */
  var ANC = [["city", "Ancient city", "#ffb74d", 3], ["settle", "Ancient or prehistoric village", "#d7a86e", 2.4],
    ["ruin", "Ruins", "#bcaaa4", 2.2], ["arch", "Archaeological site or dig", "#80cbc4", 2.2]];
  var VIK = [["vsite", "Viking settlement, port, fort or grave", "#4fc3f7", 3], ["vstone", "Runestone or picture stone", "#b39ddb", 2.2]];
  var ancSrc = (r) => {
    if (r.qid) return ["Wikidata " + r.qid, "https://www.wikidata.org/wiki/" + r.qid];
    var t = { n: "node", w: "way", r: "relation" }[String(K.text(r.osm)).charAt(0)];
    return ["OpenStreetMap (ODbL)", t ? "https://www.openstreetmap.org/" + t + "/" + String(r.osm).slice(1) : "https://www.openstreetmap.org/"];
  };
  var ancYear = (y) => {
    if (y === "" || y == null || isNaN(+y)) return "";
    return +y < 0 ? "Dated about " + (-y) + " BC (Wikidata)" : "Dated " + (y) + " (Wikidata)";
  };
  var ancLines = (r) => { return [(cap(r.kind)), ancYear(r.year), place(r), wikiLine(r) || wikiOsm(r.wiki)]; };
  var ANCA = 'Ancient: <a href="https://www.wikidata.org/" target="_blank" rel="noopener">Wikidata</a>, ' +
    '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">\u00a9 OpenStreetMap</a>';
  pointLayer({ id: "ancient", file: "ancient", name: "Ancient cities, ruins & digs", icon: "\ud83c\udffa", group: "History", kids: true,
    tip: "Ancient cities, prehistoric and ancient villages no one lives in now, ruins, and archaeological sites with a Wikipedia article (Wikidata)",
    attrib: ANCA, src: ["Wikidata", "https://www.wikidata.org/"], srcOf: ancSrc,
    layers: ANC.map((a) => { return { id: "anc-" + a[0], codes: [a[0]], color: a[2], r: a[3], name: a[1] }; }), lines: ancLines });
  pointLayer({ id: "vikings", file: "ancient", name: "Viking sites", icon: "\ud83d\udee1\ufe0f", group: "History", kids: true,
    tip: "Viking Age settlements, trading towns and ports, ring forts, ship graves and landing sites such as L'Anse aux Meadows, plus runestones (Wikidata, OpenStreetMap)",
    attrib: ANCA, src: ["Wikidata", "https://www.wikidata.org/"], srcOf: ancSrc,
    layers: VIK.map((a) => { return { id: "vik-" + a[0], codes: [a[0]], color: a[2], r: a[3], name: a[1] }; }), lines: ancLines });
  /* t397u: expeditions: the Antarctic Treaty's Historic Sites and Monuments (huts, graves, landing places) and places that
   * commemorate an expedition, a voyage of discovery or a first landing (Wikidata); no routes, as no mapped route data is free */
  var EXPA = 'Expeditions: <a href="https://doi.org/10.5285/7a6fddc4-291c-4673-af87-0a040616e812" target="_blank" rel="noopener">British Antarctic Survey</a> (CC BY 4.0), Wikidata';
  pointLayer({ id: "expeditions", file: "expeditions", name: "Expeditions & first landings", icon: "\ud83e\udded", group: "History", kids: true,
    tip: "Antarctic Historic Sites and Monuments (huts, graves and landing places of the polar expeditions) and places that mark an expedition, " +
      "a voyage of discovery or a first landing, such as Plymouth Rock",
    attrib: EXPA, src: ["Antarctic historic sites and monuments, British Antarctic Survey (CC BY 4.0)", "https://doi.org/10.5285/7a6fddc4-291c-4673-af87-0a040616e812"],
    layers: [{ id: "exp-hsm", codes: ["hsm"], color: "#e1f5fe", r: 3, name: "Antarctic Historic Site or Monument" },
      { id: "exp-land", codes: ["land"], color: "#ff8a65", r: 3, name: "Expedition or first landing place" }],
    lines: (r) => { return [(cap(r.kind)), ancYear(r.year), place(r), (r.desc), wikiLine(r)]; } });
  /* t399u-t401u: Wars under History (tools/build-wars.js, Wikidata): battles, landings, forts and bunkers, memorials, war cemeteries
   * and other places that are part of a war. Each war, or group of wars, is its own row with one switch per kind;
   * each place is on one row only, and places already on Heritage & ancient sites stay there */
  var WAR_KIND = [["battle", "Battle or siege", "#e53935", 2.8], ["landing", "Landing", "#29b6f6", 3.2], ["fort", "Fort or bunker", "#a1887f", 2.4],
    ["memorial", "Memorial", "#ffd54f", 2.2], ["cemetery", "War cemetery", "#b0bec5", 2.2], ["site", "Camp, headquarters or other place", "#9575cd", 2.2]];
  var WARS = [["ww1", "World War I", "\ud83e\ude96", "1914 to 1918"], ["ww2", "World War II", "\ud83c\udf96\ufe0f", "1939 to 1945, with Nazi camps"],
    ["korea", "Korean War", "\u2694\ufe0f", "1950 to 1953"], ["vietnam", "Vietnam War", "\u2694\ufe0f", "1955 to 1975"],
    ["indep", "Independence wars & revolutions", "\ud83c\udff3\ufe0f", "American Revolutionary War, French Revolutionary Wars, Spanish American and Greek independence, Croatian War of Independence and more"],
    ["civil", "Civil wars", "\u2694\ufe0f", "American, Russian, Spanish, English and Chinese civil wars, Wars of the Roses and more"],
    ["colonial", "Colonial & frontier wars", "\u2694\ufe0f", "First and Second Boer Wars, American Indian Wars, Australian frontier wars, Opium Wars"],
    ["modern", "Other wars since 1800", "\u2694\ufe0f", "Napoleonic Wars, War of 1812, Franco-Prussian, Austro-Prussian and Balkan wars, Falklands and more"],
    ["early", "Wars before 1800", "\ud83d\udee1\ufe0f", "Crusades, Reconquista, Seven Years' War, Punic Wars, Great Northern War and more"]];
  var WARA = 'Wars: <a href="https://www.wikidata.org/" target="_blank" rel="noopener">Wikidata</a>';
  WARS.forEach((w) => {
    pointLayer({ id: "war-" + w[0], file: "wars-" + w[0], name: w[1], icon: w[2], group: "History/Wars", kids: true,
      tip: w[1] + " (" + w[3] + "): battles, landings, forts and bunkers, memorials and war cemeteries (Wikidata)", attrib: WARA,
      src: ["Wikidata", "https://www.wikidata.org/"],
      layers: WAR_KIND.map((k) => { return { id: "war-" + w[0] + "-" + k[0], codes: [k[0]], color: k[2], r: k[3], name: k[1] }; }),
      lines: (r) => {
        return [(cap(r.kind)), r.war !== w[1] ? "Part of the " + (r.war) : "", (r.year), place(r), wikiLine(r)];
      } });
  });
  /* t396u: abandoned railways from OpenStreetMap at zoom 9 and in (static files in Canada, canada-static.js; Overpass elsewhere,
   * cached a week per tile): lines whose track is gone (railway=abandoned or razed), lines still in place but out of use
   * (disused), and former lines that are now trails */
  var RAIL_KIND = { a: "Abandoned railway, track removed", d: "Disused railway, track still in place", t: "Rail trail on an old railway line" };
  var railKind = (t) => {
    var r = K.text(t.railway);
    if (t.highway || t.route) return "t";
    if (r === "disused" || t["disused:railway"]) return "d";
    return "a";
  };
  var r5 = (v) => { return Math.round(v * 1e5) / 1e5; };
  osmLayer({ id: "rail-abandoned", name: "Abandoned railways", icon: "\ud83d\udee4\ufe0f", group: "History", src: "w-rail-ab", minZoom: 9, maxTiles: 16,
    local: (b) => { return window.SunnyCanada ? window.SunnyCanada.rail(b) : null; },
    ids: ["rail-ab-line", "rail-ab-dash", "rail-ab-hit"], taps: ["rail-ab-hit"],
    tip: "Old railway lines from OpenStreetMap: track removed, out of use, or now a trail. Loads when you zoom in to a town or county",
    legend: html`${K.legKeys([["#c98a5a", "line", "abandoned, track removed (dashed)"], ["#a89f92", "line", "disused, track still in place"],
      ["#7cc576", "line", "rail trail on an old line"]])}<div class="ls-row"><small>OpenStreetMap, zoom 9 and in: built in for Canada, live elsewhere</small></div>`,
    q: 'way["railway"~"^(abandoned|disused|razed)$"]BB;way["abandoned:railway"]BB;way["razed:railway"]BB;way["disused:railway"]BB;',
    item: (el) => {
      if (el.type !== "way" || !el.geometry || el.geometry.length < 2) return null;
      var t = el.tags || {};
      return { t: { id: "way/" + el.id, name: K.text(t.name), k: railKind(t), op: t.operator || t["historic:operator"] || K.text(t["abandoned:operator"]),
        st: K.text(t.start_date), end: t.end_date || K.text(t["abandoned:date"]) },
        g: { type: "LineString", coordinates: el.geometry.map((c) => { return [r5(c.lon), r5(c.lat)]; }) } };
    },
    title: (p) => { return RAIL_KIND[p.k] || "Old railway"; },
    lines: (p) => {
      return [p.name ? RAIL_KIND[p.k] : "", p.op ? "Operator " + (p.op) : "", p.st ? "Opened " + (p.st) : "",
        p.end ? "Closed " + (p.end) : ""];
    },
    add: (map) => {
      if (!map.getLayer("rail-ab-hit")) map.addLayer({ id: "rail-ab-hit", type: "line", source: "w-rail-ab", paint: { "line-color": "#000", "line-width": 16, "line-opacity": 0 } });
      var w = ["interpolate", ["linear"], ["zoom"], 9, 2, 14, 3.6];
      if (!map.getLayer("rail-ab-line")) map.addLayer({ id: "rail-ab-line", type: "line", source: "w-rail-ab", filter: ["!=", ["get", "k"], "a"],
        paint: { "line-color": ["match", ["get", "k"], "d", "#a89f92", "#7cc576"], "line-width": w, "line-opacity": 0.9 } }, K.before(map));
      /* line dashes cannot follow a feature property, so track-removed lines get their own dashed layer */
      if (!map.getLayer("rail-ab-dash")) map.addLayer({ id: "rail-ab-dash", type: "line", source: "w-rail-ab", filter: ["==", ["get", "k"], "a"],
        paint: { "line-color": "#c98a5a", "line-width": w, "line-opacity": 0.9, "line-dasharray": [2, 1.2] } }, K.before(map));
    } });
  /* Travel: airports */
  pointLayer({ id: "airports", file: "airports", name: "Airports", icon: "\u2708\ufe0f", group: "Travel", dflt: true,
    tip: "Large airports and medium airports with scheduled flights; in Canada also every small airfield and water aerodrome (OurAirports, public domain)",
    attrib: 'Airports: <a href="https://ourairports.com/" target="_blank" rel="noopener">OurAirports</a>', src: ["OurAirports", "https://ourairports.com/data/"],
    legend: K.legKeys([["#e8eef7", "dot", "large airport"], ["#9aa7bd", "dot", "medium airport, scheduled flights"],
      ["#7fa8d6", "dot", "Canada: other airport or airfield"], ["#4dd0e1", "dot", "Canada: water aerodrome"]]),
    layers: [{ id: "ap-large", codes: ["large"], color: "#e8eef7", r: 3.6 }, { id: "ap-med", codes: ["medium"], color: "#9aa7bd", r: 2.4 },
      { id: "ap-ca", codes: ["camed", "casmall"], color: "#7fa8d6", r: 1.8 }, { id: "ap-casea", codes: ["casea"], color: "#4dd0e1", r: 1.8 }],
    lines: (r) => {
      return [[r.iata, r.icao].filter(Boolean).map(K.esc).join(" \u00b7 "), [r.city, r.country].filter(Boolean).map(K.esc).join(", "),
        r.elev !== "" ? "Elevation " + Number(r.elev).toLocaleString() + " ft" : "", wikiLine(r)];
    } });
  /* Transmission */
  var txLines = (verb) => {
    return (r) => {
      return [(cap(r.kind)), place(r), r.height !== "" ? "Height " + Number(r.height).toLocaleString() + " m" : "", age(verb, r.year),
        r.operator ? "Operator " + (r.operator) : "", wikiLine(r)];
    };
  };
  var TXA = 'Transmission: <a href="https://www.wikidata.org/" target="_blank" rel="noopener">Wikidata</a>';
  /* opt105 Towers: one layer for broadcast masts, cell towers, microwave and other towers (tools/build-masts.js).
   * Code = type letter + height bucket. 150 m+ load once for all zooms; shorter ones stream per 10 degree tile from zoom 6. */
  var TT = [["b", "TV & radio broadcast", "#ff5a2a"], ["c", "Cell / LTE", "#4fc3f7"], ["m", "Microwave & utility", "#b388ff"], ["o", "Other", "#ffc2a6"]];
  var TN = {}; TT.forEach((t) => { TN[t[0]] = t[1]; });
  /* opt199: tower type kids via SunnyKit.kids; empty -> show nothing */
  var TOWER_KIDS = TT.map((t) => { return { id: "towers-" + t[0], dflt: true, code: t[0] }; });
  var tTypeOn = () => { return K.kids.anyOn(TOWER_KIDS); };
  var tFilter = () => {
    return K.kids.inFilter(["slice", ["get", "k"], 0, 1], K.kids.activeCodes(TOWER_KIDS, (k) => { return k.code; }));
  };
  /* opt219: legend lists only enabled kids (type + CA cell); fire lookouts moved to Lookouts in opt291 */
  var tLegend = () => {
    var rows = K.kids.active(TOWER_KIDS).map((k) => {
      var t = TT.filter((x) => { return x[0] === k.code; })[0];
      return t ? [t[2], "dot", t[1]] : null;
    }).filter(Boolean);
    var keys = rows.length ? K.legKeys(rows) : "";
    var ca = window.SunnyLayers && K.kids.layerOn(window.SunnyLayers.isOn("towers"), "towers-ca", true) && window.SunnyCaCell ? window.SunnyCaCell.legend : "";
    return html`${keys}${ca}`;
  };
  var tColor = ["match", ["slice", ["get", "k"], 0, 1]].concat([].concat.apply([], TT.map((t) => [t[0], t[2]])), ["#ffc2a6"]);
  var mastName = (r) => { return r.name || r.operator || "Unnamed tower"; };
  var MSRC = { wd: (r) => { return ["Wikidata " + r.ref, "https://www.wikidata.org/wiki/" + r.ref]; },
    osm: (r) => { return ["OpenStreetMap " + r.ref, "https://www.openstreetmap.org/" + r.ref]; },
    ised: (r) => { return ["ISED broadcast data, licence " + r.ref, "https://open.canada.ca/data/en/dataset/508040d7-6fa9-46e4-afbc-aa61f3ca317e"]; },
    fcc: (r) => { var p = String(r.ref).split(":"); return ["FCC ASR " + p[0], "https://wireless2.fcc.gov/UlsApp/AsrSearch/asrRegistration.jsp?regKey=" + p[1]]; } };
  var tMeta = {}, tFeats = {}, tMap = null;
  var tBase = (k) => { return k === "big" ? BASE + "masts" : BASE + "towers-t/" + k + "/t"; };
  var tLines = (r, k) => {
    return [html`<b>${r.height !== "" ? Number(r.height).toLocaleString() + " m" : "Height unknown"}</b> \u00b7 ${TN[String(k)[0]] || "Tower"}`, 
      (cap(r.kind || "tower")), (K.text(r.country)), age("Built", r.year), r.name && r.operator ? "Owner " + (r.operator) : "", wikiLine(r)];
  };
  /* opt209: 150 m+ ("big") at every zoom; shorter towers use cluster-centroid overview under z6
   * (real locations, no grid), then 10 deg tiles at z6+. */
  var tOv = null, tOvLoading = false;
  var tBand = () => { return K.lod.band(tMap ? tMap.getZoom() : 0, K.lod.CUT_TOWERS); };
  var tOvFeats = () => {
    if (!tOv) return [];
    return (tOv.pts == null ? [] : tOv.pts).map((r) => {
      /* [lat, lon, n, h, k] */
      var h = (isFinite(+r[3]) ? +r[3] : 0);
      return { type: "Feature", geometry: { type: "Point", coordinates: [r[1], r[0]] },
        properties: { k: r[4] + String(r[3] || 0), t: "ov", i: -1, ov: 1, sites: r[2], n: r[2], h: h } };
    });
  };
  var tHeightOf = (f) => {
    if (+f.properties.h > 0) return +f.properties.h;
    var k = String(K.text(f.properties.k));
    return (isFinite(+k.slice(1)) ? +k.slice(1) : 0);
  };
  var tCurFeats = [];
  var tHeights = () => { return tCurFeats.map(tHeightOf).filter((h) => { return h > 0; }); };
  var tSet = () => {
    if (!tMap || !tMap.getSource("w-towers")) return;
    var band = tBand();
    var all;
    if (band === "ov") all = (tFeats.big == null ? [] : tFeats.big).concat(tOvFeats());
    else {
      all = [];
      Object.keys(tFeats).forEach((k) => { all = all.concat(tFeats[k] || []); });
    }
    all.forEach((f) => { if (!(+f.properties.h > 0)) f.properties.h = tHeightOf(f); });
    all = K.magnitude.sort(all, "h");
    tCurFeats = all;
    if (K.magnitude) {
      K.magnitude.refresh("towers");
      K.magnitude.markOutliers(all, "h", K.magnitude.hiRaw("towers") || 0);
    }
    tMap.getSource("w-towers").setData(K.fc(all));
  };
  var tLoadOv = () => {
    if (tOv) return Promise.resolve(tOv);
    if (tOvLoading) return tOvLoading;
    tOvLoading = K.loadJson(BASE + "towers-ov.json?v=opt209").then((d) => {
      tOv = d; tOvLoading = false; tSet(); return d;
    }).catch(() => { tOvLoading = false; });
    return tOvLoading;
  };
  var tLoad = (k) => {
    if (tMeta[k]) return;
    tMeta[k] = 1;
    K.loadJson(tBase(k) + ".p.json?h=" + V).then((d) => { tMeta[k] = d; tFeats[k] = P.toFeatures(d, { t: k }); tSet(); }).catch(() => { delete tMeta[k]; });
  };
  var tView = () => {
    var m = tMap, man = meta.manifest;
    if (!m || !L.isOn("towers")) return;
    if (!tTypeOn()) { if (m.getSource("w-towers")) m.getSource("w-towers").setData(K.fc([])); return; }
    if (tBand() === "ov") { tLoadOv().then(() => { if (tBand() === "ov") tSet(); }); tLoad("big"); return; }
    if (!man || !man.towerTiles) { tSet(); return; }
    var b = m.getBounds();
    man.towerTiles.forEach((k) => {
      var p = k.split("_").map(Number);
      if (p[0] < b.getNorth() && p[0] + 10 > b.getSouth() && p[1] < b.getEast() && p[1] + 10 > b.getWest()) tLoad(k);
    });
    tSet();
  };
  var tApply = (map, on) => {
    tMap = map;
    K.vis(map, ["tower-dot"], on && tTypeOn());
    if (window.SunnyCaCell) window.SunnyCaCell.apply(); /* opt159: Canadian cell sites (ca-cell.js) follow the Towers switch */
    if (!on) return;
    if (!map.getSource("w-towers")) {
      map.addSource("w-towers", { type: "geojson", data: K.fc([]), attribution: "Towers: Wikidata, FCC ASR, ISED" });
      var rad = K.magnitude.bind(map, "tower-dot", {
        id: "towers", prop: "h", transform: "linear", px: [3, 56], floor: 3,
        domain: [30, 600], values: tHeights, allValues: tHeights,
        format: (h) => { return Math.round(h) + " m"; }
      });
      map.addLayer({ id: "tower-dot", type: "circle", source: "w-towers", filter: tFilter(), layout: { "circle-sort-key": K.magnitude.sortKey("h") }, paint: {
        "circle-radius": rad,
        "circle-radius-transition": { duration: 450, delay: 0 },
        "circle-color": tColor,
        "circle-stroke-color": ["case", ["==", ["get", "magOut"], 1], "#fff6c8", "#101418"],
        "circle-stroke-width": K.magnitude.stroke() } }, K.before(map));
      map.on("moveend", tView);
    }
    K.loadJson(BASE + "manifest.json?h=" + V).then((m) => { meta.manifest = m; tView(); }).catch((e) => { keepFailure(e); });
    tLoad("big");
  };
  var tDetail = (f) => { var k = f.properties.t; return P.detail(tBase(k), tMeta[k], f.properties.i, V); };
  L.add({ id: "towers", name: "Towers", icon: "\ud83d\uddfc", group: "Transmission", taps: ["tower-dot", "ca-cell-dot"], apply: tApply,
    note: (map, on) => { return on && tOvLoading ? K.lod.note(true) : ""; },
    tip: "Broadcast masts, cell towers, microwave and other towers; bigger dot = taller. 150 m+ always; shorter towers as corridor clusters far out, each tower when closer. Types are guessed from the owner.",
    kids: TT.map((t) => { return { id: "towers-" + t[0], name: t[1], dflt: true }; }).concat([{ id: "towers-ca", name: "Canada cell sites (ISED), by carrier", dflt: true }]),
    kidSet: () => {
      if (tMap && tMap.getLayer("tower-dot")) {
        tMap.setFilter("tower-dot", tFilter());
        K.vis(tMap, ["tower-dot"], L.isOn("towers") && tTypeOn());
      }
      if (!tTypeOn() && tMap && tMap.getSource("w-towers")) tMap.getSource("w-towers").setData(K.fc([]));
      else tView();
      if (K.magnitude) K.magnitude.request("towers");
      if (window.SunnyCaCell) window.SunnyCaCell.apply();
    },
    legend: () => {
      return html`${typeof tLegend === "function" ? tLegend() : tLegend}${K.magnitude ? K.magnitude.legend("towers") : ""}`;
    },
    attach: (map) => {
      if (window.SunnyCaCell) window.SunnyCaCell.attach(map);
      idle(map, "towers", "tower-dot", tApply);
      map.on("click", "tower-dot", (e) => {
        var f = e.features[0];
        var pp = K.show(map, f.geometry.coordinates, "", [P.skeleton("Tower")], ["FCC ASR, Wikidata", "https://www.fcc.gov/uls/transactions/daily-weekly"]);
        tDetail(f).then((r) => { if (pp.isOpen()) pp.setHTML(K.card(mastName(r), tLines(r, f.properties.k), (MSRC[r.src] || MSRC.wd)(r))); })
          .catch(() => { if (pp.isOpen()) pp.setHTML(K.card("Tower", ["Could not load details. Tap again when online."], null)); });
      });
    } });
  var BT = { FIXED: "Fixed platform", CAIS: "Caisson", WP: "Well protector", TLP: "Tension-leg platform", SPAR: "Spar", MOPU: "Mobile production unit", SEMI: "Semi-submersible", SUBS: "Subsea" };
  /* opt105: hover labels with the real name and type for towers and every points layer (was "Plat", "Mast 300") */
  var prevExt = window.SunnyHoverExt;
  window.SunnyHoverExt = (f, upd) => {
    var id = f.layer && f.layer.id, k = String(K.text(f.properties.k));
    if (id === "tower-dot" && tMeta[f.properties.t]) {
      tDetail(f).then((r) => { upd(html`<b>${mastName(r)}</b><br><small>${r.height !== "" ? r.height + " m \u00b7 " : ""}${TN[k[0]] || "Tower"}</small>`); }).catch((e) => { keepFailure(e); });
      return html`<b>${TN[k[0]] || "Tower"}</b>${+k.slice(1) ? html`<br><small>about ${k.slice(1)} m</small>` : ""}`;
    }
    var o = hoverOf[id];
    if (!o || !meta[o.file]) return prevExt ? prevExt(f, upd) : null;
    P.detail(BASE + o.file, meta[o.file], f.properties.i, o.v || V).then((r) => {
      var ty = o.id === "platforms" ? (k === "boem" ? BT[r.kind] || "Offshore platform" : cap(r.kind || "offshore platform")) : cap(r.kind || o.name);
      upd(html`<b>${(o.title ? o.title(r) : r.name) || o.name}</b><br><small>${ty}${r.operator ? " \u00b7 " + r.operator : ""}</small>`);
    }).catch((e) => { keepFailure(e); });
    return html`<b>${o.name}</b>`;
  };
  /* t404u: Wi-Fi spots in Canada (tools/osm-wifi.py, tools/build-wifi.js): OpenStreetMap places with internet access, by fee,
   * plus Ville de Montreal MTLWiFi spots not already on OpenStreetMap */
  var WIFI = [["f", "Free", "#43a047"], ["c", "Free for customers or students", "#29b6f6"], ["p", "Paid", "#ef6c00"],
    ["u", "Fee not stated", "#9e9e9e"], ["m", "MTLWiFi, City of Montr\u00e9al (free)", "#00e5a0"]];
  var FEE_TXT = { no: "Free", customers: "Free for customers", students: "Free for students", yes: "Paid" };
  var WIFIA = 'Wi-Fi: <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">\u00a9 OpenStreetMap</a>, ' +
    '<a href="https://donnees.montreal.ca/dataset/couverture-du-reseau-wifi-mtlwifi" target="_blank" rel="noopener">Ville de Montr\u00e9al</a> (CC BY 4.0; spots already on OpenStreetMap left out)';
  pointLayer({ id: "wifi", file: "wifi", name: "Wi-Fi spots, Canada", icon: "\ud83d\udedc", group: "Transmission", kids: true,
    tip: "Caf\u00e9s, libraries, hotels and other places in Canada with Wi-Fi, by fee (OpenStreetMap), and the City of Montr\u00e9al's free MTLWiFi spots",
    attrib: WIFIA, src: ["OpenStreetMap (ODbL)", "https://www.openstreetmap.org/"],
    srcOf: (r) => {
      if (r.osm) return ["OpenStreetMap " + r.osm, "https://www.openstreetmap.org/" + r.osm];
      return ["Ville de Montr\u00e9al, MTLWiFi (CC BY 4.0)", "https://donnees.montreal.ca/dataset/couverture-du-reseau-wifi-mtlwifi"];
    },
    title: (r) => { return r.name || "Wi-Fi spot"; },
    layers: WIFI.map((w) => { return { id: "wifi-" + w[0], codes: [w[0]], color: w[2], r: 2.4, name: w[1] }; }),
    lines: (r) => {
      return [(cap(r.kind)), "Wi-Fi: " + (FEE_TXT[r.fee] || "fee not stated"), r.op ? "Run by " + (r.op) : "",
        r.ssid ? "Network " + (r.ssid) : "", (r.city)];
    } });
  pointLayer({ id: "radioscopes", file: "transmission", name: "Radio telescopes", icon: "\ud83d\udce1", group: "Transmission",
    tip: "Radio telescopes and arrays (Wikidata)", attrib: TXA, src: ["Wikidata", "https://www.wikidata.org/"], legend: K.legKeys([["#c08bff", "dot", "radio telescope or array"]]),
    layers: [{ id: "tx-scope", codes: ["scope"], color: "#c08bff", r: 3.2 }], lines: txLines("Opened") });
  pointLayer({ id: "radars", file: "transmission", name: "Radar sites", icon: "\ud83d\udef0\ufe0f", group: "Transmission",
    tip: "Weather radars (Environment Canada CanRAD), North Warning System sites, ATC surveillance radars where mapped, and other radar stations (Wikidata, OpenStreetMap). Only places a real source lists as radar \u2014 CFB airfields are not assumed.",
    attrib: 'Radar: <a href="https://en.wikipedia.org/wiki/Canadian_weather_radar_network" target="_blank" rel="noopener">CanRAD</a>, <a href="https://en.wikipedia.org/wiki/North_Warning_System" target="_blank" rel="noopener">NWS</a>, <a href="https://www.wikidata.org/" target="_blank" rel="noopener">Wikidata</a>, <a href="https://www.openstreetmap.org/" target="_blank" rel="noopener">OSM</a>',
    src: ["Canadian weather radar network (Wikipedia / ECCC)", "https://en.wikipedia.org/wiki/Canadian_weather_radar_network"],
    kids: true, legend: K.legKeys([["#5ad1ff", "dot", "civil and weather radar"], ["#ff7a59", "dot", "military radar"]]),
    layers: [{ id: "tx-radar", codes: ["radar"], color: "#5ad1ff", r: 3, name: "Civil & weather" }, { id: "tx-radarm", codes: ["radarm"], color: "#ff7a59", r: 3, name: "Military" }],
    lines: txLines("Opened") });
  /* submarine cables: one 75 KB file of lines, details file on first tap */
  var cableRows = null;
  function cableApply(map, on) {
    K.vis(map, ["cable-line", "cable-plan"], on);
    if (!on) return;
    K.loadJson(BASE + "cables.geo.json?h=" + V).then((g) => {
      if (!map.getSource("w-cables")) map.addSource("w-cables", { type: "geojson", data: g,
        attribution: 'Cables: <a href="https://www.submarinecablemap.com/" target="_blank" rel="noopener">TeleGeography</a> (CC BY-NC-SA)' });
      /* opt113: coloured by ready-for-service year; planned cables dashed */
      var cw = ["interpolate", ["linear"], ["zoom"], 1, 0.8, 8, 2.2];
      if (!map.getLayer("cable-line")) map.addLayer({ id: "cable-line", type: "line", source: "w-cables", filter: ["<=", ["get", "y"], NOW], paint: {
        "line-color": ["step", ["get", "y"], "#8a94a8", 1995, "#4fc3f7", 2010, "#7cf29a", 2020, "#ffd34d"], "line-width": cw, "line-opacity": 0.85 } }, K.before(map));
      if (!map.getLayer("cable-plan")) map.addLayer({ id: "cable-plan", type: "line", source: "w-cables", filter: [">", ["get", "y"], NOW], paint: {
        "line-color": "#ff6ad5", "line-width": cw, "line-opacity": 0.85, "line-dasharray": [2, 1.5] } }, K.before(map));
      K.vis(map, ["cable-line", "cable-plan"], L.isOn("cables"));
    }).catch((e) => { keepFailure(e); });
  }
  var CSRC = ["TeleGeography Submarine Cable Map", "https://www.submarinecablemap.com/"];
  L.add({ id: "cables", name: "Submarine cables", icon: "\ud83e\uddf5", group: "Ocean", taps: ["cable-line", "cable-plan"], apply: cableApply,
    legend: K.legKeys([["#8a94a8", "line", "before 1995 or year unknown"], ["#4fc3f7", "line", "1995 to 2009"], ["#7cf29a", "line", "2010 to 2019"],
      ["#ffd34d", "line", "2020 to now"], ["#ff6ad5", "line", "planned (dashed)"]]),
    tip: "Undersea internet and power cables (TeleGeography, CC BY-NC-SA)",
    attach: (map, on) => {
      idle(map, "cables", "cable-line", cableApply);
      var cableTap = (e) => {
        var i = e.features[0].properties.i;
        var pp = K.show(map, e.lngLat, "", [P.skeleton("Submarine cable")], CSRC);
        if (!cableRows) cableRows = K.loadJson(BASE + "cables.d.json?h=" + V);
        cableRows.then((rows) => {
          var r = rows[i] || [];
          var link = ["TeleGeography: " + r[0], "https://www.submarinecablemap.com/submarine-cable/" + r[4]];
          if (pp.isOpen()) pp.setHTML(K.card(r[0] + " cable", ["Submarine telecom cable", r[1] ? "Length " + (r[1]) : "",
            r[2] ? (+r[2] > NOW ? "Planned to start " + (r[2]) : age("In service since", r[2])) : "", r[3] ? "Owners " + (r[3]) : ""], link));
        }).catch(() => { cableRows = null; if (pp.isOpen()) pp.setHTML(K.card("Submarine cable", ["Could not load details. Tap again when online."], CSRC)); });
      };
      var hn = window.SunnyHoverName = window.SunnyHoverName || {};
      hn["cable-line"] = hn["cable-plan"] = (f) => {
        if (!cableRows) cableRows = K.loadJson(BASE + "cables.d.json?h=" + V);
        return cableRows.then((rows) => { var r = rows[f.properties.i]; return r ? [r[0], "Submarine cable" + (r[2] ? " \u00b7 " + r[2] : "")] : null; });
      };
      map.on("click", "cable-line", cableTap); map.on("click", "cable-plan", cableTap);
      cableApply(map, on);
    } });
  /* OSM viewport layers via Overpass (only when zoomed in, cached per tile for a week) */
  function osmLayer(o) {
    var loader = null, mapRef = null;
    function draw(map, items) {
      var geo = K.fc(items.map((it) => { return { type: "Feature", properties: it.t, geometry: it.g }; }));
      if (map.getSource(o.src)) map.getSource(o.src).setData(geo);
      else map.addSource(o.src, { type: "geojson", data: geo, attribution: 'OSM: <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> (ODbL)' });
      o.add(map);
      /* opt206: layer minzoom matches fetch threshold so MapLibre also hides on zoom-out */
      K.setMinZoom(map, o.ids, K.gz(o.minZoom));
      K.vis(map, o.ids, L.isOn(o.id));
    }
    function apply(map, on) {
      K.vis(map, o.ids, on);
      if (on && loader) loader.refresh();
    }
    var taps = o.taps || o.ids;
    L.add({ id: o.id, name: o.name, icon: o.icon, group: o.group, tip: o.tip, taps: taps, dflt: o.dflt, apply: apply, legend: o.legend,
      note: () => { return mapRef && mapRef.getZoom() < o.minZoom ? "Zoom in closer to load it (zoom " + o.minZoom + " and in)" : osmNote(loader); },
      attach: (map, on) => {
        mapRef = map;
        var near = map.getZoom() >= o.minZoom; /* the row's zoom note changes only when the view crosses minZoom */
        map.on("zoomend", () => {
          var n = map.getZoom() >= o.minZoom;
          if (n !== near && L.isOn(o.id) && L.refresh) L.refresh();
          near = n;
        });
        loader = K.tiles(map, { key: o.id, onState: () => { if (L.refresh) L.refresh(); },
          minZoom: K.gz(o.minZoom), maxTiles: o.maxTiles, ttlMs: 7 * 864e5, isOn: () => { return L.isOn(o.id); },
          fetchTile: (b) => {
            var bb = "(" + [b[1], b[0], b[3], b[2]].map((x) => { return x.toFixed(4); }).join(",") + ")";
            var live = () => { return K.overpass("[out:json][timeout:" + K.overpassSecs + "];(" + o.q.split("BB").join(bb) + ");out geom 400;"); };
            /* o.local: static lines for the box where the layer has them (Canada), else null; null or nothing found falls back to Overpass */
            var loc = o.local ? o.local(b) : null;
            return (loc ? loc.then((j) => { return j || live(); }) : live()).then((j) => { return (j.elements == null ? [] : j.elements).map(o.item).filter(Boolean); });
          },
          onData: (items) => { draw(map, items); } });
        taps.forEach((t) => {
          map.on("click", t, (e) => {
            var p = e.features[0].properties;
            K.show(map, e.lngLat, p.name || o.title(p), o.lines(p), ["OpenStreetMap " + p.id, "https://www.openstreetmap.org/" + p.id]);
          });
        });
        apply(map, on);
      } });
  }
  var tg = (el) => {
    var t = el.tags || {};
    return { id: el.type + "/" + el.id, name: K.text(t.name), op: K.text(t.operator), h: K.text(t.height),
      st: K.text(t.start_date), acc: K.text(t.access), sub: t.substance || K.text(t["tower:construction"]),
      ty: t["communication:mobile_phone"] === "yes" ? "Cell tower" : t["tower:type"] || K.text(t.man_made) };
  };
  var ptOf = (el) => {
    if (el.type === "node") return { type: "Point", coordinates: [el.lon, el.lat] };
    if (el.bounds) return { type: "Point", coordinates: [(el.bounds.minlon + el.bounds.maxlon) / 2, (el.bounds.minlat + el.bounds.maxlat) / 2] };
    return null;
  };
  var common = (p) => {
    return [p.st ? age("Built", parseInt(p.st, 10)) || "Built " + (p.st) : "", p.op ? "Operator " + (p.op) : "",
      p.acc ? "Access " + (p.acc) : ""];
  };
  /* opt119: undersea pipelines at all zooms, a static file built from Geofabrik OpenStreetMap extracts (tools/build-pipelines.py) */
  var PIPE_IDS = ["pipe-line", "pipe-hit"];
  function pipeApply(map, on) {
    K.vis(map, PIPE_IDS, on);
    if (!on) return;
    K.loadJson(BASE + "pipelines.geo.json").then((g) => {
      if (!map.getSource("w-pipes")) map.addSource("w-pipes", { type: "geojson", data: g,
        attribution: 'Pipelines: <a href="https://download.geofabrik.de/" target="_blank" rel="noopener">Geofabrik</a> \u00b7 OpenStreetMap (ODbL)' });
      if (!map.getLayer("pipe-hit")) map.addLayer({ id: "pipe-hit", type: "line", source: "w-pipes", paint: { "line-color": "#000", "line-width": 16, "line-opacity": 0 } });
      if (!map.getLayer("pipe-line")) map.addLayer({ id: "pipe-line", type: "line", source: "w-pipes", paint: {
        "line-color": ["match", ["get", "s"], "gas", "#ff9a3c", "oil", "#c0662b", "#e3c07a"],
        "line-width": ["interpolate", ["linear"], ["zoom"], 2, 0.8, 9, 2], "line-opacity": 0.9 } }, K.before(map));
      K.vis(map, PIPE_IDS, L.isOn("pipelines"));
    }).catch((e) => { keepFailure(e); });
  }
  L.add({ id: "pipelines", name: "Undersea pipelines", icon: "\ud83d\udee2\ufe0f", group: "Ocean", taps: ["pipe-hit"], dflt: true, apply: pipeApply,
    tip: "Undersea oil and gas pipelines at every zoom, from OpenStreetMap (North Sea, Gulf of Mexico, Persian Gulf, Asia, Australia, Brazil, Nigeria)",
    legend: K.legKeys([["#ff9a3c", "line", "gas"], ["#c0662b", "line", "oil"], ["#e3c07a", "line", "other or not tagged"]]),
    attach: (map, on) => {
      idle(map, "pipelines", "pipe-line", pipeApply);
      map.on("click", "pipe-hit", (e) => {
        var p = e.features[0].properties;
        K.show(map, e.lngLat, p.n || (p.s ? p.s + " pipeline" : "Pipeline") + " (no name in OSM)", [p.s ? "Carries " + (p.s) : "", p.o ? "Operator " + (p.o) : ""],
          ["OpenStreetMap via Geofabrik", "https://www.openstreetmap.org/#map=12/" + e.lngLat.lat.toFixed(4) + "/" + e.lngLat.lng.toFixed(4)]);
      });
      pipeApply(map, on);
    } });
  /* opt209: undersea OSM -- static Geofabrik pipelines as overview (real geometry), Overpass detail + platforms at z9+ */
  (function () {
    var IDS = ["osm-pipe", "osm-plat"], SRC = "w-osm-sea", ov = null, ovLoading = false, loader = null, mapRef = null;
    var band = () => { return K.lod.band(mapRef ? mapRef.getZoom() : 0, K.lod.CUT_UNDERSEA); };
    var ensure = (map) => {
      if (!map.getSource(SRC)) map.addSource(SRC, { type: "geojson", data: K.fc(),
        attribution: 'OSM: <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> (ODbL)' });
      if (!map.getLayer("osm-pipe")) map.addLayer({ id: "osm-pipe", type: "line", source: SRC, filter: ["==", ["geometry-type"], "LineString"],
        paint: { "line-color": "#d98c2b", "line-width": 1.6, "line-dasharray": [3, 1.5] } }, K.before(map));
      if (!map.getLayer("osm-plat")) map.addLayer({ id: "osm-plat", type: "circle", source: SRC, filter: ["==", ["geometry-type"], "Point"],
        paint: { "circle-radius": K.markerScale.bind(map, "osm-plat", "circle-radius",
          K.size({ stops: [[2, 2.5], [9, 4], [14, 6]] })),
          "circle-color": "#ffcc33", "circle-stroke-color": "#3a2a00", "circle-stroke-width": 1 } }, K.before(map));
    };
    var setOv = (map) => {
      if (!ov || !map.getSource(SRC)) return;
      var feats = (ov.features == null ? [] : ov.features).map((f) => {
        var p = f.properties || {};
        return { type: "Feature", properties: { name: K.text(p.n), id: "pipe", ty: "pipeline", sub: K.text(p.s), op: K.text(p.o), ov: 1 }, geometry: f.geometry };
      });
      map.getSource(SRC).setData(K.fc(feats));
    };
    var loadOv = (map) => {
      if (ov) { setOv(map); return Promise.resolve(ov); }
      if (ovLoading) return ovLoading;
      ovLoading = K.loadJson(BASE + "pipelines.geo.json").then((g) => {
        ov = g; ovLoading = false;
        if (band() === "ov" || (loader && loader.state() !== "")) setOv(map); /* raw detail still on its way */
        if (L.refresh) L.refresh();
        return g;
      })
        .catch(() => { ovLoading = false; });
      return ovLoading;
    };
    var drawRaw = (map, items) => {
      var geo = K.fc(items.map((it) => { return { type: "Feature", properties: it.t, geometry: it.g }; }));
      if (map.getSource(SRC)) map.getSource(SRC).setData(geo);
    };
    var sync = (map) => {
      mapRef = map;
      if (!L.isOn("osm-undersea")) return;
      ensure(map);
      if (band() === "ov") { loadOv(map); return; }
      if (loader) loader.refresh();
    };
    var apply = (map, on) => { K.vis(map, IDS, on); if (on) sync(map); };
    L.add({ id: "osm-undersea", name: "Undersea pipelines (OSM)", icon: "\ud83d\udee2\ufe0f", group: "Ocean", taps: IDS, apply: apply,
      legend: K.legKeys([["#d98c2b", "line", "pipeline"], ["#ffcc33", "dot", "platform"]]),
      tip: "Underwater pipelines and offshore platforms (OpenStreetMap). Overview from the Geofabrik extract; live OSM detail and platforms when closer",
      note: () => {
        if (ovLoading) return K.lod.note(true);
        return band() === "raw" ? osmNote(loader) : "";
      },
      attach: (map, on) => {
        mapRef = map;
        loader = K.tiles(map, { key: "osm-undersea", minZoom: 9, maxTiles: 15, ttlMs: 7 * 864e5,
          isOn: () => { return L.isOn("osm-undersea") && band() === "raw"; },
          fetchTile: (b) => {
            var bb = "(" + [b[1], b[0], b[3], b[2]].map((x) => { return x.toFixed(4); }).join(",") + ")";
            var q = 'way["man_made"="pipeline"]["location"="underwater"]' + bb + ';nwr["man_made"="offshore_platform"]' + bb + ';';
            return K.overpass("[out:json][timeout:" + K.overpassSecs + "];(" + q + ");out geom 400;").then((j) => {
              return (j.elements == null ? [] : j.elements).map((el) => {
                var t = tg(el);
                if (el.type === "way" && el.geometry && (el.tags || {}).man_made === "pipeline") {
                  var r5 = (v) => Math.round(v * 1e5) / 1e5;
                  return { t: t, g: { type: "LineString", coordinates: el.geometry.map((c) => [r5(c.lon), r5(c.lat)]) } };
                }
                var g = ptOf(el);
                return g ? { t: t, g: g } : null;
              }).filter(Boolean);
            });
          },
          /* while the first detail tile is on its way, the overview pipelines stay drawn */
          onData: (items) => {
            if (band() !== "raw") return;
            if (!items.length && loader && loader.state() !== "") { loadOv(map); return; }
            drawRaw(map, items);
          },
          onState: () => { if (L.refresh) L.refresh(); } });
        map.on("zoomend", () => { if (L.isOn("osm-undersea")) sync(map); });
        map.on("click", "osm-pipe", (e) => {
          var p = e.features[0].properties;
          K.show(map, e.lngLat, p.name || "Undersea pipeline",
            [p.sub ? "Carries " + (p.sub) : "Underwater pipeline", p.op ? "Operator " + (p.op) : ""],
            ["OpenStreetMap", p.id ? "https://www.openstreetmap.org/" + p.id : "https://www.openstreetmap.org/"]);
        });
        map.on("click", "osm-plat", (e) => {
          var p = e.features[0].properties;
          K.show(map, e.lngLat, p.name || "Offshore platform", common(p),
            ["OpenStreetMap " + p.id, "https://www.openstreetmap.org/" + p.id]);
        });
        apply(map, on);
      } });
  })();
  /* t388u: shipwrecks next to the undersea layers (tools/build-wrecks-ghost.js): Wikidata worldwide, OpenStreetMap adds Canada */
  pointLayer({ id: "wrecks", file: "wrecks", name: "Shipwrecks", icon: "\u2693", group: "Ocean",
    tip: "Shipwrecks worldwide with a known spot (Wikidata, about 30,000), and in Canada also the wrecks mapped in OpenStreetMap, " +
      "including those marked on sea charts",
    attrib: OSMA, src: ["Wikidata", "https://www.wikidata.org/"], srcOf: osmSrc,
    title: (r) => { return r.name || "Shipwreck"; },
    legend: html`${K.legKeys([["#ff7043", "dot", "shipwreck"], ["#4dd0e1", "dot", "wreck marked on sea charts, Canada"]])}
      <div class="ls-row"><small>Wikidata worldwide; OpenStreetMap adds Canada. Depth in metres where recorded</small></div>}`,
    layers: [{ id: "wreck-hist", codes: ["h"], color: "#ff7043", r: 3 }, { id: "wreck-chart", codes: ["s"], color: "#4dd0e1", r: 2 }],
    lines: (r, k) => {
      return [k === "h" ? "Shipwreck" : "Wreck marked on sea charts", r.type ? "Type: " + (String(r.type).replace(/_/g, " ")) : "",
        r.sunk ? "Lost " + (r.sunk) : "", r.depth ? "Depth " + (r.depth) + " metres" : "", (r.desc), wikiOsm(r.wiki)];
    } });
  /* shared with smell-layers.js: the point layer maker and the tap card helpers */
  window.SunnyWorldKit = { pointLayer: pointLayer, cap: cap, place: place, wikiLine: wikiLine, srcOf: ancSrc };
})();
