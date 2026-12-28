// workspace/whereisthesun/sw.js
/* SUNNY service worker (opt77).
 * - App cache: files carry a content hash (?h=, written by tools/fingerprint.js), so they are
 *   cache-first forever; a new build fetches only files whose hash changed. index.html and
 *   version.json are network-first.
 * - Static cache (kept across deploys, capped): map tiles, fonts, small static data, and
 *   beach pieces (data/*?h=<hash>, opt78), so each piece is downloaded once.
 * - Frames cache (kept across deploys, capped, aged out after 26 h): settled past satellite
 *   and radar frames. A frame for a fixed past time never changes, so it is fetched once.
 * - Counts the bytes it pulls from the network for the page's Lag-O-Meter (opt80, opt81):
 *   vendor/lag-o-meter-1.7.0/sw-counter.js reads the worker's own timing entries and
 *   posts them to the page; the page itself reads 0 for every file this worker answers. */
importScripts("vendor/lag-o-meter-1.7.0/sw-counter.js");
var BUILD = "opt324"; /* deploy name, read by tools/write-version.js */
self.SUNNY_BUILD = BUILD;
var CACHE = "sunny-app-1";
var STATIC = "sunny-static-1";
var FRAMES = "sunny-frames-1";
var DATA = "sunny-data-1"; /* opt109: static data files kept forever, keyed by content hash */
var OFFLINE = "sunny-offline-1"; /* opt95: regions saved from "Save for offline", never pruned here */
var KEEP = [CACHE, STATIC, FRAMES, DATA, OFFLINE];
/* opt244: cache caps and trim pacing in one place. A trim (cache.keys over the whole cache) runs at most once
 * per TRIM_EVERY writes or TRIM_MS, so a cache holds up to TRIM_EVERY entries over its cap between trims. */
