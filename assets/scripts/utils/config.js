 // editable config stuff 

if (window.mainColor == null) {
  window.mainColor = parseInt(localStorage.getItem("iconMainColor") || "04FF00", 16);
}
if (window.secondaryColor == null) {
  window.secondaryColor = parseInt(localStorage.getItem("iconSecondaryColor") || "00FBFF", 16);
}
window.iconGlowColor = parseInt(localStorage.getItem("iconGlowColor") || "7DFF00", 16);
window.iconGlowEnabled = localStorage.getItem("iconGlowEnabled") === "true";
window.currentPlayer = localStorage.getItem("iconCurrentPlayer") || "player_01";
window.currentShip   = localStorage.getItem("iconCurrentShip")   || "ship_01";
window.currentBall   = localStorage.getItem("iconCurrentBall")   || "player_ball_01";
window.currentWave   = localStorage.getItem("iconCurrentWave")   || "dart_01";
window.currentSpider = localStorage.getItem("iconCurrentSpider") || "spider_01";
window.currentBird   = localStorage.getItem("iconCurrentBird")   || "bird_01";
window.currentSwing = localStorage.getItem("iconCurrentSwing") || "swing_01";
const readIconEffectID = (key, max) => {
  const value = Number(localStorage.getItem(key));
  return Number.isInteger(value) && value >= 1 && value <= max ? value : 1;
};
window.currentTrail = readIconEffectID("iconCurrentTrail", 7);
window.currentShipFire = readIconEffectID("iconCurrentShipFire", 6);
window.currentDeathEffect = readIconEffectID("iconCurrentDeathEffect", 20);
window.iconExplode = localStorage.getItem("iconExplode") !== "false";
window.iconSlowRobotRun = localStorage.getItem("iconSlowRobotRun") === "true";
window.iconFastRobotRun = localStorage.getItem("iconFastRobotRun") === "true";
window.iconFastSpiderRun = localStorage.getItem("iconFastSpiderRun") === "true";
const iconFireFrameCounts = [0, 0, 9, 10, 6, 16, 5];
window.iconEffectTextureNames = (kind, id) => {
  const two = String(id).padStart(2, "0");
  if (kind === "trail") return id >= 1 && id <= 7 ? [`streak_${two}_001.png`] : [];
  if (kind !== "fire") return [];
  return Array.from({ length: iconFireFrameCounts[id] || 0 }, (_, i) =>
    `shipfire${two}_${String(i + 1).padStart(3, "0")}.png`);
};
const iconEffectTextureAttempts = new WeakMap();
window.loadIconEffectTextures = (scene, kind, id) => {
  const manager = scene.textures;
  let attempts = iconEffectTextureAttempts.get(manager);
  if (!attempts) iconEffectTextureAttempts.set(manager, attempts = new Set());
  for (const name of window.iconEffectTextureNames(kind, id)) {
    if (manager.exists(name) || attempts.has(name)) continue;
    attempts.add(name);
    const image = new Image();
    image.onload = () => {
      if (manager.list && !manager.exists(name)) manager.addImage(name, image);
    };
    image.onerror = () => {};
    image.src = `assets/game-sprites/icon-effects/${name}`;
  }
};

// Keep a community proxy available only as a fallback when the official API cannot be reached.
const GD_API_FALLBACK_URL = "https://ishy-gd-proxy.ishanarunraj.workers.dev";
window._gdProxyUrl = GD_API_FALLBACK_URL;

const storedApiProxyMode = localStorage.getItem("gd_api_proxy_mode");
const storedUseDirectInternet = localStorage.getItem("gd_useDirectInternet");
window.gdApiProxyMode = storedApiProxyMode === "webdashers" ||
  (storedApiProxyMode === null && storedUseDirectInternet === "false")
  ? "webdashers"
  : "direct";
window.useDirectInternet = window.gdApiProxyMode !== "webdashers";

