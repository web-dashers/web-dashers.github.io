function checkForAutoLoad() {
  const assetsLoaded = localStorage.getItem('webdash_assets_loaded') === 'true';
  const lastLoadTime = parseInt(localStorage.getItem('webdash_last_load_time') || '0');
  const now = Date.now();
  const hoursSinceLoad = (now - lastLoadTime) / (1000 * 60 * 60);
  if (assetsLoaded && hoursSinceLoad < 24 && window.gameCache.isCacheValid()) {
    const stats = window.gameCache.getCacheStats();
    if (stats.validEntries > 50) {
      console.log('auto loading from cache');
      return true;
    }
  }
  return false;
}
if (window.gameCache) {
  window.gameCache.init();
  const canAutoLoad = checkForAutoLoad();
  if (canAutoLoad) {
    const autoLoadIndicator = document.createElement('div');
    autoLoadIndicator.style.cssText = `
      position: fixed;
      top: 10px;
      right: 10px;
      background: #00ff00;
      color: #000;
      padding: 5px 10px;
      border-radius: 5px;
      font-family: Arial;
      font-size: 12px;
      z-index: 9999;
    `;
    autoLoadIndicator.textContent = 'turbo loading';
    document.body.appendChild(autoLoadIndicator);
    setTimeout(() => {
      if (autoLoadIndicator.parentNode) {
        autoLoadIndicator.parentNode.removeChild(autoLoadIndicator);
      }
    }, 3000);
  }
}
window.fpsUnlocked = localStorage.getItem("gd_fpsUnlocked") === "true";
window.fpsLimit = (() => {
  const raw = parseInt(localStorage.getItem("gd_fpsLimit"), 10);
  return Number.isFinite(raw) && raw > 0 ? raw : 240;
})();
window.megaHackKey = window.megaHackSettings ? window.megaHackSettings.hackKey : "L";
window.autoLowDetail = localStorage.getItem("gd_autoLDM") === "true";
// Mega Hack: the configured key OPENS THE HACK MENU (it never blindly toggles features)
window._megaHackActive = false; // kept for backwards compatibility
window.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  const code = window.getMegaHackKeyCode ? window.getMegaHackKeyCode() : "KeyL";
  const pressed = e.code || e.key;
  const matches = pressed === code ||
    (e.key && String(e.key).toUpperCase() === String(code).replace(/^Key/, "").toUpperCase()) ||
    (code === "Comma" && e.key === ",");
  if (!matches) return;
  const el = document.activeElement;
  if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
  const scenes = window.game && window.game.scene && window.game.scene.keys;
  if (!scenes) return;
  const scene = Object.values(scenes).find((s) => s && typeof s._toggleMegaHackMenu === "function");
  if (!scene || scene._megaHackKeyCapturing) return;
  e.preventDefault();
  scene._toggleMegaHackMenu();
});
window.noParticles = localStorage.getItem("gd_noParticles") === "true";
window.noShake = localStorage.getItem("gd_noShake") === "true";
window.noOrbFx = localStorage.getItem("gd_noOrbFx") === "true";
window.__ldmSaved = (() => {
  try { return JSON.parse(localStorage.getItem("gd_settings") || "{}").enableLDM === true; } catch (e) { return false; }
})();
l(Math.round(screenHeight * 16 / 9));
const phaserConfig = {
  type: Phaser.AUTO,
  width: screenWidth,
  height: screenHeight,
  resolution: 1,
  fps: window.fpsUnlocked
    ? { smoothStep: true, forceSetTimeOut: true, target: window.fpsLimit > 10000 ? 240 : window.fpsLimit, limit: 0 }
    : { smoothStep: true },
  backgroundColor: "#000000",
  parent: document.body,
  input: {
    windowEvents: false
  },
  render: {
    powerPreference: "high-performance",
    antialias: !window.__ldmSaved
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },
  scene: [BootScene, GameScene]
};
(() => {
  const frameProto = Phaser.Textures.Frame.prototype;
  const insetFrameUVs = frame => {
    const src = frame.source;
    if (!src || !src.width || !src.height || frame.name === "__BASE") return;
    if (frame.width >= src.width && frame.height >= src.height) return;
    const du = 0.5 / src.width;
    const dv = 0.5 / src.height;
    const cu = (frame.u0 + frame.u1) / 2;
    const cv = (frame.v0 + frame.v1) / 2;
    frame.u0 += frame.u0 < cu ? du : -du;
    frame.u1 += frame.u1 < cu ? du : -du;
    frame.v0 += frame.v0 < cv ? dv : -dv;
    frame.v1 += frame.v1 < cv ? dv : -dv;
  };
  for (const method of ["updateUVs", "updateUVsInverted"]) {
    const original = frameProto[method];
    if (typeof original !== "function") continue;
    frameProto[method] = function (...args) {
      const result = original.apply(this, args);
      insetFrameUVs(this);
      return result;
    };
  }
})();
/* Low Detail Mode: ninguna particula se emite mientras este activo */
(() => {
  const PE = Phaser.GameObjects.Particles && Phaser.GameObjects.Particles.ParticleEmitter;
  if (!PE) return;
  const proto = PE.prototype;
  for (const name of ["start", "explode", "emitParticle", "emitParticleAt", "flow"]) {
    const original = proto[name];
    if (typeof original !== "function") continue;
    proto[name] = function (...args) {
      if ((window.enableLDM || window.noParticles)) {
        if (name === "start" || name === "flow") { try { this.stop(); } catch (e) {} }
        return this;
      }
      return original.apply(this, args);
    };
  }
  /* en LDM los emisores no se actualizan ni dibujan nada, aunque el culling los reactive */
  const originalPreUpdate = proto.preUpdate;
  if (typeof originalPreUpdate === "function") {
    proto.preUpdate = function (...args) {
      if ((window.enableLDM || window.noParticles)) {
        if (this.emitting) this.emitting = false;
        try { if (this.getAliveParticleCount() > 0) this.killAll(); } catch (e) {}
        return;
      }
      return originalPreUpdate.apply(this, args);
    };
  }
  const factory = Phaser.GameObjects.GameObjectFactory.prototype;
  const originalParticles = factory.particles;
  if (typeof originalParticles === "function") {
    factory.particles = function (...args) {
      const em = originalParticles.apply(this, args);
      if ((window.enableLDM || window.noParticles) && em) {
        try { em.emitting = false; em.stop(); } catch (e) {}
      }
      return em;
    };
  }
})();
window.game = new Phaser.Game(phaserConfig);

