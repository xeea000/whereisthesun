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
  window.SunnyPlaces = placeLayer;
})();