window.setGdApiProxyMode = function (mode) {
  window.gdApiProxyMode = mode === "webdashers" ? "webdashers" : "direct";
  window.useDirectInternet = window.gdApiProxyMode !== "webdashers";
  localStorage.setItem("gd_api_proxy_mode", window.gdApiProxyMode);
  localStorage.setItem("gd_useDirectInternet", String(window.useDirectInternet));
  window._gdProxyUrl = GD_API_FALLBACK_URL;
  if (typeof window._resetGdProxy === "function") window._resetGdProxy();
};
window.getGdApiBase = function () {
  if (window.useDirectInternet) return "https://www.boomlings.com/database";
  return (window._gdProxyUrl || "").replace(/\/$/, "");
};
window.getGdApiUrl = function (path) {
  const base = window.getGdApiBase();
  if (!base) return null;
  return `${base}${path.startsWith("/") ? "" : "/"}${path}`;
};
window.fetchGdApi = async function (path, options = {}) {
  const directUrl = window.useDirectInternet ? window.getGdApiUrl(path) : null;
  const proxyBase = (window._gdProxyUrl || "").replace(/\/$/, "");
  const proxyUrl = proxyBase ? `${proxyBase}${path.startsWith("/") ? "" : "/"}${path}` : null;
  const urls = [];
  if (directUrl) urls.push(directUrl);
  if (proxyUrl && proxyUrl !== directUrl) urls.push(proxyUrl);
  let lastError = null;
  for (const url of urls) {
    try {
      const response = await fetch(url, options);
      if (response.ok) return response;
      lastError = new Error(`HTTP ${response.status}`);
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error("No GD API endpoint available");
};
window.getGdAudioUrl = function (songUrl) {
  // Audio files are hosted separately from the Boomlings API.
  // Keep their original CDN URL instead of routing them through the PHP API proxy.
  return songUrl;
};
window.fetchGdAudio = async function (songUrl, options = {}) {
  const directUrl = songUrl; // Audio CDN requests are independent of the selected GD API proxy.
  const proxyBase = (window._gdProxyUrl || "").replace(/\/$/, "");
  const proxyUrl = proxyBase ? `${proxyBase}/audio-proxy?url=${encodeURIComponent(songUrl)}` : null;
  const urls = [];
  if (directUrl) urls.push(directUrl);
  if (proxyUrl && proxyUrl !== directUrl) urls.push(proxyUrl);
  let lastError = null;
  for (const url of urls) {
    try {
      const response = await fetch(url, options);
      if (response.ok) return response;
      lastError = new Error(`HTTP ${response.status}`);
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error("No audio endpoint available");
};
window.fetchSongById = async function (songId, options = {}, songUrl = null) {
  try {
    const response = await fetch(`https://fetchsongid.lasokar.workers.dev/?id=${encodeURIComponent(songId)}`, options);
    if (response.ok) return response;
  } catch (error) {
    if (error.name === "AbortError") throw error;
  }
  if (!songUrl) {
    const info = await window.fetchGdApi("/getGJSongInfo.php", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `songID=${encodeURIComponent(songId)}&secret=Wmfd2893gb7`,
      signal: options.signal
    });
    const parts = (await info.text()).split("~|~");
    for (let i = 0; i + 1 < parts.length; i += 2) {
      if (parts[i] === "10") songUrl = decodeURIComponent(parts[i + 1].trim());
    }
  }
  if (!songUrl && Number(songId) >= 10000000) songUrl = `https://geometrydashfiles.b-cdn.net/music/${songId}.ogg`;
  if (!songUrl) throw new Error("Song info unavailable");
  return window.fetchGdAudio(songUrl, options);
};
window.currentlevel = [
	"stereo_madness", // internal level name
	"Stereo Madness", // proper level name
	"level_1",        // level id in assets/levels
	["RobTop", "Forever Bound"]   // person who made the song
];
window.iconPreloadAll = false;
window.orbClickScale = 2.0;
window.orbClickShrinkTime = 250;
window.orbParticleSize = 3.5;

const urlParams = new URLSearchParams(window.location.search);
if (urlParams.has('id')) {
  window.levelID = urlParams.get('id');
}

function hexToHexadecimal(str) {
  return parseInt(str, 16);
}

function hexadecimalToHex(num) {
  return num.toString(16).padStart(6, '0');
}

let screenWidth = 1138;
const screenHeight = 640;
const a = 60;
const o = 180;
const levelBgOffset = 200;
let centerX = screenWidth / 2 - 150;
function l(newWidth) {
  screenWidth = newWidth;
  centerX = screenWidth / 2 - 150;
}
function getDynamicScreenWidth() {
  const w = window.innerWidth || 1138;
  const h = window.innerHeight || 640;
  return Math.round(Math.min(1494, Math.max(1024, screenHeight * (w / h))));
}
const u = 1 / 240;
const SpeedPortal = {
  HALF: 9.30222544655,
  ONE_TIMES: 11.540004,
  TWO_TIMES: 14.3488938625,
  THREE_TIMES: 17.3333393414,
  FOUR_TIMES: 21.3333407279
}
let playerSpeed = SpeedPortal.ONE_TIMES;
const d = 0.9;
const p = 1.916398;
const f = 600;
const g = a;
const jumpPadType = "jump_pad";
const jumpRingType = "jump_ring";
const T = 460;
function b(y) {
  return T - y;
}
let S = Phaser.BlendModes.ADD;
let E = Phaser.BlendModes.NORMAL;

const fs = 1000;
const gs = 1001;


window.ICON_COUNTS = { icon: 485, ship: 169, ball: 119, wave: 96, ufo: 149, robot: 68, spider: 69, swing: 43 };

const ICON_BASE_RE = /^((?:player_ball|player|ship|dart|bird|spider|robot|swing)_\d{2,3})(?:_.*)?_001\.png$/;
window._iconAtlasFailed  = window._iconAtlasFailed  || new Set();
window._iconAtlasPending = window._iconAtlasPending || new Set();

function iconBaseOf(frameName) {
  const m = ICON_BASE_RE.exec(String(frameName || ""));
  return m ? m[1] : null;
}
function iconAtlasKey(frameName) {
  const b = iconBaseOf(frameName);
  return b ? "icon_" + b : null;
}
function iconAtlasPath(base) {
  return "assets/icons/" + base + "-hd";
}
function getEquippedIconBases() {
  const robot = window.currentRobot || localStorage.getItem("iconCurrentRobot") || "robot_01";
  const list = [window.currentPlayer, window.currentShip, window.currentBall,
                window.currentWave, window.currentBird, window.currentSpider, robot, window.currentSwing];
  const out = ["player_02"];
  for (const v of list) {
    const b = iconBaseOf(String(v || "") + "_001.png");
    if (b && !out.includes(b)) out.push(b);
  }
  return out;
}
function _plistNode(el) {
  switch (el.tagName) {
    case "dict": {
      const o = {};
      const kids = Array.from(el.children);
      for (let i = 0; i + 1 < kids.length; i += 2) o[kids[i].textContent] = _plistNode(kids[i + 1]);
      return o;
    }
    case "array":   return Array.from(el.children).map(_plistNode);
    case "integer": return parseInt(el.textContent, 10);
    case "real":    return parseFloat(el.textContent);
    case "true":    return true;
    case "false":   return false;
    default:        return el.textContent;
  }
}
function _plistNums(s) {
  return (String(s).match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
}
function _plistFrames(plist) {
  const fmt = (plist.metadata && plist.metadata.format) || 3;
  const out = [];
  for (const name of Object.keys(plist.frames || {})) {
    const d = plist.frames[name];
    let x, y, w, h, rotated, ox, oy, srcW, srcH;
    if (fmt >= 3) {
      [x, y] = _plistNums(d.textureRect);
      [w, h] = _plistNums(d.spriteSize);
      rotated = !!d.textureRotated;
      [ox, oy] = _plistNums(d.spriteOffset);
      [srcW, srcH] = _plistNums(d.spriteSourceSize);
    } else {
      [x, y, w, h] = _plistNums(d.frame);
      rotated = !!d.rotated;
      [ox, oy] = _plistNums(d.offset);
      [srcW, srcH] = _plistNums(d.sourceSize);
    }
    out.push({
      name, x, y, w, h, rotated, srcW, srcH,
      sx: Math.round((srcW - w) / 2 + ox),
      sy: Math.round((srcH - h) / 2 - oy),
    });
  }
  return out;
}
function _packIconFrames(frames, minW) {
  const pad = 2;
  const maxW = Math.max(minW || 0, ...frames.map(f => f.w + pad * 2));
  frames.sort((a, b) => b.h - a.h || (a.name < b.name ? -1 : 1));
  let x = pad, y = pad, rowH = 0;
  for (const f of frames) {
    if (x + f.w + pad > maxW) { x = pad; y += rowH + pad; rowH = 0; }
    f.dx = x; f.dy = y;
    x += f.w + pad;
    rowH = Math.max(rowH, f.h);
  }
  return { w: maxW, h: y + rowH + pad };
}
function _buildIconAtlasFromPlist(scene, base) {
  const xml = scene.cache.xml.get("iconplist_" + base);
  const img = scene.textures.get("iconimg_" + base).getSourceImage();
  const plist = _plistNode(xml.documentElement.firstElementChild);
  const frames = _plistFrames(plist);
  if (!frames.length) throw new Error("no frames in plist");
  const size = _packIconFrames(frames, img.width);
  const canvas = document.createElement("canvas");
  canvas.width = size.w; canvas.height = size.h;
  const ctx = canvas.getContext("2d");
  for (const f of frames) {
    if (f.rotated) {
      ctx.save();
      ctx.translate(f.dx, f.dy + f.h);
      ctx.rotate(-Math.PI / 2);
      ctx.drawImage(img, f.x, f.y, f.h, f.w, 0, 0, f.h, f.w);
      ctx.restore();
    } else {
      ctx.drawImage(img, f.x, f.y, f.w, f.h, f.dx, f.dy, f.w, f.h);
    }
  }
  const tex = scene.textures.addCanvas("icon_" + base, canvas);
  if (!tex) throw new Error("texture key already exists");
  for (const f of frames) {
    const fr = tex.add(f.name, 0, f.dx, f.dy, f.w, f.h);
    if (fr && (f.w !== f.srcW || f.h !== f.srcH || f.sx || f.sy)) {
      fr.setTrim(f.srcW, f.srcH, f.sx, f.sy, f.w, f.h);
    }
  }
}
const deathEffectLoads = new WeakMap();
const deathEffectAtlases = new WeakMap();
window.loadIconDeathEffect = (scene, id) => {
  if (!Number.isInteger(id) || id < 2 || id > 20) return Promise.resolve(null);
  const manager = scene.textures;
  let loads = deathEffectLoads.get(manager);
  if (!loads) deathEffectLoads.set(manager, loads = new Map());
  if (loads.has(id)) return loads.get(id);
  const key = `iconDeathEffect_${id}`;
  const base = `assets/game-sprites/icon-effects/PlayerExplosion_${String(id - 1).padStart(2, "0")}`;
  const task = (async () => {
    for (const [suffix, resolution] of [["-hd", 2], ["", 1], ["-uhd", 4]]) {
      try {
        const response = await fetch(base + suffix + ".plist");
        if (!response.ok) continue;
        const xml = new DOMParser().parseFromString(await response.text(), "application/xml");
        if (xml.documentElement.tagName !== "plist" || xml.querySelector("parsererror")) continue;
        const plist = _plistNode(xml.documentElement.firstElementChild);
        const frames = _plistFrames(plist).filter(f => /\.png$/i.test(f.name));
        if (!frames.length || frames.some(f => ![f.x, f.y, f.w, f.h, f.srcW, f.srcH, f.sx, f.sy].every(Number.isFinite) || f.w <= 0 || f.h <= 0 || f.srcW <= 0 || f.srcH <= 0)) continue;
        const names = frames.map(f => f.name).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
        const img = await new Promise((resolve, reject) => {
          const image = new Image();
          image.onload = () => resolve(image);
          image.onerror = reject;
          image.src = base + suffix + ".png";
        });
        if (!manager.list) return null;
        const size = _packIconFrames(frames, img.width);
        const canvas = document.createElement("canvas");
        canvas.width = size.w; canvas.height = size.h;
        const ctx = canvas.getContext("2d");
        for (const f of frames) {
          if (f.rotated) {
            ctx.save();
            ctx.translate(f.dx, f.dy + f.h);
            ctx.rotate(-Math.PI / 2);
            ctx.drawImage(img, f.x, f.y, f.h, f.w, 0, 0, f.h, f.w);
            ctx.restore();
          } else {
            ctx.drawImage(img, f.x, f.y, f.w, f.h, f.dx, f.dy, f.w, f.h);
          }
        }
        const tex = manager.addCanvas(key, canvas);
        if (!tex) continue;
        for (const f of frames) {
          const frame = tex.add(f.name, 0, f.dx, f.dy, f.w, f.h);
          if (frame && (f.w !== f.srcW || f.h !== f.srcH || f.sx || f.sy)) {
            frame.setTrim(f.srcW, f.srcH, f.sx, f.sy, f.w, f.h);
          }
        }
        const data = { key, names, resolution };
        let atlases = deathEffectAtlases.get(manager);
        if (!atlases) deathEffectAtlases.set(manager, atlases = new Map());
        atlases.set(id, data);
        return data;
      } catch (err) {
        if (manager.list && manager.exists(key)) manager.remove(key);
      }
    }
    return null;
  })();
  loads.set(id, task);
  return task;
};
window.playIconDeathEffect = (scene, id, x, y, depth, size = 1) => {
  const data = deathEffectAtlases.get(scene.textures)?.get(id);
  if (!data || !scene.textures.exists(data.key)) return null;
  const sprite = scene.add.image(x, y, data.key, data.names[0]).setOrigin(0.5).setScrollFactor(0).setDepth(depth).setScale(size * (40 / 30) / data.resolution * 1.5);
  const state = { frame: 0 };
  const playback = { sprite, tween: null, active: true };
  sprite.once("destroy", () => {
    playback.active = false;
    scene.tweens.killTweensOf(state);
  });
  playback.tween = scene.tweens.add({
    targets: state, frame: data.names.length, duration: data.names.length * (1000 / 20), ease: "Linear",
    onUpdate: () => {
      if (playback.active) sprite.setFrame(data.names[Math.min(data.names.length - 1, Math.floor(state.frame))]);
    },
    onComplete: () => { if (playback.active) sprite.destroy(); }
  });
  return playback;
};
function _cleanupIconTemps(scene, base) {
  const pk = "iconplist_" + base, ik = "iconimg_" + base;
  if (scene.cache.xml.exists(pk)) scene.cache.xml.remove(pk);
  if (scene.textures.exists(ik)) scene.textures.remove(ik);
}
function _tryBuildIconAtlas(scene, base) {
  if (scene.textures.exists("icon_" + base)) return;
  if (window._iconAtlasFailed.has(base)) { _cleanupIconTemps(scene, base); return; }
  if (!scene.cache.xml.exists("iconplist_" + base) || !scene.textures.exists("iconimg_" + base)) return;
  try {
    _buildIconAtlasFromPlist(scene, base);
  } catch (e) {
    console.warn("icon atlas failed:", base, e);
    window._iconAtlasFailed.add(base);
  }
  window._iconAtlasPending.delete(base);
  _cleanupIconTemps(scene, base);
}
function _ensureIconLoaderHooks(scene) {
  const loader = scene.load;
  if (loader._iconHooks) return;
  loader._iconHooks = true;

  scene.sys.events.once("shutdown", () => {
    loader._iconHooks = false;
  });
  loader.on("loaderror", (file) => {
    const m = /^icon(?:plist|img)_(.+)$/.exec(file && file.key);
    if (!m) return;
    window._iconAtlasFailed.add(m[1]);
    window._iconAtlasPending.delete(m[1]);
    _cleanupIconTemps(scene, m[1]);
  });
  loader.on("filecomplete", (key) => {
    const m = /^icon(?:plist|img)_(.+)$/.exec(key);
    if (m) _tryBuildIconAtlas(scene, m[1]);
  });
}
function getAllIconBases() {
  const c = Object.assign({ icon: 485, ship: 169, ball: 119, wave: 96, ufo: 149, robot: 68, spider: 69, swing: 43 }, window.ICON_COUNTS || {});
  const prefixes = { icon: "player", ship: "ship", ball: "player_ball", wave: "dart", ufo: "bird", robot: "robot", spider: "spider", swing: "swing" };
  const seen = new Set(getEquippedIconBases());
  const out = Array.from(seen);
  for (const k of Object.keys(prefixes)) {
    for (let i = 1; i <= (c[k] || 0); i++) {
      const b = prefixes[k] + "_" + String(i).padStart(2, "0");
      if (!seen.has(b)) { seen.add(b); out.push(b); }
    }
  }
  return out;
}
function queueIconAtlases(scene, bases) {
  _ensureIconLoaderHooks(scene);
  for (const base of bases) {
    const key = "icon_" + base;
    if (scene.textures.exists(key) || window._iconAtlasFailed.has(base) || window._iconAtlasPending.has(base)) continue;
    window._iconAtlasPending.add(base);
    scene.load.xml("iconplist_" + base, iconAtlasPath(base) + ".plist");
    scene.load.image("iconimg_" + base, iconAtlasPath(base) + ".png");
  }
}
function loadIconAtlases(scene, bases, onDone) {
  const need = bases.filter(b => !scene.textures.exists("icon_" + b) && !window._iconAtlasFailed.has(b));
  const loader = scene.load;
  loader.maxParallelDownloads = Math.max(loader.maxParallelDownloads || 0, 64);
  const onFileError = (file) => {
    const m = /^icon(?:plist|img)_(.+)$/.exec(file && file.key);
    if (m) { window._iconAtlasFailed.add(m[1]); window._iconAtlasPending.delete(m[1]); }
  };
  loader.on("loaderror", onFileError);
  const finish = () => {
    loader.off("loaderror", onFileError);
    for (const b of need) {
      if (!scene.textures.exists("icon_" + b)) window._iconAtlasFailed.add(b);
      window._iconAtlasPending.delete(b);
      _cleanupIconTemps(scene, b);
    }
    if (onDone) onDone();
  };
  queueIconAtlases(scene, need);
  const waiting = need.some(b => !scene.textures.exists("icon_" + b) && window._iconAtlasPending.has(b));
  if (!waiting) { finish(); return; }
  loader.once("complete", finish);
  if (!loader.isLoading()) loader.start();
}
function iconAtlasReady(scene, base) {
  return scene.textures.exists("icon_" + base);
}

const atlasList = [
  "GJ_WebSheet",
  "GJ_GameSheet",
  "GJ_GameSheet02",
  "GJ_GameSheet03",
  "GJ_GameSheet04",
  "GJ_GameSheetEditor",
  "GJ_GameSheetGlow",
  "GJ_GameSheetIcons",
  "GJ_LaunchSheet",
  "player_ball_00",
  "player_dart_00",
  "GJ_ParticleSheet-uhd",
  "GJ_ParticleSheet",
  "PixelSheet_01-hd",
  "FireSheet_01-hd",
  "Wavesheet",
];
const _staticAtlasFrameCache = new WeakMap();
const _staticAtlasNames = new Set(atlasList);
const _playerAtlasPriority = ["GJ_GameSheet03", "GJ_GameSheet", "GJ_GameSheet02", "GJ_GameSheet04", "GJ_GameSheetEditor", "GJ_GameSheetGlow", "GJ_GameSheetIcons", "GJ_WebSheet", "GJ_LaunchSheet", "player_ball_00", "player_dart_00"];
function getAtlasFrame(scene, frameName) {
  const textures = scene.textures;
  let cache = _staticAtlasFrameCache.get(textures);
  if (!cache) {
    cache = new Map();
    _staticAtlasFrameCache.set(textures, cache);
    const invalidate = key => { if (_staticAtlasNames.has(key)) cache.clear(); };
    textures.on('addtexture', invalidate);
    textures.on('removetexture', invalidate);
  }
  const iconKey = iconAtlasKey(frameName);
  if (iconKey && textures.exists(iconKey)) {
    return textures.get(iconKey).has(frameName) ? { atlas: iconKey, frame: frameName } : null;
  }
  if (cache.has(frameName)) return cache.get(frameName);
  let result = null;
  if (frameName.startsWith('player_')) {
    for (const name of _playerAtlasPriority) {
      if (textures.exists(name) && textures.get(name).has(frameName)) {
        result = { atlas: name, frame: frameName }; break;
      }
    }
  }
  if (!result) for (const name of atlasList) {
    if (textures.exists(name) && textures.get(name).has(frameName)) {
      result = { atlas: name, frame: frameName }; break;
    }
  }
  cache.set(frameName, result);
  return result;
}
function addImageToScene(scene, x, y, textureName) {
  let textureInfo = getAtlasFrame(scene, textureName);
  if (textureInfo) {
    return scene.add.image(x, y, textureInfo.atlas, textureInfo.frame);
  } else if (scene.textures.exists(textureName)) {
    return scene.add.image(x, y, textureName);
  } else {
    return null;
  }
}

const CUSTOM_CUBE_KEY      = "custom_cube_icon";
const CUSTOM_CUBE_HD_KEY   = "custom_cube_icon_hd";
const CUSTOM_CUBE_GAME_PX  = 60;

window.customCubeIconSrc = localStorage.getItem("customCubeIconSrc") || null;

function _customCubeToCanvas(img, size) {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const side = Math.min(w, h);
  let cur = document.createElement("canvas");
  cur.width = cur.height = side;
  let ctx = cur.getContext("2d");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, (w - side) / 2, (h - side) / 2, side, side, 0, 0, side, side);
  while (cur.width / 2 >= size) {
    const next = document.createElement("canvas");
    next.width = next.height = Math.floor(cur.width / 2);
    const nctx = next.getContext("2d");
    nctx.imageSmoothingEnabled = true;
    nctx.imageSmoothingQuality = "high";
    nctx.drawImage(cur, 0, 0, next.width, next.height);
    cur = next;
  }
  const out = document.createElement("canvas");
  out.width = out.height = size;
  const octx = out.getContext("2d");
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = "high";
  octx.drawImage(cur, 0, 0, size, size);
  return out;
}

window.setCustomCubeIcon = function(src) {
  return new Promise((resolve, reject) => {
    if (!src) { return reject(new Error("No source provided")); }
    const scene = window._gameScene;
    if (!scene) { return reject(new Error("No game scene")); }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        if (scene.textures.exists(CUSTOM_CUBE_KEY))    scene.textures.remove(CUSTOM_CUBE_KEY);
        if (scene.textures.exists(CUSTOM_CUBE_HD_KEY)) scene.textures.remove(CUSTOM_CUBE_HD_KEY);
        scene.textures.addImage(CUSTOM_CUBE_HD_KEY, img);
        scene.textures.addCanvas(CUSTOM_CUBE_KEY, _customCubeToCanvas(img, CUSTOM_CUBE_GAME_PX));
      } catch (err) {
        return reject(err);
      }
      window.customCubeIconSrc = src;
      try { localStorage.setItem("customCubeIconSrc", src); } catch (e) {}
      _applyCustomCubeIcon(scene);
      resolve();
    };
    img.onerror = () => reject(new Error("Failed to load image"));
    img.src = src;
  });
};

window.clearCustomCubeIcon = function() {
  window.customCubeIconSrc = null;
  localStorage.removeItem("customCubeIconSrc");
  const scene = window._gameScene;
  if (scene) {
    _removeCustomCubeIcon(scene);
  }
};

function _applyCustomCubeIcon(scene) {
  const player = scene._player;
  if (!player || !scene.textures.exists(CUSTOM_CUBE_KEY)) return;
  const sprite = player._playerSpriteLayer && player._playerSpriteLayer.sprite;
  if (!sprite || !sprite.setTexture) return;
  sprite.setTexture(CUSTOM_CUBE_KEY);
  sprite.setTint(0xffffff);
  sprite._customCubeIcon = true;
  sprite._defaultMiniIconFrame = null;
  for (const l of [player._playerOverlayLayer, player._playerExtraLayer]) {
      if (l && l.sprite) l.sprite.setVisible(false);
  }
  const glow = getAtlasFrame(scene, "player_02_glow_001.png");
  if (glow && player._playerGlowLayer?.sprite) {
      const glowSprite = player._playerGlowLayer.sprite;
      glowSprite.setTexture(glow.atlas, glow.frame);
      glowSprite.setTint(window.iconGlowColor);
      glowSprite._glowEnabled = !!window.iconGlowEnabled;
      glowSprite.setVisible(sprite.visible && glowSprite._glowEnabled);
      glowSprite._defaultMiniIconFrame = null;
  }
}

function _removeCustomCubeIcon(scene) {
  const player = scene._player;
  const sprite = player && player._playerSpriteLayer && player._playerSpriteLayer.sprite;
  if (!sprite || !sprite._customCubeIcon) return;
  const cubeVisible = sprite.visible;
  const found = getAtlasFrame(scene, `${window.currentPlayer}_001.png`);
  if (found) {
    sprite.setTexture(found.atlas, found.frame);
    sprite.setTint(window.mainColor);
  }
  sprite._customCubeIcon = false;
  sprite._defaultMiniIconFrame = null;
  const glow = getAtlasFrame(scene, `${window.currentPlayer}_glow_001.png`);
  if (glow && player._playerGlowLayer?.sprite) {
      player._playerGlowLayer.sprite.setTexture(glow.atlas, glow.frame);
      player._playerGlowLayer.sprite._defaultMiniIconFrame = null;
  }
  if (player._playerOverlayLayer && player._playerOverlayLayer.sprite) {
    player._playerOverlayLayer.sprite.setTint(window.secondaryColor);
  }
  if (typeof player.setCubeVisible === "function") player.setCubeVisible(cubeVisible);
}