window.applyFpsSettings = function () {
  const loop = window.game && window.game.loop;
  if (!loop) return;

  const unlocked = window.fpsUnlocked === true;
  let cap = Math.round(Number(window.fpsLimit));
  if (!Number.isFinite(cap) || cap < 1) cap = 240;

  const targetFps = unlocked ? (cap > 10000 ? 240 : cap) : 60;
  const forceSetTimeOut = unlocked;
  const strategyChanged = loop.forceSetTimeOut !== forceSetTimeOut;

  loop.fpsLimit = 0;
  loop.hasFpsLimit = false;
  loop._limitRate = 0;
  loop.targetFps = targetFps;
  loop._target = 1000 / targetFps;
  loop.forceSetTimeOut = forceSetTimeOut;

  if (!loop.started) return;

  if (!strategyChanged) {
    if (loop.raf) loop.raf.delay = loop._target;
    return;
  }

  const callback = loop.callback;
  setTimeout(() => {
    loop.stop();
    if (callback) loop.start(callback);
  }, 0);
};

window.resetGameData = function (reload = true) {
  try { localStorage.clear(); } catch (e) {}
  try { sessionStorage.clear(); } catch (e) {}
  try {
    if (window.SongDB && window.SongDB.db) {
      window.SongDB.db.close();
      window.SongDB.db = null;
    }
    if (window.indexedDB) indexedDB.deleteDatabase("GDSongDB");
  } catch (e) {}
  if (reload) location.reload();
};

window.clearGameCache = () => {
  if (window.gameCache) {
    window.gameCache.clearCache();
    localStorage.removeItem('webdash_assets_loaded');
    localStorage.removeItem('webdash_last_load_time');
    console.log('Game cache cleared');
    location.reload();
  }
};

window.getCacheInfo = () => {
  if (window.gameCache) {
    return window.gameCache.getCacheStats();
  }
  return null;
};