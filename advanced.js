// workspace/whereisthesun/advanced.js
/* SUNNY opt106: a small gear in Settings opens a hidden Advanced part (closed by default, remembered).
 * It holds Show FPS, the Lag-O-Meter settings and Dev. */
(() => {
  "use strict";
  var get = (k, d) => { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  var put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { keepFailure(e, ["QuotaExceededError", "SecurityError"]); } };
  function fps(on) { var f = document.getElementById("fps"); if (f) f.style.display = on ? "" : "none"; }
  function init() {
    var pop = document.getElementById("settings-pop"), lag = document.getElementById("lag-controls");
    if (!pop || document.getElementById("set-adv")) return;
    var btn = document.createElement("button");
    btn.type = "button"; btn.id = "set-adv-btn"; btn.className = "set-adv-btn";
    var adv = document.createElement("div");
    adv.id = "set-adv"; adv.className = "set-adv";
    adv.innerHTML = '<section class="set-group"><h3 class="set-title">Advanced</h3><div class="set-row">' +
      '<label class="ov switch" title="Frames per second, top left"><input id="toggle-fps" type="checkbox"><span class="knob" aria-hidden="true"></span>Show FPS</label></div></section>';
    var open = get("sunny-adv-open", "0") === "1";
    var show = () => { adv.hidden = !open; btn.textContent = "\u2699 Advanced " + (open ? "\u25be" : "\u25b8"); btn.setAttribute("aria-expanded", open ? "true" : "false"); };
    btn.addEventListener("click", () => { open = !open; put("sunny-adv-open", open ? "1" : "0"); show(); });
    show();
    var build = document.getElementById("set-build");
    pop.insertBefore(btn, build); pop.insertBefore(adv, build);
    if (lag) adv.appendChild(lag);
    var f = mustFind(adv, "#toggle-fps");
    f.checked = get("sunny-fps", "1") === "1"; fps(f.checked);
    f.addEventListener("change", () => { put("sunny-fps", f.checked ? "1" : "0"); fps(f.checked); });
    /* Dev (aurora-dev.js) adds itself after the Lag-O-Meter group, so it lands in here too; catch it if it came first */
    var dev = document.getElementById("toggle-dev");
    var sec = dev && dev.closest(".set-group");
    if (sec && !adv.contains(sec)) adv.appendChild(sec);
    var pin = () => { /* Pin where I tap stays in the main list, above the gear */
      var t = document.getElementById("toggle-tap-pin"), row = t && t.closest(".set-row");
      if (row && adv.contains(row)) pop.insertBefore(row, btn);
    };
    pin(); window.addEventListener("load", pin);
    var gr = document.createElement("div"); /* opt108: Group nearby markers, shared by every point layer; a change reloads the map */
    gr.className = "set-row";
    gr.innerHTML = '<label class="ov switch"><input id="toggle-group" type="checkbox"><span class="knob" aria-hidden="true"></span>Group nearby markers</label>' +
      '<div class="set-hint">Off shows every marker at every zoom. Uses more data.</div>';
    pop.insertBefore(gr, btn);
    var g = mustFind(gr, "input");
    g.checked = get("sunny-group", "1") === "1";
    g.addEventListener("change", () => { put("sunny-group", g.checked ? "1" : "0"); location.reload(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
