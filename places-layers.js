// workspace/whereisthesun/places-layers.js
/* SUNNY place layers (t397u) from data/world/<set>.* (tools/osm-canada.py, tools/build-places.js): OpenStreetMap in Canada plus,
 * per set, worldwide Wikidata or brand places. Each kind is an emoji badge with its own switch. Kinds come only from the tags
 * people mapped. Uses the point layer maker and tap card helpers that world-layers.js shares as SunnyWorldKit. */
(() => {
  "use strict";
  var K = window.SunnyKit, L = window.SunnyLayers, WK = window.SunnyWorldKit;
  if (!K || !L || !WK) return;
  var OWA = '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">\u00a9 OpenStreetMap</a>';
  var WDA = '<a href="https://www.wikidata.org/" target="_blank" rel="noopener">Wikidata</a>';
  var tidy = (s) => { return K.esc(String(s || "").replace(/_/g, " ").replace(/;/g, ", ")); };
  /* one layer per set: o.kinds [[code, label, emoji, colour]], o.extra (r) -> a card line from the set's extra column */
  function placeLayer(o) {
    var NAME = {};
    o.kinds.forEach((x) => { NAME[x[0]] = x[1]; });
    WK.pointLayer({ id: o.id, file: o.file || o.id, name: o.name, icon: o.icon, group: o.group, kids: true, tip: o.tip, foot: o.foot,
      v: o.v, extra: o.extraFn, extraIds: o.extraIds, lock: o.lock,
      attrib: o.attrib, src: ["OpenStreetMap (ODbL)", "https://www.openstreetmap.org/"], srcOf: WK.srcOf,
      layers: o.kinds.map((x) => { return { id: o.id + "-" + x[0], codes: [x[0]], color: x[3], emoji: x[2], name: x[1] }; }),
      title: (r) => { return r.name || o.untitled || o.name; },
      lines: (r, k) => {
        return [K.esc(NAME[k] || ""), r.op && r.op !== r.name ? "Brand or operator: " + K.esc(r.op) : "", o.extra ? o.extra(r, k) : "",
          WK.place(r), WK.wikiLine(r)];
      } });
  }
  placeLayer({ id: "fun", name: "Zoos, theme parks & climbing", icon: "\ud83c\udfa2", group: "Fun & Games", untitled: "Place",
    tip: "Zoos and aquariums and theme parks worldwide (Wikidata); in Canada also arcades, paintball, climbing and bouldering gyms, " +
      "outdoor crags and boulders (OpenStreetMap)",
    attrib: "Fun: " + OWA + ", " + WDA,
    kinds: [["zoo", "Zoo or aquarium", "\ud83e\udd81", "#e0a040"], ["park", "Theme or amusement park", "\ud83c\udfa2", "#ff5fa2"], ["arcade", "Arcade (Canada)", "\ud83d\udd79\ufe0f", "#a070ff"],
      ["paint", "Paintball field or shop (Canada)", "\ud83c\udfaf", "#ff7043"], ["cgym", "Climbing gym (Canada)", "\ud83e\uddd7", "#4fc3f7"],
      ["bgym", "Bouldering gym (Canada)", "\ud83e\uddf1", "#26a69a"], ["crag", "Outdoor climbing, crag (Canada)", "\u26f0\ufe0f", "#9ccc65"],
      ["rock", "Outdoor bouldering (Canada)", "\ud83e\udea8", "#bcaaa4"]],
    extra: (r, k) => { return r.extra && k !== "zoo" && k !== "park" ? "Sport: " + tidy(r.extra) : ""; } });
  /* Fast food by type (t443): OpenStreetMap amenity=fast_food in Canada, typed by the first value of its cuisine tag; none tagged goes to Other */
  placeLayer({ id: "fastfood", name: "Fast food by type", icon: "\ud83c\udf54", group: "Civic", untitled: "Fast food",
    tip: "Fast food places in Canada by the kind of food OpenStreetMap lists for them (the cuisine tag). Places with no cuisine tag are under Other",
    foot: () => { return '<div class="ls-row"><small>Type comes from the cuisine tag as mapped in OpenStreetMap, Canada only</small></div>'; },
    attrib: "Fast food: " + OWA,
    kinds: [["burger", "Burgers", "\ud83c\udf54", "#ffb300"], ["pizza", "Pizza", "\ud83c\udf55", "#ef5350"], ["chicken", "Chicken", "\ud83c\udf57", "#ff8a65"],
      ["sandwich", "Sandwiches, subs & bagels", "\ud83e\udd6a", "#aed581"], ["kebab", "Kebab, shawarma & gyros", "\ud83e\udd59", "#d4a373"],
      ["mexican", "Tacos & burritos", "\ud83c\udf2e", "#66bb6a"], ["chinese", "Chinese", "\ud83e\udd61", "#e53935"], ["sushi", "Sushi & Japanese", "\ud83c\udf63", "#f48fb1"],
      ["noodle", "Noodles, pho, Thai & Korean", "\ud83c\udf5c", "#ffcc80"], ["indian", "Indian & curry", "\ud83c\udf5b", "#ffa726"],
      ["fish", "Fish & chips, seafood", "\ud83d\udc1f", "#4fc3f7"], ["hotdog", "Hot dogs", "\ud83c\udf2d", "#e57373"], ["fries", "Fries & poutine", "\ud83c\udf5f", "#fff176"],
      ["coffee", "Coffee & donuts", "\ud83c\udf69", "#a1887f"], ["icecream", "Ice cream & frozen yogurt", "\ud83c\udf66", "#e1bee7"], ["tea", "Bubble tea", "\ud83e\uddcb", "#ce93d8"],
      ["other", "Other or cuisine not tagged", "\ud83c\udf74", "#9e9e9e"]],
    extra: (r) => { return r.extra ? "Cuisine: " + tidy(r.extra) : ""; } });
  /* Furniture & home decor (t443): OpenStreetMap shops in Canada, IKEA worldwide (one Overpass query at build time) */
  placeLayer({ id: "furniture", name: "Furniture & home decor", icon: "\ud83d\udecb\ufe0f", group: "Civic", untitled: "Store",
    tip: "Furniture, interior decor, bed and mattress, and lighting stores in Canada, with HomeSense and HomeGoods picked out by brand, " +
      "plus IKEA stores worldwide (OpenStreetMap)",
    attrib: "Furniture: " + OWA,
    kinds: [["ikea", "IKEA (worldwide)", "\ud83d\udfe8", "#0058a3"], ["tjx", "HomeSense & HomeGoods", "\ud83c\udff7\ufe0f", "#c62828"],
      ["furn", "Furniture store", "\ud83d\udecb\ufe0f", "#8d6e63"], ["decor", "Interior decor", "\ud83d\uddbc\ufe0f", "#ba68c8"],
      ["bed", "Beds & mattresses", "\ud83d\udecf\ufe0f", "#64b5f6"], ["light", "Lighting", "\ud83d\udca1", "#ffd54f"]] });
  /* Farms by type (t443): OpenStreetMap in Canada. A crop or animal only where the farm's crop, produce, product or animal tag names it;
   * orchards, vineyards and greenhouses from their land use. Farmland with no crop or animal tagged is left out, never guessed */
  placeLayer({ id: "farms", name: "Farms by type", icon: "\ud83c\udf3e", group: "Human impact", untitled: "Farm",
    tip: "Farms in Canada by what OpenStreetMap says they grow or raise (crop, produce or animal tags), plus orchards, vineyards and greenhouses. " +
      "Farmland with nothing tagged is not shown",
    foot: () => { return '<div class="ls-row"><small>Only what is tagged in OpenStreetMap, Canada only. Most farmland has no crop tagged, so it is not shown</small></div>'; },
    attrib: "Farms: " + OWA,
    kinds: [["wheat", "Wheat, oats, barley & grain", "\ud83c\udf3e", "#e0b04a"], ["corn", "Corn", "\ud83c\udf3d", "#ffd54f"], ["soy", "Soybeans", "\ud83e\uded8", "#a1887f"],
      ["canola", "Canola", "\ud83c\udf3c", "#fff176"], ["potato", "Potatoes", "\ud83e\udd54", "#bcaaa4"], ["veg", "Vegetables (cabbage, beets, carrots and more)", "\ud83e\udd6c", "#66bb6a"],
      ["berry", "Berries", "\ud83c\udf53", "#e57373"], ["hay", "Hay & forage", "\ud83c\udf3f", "#9ccc65"], ["tobacco", "Tobacco", "\ud83c\udf42", "#8d6e63"],
      ["dairy", "Dairy", "\ud83e\udd5b", "#e3f2fd"], ["beef", "Beef cattle", "\ud83d\udc04", "#795548"], ["poultry", "Chicken, eggs & poultry", "\ud83d\udc14", "#ffcc80"],
      ["pig", "Pigs", "\ud83d\udc16", "#f8bbd0"], ["sheep", "Sheep & goats", "\ud83d\udc11", "#eeeeee"], ["horse", "Horses", "\ud83d\udc0e", "#a1887f"],
      ["bees", "Honey & bees", "\ud83d\udc1d", "#ffb300"], ["orchard", "Orchard", "\ud83c\udf4e", "#ef5350"], ["vine", "Vineyard", "\ud83c\udf47", "#8e24aa"],
      ["green", "Greenhouse", "\ud83c\udf31", "#4db6ac"]],
    });
  /* Tesla & EV charging (t443): charging stations in Canada (OpenStreetMap), Tesla Superchargers, destination chargers and stores worldwide
   * (OpenStreetMap brand tag, one Overpass query at build time). Range circles: a disc of the chosen battery range around each site, drawn
   * faint so overlapping discs add up (darker = more chargers in reach). Superchargers have their own range and colour */
  var EV_R = { super: 400, other: 400 }, EV_ON = { super: true, other: false };
  try {
    ["super", "other"].forEach((k) => {
      var r = +localStorage.getItem("sunny-ev-range-" + k), v = localStorage.getItem("sunny-ev-ring-" + k);
      if (r >= 50 && r <= 1500) EV_R[k] = r;
      if (v != null) EV_ON[k] = v === "1";
    });
  } catch (e) {}
  var evMap = null, evPts = null, evT = 0;
  /* a disc of km around a point as a 48-sided polygon (fills from one layer stack, so overlaps get darker) */
  var disc = (lon, lat, km) => {
    var ring = [], k = Math.cos(lat * Math.PI / 180) || 1e-6;
    for (var i = 0; i <= 48; i++) {
      var a = i / 48 * 2 * Math.PI, dy = km * Math.cos(a) / 110.57, la = Math.max(-89.9, Math.min(89.9, lat + dy));
      ring.push([lon + km * Math.sin(a) / (111.32 * k), la]);
    }
    return { type: "Polygon", coordinates: [ring] };
  };
  var ringData = () => {
    if (!evPts) return K.fc([]);
    var out = [];
    evPts.forEach((f) => {
      var sup = f.properties.k === "super", key = sup ? "super" : "other";
      if (!EV_ON[key]) return;
      var c = f.geometry.coordinates;
      out.push({ type: "Feature", properties: { s: sup ? 1 : 0 }, geometry: disc(c[0], c[1], EV_R[key]) });
    });
    return K.fc(out);
  };
  var ringVis = () => {
    if (!evMap || !evMap.getSource("ev-ring")) return;
    var on = L.isOn("ev");
    K.vis(evMap, ["ev-ring-other"], on && EV_ON.other);
    K.vis(evMap, ["ev-ring-super", "ev-ring-super-line"], on && EV_ON.super);
    if (on) evMap.getSource("ev-ring").setData(ringData());
  };
  var ringSoon = () => { clearTimeout(evT); evT = setTimeout(ringVis, 150); };
  var EVF = "data/world/ev.p.json?h=opt313";
  placeLayer({ id: "ev", name: "Tesla & EV charging", icon: "\u26a1", group: "Travel", untitled: "Charging station", v: "opt313",
    tip: "Electric vehicle charging stations in Canada, and Tesla Superchargers, destination chargers, stores and service centres worldwide (OpenStreetMap). " +
      "Range circles show how far a full battery reaches from each site",
    foot: () => {
      return '<div class="ls-row"><small>Range circles: a faint disc of the set battery range around each charger; where discs overlap they add up, ' +
        "so darker means more chargers in reach. Straight-line distance, not road distance. Tesla sites outside Canada are those tagged with the Tesla brand</small></div>";
    },
    attrib: "EV charging: " + OWA,
    kinds: [["super", "Tesla Supercharger", "\u26a1", "#e31937"], ["dest", "Tesla destination charger", "\ud83d\udd0c", "#b71c1c"],
      ["fast", "Fast charger (CCS or CHAdeMO, or 50 kW+)", "\u26a1", "#00a152"], ["ev", "Charging station", "\ud83d\udd0c", "#43a047"],
      ["store", "Tesla store", "\ud83d\ude98", "#90a4ae"], ["service", "Tesla service centre", "\ud83d\udd27", "#607d8b"]],
    extra: (r) => { return r.extra ? "Capacity: " + tidy(r.extra) + " vehicles at once" : ""; },
    extraIds: ["ev-ring-other", "ev-ring-super", "ev-ring-super-line"],
    extraFn: (map) => {
      evMap = map;
      if (map.getSource("ev-ring")) { setTimeout(ringVis, 0); return; }
      K.loadJson(EVF).then((d) => {
        if (map.getSource("ev-ring")) return;
        var fs = window.SunnyPoints.toFeatures(d).filter((f) => { return /^(super|dest|fast|ev)$/.test(f.properties.k); });
        evPts = fs;
        map.addSource("ev-ring", { type: "geojson", data: K.fc([]), tolerance: 1 });
        var first = map.getLayer("ev-super") ? "ev-super" : K.before(map);
        map.addLayer({ id: "ev-ring-other", type: "fill", source: "ev-ring", filter: ["==", ["get", "s"], 0],
          paint: { "fill-color": "#43a047", "fill-opacity": 0.05 } }, first);
        map.addLayer({ id: "ev-ring-super", type: "fill", source: "ev-ring", filter: ["==", ["get", "s"], 1],
          paint: { "fill-color": "#e31937", "fill-opacity": 0.06 } }, first);
        map.addLayer({ id: "ev-ring-super-line", type: "line", source: "ev-ring", filter: ["==", ["get", "s"], 1],
          paint: { "line-color": "rgba(227,25,55,0.35)", "line-width": 0.7 } }, first);
        if (K.uncapped) K.uncapped(map, ["ev-ring-other", "ev-ring-super", "ev-ring-super-line"]);
        setTimeout(ringVis, 0);
      }).catch(() => {});
    } });
  /* range controls in the EV row: a switch and a km slider for Superchargers, and the same for every other charger */
  function evUi() {
    var host = L.ctrlHost ? L.ctrlHost("ev") : null;
    if (!host || host.querySelector(".ev-range")) return;
    [["super", "Supercharger range"], ["other", "Other charger range"]].forEach((x) => {
      var k = x[0], box = document.createElement("div");
      box.className = "hi-year-range ev-range";
      box.innerHTML = '<label class="lp-kid" style="flex:0 0 auto;margin:0 6px 0 0"><input type="checkbox"' + (EV_ON[k] ? " checked" : "") + "> " + x[1] + "</label>" +
        '<div class="hi-year-range-track"><div class="hi-year-range-fill"></div><input class="hi-year-lo" type="range" min="50" max="1000" step="25" value="' +
        EV_R[k] + '" aria-label="' + x[1] + ' in km"></div><span class="hi-year-range-val">' + EV_R[k] + " km</span>";
      host.appendChild(box);
      var cb = box.querySelector("input[type=checkbox]"), sl = box.querySelector("input[type=range]"), val = box.querySelector(".hi-year-range-val");
      cb.addEventListener("change", () => {
        EV_ON[k] = cb.checked;
        try { localStorage.setItem("sunny-ev-ring-" + k, cb.checked ? "1" : "0"); } catch (e) {}
        if (cb.checked && !L.isOn("ev")) L.set("ev", true);
        ringSoon();
      });
      sl.addEventListener("input", () => {
        EV_R[k] = +sl.value; val.textContent = sl.value + " km";
        try { localStorage.setItem("sunny-ev-range-" + k, sl.value); } catch (e) {}
        ringSoon();
      });
    });
  }
  document.addEventListener("sunny-layers-ready", evUi);
  setTimeout(evUi, 400);
  /* Adult, locked (t443): a curtain, not security. The row asks for a password before it turns on (layers-panel.js lock). OpenStreetMap in Canada:
   * strip clubs, adult and erotic shops, swinger clubs and love hotels, nude beaches and naturist resorts. Adults-only venues only */
  placeLayer({ id: "adult", name: "Adult (locked)", icon: "\ud83d\udd1e", group: "Fun & Games", untitled: "Adult venue", lock: "butts",
    tip: "Locked: asks for a password first. Strip clubs, adult and erotic shops, swinger clubs and love hotels, nude beaches and naturist resorts in Canada (OpenStreetMap)",
    foot: () => { return '<div class="ls-row"><small>Canada only, as tagged in OpenStreetMap. The password only hides the layer from casual taps; it is not security</small></div>'; },
    attrib: "Adult: " + OWA,
    kinds: [["strip", "Strip club", "\ud83d\udc83", "#e91e63"], ["shop", "Adult or erotic shop", "\ud83d\udc8b", "#ab47bc"],
      ["club", "Swinger club or love hotel", "\ud83d\udd10", "#7e57c2"], ["nude", "Nude beach or naturist resort", "\ud83c\udfd6\ufe0f", "#ffb74d"]] });
  window.SunnyPlaces = placeLayer;
})();
