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
    return { x: Number(o.x), y: Number(o.y), w: hw * shrink, h: hh * shrink, type: o.type,
      orbId: Number(o.orbId), orbRotation: Number(o.orbRotation ?? o.rotationDegrees) || 0, flipY: !!o.flipY, circleRadius: o.hitbox_radius != null ? Number(o.hitbox_radius) : null };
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

  // Simulate short input sequences using the same world coordinates as the player.
  // The live game still handles all collisions, jumps and orb effects.
  function touches(o, x, y, radius) {
    if (Number.isFinite(o.circleRadius)) {
      return Math.hypot(x - o.x, y - o.y) <= radius + o.circleRadius;
    }
    return Math.abs(x - o.x) < radius + o.w && Math.abs(y - o.y) < radius + o.h;
  }
  function orbMotion(orb, node, state, context) {
    const id = orb.orbId;
    const f = node.flip, mini = state.isMini ? 0.8 : 1;
    let flip = f, v = node.v;
    if (id === 1704 || id === 1751) {
      const a = (orb.orbRotation || 0) * Math.PI / 180;
      const angle = clamp(Math.atan2(Math.sin(a), Math.abs(Math.cos(a))), -70 * Math.PI / 180, 70 * Math.PI / 180);
      const dashV = -Math.tan(angle) * context.speed;
      return { flip: id === 1751 ? -f : f, v: dashV, dashV, grounded: false, jumping: false, robotTime: 0 };
    }
    if (id === 3004) {
      const goingUp = Math.cos((orb.orbRotation || 0) * Math.PI / 180) * (orb.flipY ? -1 : 1) >= 0;
      const surfaces = [];
      if (goingUp && Number.isFinite(context.ceiling)) surfaces.push(context.ceiling);
      if (!goingUp && Number.isFinite(context.floor)) surfaces.push(context.floor);
      for (const wall of context.walls) {
        if (Math.abs(context.x - wall.x) < wall.w + context.radius) {
          const surface = wall.y + (goingUp ? -wall.h : wall.h);
          if (goingUp ? surface >= node.y : surface <= node.y) surfaces.push(surface);
        }
      }
      if (!surfaces.length) return null;
      const surface = goingUp ? Math.min(...surfaces) : Math.max(...surfaces);
      return { y: surface + (goingUp ? -context.radius : context.radius), flip: goingUp ? -1 : 1,
        v: 0, grounded: true, jumping: false, robotTime: 0 };
    }
    if (state.isWave && id !== 84 && id !== 1022 && id !== 1594) return null;
    if (state.isWave && (id === 84 || id === 1022)) { flip = -f; }
    else if (id === 1594) { flip = -f; }
    else if (id === 84) { v = f * 22.36 * 0.8 * mini; flip = -f; }
    else if (id === 1022) { flip = -f; v = flip * 22.36 * mini; }
    else if (id === 1330) v = -f * 30;
    else if (id === 141) v = f * 22.36 * 0.72 * mini;
    else if (id === 1333) v = f * 22.36 * 1.38 * mini;
    else if (id === 36) v = f * 22.36 * mini;
    else return null; // Special orbs require their own game-specific behavior.
    return { flip, v, grounded: false, jumping: true, robotTime: 0 };
  }
  function planControls(state, x, speed, objects, floor = 0, ceiling = null) {
    const wave = !!state.isWave, ufo = !!state.isUfo;
    const swing = !!state.isSwing, ship = !!state.isFlying && !ufo && !swing;
    const ball = !!state.isBall, spider = !!state.isSpider;
    const robot = !!state.isRobot, flight = wave || ship || ufo || swing;
    const radius = wave ? (state.isMini ? 6 : 9) : (state.isMini ? 18 : 30);
    const dx = 12, dt = dx / Math.max(1, speed), sub = dt / 2;
    const nearby = objects.filter(o => o.x + o.w >= x - radius - 10 && o.x - o.w <= x + 260 + radius);
    const orbs = nearby.filter(o => o.type === "jump_ring");
    const walls = nearby.filter(o => ["solid", "slope", "sblock", "hblock"].includes(o.type));
    const hazards = nearby.filter(o => o.type === "hazard");
    const initialHeld = !!state.upKeyDown;
    let beam = [{ y: state.y, v: Number(state.yVelocity) || 0, flip: state.gravityFlipped ? -1 : 1,
      grounded: !!(state.canJump || state.onGround || state.onCeiling), jumping: !!state.isJumping,
      robotTime: Number(state.robotAccel || 0) * 10, dashV: state.isDashing ? Number(state.dashYVelocity) : null, held: initialHeld, armed: !!state.queuedHold,
      used: [], first: initialHeld, cost: 0 }];
    for (let depth = 0; depth < 16; depth++) {
      const left = x + dx * depth, right = left + dx;
      const inSlice = (o, pad) => o.x + o.w + pad >= left && o.x - o.w - pad <= right;
      const localWalls = walls.filter(o => inSlice(o, radius));
      const localHazards = hazards.filter(o => inSlice(o, radius + 80));
      const localOrbs = orbs.map((o, index) => ({ o, index })).filter(({ o }) => inSlice(o, radius));
      const next = [];
      for (const prior of beam) for (const hold of [false, true]) {
        let n = { ...prior }, pressed = hold && !prior.held;
        n.held = hold;
        n.armed = hold && (pressed || prior.armed);
        n.first = depth ? prior.first : hold;
        n.cost += hold !== prior.held ? 0.18 : 0;
        if (!flight && n.grounded && (pressed || (hold && !ball && !spider && !robot))) {
          if (ball) { n.flip *= -1; n.v = -n.flip * 22.36 * 0.6; }
          else if (!spider) { n.v = n.flip * 22.36 * (state.isMini ? 0.8 : 1) * (robot ? 0.5 : 1); }
          else { n.flip *= -1; n.v = 0; }
          n.grounded = false; n.jumping = true; n.robotTime = 0; n.armed = false;
        }
        if (swing && pressed) { n.flip *= -1; }
        if (ufo && pressed) n.v = n.flip * (state.isMini ? 13.6 : 14);
        for (let part = 1; part <= 2; part++) {
          const px = x + dx * depth + dx * part / 2, oldY = n.y;
          if (!hold) n.dashV = null;
          if (Number.isFinite(n.dashV)) n.v = n.dashV;
          else if (wave) n.v = (hold ? 1 : -1) * n.flip * speed * (state.isMini ? 2 : 1);
          else if (ship) {
            n.v += (hold ? 0.20 : -0.38) * sub * n.flip;
            n.v = clamp(n.v, -16, 16);
          } else if (swing || ufo) n.v -= 0.77 * sub * n.flip;
          else {
            const gravity = ball || spider ? 1.15 : 1.92;
            if (robot && n.jumping && hold && n.robotTime < 15) n.robotTime += sub;
            else n.v -= gravity * sub * n.flip;
            n.v = clamp(n.v, -30, 30);
          }
          n.y += n.v * sub;
          const land = (surface, dir) => {
            if (dir === 1 && oldY - radius >= surface - 0.1 && n.y - radius <= surface && n.v <= 0) {
              n.y = surface + radius; n.v = 0; n.grounded = n.flip === 1; n.jumping = false;
            } else if (dir === -1 && oldY + radius <= surface + 0.1 && n.y + radius >= surface && n.v >= 0) {
              n.y = surface - radius; n.v = 0; n.grounded = n.flip === -1; n.jumping = false;
            }
          };
          n.grounded = false;
          if (Number.isFinite(floor)) {
            if (oldY - radius <= floor + 0.1 && n.y <= floor + radius) {
              n.y = floor + radius; n.v = Math.max(0, n.v); n.grounded = n.flip === 1;
            } else land(floor, 1);
          }
          if (Number.isFinite(ceiling)) {
            if (oldY + radius >= ceiling - 0.1 && n.y >= ceiling - radius) {
              n.y = ceiling - radius; n.v = Math.min(0, n.v); n.grounded = n.flip === -1;
            } else land(ceiling, -1);
          }
          for (const o of localWalls) {
            if (Math.abs(px - o.x) >= o.w + radius) continue;
            const top = o.y + o.h, bottom = o.y - o.h;
            if (oldY - radius >= top - 0.1 && n.y - radius <= top) land(top, 1);
            else if (oldY + radius <= bottom + 0.1 && n.y + radius >= bottom) land(bottom, -1);
            else if (touches(o, px, n.y, radius - 1)) n.cost += 4000;
          }
          let gap = Infinity;
          for (const o of localHazards) {
            const gx = Math.max(0, Math.abs(px - o.x) - o.w);
            const gy = Math.max(0, Math.abs(n.y - o.y) - o.h);
            gap = Math.min(gap, Math.hypot(gx, gy) - radius);
          }
          if (gap < 0) n.cost += 5000 + 100 * -gap;
          else if (Number.isFinite(gap)) n.cost += 1.5 / (gap + 8);
          const canActivate = hold && (n.armed || (pressed && part === 1));
          if (canActivate) {
            for (const { o, index: j } of localOrbs) {
              if (n.used.includes(j) || !touches(o, px, n.y, radius)) continue;
              const effect = orbMotion(o, n, state, { x: px, radius, speed, floor, ceiling, walls });
              if (!effect) continue;
              Object.assign(n, effect);
              n.used = [...n.used, j]; n.armed = false; n.cost += 0.35;
              break;
            }
          }
          pressed = false;
        }
        // A held button can queue an orb for ground modes, while flight modes
        // need a new press. Preserve that distinction in the search.
        if (flight) n.armed = false;
        n.cost += Math.abs(n.y - state.y) * 0.0004;
        next.push(n);
      }
      next.sort((a, b) => a.cost - b.cost);
      const seen = new Set();
      beam = [];
      for (const n of next) {
        const key = [Math.round(n.y / 4), Math.round(n.v / 2), n.flip, n.grounded,
          n.held, n.armed, n.dashV ?? "", n.used.join(".")].join(",");
        if (seen.has(key)) continue;
        seen.add(key); beam.push(n);
        if (beam.length >= 12) break;
      }
    }
    return beam[0]?.first ?? initialHeld;
  }

  let enabled = false, activeScene = null, held = false, planX = -Infinity, planned = false;
  function setEnabled(value, scene = activeScene) {
    if (value && (scene?._macroBot?.playing || scene?._macroBot?.recording)) return false;
    enabled = !!value;
    planX = -Infinity;
    if (enabled && scene) scene._autoPlayAssisted = true;
    if (!enabled && held && activeScene) activeScene._releaseButton(true);
    held = false;
    return true;
  }
  window.AutoPlayAI = {
    get enabled() { return enabled; },
    setEnabled,
    updateUI(scene) {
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
    },
    step(scene) {
      if (!enabled || activeScene !== scene || scene._state.isDead || scene._macroBot?.playing) return;
      scene._autoPlayAssisted = true;
      const state = scene._state, x = scene._playerWorldX;
      if (!Number.isFinite(x) || !Number.isFinite(state.y)) return;
      const speed = Math.max(1, Number(playerSpeed) || 11.54);
      const nearby = scene._level.getNearbySectionObjects(x).slice();
      const nearOrb = nearby.some(o => o.type === "jump_ring" && Math.abs(o.x - x) < 45);
      // Replan at physics resolution near an orb so a new press can land inside its hitbox.
      const interval = nearOrb ? Math.max(2, speed * 0.5) : 16;
      if (x < planX || x - planX >= interval || !Number.isFinite(planX)) {
        const objects = nearby.filter(o =>
          ["solid", "hazard", "slope", "sblock", "hblock", "jump_ring"].includes(o.type)
          && Number.isFinite(Number(o.x)) && Number.isFinite(Number(o.y))
          && (o.type !== "jump_ring" || o.multiActivate || !scene._player?._isObjectActivated?.(o))
        ).map(bounds);
        const floor = scene._level.getFloorY?.(), ceiling = scene._level.getCeilingY?.();
        planned = planControls(state, x, speed, objects, floor, ceiling);
        planX = x;
      }
      if (planned && !scene._state.upKeyDown) { scene._pushButton(true); held = true; }
      else if (!planned && (held || scene._state.upKeyDown)) { scene._releaseButton(true); held = false; }
    },
    reset() { held = false; planX = -Infinity; },
    // Exposed for deterministic controller tests.
    _test: { bounds, clearance, touches, orbMotion, planControls }
  };
})();
