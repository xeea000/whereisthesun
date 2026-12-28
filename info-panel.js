// workspace/whereisthesun/info-panel.js
/* SUNNY right-side info panel (opt95). A triangle tab on the right edge folds it out, mirroring the
 * layers sidebar on the left. Nothing floats over the map any more: every MapLibre popup any layer
 * opens is shown here as a card instead. Cards opened by the same tap stack into one merged card,
 * so stacked layers (geology under Crown Land, say) all show their details together.
 * Other parts add text blocks with SunnyInfo.section(id, title, html) (the Tonight block uses it).
 * opt96: never opens by itself. A tap shows a small peek card with a More button; the tab glimmers
 * and shows a dot when there is new info. Opens only from the tab or More. */
(() => {
  "use strict";
  var panel, body, cardsEl, secEl, tab, dot;
  var cards = [];
  var tapGen = 0;
  var lastGen = -1;
  var sections = {};
  var KEY = "sunny-ip-open";
  /* opt98: a red map pin marks the tapped spot while its card is open; the card shows the same pin and coordinates. */
  var PIN = html`<svg class="tp-svg" viewBox="0 0 24 34" aria-hidden="true"><path d="M12 1C6 1 1.5 5.5 1.5 11.3 1.5 19 12 33 12 33S22.5 19 22.5 11.3C22.5 5.5 18 1 12 1z" fill="#ea4335" stroke="#a50e0e" stroke-width="1.2"/><circle cx="12" cy="11.5" r="4" fill="#7a0b0b"/></svg>`;
  var PIN_KEY = "sunny-tap-pin";
  var pinOn = true;
  try { pinOn = localStorage.getItem(PIN_KEY) !== "0"; } catch (ePin) { keepFailure(ePin, ["SecurityError"]); }
  var pin = null;
  function where() {
    var c = cards.filter((x) => { return x.html && (x.p._sLL || x.p._lngLat); })[0];
    return c ? c.p : null;
  }
  function frag(markup) {
    var d = document.createDocumentFragment(), t = document.createElement("div");
    Html.fill(t, markup);
    while (t.firstChild) d.appendChild(t.firstChild);
    return d;
  }
  function putMarkup(el, m) {
    if (m && m.nodeType) { el.textContent = ""; var c = m.cloneNode(true); while (c.firstChild) el.appendChild(c.firstChild); return el; }
    return Html.fill(el, m);
  }
  function coordHtml() {
    var p = where();
    if (!p) return "";
    var ll = p._sLL || p._lngLat;
    var w = ll.lat.toFixed(4) + "," + ll.lng.toFixed(4);
    var at = pinOn ? html`${PIN} ${ll.lat.toFixed(4)}\u00b0, ${ll.lng.toFixed(4)}\u00b0 ` : ""; /* Weather stays in every tap card; pin and coordinates follow the switch */
    var pc = window.SunnyPlusCode ? window.SunnyPlusCode(ll.lat, ll.lng) : ""; /* opt157: Plus Code with Copy */
    var pcH = pc ? html`<span class="pc-code" title="Plus Code (Open Location Code)">${pc}</span><button type="button" class="pc-copy" data-c="${pc}" title="Copy Plus Code" aria-label="Copy Plus Code"><svg class="pc-ico" viewBox="0 0 16 16" aria-hidden="true"><rect x="5" y="5" width="9" height="9" rx="1.6"/><path d="M11 3.5V3a1 1 0 0 0-1-1H3a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h.5"/></svg></button>` : "";
    return html`<div class="tp-ll">${at}<button type="button" class="pf-wx" data-ll="${w}">Weather</button>${pcH}</div>`;
  }
  /* t410u: the last tapped place, for layers that measure from it (Flight time from pin); an event when it moves */
  var lastTap = "";
  function tapMoved(ll) {
    var k = ll.lat.toFixed(5) + "," + ll.lng.toFixed(5);
    if (k === lastTap) return;
    lastTap = k;
    document.dispatchEvent(new CustomEvent("sunny-tap-pin", { detail: { lat: ll.lat, lon: ll.lng } }));
  }
  function syncPin() {
    var p = where();
    if (p) tapMoved(p._sLL || p._lngLat);
    if (!p || !pinOn || !p._map || !window.maplibregl.Marker) {
      if (pin) { pin.remove(); pin = null; }
      return;
    }
    if (!pin) {
      var e = el("div", "tap-pin");
      Html.fill(e, PIN);
      pin = new window.maplibregl.Marker({ element: e, anchor: "bottom" });
    }
    pin.setLngLat(p._sLL || p._lngLat).addTo(p._map);
  }
  function pinSwitch() {
    var pop = document.getElementById("settings-pop");
    if (!pop || document.getElementById("toggle-tap-pin")) return;
    var row = el("div", "set-row");
    row.innerHTML = html`<label class="sun-opt"><input id="toggle-tap-pin" type="checkbox"> Pin where I tap</label>`;
    var cb = mustFind(row, "input");
    cb.checked = pinOn;
    cb.addEventListener("change", () => {
      pinOn = cb.checked;
      try { localStorage.setItem(PIN_KEY, pinOn ? "1" : "0"); } catch (e) { keepFailure(e, ["QuotaExceededError", "SecurityError"]); }
      syncPin(); renderCards(); renderPeek();
    });
    var last = pop.querySelector(".set-group:last-of-type") || pop;
    last.appendChild(row);
  }
  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt) e.textContent = txt;
    return e;
  }
  function isOpen() {
    return panel && panel.classList.contains("is-open");
  }
  function setOpen(on) {
    if (!panel) build();
    panel.classList.toggle("is-open", on);
    tab.textContent = on ? "\u203a" : "\u2039";
    tab.appendChild(dot);
    tab.setAttribute("aria-expanded", on ? "true" : "false");
    if (on) { dot.hidden = true; tab.classList.remove("ip-new"); }
    try { localStorage.setItem(KEY, on ? "1" : "0"); } catch (e) { keepFailure(e, ["QuotaExceededError", "SecurityError"]); }
    if (cardsEl) renderCards();
    if (peek) renderPeek();
  }
  function news() {
    if (isOpen()) return;
    dot.hidden = false;
    tab.classList.remove("ip-new");
    void tab.offsetWidth;
    tab.classList.add("ip-new");
  }
  /* opt96: a tap shows a small peek card near the bottom; More opens the panel. Never auto-opens. */
  var peek = null;
  /* opt99: the tapped thing first; wide-area cards (aurora, night sky, eclipse paths) after it */
  /* t409u: a bare dropped-pin card goes last, behind the card of the thing that was tapped */
  var BROAD = /Aurora chance|Night-sky score|solar eclipse|lunar eclipse/, PIN_ONLY = /^<div class="pf-src">(Dropped pin|Loading forecast\u2026)<\/div>$/;
  function order(list) {
    var rank = (c) => { return PIN_ONLY.test(String(c.html)) ? 2 : BROAD.test(String(c.html)) ? 1 : 0; };
    return list.map((c, i) => { return [rank(c), i, c]; }).sort((a, b) => { return a[0] - b[0] || a[1] - b[1]; }).map((r) => { return r[2]; });
  }
  function renderPeek() {
    if (!peek) {
      peek = el("div", "ip-peek");
      peek.id = "ip-peek";
      document.body.appendChild(peek);
    }
    var live = order(cards.filter((c) => { return c.html; }));
    if (!live.length || isOpen()) { peek.hidden = true; return; }
    var tmp = el("div");
    putMarkup(tmp, live[0].html);
    var src = tmp.querySelector(".pf-src");
    if (src) src.remove();
    peek.innerHTML = html`<div class="pk-body"></div><div class="pk-foot"><span class="pk-src"></span>
      <button type="button" class="pk-more">More \u203a</button><button type="button" class="pk-x" aria-label="Close">\u00d7</button></div>`;
    var ring = tmp.querySelector(".bx-ring"), h2 = tmp.querySelector("h2");
    peek.classList.toggle("pk-tall", !!ring);
    var pkBody = mustFind(peek, ".pk-body");
    if (ring) { pkBody.textContent = ""; if (h2) pkBody.appendChild(h2); pkBody.appendChild(ring); }
    else while (tmp.firstChild) pkBody.appendChild(tmp.firstChild);
    pkBody.insertBefore(frag(coordHtml()), pkBody.firstChild);
    if (src) mustFind(peek, ".pk-src").appendChild(src);
    if (live.length > 1) mustFind(peek, ".pk-more").textContent = "More (+" + (live.length - 1) + ") \u203a";
    peek.querySelectorAll("a:not([href^=\"tel:\"])").forEach((a) => { a.target = "_blank"; a.rel = "noopener noreferrer"; });
    mustFind(peek, ".pk-more").addEventListener("click", () => { setOpen(true); });
    var px = mustFind(peek, ".pk-x");
    px.addEventListener("pointerdown", (e) => { e.stopPropagation(); });
    px.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); cards.slice().forEach((c) => { c.p.remove(); }); });
    peek.hidden = false;
    /* opt99: free-area placement, height capped so the body scrolls */
    var wp = where();
    if (window.SunnyPeekPlace) window.SunnyPeekPlace(peek, wp && wp._map, wp && (wp._sLL || wp._lngLat));
  }
  function build() {
    panel = el("aside", "ip-panel");
    panel.id = "ip-panel";
    panel.setAttribute("aria-label", "Info");
    tab = el("button", "ip-tab");
    tab.id = "ip-tab";
    tab.type = "button";
    tab.setAttribute("aria-label", "Show or hide the info panel");
    dot = el("span", "ip-dot");
    dot.hidden = true;
    var head = el("div", "ip-head", "Info");
    var close = el("button", "ip-close", "\u00d7");
    close.type = "button";
    close.setAttribute("aria-label", "Close the info panel");
    close.addEventListener("click", () => { setOpen(false); });
    head.appendChild(close);
    body = el("div", "ip-body");
    cardsEl = el("div", "ip-cards");
    secEl = el("div", "ip-secs");
    var hint = el("div", "ip-hint", "Tap anything on the map to see its details here.");
    body.appendChild(cardsEl);
    body.appendChild(hint);
    body.appendChild(secEl);
    panel.appendChild(tab);
    panel.appendChild(head);
    panel.appendChild(body);
    document.body.appendChild(panel);
    tab.addEventListener("click", () => { setOpen(!isOpen()); });
    setOpen(false);
    document.addEventListener("pointerdown", (e) => {
      if (!panel.contains(e.target)) tapGen++;
    }, true);
  }
  function renderCards() {
    cardsEl.textContent = "";
    if (!isOpen()) return; /* opt154: the closed panel keeps no copy of the peek card */
    var live = order(cards.filter((c) => { return c.html; }));
    if (!live.length) return;
    var box = el("div", "ip-card");
    box.appendChild(frag(coordHtml()));
    var x = el("button", "ip-x", "\u00d7");
    x.type = "button";
    x.setAttribute("aria-label", "Close");
    x.addEventListener("click", () => { cards.slice().forEach((c) => { c.p.remove(); }); });
    box.appendChild(x);
    live.forEach((c, i) => {
      var part = el("div", "ip-part");
      if (i) part.classList.add("ip-more");
      putMarkup(part, c.html);
      part.querySelectorAll("a:not([href^=\"tel:\"])").forEach((a) => { a.target = "_blank"; a.rel = "noopener noreferrer"; });
      box.appendChild(part);
    });
    cardsEl.appendChild(box);
  }
  function put(p) {
    if (!panel) build();
    if (lastGen !== tapGen) {
      cards.forEach((c) => { if (c.p !== p) c.p._sOpen = false; });
      cards = cards.filter((c) => { return c.p === p; });
      lastGen = tapGen;
    }
    var hit = cards.filter((c) => { return c.p === p; })[0];
    if (hit) { hit.html = p._sHtml; hit.t = Date.now(); }
    else cards.push({ p: p, html: p._sHtml, lids: layersAt(p), t: Date.now() });
    renderCards();
    renderPeek();
    syncPin();
    if (!hit) news();
  }
  /* t382u: the map layers a card was opened from: overlay features drawn under its spot (base map excluded) */
  var BASE_SRC = { ofm: 1, osm: 1, "base-sat": 1, "base-dark": 1 };
  function layersAt(p) {
    var m = p._map || window.map;
    var ll = p.getLngLat();
    if (!m || !ll || !m.queryRenderedFeatures) return [];
    var pt = m.project(ll);
    var out = [];
    try {
      m.queryRenderedFeatures([[pt.x - 4, pt.y - 4], [pt.x + 4, pt.y + 4]]).forEach((f) => {
        if (f.layer && !BASE_SRC[f.source] && out.indexOf(f.layer.id) < 0) out.push(f.layer.id);
      });
    } catch (e) { keepFailure(e); }
    return out;
  }
  function shown(m, id) {
    return !!m.getLayer(id) && m.getLayoutProperty(id, "visibility") !== "none";
  }
  /* A card whose layers are all switched off or removed closes with them */
  function prune() {
    var m = window.map;
    if (!m) return;
    cards.slice().forEach((c) => {
      if (c.lids && c.lids.length && !c.lids.some((id) => { return shown(m, id); })) c.p.remove();
    });
  }
  function drop(p) {
    cards = cards.filter((c) => { return c.p !== p; });
    if (cardsEl) renderCards();
    if (peek) renderPeek();
    syncPin();
  }
  function patch() {
    var P = window.maplibregl && window.maplibregl.Popup && window.maplibregl.Popup.prototype;
    if (!P || P._sunny) return;
    P._sunny = true;
    Object.assign(P, {
      setLngLat(ll) {
        this._sLL = window.maplibregl.LngLat.convert(ll);
        this._lngLat = this._sLL; /* keep MapLibre's field too so getLngLat / contains work */
        return this;
      },
      getLngLat() {
        return this._sLL || this._lngLat;
      },
      setHTML(h) {
        this._sHtml = h;
        if (this._sOpen) put(this);
        return this;
      },
      setText(t) {
        return this.setHTML(html`${String(t)}`);
      },
      setDOMContent(n) {
        var d = document.createElement("div");
        d.appendChild(n);
        return this.setHTML(d);
      },
      addTo(map) {
        this._map = map;
        this.remove = P.remove; /* opt98: maplibre makes remove an instance field, which hid this patch, so X did nothing */
        this._sOpen = true;
        put(this);
        return this;
      },
      isOpen() {
        return !!this._sOpen;
      },
      remove() {
        this._sOpen = false;
        drop(this);
        if (this.fire && window.maplibregl.Event) this.fire(new window.maplibregl.Event("close"));
        return this;
      },
      setMaxWidth() {
        return this;
      }
    });
  }
  function section(id, title, markup) {
    if (!panel) build();
    var s = sections[id];
    if (!markup) {
      if (s) { s.remove(); delete sections[id]; }
      return;
    }
    if (!s) {
      s = el("section", "ip-sec");
      sections[id] = s;
      secEl.appendChild(s);
    }
    var next = html`${title ? html`<h3>${title}</h3>` : ""}${markup}`;
    var text = String(next);
    if (s._h === text) return;
    var first = s._h == null;
    s._h = text;
    Html.fill(s, next);
    s.querySelectorAll("a").forEach((a) => { a.target = "_blank"; a.rel = "noopener noreferrer"; });
    if (first) news();
  }
  function srcLink(text, url) {
    return html`<div class="pf-src">Source: <a data-href="${Html.url(url)}" target="_blank" rel="noopener">${text}</a></div>`;
  }
  patch();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => { patch(); if (!panel) build(); });
  else build();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", pinSwitch);
  else pinSwitch();
  function selection() {
    var p = where();
    if (!p) return null;
    var ll = p._sLL || p._lngLat;
    if (!ll) return null;
    return { lng: ll.lng, lat: ll.lat };
  }
  /* t409u: the cards opened or changed at or after time t (tap-card.js opens one only when a tap opened none) */
  function since(t) {
    return cards.filter((c) => { return c.html && c.t >= t; }).map((c) => { return c.html; });
  }
  window.SunnyInfo = { prune: prune, section: section, open: setOpen, isOpen: isOpen, src: srcLink, selection: selection, since: since };
})();
