/* ==========================================================
   Click Macro Editor
   - Se abre al pulsar "+" en el Web Bot, poner el nombre y dar Enter.
   - Eliges nivel, grabas jugando (solo se guardan los clicks)
     o pones los clicks a mano en la línea de tiempo.
   - Editor: mover / alargar / borrar / añadir clicks, frame a frame.
   Un click = { down: frameDePulsar, up: frameDeSoltar }  (física a 240 fps)
   ========================================================== */
(function () {
  "use strict";

  const FPS = 240;
  const LS_KEY = "wd_click_macros";

  const S = {
    scene: null,
    root: null,
    badge: null,
    undo: [],
    sel: -1,
    pxPerSec: 160,
    step: 1,
    finishing: false,
    badgeText: ""
  };

  /* ---------------- almacenamiento ---------------- */
  function lsLoad() {
    try { return JSON.parse(localStorage.getItem(LS_KEY) || "{}") || {}; } catch (_) { return {}; }
  }
  function lsSave(sess) {
    if (!sess || !sess.name) return;
    try {
      const all = lsLoad();
      all[sess.name] = sess;
      localStorage.setItem(LS_KEY, JSON.stringify(all));
    } catch (_) {}
  }
  function lsDelete(name) {
    try {
      const all = lsLoad();
      delete all[name];
      localStorage.setItem(LS_KEY, JSON.stringify(all));
    } catch (_) {}
  }

  /* nombres automáticos: macro, macro 1, macro 2, ... */
  function nextName() {
    const used = new Set(Object.keys(lsLoad()));
    if (!used.has("macro")) return "macro";
    let n = 1;
    while (used.has("macro " + n)) n++;
    return "macro " + n;
  }

  /* ---------------- sesión (macro en edición) ---------------- */
  const clone = (c) => ({ down: c.down, up: c.up });
  const sess = () => window._clickMacroSession;
  const newSession = (name) => ({ name: name || "macro", levelId: "", levelName: "", clicks: [] });
  const levels = () => (Array.isArray(window.allLevels) ? window.allLevels : []);
  const findLevel = (id) => levels().find((l) => l[2] === id) ||
    (id && window.currentlevel && window.currentlevel[2] === id ? window.currentlevel : null);

  /* guarda los datos del nivel abierto (oficial u online) para poder volver a cargarlo */
  function captureCurrent() {
    const cl = window.currentlevel;
    if (!cl || !cl[2]) return null;
    const id = cl[2];
    const snaps = (window._clickMacroSnaps = window._clickMacroSnaps || {});
    snaps[id] = {
      currentlevel: [...cl],
      online: !!window._onlineLevelId && window._onlineLevelId === id,
      onlineLevelId: window._onlineLevelId,
      onlineLevelString: window._onlineLevelString,
      onlineLevelName: window._onlineLevelName,
      onlineSongOffset: window._onlineSongOffset,
      onlineSongBuffer: window._onlineSongBuffer,
      onlineSongKey: window._onlineSongKey
    };
    return snaps[id];
  }

  /* convierte un macro por estados (formato antiguo / otra version) en clicks */
  function framesToClicks(frames) {
    const list = (frames || []).filter((f) => f && f.player && f.player.state).slice().sort((a, b) => (a.frame | 0) - (b.frame | 0));
    const out = [];
    let open = null;
    let last = 0;
    for (const f of list) {
      const fr = f.frame | 0;
      last = fr;
      const held = !!f.player.state.upKeyDown;
      if (held && !open) {
        open = { down: fr, up: null };
        out.push(open);
      } else if (!held && open) {
        open.up = Math.max(fr, open.down + 1);
        open = null;
      }
    }
    if (open) open.up = Math.max(last + 1, open.down + 1);
    return out;
  }

  function adoptFromBot(scene) {
    const bot = scene && scene._macroBot;
    if (!bot) return false;
    window._clickMacroSession = {
      name: bot.meta?.name || "macro",
      levelId: bot.meta?.level || "",
      levelName: bot.meta?.levelName || "",
      clicks: (bot.clicks || []).filter((c) => c.up != null).map(clone)
    };
    lsSave(window._clickMacroSession);
    return true;
  }

  function syncToBot(scene) {
    const s = sess();
    if (!s || !scene) return;
    if (!scene._macroBot) scene._initMacroBot();
    scene._macroBot.setClickData(s);
    scene._macroName = s.name;
    scene._macroLoaded = true;
  }

  function persist() {
    const s = sess();
    if (!s) return;
    syncToBot(S.scene);
    lsSave(s);
  }

  /* ---------------- operaciones sobre clicks ---------------- */
  function snap() {
    S.undo.push(JSON.stringify(sess().clicks));
    if (S.undo.length > 100) S.undo.shift();
  }
  function undo() {
    if (!S.undo.length) return toast("Nada que deshacer");
    sess().clicks = JSON.parse(S.undo.pop());
    S.sel = -1;
    changed();
  }
  function changed() {
    persist();
    renderAll();
  }
  function bounds(i) {
    const c = sess().clicks;
    return {
      prevUp: i > 0 ? c[i - 1].up : 0,
      nextDown: i < c.length - 1 ? c[i + 1].down : Infinity
    };
  }
  function setDown(i, v) {
    const c = sess().clicks[i], b = bounds(i);
    c.down = Math.max(b.prevUp, Math.min(Math.round(v) || 0, c.up - 1));
  }
  function setUp(i, v) {
    const c = sess().clicks[i], b = bounds(i);
    c.up = Math.min(b.nextDown, Math.max(Math.round(v) || 0, c.down + 1));
  }
  function moveBlock(i, newDown) {
    const c = sess().clicks[i], b = bounds(i);
    const len = c.up - c.down;
    const d = Math.max(b.prevUp, Math.min(Math.round(newDown), b.nextDown - len));
    c.down = d;
    c.up = d + len;
  }
  function addAt(f, len) {
    const cl = sess().clicks;
    f = Math.max(0, Math.round(f));
    len = len || 8;
    let idx = cl.findIndex((c) => c.down >= f);
    if (idx < 0) idx = cl.length;
    if (idx > 0 && cl[idx - 1].up > f) f = cl[idx - 1].up;
    const nextDown = idx < cl.length ? cl[idx].down : Infinity;
    const l = Math.min(len, nextDown - f);
    if (l < 1) return toast("No hay espacio libre ahí");
    snap();
    cl.splice(idx, 0, { down: f, up: f + l });
    S.sel = idx;
    changed();
  }
  function removeAt(i) {
    snap();
    sess().clicks.splice(i, 1);
    S.sel = -1;
    changed();
  }
  function shiftAll(n) {
    const cl = sess().clicks;
    if (!cl.length) return;
    n = Math.max(n, -cl[0].down);
    if (!n) return;
    snap();
    cl.forEach((c) => { c.down += n; c.up += n; });
    changed();
  }

  /* ---------------- UI helpers ---------------- */
  function injectCss() {
    if (document.getElementById("cme-css")) return;
    const st = document.createElement("style");
    st.id = "cme-css";
    st.textContent = `
#cme-root{position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.72);display:flex;align-items:center;justify-content:center;font-family:Arial,Helvetica,sans-serif;color:#fff}
#cme-root *{box-sizing:border-box}
.cme-panel{width:min(1000px,96vw);max-height:94vh;display:flex;flex-direction:column;background:linear-gradient(#2d4f9e,#1b3170);border:4px solid #0c1a40;border-radius:14px;box-shadow:0 10px 40px #000a;overflow:hidden}
.cme-head{display:flex;align-items:center;gap:10px;padding:10px 14px;background:#0c1a40}
.cme-head h2{margin:0;font-size:20px;color:#ffd84a;flex:1;letter-spacing:.5px}
.cme-x{background:#c33;border:0;color:#fff;font-weight:bold;border-radius:6px;width:30px;height:30px;cursor:pointer;font-size:16px}
.cme-body{padding:12px 14px;overflow:auto;display:flex;flex-direction:column;gap:10px}
.cme-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.cme-row label{font-size:12px;color:#cfe0ff;display:flex;flex-direction:column;gap:2px}
.cme-body input,.cme-body select{background:#0c1a40;color:#fff;border:1px solid #5f86d8;border-radius:6px;padding:6px 8px;font-size:14px}
.cme-btn{background:#3fa9ff;border:2px solid #0c1a40;color:#fff;font-weight:bold;border-radius:7px;padding:7px 12px;cursor:pointer;font-size:13px}
.cme-btn:hover{filter:brightness(1.15)}
.cme-btn.g{background:#4cc24c}.cme-btn.r{background:#d33}.cme-btn.o{background:#f09a1a}.cme-btn.d{background:#44558a}
.cme-btn.s{padding:3px 8px;font-size:12px}
.cme-hint{font-size:12px;color:#cfe0ff}
.cme-tl{overflow-x:auto;background:#0c1a40;border:2px solid #0c1a40;border-radius:8px}
.cme-tl-in{position:relative;height:96px;cursor:crosshair;background:repeating-linear-gradient(90deg,#16275c 0,#16275c 1px,transparent 1px,transparent 40px)}
.cme-tick{position:absolute;top:0;height:100%;border-left:1px solid #4a6bc2;pointer-events:none}
.cme-tick span{position:absolute;top:2px;left:3px;font-size:10px;color:#9fb8ee}
.cme-blk{position:absolute;top:30px;height:50px;background:#ffd84a;border:2px solid #7a5a00;border-radius:5px;cursor:grab;min-width:6px}
.cme-blk.sel{background:#7dff7d;border-color:#176b17}
.cme-blk b{position:absolute;top:1px;left:3px;font-size:10px;color:#000;pointer-events:none}
.cme-h{position:absolute;top:0;width:7px;height:100%;cursor:ew-resize;background:#0004}
.cme-h.l{left:0}.cme-h.r{right:0}
.cme-tbl-wrap{max-height:260px;overflow:auto;border:2px solid #0c1a40;border-radius:8px}
.cme-tbl{width:100%;border-collapse:collapse;font-size:13px}
.cme-tbl th{position:sticky;top:0;background:#0c1a40;padding:6px;text-align:center;color:#ffd84a}
.cme-tbl td{padding:4px 6px;text-align:center;border-top:1px solid #2a4590}
.cme-tbl tr.sel td{background:#2c7a3a}
.cme-tbl input{width:78px;text-align:center}
.cme-foot{display:flex;gap:8px;justify-content:flex-end;padding:10px 14px;background:#0c1a40;flex-wrap:wrap}
.cme-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#000c;color:#fff;padding:8px 16px;border-radius:8px;z-index:100002;font-size:14px}
#cme-badge{position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:99999;background:#000b;color:#fff;border:2px solid #fff3;border-radius:10px;padding:6px 10px;display:none;align-items:center;gap:10px;font:bold 13px Arial}
#cme-badge.rec{border-color:#f33}
`;
    document.head.appendChild(st);
  }

  function toast(msg) {
    const t = document.createElement("div");
    t.className = "cme-toast";
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 1800);
  }

  const el = (tag, attrs, ...kids) => {
    const e = document.createElement(tag);
    for (const k in attrs || {}) {
      if (k === "class") e.className = attrs[k];
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), attrs[k]);
      else e.setAttribute(k, attrs[k]);
    }
    kids.forEach((x) => e.append(x));
    return e;
  };
  const fmt = (f) => (f / FPS).toFixed(3) + " s";

  /* ---------------- construir overlay ---------------- */
  function open(scene, opts) {
    opts = opts || {};
    injectCss();
    S.scene = scene || S.scene;
    if (opts.newName !== undefined) {
      window._clickMacroSession = newSession(opts.newName);
      lsSave(sess());
    } else if (opts.fromBot || !sess()) {
      const bot = S.scene && S.scene._macroBot;
      if (bot && bot.frames && bot.frames.length) {
        const clicks = framesToClicks(bot.frames);
        if (!clicks.length) { alert("No se encontraron clicks en este macro de estados."); return; }
        if (!confirm("Este macro es de tipo 'estados' (otro formato). ¿Convertirlo a " + clicks.length + " clicks para editarlo?\n(tu archivo original no se modifica)")) return;
        window._clickMacroSession = {
          name: bot.meta?.name || "macro",
          levelId: bot.meta?.level || "",
          levelName: bot.meta?.levelName || "",
          clicks
        };
        lsSave(sess());
      } else {
        adoptFromBot(S.scene);
      }
    }
    if (!sess()) return;
    // si ya estas dentro de un nivel, lo preselecciona
    if (!sess().levelId && window.currentlevel && window.currentlevel[2]) {
      sess().levelId = window.currentlevel[2];
      sess().levelName = window.currentlevel[1] || "";
      captureCurrent();
    }
    if (sess().levelId && window.currentlevel && window.currentlevel[2] === sess().levelId) captureCurrent();

    // cerrar el popup de Phaser si estaba abierto
    const sc = S.scene;
    if (sc && sc._macroPopup) {
      try { sc.events.off("update", sc._refreshMacroButtons); sc._macroPopup.destroy(); } catch (_) {}
      sc._macroPopup = null;
    }
    persist();
    close(true);
    S.undo = [];
    S.sel = -1;

    const root = el("div", { id: "cme-root" });
    ["keydown", "keyup", "keypress"].forEach((ev) => root.addEventListener(ev, (e) => e.stopPropagation()));
    S.root = root;
    document.body.appendChild(root);
    renderAll();
  }

  function close(silent) {
    if (S.root) { S.root.remove(); S.root = null; }
  }

  function renderAll() {
    if (!S.root) return;
    const s = sess();
    const scrollX = S.root.querySelector(".cme-tl")?.scrollLeft || 0;
    S.root.innerHTML = "";

    const saved = Object.keys(lsLoad());
    const nameIn = el("input", { type: "text", value: s.name, maxlength: "40", style: "width:200px" });
    nameIn.addEventListener("change", () => {
      const nn = nameIn.value.trim();
      if (!nn) { nameIn.value = s.name; return; }
      lsDelete(s.name);
      s.name = nn;
      changed();
    });

    const lvSel = el("select", { style: "min-width:200px" }, el("option", { value: "" }, "— elige un nivel —"));
    const cur = window.currentlevel;
    if (cur && cur[2]) {
      const isOnl = !!window._onlineLevelId && window._onlineLevelId === cur[2];
      lvSel.append(el("option", { value: "__chosen__" }, "★ Nivel escogido: " + (cur[1] || cur[2]) + (isOnl ? " (online)" : "")));
    }
    levels().forEach((l) => {
      const o = el("option", { value: l[2] }, l[1]);
      if (l[2] === s.levelId) o.selected = true;
      lvSel.append(o);
    });
    if (s.levelId && !levels().some((l) => l[2] === s.levelId)) {
      const o = el("option", { value: s.levelId }, s.levelName || s.levelId);
      o.selected = true;
      lvSel.append(o);
    }
    lvSel.addEventListener("change", () => {
      if (lvSel.value === "__chosen__") {
        const c = window.currentlevel;
        if (!c || !c[2]) return;
        captureCurrent();
        s.levelId = c[2];
        s.levelName = c[1] || c[2];
        persist();
        renderAll();
        return;
      }
      const lv = findLevel(lvSel.value);
      s.levelId = lv ? lv[2] : "";
      s.levelName = lv ? lv[1] : "";
      persist();
    });

    const openSel = el("select", {}, el("option", { value: "" }, "Abrir guardado…"));
    saved.forEach((n) => openSel.append(el("option", { value: n }, n)));
    openSel.addEventListener("change", () => {
      const data = lsLoad()[openSel.value];
      if (!data) return;
      window._clickMacroSession = JSON.parse(JSON.stringify(data));
      S.undo = [];
      S.sel = -1;
      changed();
    });

    const stepSel = el("select", {});
    [1, 2, 5, 10, 24, 60].forEach((n) => {
      const o = el("option", { value: n }, n + " frame" + (n > 1 ? "s" : ""));
      if (n === S.step) o.selected = true;
      stepSel.append(o);
    });
    stepSel.addEventListener("change", () => { S.step = +stepSel.value; });

    const zoom = el("input", { type: "range", min: "30", max: "800", value: String(S.pxPerSec), style: "width:120px" });
    zoom.addEventListener("input", () => { S.pxPerSec = +zoom.value; renderTimeline(); });

    const head = el("div", { class: "cme-head" },
      el("h2", {}, "Editor de Macros · Clicks"),
      el("button", { class: "cme-x", onclick: () => close() }, "✕"));

    const row1 = el("div", { class: "cme-row" },
      el("label", {}, "Nombre", nameIn),
      el("label", {}, "Nivel", lvSel),
      el("label", {}, "Macros guardados", openSel),
      el("button", { class: "cme-btn r", onclick: () => go("record") }, "● Grabar jugando"),
      el("button", { class: "cme-btn g", title: "Solo reproduce el macro", onclick: () => go("play") }, "▶ Probar"),
      el("button", { class: "cme-btn o", title: "Reproduce el macro y tú puedes añadir clicks mientras juega", onclick: () => go("playedit") }, "▶✎ Probar/Editar"));

    const row2 = el("div", { class: "cme-row" },
      el("button", { class: "cme-btn o", onclick: () => addAt(lastUp() + 12) }, "+ Click"),
      el("label", {}, "Paso", stepSel),
      el("button", { class: "cme-btn d", onclick: () => shiftAll(-S.step) }, "◀ Todo"),
      el("button", { class: "cme-btn d", onclick: () => shiftAll(S.step) }, "Todo ▶"),
      el("button", { class: "cme-btn d", onclick: undo }, "↶ Deshacer"),
      el("button", { class: "cme-btn d", onclick: () => { if (s.clicks.length && confirm("¿Borrar todos los clicks?")) { snap(); s.clicks = []; S.sel = -1; changed(); } } }, "Borrar todo"),
      el("label", {}, "Zoom", zoom));

    const tl = el("div", { class: "cme-tl" }, el("div", { class: "cme-tl-in" }));
    const tblWrap = el("div", { class: "cme-tbl-wrap" });

    const hint = el("div", { class: "cme-hint" },
      "Click en la línea de tiempo = añadir click · arrastra un bloque para moverlo · arrastra sus bordes para cambiar la duración · 1 s = 240 frames.");

    const foot = el("div", { class: "cme-foot" },
      el("span", { class: "cme-hint", id: "cme-count", style: "flex:1;align-self:center" }, ""),
      el("button", { class: "cme-btn", onclick: exportFile }, "Exportar .wbgdr2"),
      el("button", { class: "cme-btn g", onclick: () => { persist(); close(); toast("Macro guardado"); } }, "Guardar y cerrar"));

    S.root.append(el("div", { class: "cme-panel" }, head, el("div", { class: "cme-body" }, row1, row2, tl, hint, tblWrap), foot));
    renderTimeline();
    renderRows();
    const tl2 = S.root.querySelector(".cme-tl");
    if (tl2) tl2.scrollLeft = scrollX;
  }

  const lastUp = () => { const c = sess().clicks; return c.length ? c[c.length - 1].up : 0; };

  function renderTimeline() {
    if (!S.root) return;
    const tl = S.root.querySelector(".cme-tl");
    const inner = S.root.querySelector(".cme-tl-in");
    if (!inner) return;
    const cl = sess().clicks;
    const pps = S.pxPerSec;
    const totalSec = Math.max(10, Math.ceil(lastUp() / FPS) + 4);
    inner.style.width = totalSec * pps + "px";
    inner.innerHTML = "";
    const every = pps >= 120 ? 1 : pps >= 60 ? 2 : 5;
    for (let sec = 0; sec <= totalSec; sec += every) {
      inner.append(el("div", { class: "cme-tick", style: `left:${sec * pps}px` }, el("span", {}, sec + "s")));
    }
    cl.forEach((c, i) => {
      const b = el("div", {
        class: "cme-blk" + (i === S.sel ? " sel" : ""),
        style: `left:${(c.down / FPS) * pps}px;width:${Math.max(6, ((c.up - c.down) / FPS) * pps)}px`,
        title: `#${i + 1}  ↓${c.down}  ↑${c.up}  (${c.up - c.down} frames)`
      }, el("b", {}, String(i + 1)), el("div", { class: "cme-h l", "data-h": "l" }), el("div", { class: "cme-h r", "data-h": "r" }));
      b.addEventListener("pointerdown", (e) => startDrag(e, i, e.target.dataset.h || "move"));
      inner.append(b);
    });
    inner.addEventListener("pointerdown", (e) => {
      if (e.target !== inner && !e.target.classList.contains("cme-tick")) return;
      const r = inner.getBoundingClientRect();
      addAt(((e.clientX - r.left) / pps) * FPS);
    });
    const cnt = S.root.querySelector("#cme-count");
    if (cnt) cnt.textContent = `${cl.length} clicks · duración ${fmt(lastUp())}`;
    if (tl && S.sel >= 0 && cl[S.sel]) { /* mantener scroll */ }
  }

  function startDrag(e, i, mode) {
    e.preventDefault();
    e.stopPropagation();
    snap();
    S.sel = i;
    const c = sess().clicks[i];
    const x0 = e.clientX, d0 = c.down, u0 = c.up, pps = S.pxPerSec;
    const mv = (ev) => {
      const df = Math.round(((ev.clientX - x0) / pps) * FPS);
      if (mode === "move") moveBlock(i, d0 + df);
      else if (mode === "l") setDown(i, d0 + df);
      else setUp(i, u0 + df);
      renderTimeline();
      renderRows();
    };
    const up = () => {
      window.removeEventListener("pointermove", mv);
      window.removeEventListener("pointerup", up);
      changed();
    };
    window.addEventListener("pointermove", mv);
    window.addEventListener("pointerup", up);
  }

  function numCell(i, get, set) {
    const inp = el("input", { type: "number", value: String(get()), min: "0" });
    inp.addEventListener("change", () => { snap(); set(+inp.value); S.sel = i; changed(); });
    const mk = (txt, d) => el("button", {
      class: "cme-btn d s",
      onclick: () => { snap(); set(get() + d * S.step); S.sel = i; changed(); }
    }, txt);
    return el("td", {}, mk("−", -1), " ", inp, " ", mk("+", 1));
  }

  function renderRows() {
    if (!S.root) return;
    const wrap = S.root.querySelector(".cme-tbl-wrap");
    if (!wrap) return;
    const cl = sess().clicks;
    wrap.innerHTML = "";
    if (!cl.length) {
      wrap.append(el("div", { class: "cme-hint", style: "padding:14px;text-align:center" },
        "Aún no hay clicks. Pulsa «● Grabar jugando», o haz click en la línea de tiempo, o usa «+ Click»."));
      return;
    }
    const tbody = el("tbody", {});
    cl.forEach((c, i) => {
      const lenInp = el("input", { type: "number", min: "1", value: String(c.up - c.down) });
      lenInp.addEventListener("change", () => { snap(); setUp(i, c.down + (+lenInp.value || 1)); S.sel = i; changed(); });
      tbody.append(el("tr", { class: i === S.sel ? "sel" : "", onclick: () => { if (S.sel !== i) { S.sel = i; renderTimeline(); renderRows(); } } },
        el("td", {}, String(i + 1)),
        numCell(i, () => cl[i].down, (v) => setDown(i, v)),
        numCell(i, () => cl[i].up, (v) => setUp(i, v)),
        el("td", {}, lenInp),
        el("td", {}, fmt(c.down)),
        el("td", {},
          el("button", { class: "cme-btn d s", title: "Mover el click", onclick: () => { snap(); moveBlock(i, c.down - S.step); S.sel = i; changed(); } }, "◀"),
          " ",
          el("button", { class: "cme-btn d s", title: "Mover el click", onclick: () => { snap(); moveBlock(i, c.down + S.step); S.sel = i; changed(); } }, "▶"),
          " ",
          el("button", { class: "cme-btn r s", title: "Borrar", onclick: () => removeAt(i) }, "🗑"))));
    });
    wrap.append(el("table", { class: "cme-tbl" },
      el("thead", {}, el("tr", {}, ...["#", "Frame ↓ (pulsar)", "Frame ↑ (soltar)", "Duración (frames)", "Tiempo", "Acciones"].map((t) => el("th", {}, t)))),
      tbody));
  }

  /* ---------------- acciones ---------------- */
  function exportFile() {
    const s = sess();
    const obj = {
      meta: { author: "Web Dashers", version: 2, type: "clicks", name: s.name, level: s.levelId, levelName: s.levelName },
      frames: [],
      clicks: s.clicks.map(clone)
    };
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = (s.name || "macro").replace(/[^\w\- ]+/g, "_") + ".wbgdr2";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function go(action) {
    const s = sess();
    if (!s.levelId) return toast("Primero elige un nivel");
    const official = levels().find((l) => l[2] === s.levelId) || null;
    let lv = official;
    let snap = null;
    if (!official) {
      snap = (window._clickMacroSnaps && window._clickMacroSnaps[s.levelId]) ||
        (window.currentlevel && window.currentlevel[2] === s.levelId ? captureCurrent() : null);
      if (!snap) return toast("Abre primero ese nivel online y elígelo con «★ Nivel escogido»");
      lv = snap.currentlevel;
    }
    if (action === "play" && !s.clicks.length) return toast("No hay clicks para probar (usa Probar/Editar o Grabar)");
    if (action === "record" && s.clicks.length && !confirm("Grabar de nuevo reemplaza los clicks actuales. ¿Continuar?")) return;
    persist();
    close();
    S.scene._clickMacroLoadLevel(lv, action, snap);
  }

  /* ---------------- badge durante grabación / prueba ---------------- */
  function hideBadge() { if (S.badge) S.badge.style.display = "none"; }
  function ensureBadge() {
    if (S.badge && document.body.contains(S.badge)) return S.badge;
    injectCss();
    S.badge = el("div", { id: "cme-badge" }, el("span", {}, ""), el("button", { class: "cme-btn s", onclick: () => finish(S.scene) }, ""));
    document.body.appendChild(S.badge);
    return S.badge;
  }

  function tick(scene) {
    S.scene = scene;
    const bot = scene && scene._macroBot;
    const active = bot && bot.clickMode && (bot.recording || bot.playing) && !scene._menuActive;
    if (!active) return hideBadge();
    const b = ensureBadge();
    const txt = bot.recording
      ? `● REC · ${bot.clicks.length} clicks · frame ${scene._physicsFrame | 0}`
      : bot.interactive
        ? `▶✎ Probar/Editar · +${bot._userClicks.length} clicks tuyos · frame ${scene._physicsFrame | 0}`
        : `▶ Macro "${bot.meta?.name || ""}" · frame ${scene._physicsFrame | 0}`;
    if (txt !== S.badgeText) {
      S.badgeText = txt;
      b.firstChild.textContent = txt;
      b.lastChild.textContent = bot.recording ? "Terminar y editar" : bot.interactive ? "Terminar y guardar" : "Volver al editor";
      b.classList.toggle("rec", !!bot.recording);
    }
    b.style.display = "flex";
    if ((bot.recording || bot.interactive) && scene._levelWon && !S.finishing) {
      S.finishing = true;
      setTimeout(() => finish(scene), 1500);
    }
  }

  function finish(scene) {
    scene = scene || S.scene;
    S.finishing = false;
    const bot = scene && scene._macroBot;
    if (!bot) return;
    if (bot.recording) {
      bot.stopRecording();
      const s = sess();
      if (s) {
        s.clicks = bot.clicks.filter((c) => c.up != null).map(clone);
        lsSave(s);
      }
    } else if (bot.playing) {
      if (bot.interactive) {
        const s = sess();
        if (s) {
          s.clicks = bot.finishInteractive();
          lsSave(s);
        }
      }
      bot.stopPlayback();
    }
    hideBadge();
    window._pendingMacroAction = "edit";
    scene.game.registry.remove("autoStartGame");
    window.isEditor = false;
    try { scene._audio.stopMusic(); } catch (_) {}
    try { scene._resumeGame(); } catch (_) {}
    scene.scene.restart();
  }

  /* ---------------- hooks de la escena ---------------- */
  function onSceneCreate(scene) {
    S.scene = scene;
    S.finishing = false;
    S.badgeText = "";
    hideBadge();
    const s = sess();
    if (s) syncToBot(scene);
    const pend = window._pendingMacroAction;
    window._pendingMacroAction = null;
    const bot = scene._macroBot;
    if (!bot || !s) return;
    if (pend === "record") {
      bot.startClickRecording({ name: s.name, level: s.levelId, levelName: s.levelName, type: "clicks" });
    } else if (pend === "play" || pend === "playedit") {
      bot.setClickData(s);
      bot.startPlayback(bot.exportObject(), pend === "playedit");
    } else if (pend === "edit") {
      setTimeout(() => open(scene), 60);
    }
  }

  window.ClickMacroEditor = { framesToClicks, nextName, open, close, tick, onSceneCreate, adoptFromBot, finish };
})();
