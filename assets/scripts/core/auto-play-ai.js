// Local, opt-in assisted play. Coordinates use the game's world space (Y increases upward).
(function () {
  "use strict";
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

  function bounds(o) {
    const a = (Number(o.rotationDegrees) || 0) * Math.PI / 180;
    const c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
    let w = Math.abs(Number(o.w) || 0) / 2, h = Math.abs(Number(o.h) || 0) / 2;
    if (o.hitbox_radius != null) w = h = Number(o.hitbox_radius) || 0;
    const hw = w * c + h * s, hh = w * s + h * c;
    const shrink = o.type === "hazard" ? 0.68 : 1;
    return { x: Number(o.x), y: Number(o.y), w: hw * shrink, h: hh * shrink, type: o.type };
  }
  function clearance(x, y, radius, obstacles) {
    let gap = Infinity;
    for (const o of obstacles) {
      const dx = Math.max(0, Math.abs(x - o.x) - o.w);
      const dy = Math.max(0, Math.abs(y - o.y) - o.h);
      gap = Math.min(gap, Math.hypot(dx, dy) - radius);
    }
    return gap;
  }

  // Search short hold/release sequences. Keep several distinct trajectories
  // so the controller can navigate alternating corridors.
  function flightDecision(state, x, speed, obstacles, previous) {
    const wave = !!state.isWave, ufo = !!state.isUfo, swing = !!state.isSwing;
    const radius = wave ? (state.isMini ? 6 : 9) : (state.isMini ? 18 : 30);
    const flip = state.gravityFlipped ? -1 : 1;
    const dx = 12, dt = dx / Math.max(1, speed);
    let beam = [{ y: state.y, v: state.yVelocity || 0, flip, held: previous, first: false, cost: 0 }];
    for (let depth = 0; depth < 12; depth++) {
      const next = [];
      for (const n of beam) for (const held of [false, true]) {
        let y = n.y, v = n.v, f = n.flip;
        if (wave) v = (held ? 1 : -1) * f * speed * (state.isMini ? 2 : 1);
        else if (ufo) {
          if (held && !n.held) v = (state.isMini ? 13.6 : 14) * f;
          v -= 0.77 * dt * f;
        } else if (swing) {
          if (held && !n.held) { f = -f; v = 0; }
          v -= 0.76656 * dt * f;
        } else {
          v -= (held ? 0.77 : 0.61) * dt * f * (state.isMini ? 1.17647 : 1);
          v = clamp(v, -16, 16);
        }
        y += v * dt;
        const gap = Math.min(clearance(x + dx * (depth + 0.5), (y + n.y) / 2, radius, obstacles),
          clearance(x + dx * (depth + 1), y, radius, obstacles));
        const cost = n.cost + (gap < 0 ? 10000 + 100 * -gap : 40 / (gap + 8))
          + (held !== n.held ? 0.35 : 0) + Math.abs(y - state.y) * 0.002;
        next.push({ y, v, flip: f, held, first: depth ? n.first : held, cost });
      }
      next.sort((a, b) => a.cost - b.cost);
      const seen = new Set();
      beam = [];
      for (const n of next) {
        const key = [Math.round(n.y / 5), Math.round(n.v / 4), n.held, n.flip].join(",");
        if (seen.has(key)) continue;
        seen.add(key);
        beam.push(n);
        if (beam.length >= 24) break;
      }
    }
    return beam[0]?.first ?? previous;
  }

  function groundDecision(state, x, speed, objects) {
    const f = state.gravityFlipped ? -1 : 1;
    const radius = state.isMini ? 18 : 30;
    const feet = state.y - f * radius;
    const reach = Math.max(18, speed * 3);
    for (const o of objects) {
      if (o.type === "ring" && state.touchingRing) return true;
      const ahead = o.x - o.w - (x + radius);
      if (ahead < -radius || ahead > reach) continue;
      const nearBody = Math.abs(o.y - state.y) < o.h + radius + 3;
      if (o.type === "hazard" && nearBody) return true;
      if ((o.type === "solid" || o.type === "slope" || o.type === "sblock")
          && nearBody && (o.y + f * o.h - feet) * f > radius * 0.7) return true;
    }
    return false;
  }

  let enabled = false, button = null, activeScene = null, held = false, planX = -Infinity, planned = false;
  function setEnabled(value) {
    enabled = !!value;
    planX = -Infinity;
    if (enabled && activeScene) activeScene._autoPlayAssisted = true;
    if (!enabled && held && activeScene) activeScene._releaseButton(true);
    held = false;
    if (button) {
      button.textContent = enabled ? "Auto-play AI: ON (F8)" : "Auto-play AI: OFF (F8)";
      button.setAttribute("aria-pressed", String(enabled));
    }
  }
  function mount() {
    if (button || !document.body) return;
    button = document.createElement("button");
    button.type = "button";
    button.textContent = "Auto-play AI: OFF (F8)";
    button.setAttribute("aria-pressed", "false");
    Object.assign(button.style, { position: "fixed", top: "8px", right: "8px", zIndex: "1000",
      padding: "6px 10px", borderRadius: "6px", background: "#182238", color: "white",
      border: "1px solid #8ca8dc", font: "12px sans-serif", display: "none" });
    for (const event of ["pointerdown", "pointerup", "mousedown", "mouseup"]) {
      button.addEventListener(event, e => e.stopPropagation());
    }
    button.addEventListener("click", e => { e.stopPropagation(); setEnabled(!enabled); });
    document.body.appendChild(button);
  }
  window.addEventListener("keydown", e => {
    if (e.code === "F8" && !e.repeat && activeScene) {
      e.preventDefault();
      e.stopImmediatePropagation();
      setEnabled(!enabled);
    }
  }, true);
  window.AutoPlayAI = {
    updateUI(scene) {
      mount();
      const active = !scene._menuActive && !scene._paused && !scene._slideIn
        && !scene._levelWon && !window.isEditor && !!scene._state;
      if (active) {
        if (activeScene !== scene) { held = false; planX = -Infinity; }
        activeScene = scene;
      } else {
        if (held && activeScene === scene) scene._releaseButton(true);
        held = false;
        planX = -Infinity;
        activeScene = null;
      }
      if (button) button.style.display = active ? "block" : "none";
    },
    step(scene) {
      if (!enabled || activeScene !== scene || scene._state.isDead || scene._macroBot?.playing) return;
      scene._autoPlayAssisted = true;
      const state = scene._state, x = scene._playerWorldX;
      if (!Number.isFinite(x) || !Number.isFinite(state.y)) return;
      const speed = Math.max(1, Number(playerSpeed) || 11.54);
      const flight = state.isWave || state.isFlying || state.isUfo || state.isSwing;
      if (x < planX || x - planX >= 8 || !Number.isFinite(planX)) {
        const nearby = scene._level.getNearbySectionObjects(x).slice();
        const objects = nearby.filter(o => ["solid", "hazard", "slope", "sblock", "hblock", "ring"].includes(o.type)
          && Number.isFinite(Number(o.x)) && Number.isFinite(Number(o.y))).map(bounds);
        if (flight) {
          const floor = scene._level.getFloorY?.(), ceiling = scene._level.getCeilingY?.();
          if (Number.isFinite(floor)) objects.push({ x: x + 80, y: floor - 1000, w: 1000, h: 1000, type: "solid" });
          if (Number.isFinite(ceiling)) objects.push({ x: x + 80, y: ceiling + 1000, w: 1000, h: 1000, type: "solid" });
        }
        planned = flight
          ? flightDecision(state, x, speed, objects.filter(o => o.type !== "ring"), held)
          : groundDecision(state, x, speed, objects);
        planX = x;
      }
      if (planned && !scene._state.upKeyDown) { scene._pushButton(true); held = true; }
      else if (!planned && (held || scene._state.upKeyDown)) { scene._releaseButton(true); held = false; }
    },
    reset() { held = false; planX = -Infinity; },
    // Exposed for deterministic controller tests.
    _test: { bounds, clearance, flightDecision, groundDecision }
  };
})();