var CAPS = { STATIC_MAX: 900, FRAMES_MAX: 400, TRIM_EVERY: 50, TRIM_MS: 30000 };
var STATIC_MAX = CAPS.STATIC_MAX;
var FRAMES_MAX = CAPS.FRAMES_MAX;
var FRAME_MAX_AGE_MS = 26 * 3600 * 1000;
var FRAME_SETTLE_MS = 45 * 60 * 1000;
/* PRECACHE-START (tools/fingerprint.js) */
var PRECACHE = [
  "./",
  "index.html",
  "vendor/lag-o-meter-1.7.0/start.js?h=00de626178&key=sunny-lag",
  "vendor/maplibre-gl.slim.css?h=5ae31c574f",
  "styles.css?h=6c78698838",
  "settings-panel.css?h=b668a1b572",
  "side-buttons.css?h=629d800453",
  "layers-panel.css?h=f6a4e18edc",
  "info-panel.css?h=01845ec1cd",
  "src/0-html.js?h=1fa6b31092",
  "vendor/maplibre-gl.js?h=be9633c4d8",
  "base-guard.js?h=45c2453283",
  "tap-snap.js?h=f73e5c3abe",
  "points.js?h=73e1f50168",
  "peek-place.js?h=4dfa1405fd",
  "drag-kit.js?h=8c3939a239",
  "plus-code.js?h=2de5aed8e0",
  "info-panel.js?h=7e428db5b3",
  "area-wx.js?h=29dabcb96a",
  "beach-card.js?h=4e3c978ba5",
  "beach-icons.js?h=4cf3c5f467",
  "data-saver.js?h=91f1f28521",
  "label-tiers.js?h=77ed59b13d",
  "vector-base.js?h=f02d2046a0",
  "light-clouds.js?h=3eec306776",
  "cloud-key.js?h=75677b3dd1",
  "msg-clouds.js?h=ce404c6150",
  "play-handoff.js?h=b695a52a77",
  "radar-key.js?h=f5fb81876e",
  "radar-source.js?h=be24bccbbb",
  "radar-warm.js?h=404de8ce57",
  "radar-mask.js?h=53370de9cd",
  "radar-legend.js?h=8e596a2b4f",
  "wind-field.js?h=e5e0fb680c",
  "wind-gl.js?h=09b3941c63",
  "point-forecast.js?h=57681672b0",
  "beach-toggle.js?h=6f8bbe8fdf",
  "side-buttons.js?h=b0ec3429d6",
  "vendor/suncalc-2.1.1.js?h=3f2bf4d522",
  "layer-kit.js?h=07147c4ffd",
  "frame-kit.js?h=483b24432b",
  "layer-lazy.js?h=26794f51c2",
  "layers-panel.js?h=0a9919b860",
  "tap-card.js?h=d432ddd74d",
  "overzoom.js?h=1bb8bacce6",
  "share-link.js?h=a9fd6ba119",
  "bar-toggles.js?h=68ff6400e3",
  "legend-stack.js?h=ed3107ab30",
  "existing-layers.js?h=0c500da30f",
  "advanced.js?h=2007176561",
  "offline.js?h=8875bc4c64",
  "beach-ref.js?h=dab3a52757",
  "wind-play-fade.js?h=e342e19b7e",
  "frame-tween.js?h=15645237c0",
  "sw-ready.js?h=66b3059850",
  "beach-data-v.js?h=6226beb469",
  "play-pin.js?h=d91f012835",
  "app-core.js?h=234cf7f66a",
  "app-timeline.js?h=ba36704b89",
  "app-cloud-layers.js?h=bb16820fad",
  "app-play-buffers.js?h=01d5451c20",
  "app-play-blend.js?h=6c98b1f0bf",
  "app-cloud-frames.js?h=135bc9e5b4",
  "app-beach-store.js?h=8b1e80a98a",
  "app-beach-fetch.js?h=8666ff6579",
  "app-beach-search.js?h=db13bb7861",
  "app-wind-data.js?h=8e67bbb80b",
  "app-wind-draw.js?h=40555230c1",
  "app-radar.js?h=648907bffb",
  "geo-ask.js?h=35bf856641",
  "app-play-clock.js?h=4064168079",
  "app-scrub.js?h=ceff180c52",
  "app.js?h=8d36af41e4",
  "update-banner.js?h=1f710350e5",
  "settings-panel.js?h=0e2b6b8551",
  "lagmeter.js?h=f600a479aa",
  "craters.js?h=d9d3af21c4",
  "sky-glow.js?h=b15e77665e",
  "observatories.js?h=1354a515e4",
  "crown-land.js?h=fe00a6a999",
  "vendor/satellite-5.0.0.min.js?h=272c249d24",
  "famous.js?h=999cf153c4",
  "flight-time.js?h=5b1635bfde",
  "aurora-dev.js?h=e819e98e39",
  "aurora-top.js?h=d5ed39088c",
  "sky-layers.js?h=2c59179034",
  "smoke-aq.js?h=67ae8a636a",
  "earth-layers.js?h=8093865569",
  "forest-loss.js?h=ef97f61793",
  "oil-spills.js?h=fac3245a9f",
  "airbursts.js?h=66d5507820",
  "nuclear.js?h=207f296960",
  "spacecraft.js?h=a17180c043",
  "ocean-garbage.js?h=86df121f12",
  "plates.js?h=be2f7ce2bc",
  "quakes.js?h=d65058fc47",
  "volcanoes.js?h=07916faad9",
  "storms.js?h=82753cb0c6",
  "tornadoes.js?h=61f423390e",
  "golden-hour.js?h=4ef75b8ba4",
  "sun-card.js?h=9102ce553f",
  "sun-hours.js?h=56e58485f1",
  "coord-grid.js?h=d5e2115ddb",
  "currents.js?h=2adff74145",
  "water-temp.js?h=86be226393",
  "waves.js?h=62f46048a9",
  "ships.js?h=e051b3e9cf",
  "ca-cell.js?h=e2f008a6f4",
  "fire-lookout.js?h=6a9942e596",
  "ca-cover.js?h=0c77e1f3c3",
  "badge-kit.js?h=ef74227126",
  "canada-static.js?h=cc05dcd59d",
  "world-layers.js?h=797c554ac9",
  "smell-layers.js?h=1de43715fa",
  "land-value.js?h=7b8cec1bf4",
  "civic-layers.js?h=48a2afc526",
  "game-studios.js?h=a80681e7b7",
  "reef-layers.js?h=8721835254",
  "space-layers.js?h=c32111dbf5",
  "maritime-layers.js?h=945087f726",
  "places-layers.js?h=546e056a6a",
  "trails.js?h=5a974bd5f4",
  "outdoor-layers.js?h=4c33154a0b",
  "mtg-stores.js?h=ef211f1518",
  "parks-ca.js?h=dcaceca729",
  "sky-card.js?h=3640a92856",
  "sats.js?h=a8fb7d05cc",
  "sky-draw.js?h=eea7284cc4",
  "dark-spot.js?h=91ba6ba35e",
  "hover-tips.js?h=3cb8074fa0",
  "manifest.webmanifest?h=3122f023bd",
  "icon-192.png?h=737599b667",
  "icon-512.png?h=52a83ea426"
];
/* PRECACHE-END */
var TILE_HOSTS = ["tile.openstreetmap.org", "basemaps.cartocdn.com", "server.arcgisonline.com", "tiles.openfreemap.org"];
var lastAgeOut = 0;
function noop() {}
function warnPrecache(path, err) {
  console.warn("SUNNY sw: precache failed", path, err);
}
/* One file failing MUST NOT leave the app cache empty (cache.addAll is all-or-nothing). */
function precacheOne(cache, path) {
  function addIfMissing(hit) {
    if (hit && path.indexOf("?h=") !== -1) return null;
    return cache.add(path);
  }
  return cache.match(path).then(addIfMissing).catch(warnPrecache.bind(null, path));
}
function precacheAll(cache) {
  return Promise.all(PRECACHE.map(precacheOne.bind(null, cache)));
}
function takeOver() {
  return self.skipWaiting();
}
function onInstall(event) {
  event.waitUntil(caches.open(CACHE).then(precacheAll).then(takeOver));
}
function dropKey(key) {
  if (KEEP.indexOf(key) === -1) return caches.delete(key);
  return null;
}
function dropUnknownCaches(keys) {
  return Promise.all(keys.map(dropKey));
}
function absUrl(p) {
  return new URL(p, self.location.href).href;
}
/* Hashed files that are not in the current build are deleted. */
function pruneApp() {
  var want = PRECACHE.map(absUrl);
  function dropStale(cache, k) {
    if (k.url.indexOf("?h=") !== -1 && want.indexOf(k.url) === -1) return cache.delete(k);
    return null;
  }
  function pruneKeys(cache) {
    function eachKeys(keys) {
      return Promise.all(keys.map(dropStale.bind(null, cache)));
    }
    return cache.keys().then(eachKeys);
  }
  return caches.open(CACHE).then(pruneKeys);
}
function claimAll() {
  return self.clients.claim();
}
function onActivate(event) {
  event.waitUntil(caches.keys().then(dropUnknownCaches).then(pruneApp).then(pruneData).then(claimAll));
}
/* opt247: one opened handle per cache name for this worker's life instead of caches.open on every request */
var handles = {};
function openCache(name) {
  if (!handles[name]) {
    handles[name] = caches.open(name);
    handles[name].catch(() => { delete handles[name]; });
  }
  return handles[name];
}
function netFetch(req, opts) {
  return fetch(req, opts);
}
function trim(name, max) {
  function trimKeys(cache) {
    function dropExtra(keys) {
      var jobs = [];
      for (var i = 0; i < keys.length - max; i++) jobs.push(cache.delete(keys[i]));
      return Promise.all(jobs);
    }
    return cache.keys().then(dropExtra);
  }
  return caches.open(name).then(trimKeys).catch(noop);
}
var trimState = {};
function trimDue(name) {
  var st = trimState[name] || (trimState[name] = { n: 0, t: Date.now() });
  st.n++;
  if (st.n < CAPS.TRIM_EVERY && Date.now() - st.t < CAPS.TRIM_MS) return false;
  st.n = 0;
  st.t = Date.now();
  return true;
}
function putIn(name, max, req, res) {
  if (!res || !res.ok) return Promise.resolve();
  var copy = res.clone();
  function store(cache) {
    return cache.put(req, copy);
  }
  function capped() {
    return trimDue(name) ? trim(name, max) : null;
  }
  return openCache(name).then(store).then(capped).catch(noop);
}
/* opt244: hand the response over at once; the cache write finishes in the background under the fetch event */
function later(ev, p) {
  if (ev && ev.waitUntil) { try { ev.waitUntil(p); } catch (eW) {} }
  return p;
}
function cacheFirst(name, max, req, ev) {
  function stored(res) {
    later(ev, putIn(name, max, req, res));
    return res;
  }
  function hitOrNet(hit) {
    return hit || netFetch(req).then(stored);
  }
  function lookup(cache) {
    return cache.match(req);
  }
  return openCache(name).then(lookup).then(hitOrNet);
}
function networkFirst(req, ev) {
  function stored(res) {
    later(ev, putIn(CACHE, 9999, req, res));
    return res;
  }
  function orError(hit) {
    return hit || Response.error();
  }
  function offline() {
    return caches.match(req).then(orError);
  }
  /* a page load asks the server again (GitHub Pages lets browsers reuse index.html for 10 minutes) */
  var net = req.mode !== "navigate" ? netFetch(req) : netFetch(req.url, { cache: "no-cache", credentials: "same-origin" })
    .then((res) => { return res.redirected ? netFetch(req) : res; }); /* a redirected answer cannot serve a page load */
  return net.then(stored).catch(offline);
}
/* Time of a satellite/radar frame named in its URL; 0 if none. */
function frameTime(u) {
  if (u.host !== "gibs.earthdata.nasa.gov" && u.host !== "mesonet.agron.iastate.edu") return 0;
  var m = decodeURIComponent(u.href).match(/(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/);
  if (!m) return 0;
  var t = Date.parse(m[1] + "T" + m[2] + ":" + m[3] + ":00Z");
  return isNaN(t) ? 0 : t;
}
/* Only settled frames are stored: a too-recent frame may still be filling in upstream. */
function isSettledFrame(u) {
  var t = frameTime(u);
  if (!t) return false;
  var age = Date.now() - t;
  return age > FRAME_SETTLE_MS && age < FRAME_MAX_AGE_MS;
}
function isTile(u) {
  if (TILE_HOSTS.indexOf(u.host) === -1) return false;
  return /\.(png|jpe?g|pbf|webp)$/.test(u.pathname) || u.pathname.indexOf("/tile/") !== -1;
}
function isStaticData(u) {
  if (u.origin !== self.location.origin) return false;
  var p = u.pathname;
  return p.slice(-23) === "/data/nexrad-sites.json" || p.slice(-25) === "/data/impact-craters.json" || p.slice(-23) === "/data/observatories.json" || p.indexOf("/data/obs/") !== -1 || p.indexOf("/data/met/") !== -1 || p.indexOf("/data/world/") !== -1;
}
function isBeachData(u) {
  return u.origin === self.location.origin && u.pathname.indexOf("/data/") !== -1 && u.searchParams.has("h");
}
function isHashed(u) {
  return u.origin === self.location.origin && u.searchParams.has("h");
}
/* Frames past 26 h are deleted so the frames cache holds only timeline-useful weather. */
function ageOutFrames() {
  function dropExpired(cache, k) {
    var t = frameTime(new URL(k.url));
    if (!t || Date.now() - t > FRAME_MAX_AGE_MS) return cache.delete(k);
    return null;
  }
  function sweep(cache) {
    function eachFrame(keys) {
      return Promise.all(keys.map(dropExpired.bind(null, cache)));
    }
    return cache.keys().then(eachFrame);
  }
  return caches.open(FRAMES).then(sweep).catch(noop);
}
/* opt109: data-hashes.json (tools/data-hashes.js) maps each data file to its content hash; one copy per build. */
var hashes = null;
function dataHashes() {
  if (hashes) return hashes;
  var key = absUrl("data-hashes.json?b=" + BUILD);
  hashes = caches.open(DATA).then((c) => {
    return c.match(key).then((hit) => {
      return hit || fetch(key).then((res) => { if (!res.ok) throw new Error(res.status); c.put(key, res.clone()); return res; });
    });
  }).then((r) => { return r.json(); }).catch(() => { hashes = null; return {}; });
  return hashes;
}
function relData(u) {
  var base = new URL("./", self.location.href).pathname;
  return u.origin === self.location.origin && u.pathname.indexOf(base + "data/") === 0 ? u.pathname.slice(base.length) : "";
}
function dataFirst(req, rel, h) {
  var key = absUrl(rel + "?c=" + h);
  return caches.open(DATA).then((c) => {
    return c.match(key).then((hit) => {
      /* opt174: fetch under the content hash, so the network copy always matches data-hashes.json */
      return hit || fetch(key).then((res) => { if (res.ok) c.put(key, res.clone()).catch(noop); return res; });
    });
  });
}
/* Drops data files whose hash changed and older hash lists. */
function pruneData() {
  return dataHashes().then((h) => {
    if (!Object.keys(h).length) return null;
    return caches.open(DATA).then((c) => {
      return c.keys().then((keys) => {
        return Promise.all(keys.map((k) => {
          var u = new URL(k.url), rel = relData(u), b = u.searchParams.get("b");
          if (b) return b === BUILD ? null : c.delete(k);
          return rel && h[rel] === u.searchParams.get("c") ? null : c.delete(k);
        }));
      });
    });
  });
}
function route(req, u, ev) {
  var rel = relData(u);
  if (rel) {
    return dataHashes().then((h) => { return h[rel] ? dataFirst(req, rel, h[rel]) : routeOld(req, u, ev); });
  }
  return routeOld(req, u, ev);
}
/* opt294: a GIBS time that 404s (often with no CORS) shifts TIME by 10 minutes, up to 12 times, until a tile is returned */
function shiftGoesTime(url, stepsBack) {
  var m = /([0-9]{4}-[0-9]{2}-[0-9]{2})T([0-9]{2}):([0-9]{2}):00Z/.exec(url);
  if (!m) return "";
  var t = Date.parse(m[0]);
  if (!isFinite(t)) return "";
  var d = new Date(t - stepsBack * 600000);
  function pad(n) { return n < 10 ? "0" + n : String(n); }
  var iso = d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate()) +
    "T" + pad(d.getUTCHours()) + ":" + pad(d.getUTCMinutes()) + ":00Z";
  return url.replace(m[0], iso);
}
function isGoesProbe(url) {
  try {
    return new URL(url).searchParams.get("sunnyprobe") === "1";
  } catch (eP) {
    return false;
  }
}
function fetchGoesOrEarlier(req, step) {
  var url = typeof req === "string" ? req : req.url;
  if (isGoesProbe(url)) return netFetch(req);
  if (step > 12) return Promise.reject(new Error("goes"));
  var next = step ? shiftGoesTime(url, step) : url;
  if (!next) return Promise.reject(new Error("goes"));
  var r = step ? next : req;
  return netFetch(r).then((res) => {
    if (res && res.ok) return res;
    return fetchGoesOrEarlier(req, step + 1);
  }).catch(() => {
    return fetchGoesOrEarlier(req, step + 1);
  });
}
function cacheFirstGoes(req, ev) {
  function lookup(cache) { return cache.match(req); }
  return openCache(FRAMES).then(lookup).then((hit) => {
    if (hit) return hit;
    return fetchGoesOrEarlier(req, 0).then((res) => {
      later(ev, putIn(FRAMES, FRAMES_MAX, req, res));
      return res;
    });
  });
}
function routeOld(req, u, ev) {
  if (u.pathname.slice(-13) === "/version.json") return netFetch(req, { cache: "no-store" });
  if (u.host === "realearth.ssec.wisc.edu") return netFetch(req);
  if (u.host === "gibs.earthdata.nasa.gov") {
    if (isGoesProbe(u.href || String(u))) return netFetch(req);
    if (isSettledFrame(u)) {
      if (Date.now() - lastAgeOut > 600000) {
        lastAgeOut = Date.now();
        ageOutFrames();
      }
      return cacheFirstGoes(req, ev);
    }
    return fetchGoesOrEarlier(req, 0);
  }
  if (isSettledFrame(u)) {
    if (Date.now() - lastAgeOut > 600000) {
      lastAgeOut = Date.now();
      ageOutFrames();
    }
    return cacheFirst(FRAMES, FRAMES_MAX, req, ev);
  }
  if (isTile(u) || isStaticData(u) || isBeachData(u)) return cacheFirst(STATIC, STATIC_MAX, req, ev);
  if (isHashed(u)) return cacheFirst(CACHE, 9999, req, ev);
  if (u.origin === self.location.origin) return networkFirst(req, ev);
  return netFetch(req);
}
/* opt95: the network (or the usual caches) first; a region saved for offline fills in when that fails. */
function withSaved(req, u, ev) {
  var mine = u.origin === self.location.origin;
  if (!(mine && u.pathname.indexOf("/data/") !== -1) && u.host !== "tiles.openfreemap.org") return route(req, u, ev);
  function saved(res) {
    function pick(hit) {
      return hit || res || Response.error();
    }
    return caches.open(OFFLINE).then((c) => { return c.match(req, { ignoreSearch: mine }); }).then(pick).catch(() => { return res || Response.error(); });
  }
  function check(res) {
    return res && res.ok ? res : saved(res);
  }
  return route(req, u, ev).then(check, () => { return saved(null); });
}
function onFetch(event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var u;
  try { u = new URL(req.url); } catch (eUrl) { return; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return;
  /* opt247: the app's own hashed files (scripts, styles) go straight to the app cache, then the network; this is
   * the same answer route() gives them, without the data-hash and offline-region checks that do not apply */
  if (isHashed(u) && !relData(u) && u.pathname.indexOf("/data/") === -1) {
    event.respondWith(cacheFirst(CACHE, 9999, req, event));
    return;
  }
  event.respondWith(withSaved(req, u, event));
}
/* opt61: the update banner asks a waiting worker to take over now. */
function onSwMessage(event) {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
}
self.addEventListener("install", onInstall);
self.addEventListener("activate", onActivate);
self.addEventListener("fetch", onFetch);
self.addEventListener("message", onSwMessage);
