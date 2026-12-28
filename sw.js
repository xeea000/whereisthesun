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
var BUILD = "opt331"; /* deploy name, read by tools/write-version.js */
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
  "src/0-html.js?h=42667e8842",
  "vendor/maplibre-gl.js?h=be9633c4d8",
  "base-guard.js?h=45c2453283",
  "tap-snap.js?h=203e750406",
  "points.js?h=73e1f50168",
  "peek-place.js?h=4dfa1405fd",
  "drag-kit.js?h=821694e59a",
  "plus-code.js?h=2de5aed8e0",
  "info-panel.js?h=3f350a52f4",
  "area-wx.js?h=80b09fc3d6",
  "beach-card.js?h=9fe787cf2e",
  "beach-icons.js?h=e7015e41b2",
  "data-saver.js?h=ec82e5ef8f",
  "label-tiers.js?h=a6c036b944",
  "vector-base.js?h=d458ef0e18",
  "light-clouds.js?h=0253530d53",
  "cloud-key.js?h=75677b3dd1",
  "msg-clouds.js?h=75752e7a6c",
  "play-handoff.js?h=7ae755cc08",
  "radar-key.js?h=4746cdf1fe",
  "radar-source.js?h=5ff4aa5648",
  "radar-warm.js?h=404de8ce57",
  "radar-mask.js?h=53370de9cd",
  "radar-legend.js?h=8e596a2b4f",
  "wind-field.js?h=ac485714a5",
  "wind-gl.js?h=bb028bb0e3",
  "point-forecast.js?h=0c84b6e47b",
  "beach-toggle.js?h=6f8bbe8fdf",
  "side-buttons.js?h=b0ec3429d6",
  "vendor/suncalc-2.1.1.js?h=3f2bf4d522",
  "layer-kit.js?h=eb83c4498e",
  "frame-kit.js?h=483b24432b",
  "layer-lazy.js?h=400297eea8",
  "layers-panel.js?h=afd201383a",
  "tap-card.js?h=031e9a98d4",
  "overzoom.js?h=453a57e67c",
  "share-link.js?h=fde069b283",
  "bar-toggles.js?h=3b23bc2847",
  "legend-stack.js?h=75dfdd2bb6",
  "existing-layers.js?h=e15b6b992f",
  "advanced.js?h=8e42ae6ca1",
  "offline.js?h=d7bb1a9bdd",
  "beach-ref.js?h=610e1ec966",
  "wind-play-fade.js?h=e342e19b7e",
  "frame-tween.js?h=cb288ad517",
  "sw-ready.js?h=10731d9606",
  "beach-data-v.js?h=6226beb469",
  "play-pin.js?h=c79e454fdc",
  "app-core.js?h=018562d8eb",
  "app-timeline.js?h=93a0eaa702",
  "app-cloud-layers.js?h=6be90e6825",
  "app-play-buffers.js?h=e33f4d2288",
  "app-play-blend.js?h=f583a405de",
  "app-cloud-frames.js?h=927d737a7d",
  "app-beach-store.js?h=d4c8a1335c",
  "app-beach-fetch.js?h=3d4841f01f",
  "app-beach-search.js?h=7d12b72679",
  "app-wind-data.js?h=dbcc3e91b2",
  "app-wind-draw.js?h=2b1b1e5450",
  "app-radar.js?h=c652f09fd5",
  "geo-ask.js?h=b4e923f589",
  "app-play-clock.js?h=4a50420745",
  "app-scrub.js?h=5acdfa9d6d",
  "app.js?h=c0ffd219ee",
  "update-banner.js?h=56b1c10178",
  "settings-panel.js?h=0e2b6b8551",
  "lagmeter.js?h=9f5cd42072",
  "craters.js?h=bdd56e6926",
  "sky-glow.js?h=75610153cd",
  "observatories.js?h=e82b40c592",
  "crown-land.js?h=9244d61955",
  "vendor/satellite-5.0.0.min.js?h=272c249d24",
  "famous.js?h=6cb244565a",
  "flight-time.js?h=c7c25ea9d1",
  "aurora-dev.js?h=379cc7c75d",
  "aurora-top.js?h=d5ed39088c",
  "sky-layers.js?h=ea00adc864",
  "smoke-aq.js?h=ef7602f8a3",
  "earth-layers.js?h=57896d2bc6",
  "forest-loss.js?h=25f469c048",
  "oil-spills.js?h=0110c0956c",
  "airbursts.js?h=4a84a9c3a7",
  "nuclear.js?h=30211092ff",
  "spacecraft.js?h=643b669bf8",
  "ocean-garbage.js?h=15b080c551",
  "plates.js?h=55c3f2fde5",
  "quakes.js?h=66e7ddd5d9",
  "volcanoes.js?h=1f0965e74b",
  "storms.js?h=ff88957646",
  "tornadoes.js?h=59b71b3069",
  "golden-hour.js?h=71969c4dfc",
  "sun-card.js?h=6645547ffa",
  "sun-hours.js?h=c78f793e29",
  "coord-grid.js?h=867f8c6557",
  "currents.js?h=2adff74145",
  "water-temp.js?h=364e7b795c",
  "waves.js?h=55ce2aa21e",
  "ships.js?h=d6cb0755e5",
  "ca-cell.js?h=afab02566e",
  "fire-lookout.js?h=6a9942e596",
  "ca-cover.js?h=435e20978d",
  "badge-kit.js?h=ef74227126",
  "canada-static.js?h=cc05dcd59d",
  "world-layers.js?h=b6821776e8",
  "smell-layers.js?h=1de43715fa",
  "land-value.js?h=ba5521f86d",
  "civic-layers.js?h=ed556c1af4",
  "game-studios.js?h=e676d3a6d0",
  "reef-layers.js?h=2e768ea3d4",
  "space-layers.js?h=c32111dbf5",
  "maritime-layers.js?h=945087f726",
  "places-layers.js?h=cea41cece1",
  "trails.js?h=8b3dc297d6",
  "outdoor-layers.js?h=41260507f6",
  "mtg-stores.js?h=cce71f85ba",
  "parks-ca.js?h=dcaceca729",
  "sky-card.js?h=0afccce234",
  "sats.js?h=3ad09b586a",
  "sky-draw.js?h=86928feaf8",
  "dark-spot.js?h=a4667f57b4",
  "hover-tips.js?h=9bd7985dad",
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
  return caches.open(name).then(trimKeys).catch((e) => { keepFailure(e); });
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
  return openCache(name).then(store).then(capped).catch((e) => { keepFailure(e); });
}
/* opt244: hand the response over at once; the cache write finishes in the background under the fetch event */
function later(ev, p) {
  if (ev && ev.waitUntil) { try { ev.waitUntil(p); } catch (eW) { keepFailure(eW); } }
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
  return caches.open(FRAMES).then(sweep).catch((e) => { keepFailure(e); });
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
      return hit || fetch(key).then((res) => { if (res.ok) c.put(key, res.clone()).catch((e) => { keepFailure(e); }); return res; });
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
    keepFailure(eP, ["TypeError"]);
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
  try { u = new URL(req.url); } catch (eUrl) { keepFailure(eUrl, ["TypeError"]); return; }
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
