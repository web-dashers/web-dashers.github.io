(function () {
  "use strict";
  if (window.MegaHack) return;

  const PREFIX = "megaHack.v1.";
  const hack = window.megaHackSettings || (window.megaHackSettings = {});

  const store = {
    get(id, fallback) {
      try {
        const raw = localStorage.getItem(PREFIX + id);
        if (raw === null) return fallback;
        return JSON.parse(raw);
      } catch (e) {
        return fallback;
      }
    },
    set(id, value) {
      try { localStorage.setItem(PREFIX + id, JSON.stringify(value)); } catch (e) {}
    }
  };

  const getScene = () => {
    try { return window.game?.scene?.keys?.GameScene || null; } catch (e) { return null; }
  };

  const toast = (msg) => {
    if (window.__megaHackBooting) return;
    const scene = getScene();
    if (scene && typeof scene.showMegaHackToast === "function") {
      scene.showMegaHackToast(msg);
      return;
    }
    const hint = document.getElementById("mega-hack-toast");
    const el = hint || document.createElement("div");
    el.id = "mega-hack-toast";
    el.textContent = msg;
    el.style.cssText = [
      "position:fixed", "left:50%", "bottom:34px", "transform:translateX(-50%)",
      "background:rgba(12,14,22,.92)", "color:#fff", "border:2px solid #ffd23f",
      "border-radius:10px", "padding:10px 18px", "font:600 14px/1.35 Arial,sans-serif",
      "z-index:2147483647", "pointer-events:none", "box-shadow:0 6px 24px #0008"
    ].join(";");
    if (!hint) document.body.appendChild(el);
    clearTimeout(window.__megaHackToastTimer);
    window.__megaHackToastTimer = setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "opacity .25s";
      setTimeout(() => el.remove(), 300);
    }, 1800);
  };

  const setFlag = (name, value) => {
    window[name] = !!value;
  };

  const item = (def) => def;

  const LIST = [
    /* ── 1. Bypass ───────────────────────────────────────────── */
    item({
      id: "unlockAllIcons", cat: "bypass", kind: "action",
      en: "Unlock All Icons", es: "Desbloquear todos los iconos",
      action() {
        window.megaHackUnlockedIcons = true;
        try { localStorage.setItem("megaHackUnlockedIcons", "true"); } catch (e) {}
        toast("Todos los iconos, colores, trails y efectos desbloqueados.");
      }
    }),
    item({
      id: "practiceMusicBypass", cat: "bypass", kind: "toggle", def: false,
      en: "Practice Music Bypass", es: "Bypass de música en práctica",
      get: () => !!window.practiceMusicSync,
      set: (v) => { window.practiceMusicSync = !!v; }
    }),
    item({
      id: "copyHack", cat: "bypass", kind: "toggle", def: false,
      en: "Copy Hack", es: "Hack de copia",
      get: () => !!window.copyHack,
      set: (v) => { window.copyHack = !!v; }
    }),
    item({
      id: "textBypass", cat: "bypass", kind: "toggle", def: false,
      en: "Character & Text Length Bypass", es: "Bypass de longitud de texto",
      get: () => !!window.textBypass,
      set: (v) => { window.textBypass = !!v; }
    }),
    item({
      id: "sliderBypass", cat: "bypass", kind: "toggle", def: false,
      en: "Slider Limit & Custom Object Bypass", es: "Bypass de sliders y objetos",
      get: () => !!window.sliderBypass,
      set: (v) => { window.sliderBypass = !!v; }
    }),
    item({
      id: "mainLevelsBypass", cat: "bypass", kind: "toggle", def: false,
      en: "Main Levels & Tower Bypass", es: "Bypass de niveles oficiales y torre",
      get: () => !!window.mainLevelsBypass,
      set: (v) => { window.mainLevelsBypass = !!v; }
    }),
    item({
      id: "vaultBypass", cat: "bypass", kind: "toggle", def: false,
      en: "Guard & Vault Bypass", es: "Bypass de guardias y bóvedas",
      get: () => !!window.vaultBypass,
      set: (v) => { window.vaultBypass = !!v; }
    }),

    /* ── 2. Player ────────────────────────────────────────────── */
    item({
      id: "startPosSwitcher", cat: "player", kind: "toggle", def: false,
      en: "StartPos Switcher", es: "Selector de StartPos",
      get: () => !!window.startPosSwitcher,
      set: (v) => {
        window.startPosSwitcher = !!v;
        const s = getScene();
        if (s?._startPosGui) s._startPosGui.setVisible(!!v && !s._menuActive && s._startPosCount > 0);
      }
    }),
    item({
      id: "smartStartPos", cat: "player", kind: "toggle", def: false,
      en: "Smart StartPos", es: "StartPos inteligente",
      get: () => !!window.smartStartPos,
      set: (v) => {
        window.smartStartPos = !!v;
        try { localStorage.setItem("megaHackSmartStartPos", String(!!v)); } catch (e) {}
      }
    }),
    item({
      id: "showHitboxes", cat: "player", kind: "toggle", def: false,
      en: "Show Hitboxes", es: "Mostrar hitboxes",
      get: () => !!window.showHitboxes,
      set: (v) => {
        window.showHitboxes = !!v;
        const s = getScene();
        if (s?._player?._hitboxGraphics) {
          if (!v) s._player._hitboxGraphics.clear();
          else s._player.drawHitboxes?.(s._player._hitboxGraphics, s._cameraX, s._cameraY);
        }
      }
    }),
    item({
      id: "showTrajectory", cat: "player", kind: "toggle", def: false,
      en: "Show Trajectory", es: "Mostrar trayectoria",
      get: () => !!window.showTrajectory,
      set: (v) => { window.showTrajectory = !!v; }
    }),
    item({
      id: "frameExtrapolation", cat: "player", kind: "toggle", def: false,
      en: "Frame Extrapolation & Physics Bypass", es: "Extrapolación de frames / física",
      get: () => !!window.physicsBypass,
      set: (v) => { window.physicsBypass = !!v; }
    }),
    item({
      id: "noclip", cat: "player", kind: "toggle", def: false,
      en: "Noclip", es: "Noclip",
      get: () => !!window.noClip,
      set: (v) => {
        window.noClip = !!v;
        hack.noclip = !!v;
        const s = getScene();
        if (s?._noclipIndicator) s._noclipIndicator.setVisible(!!v && !s._menuActive);
      }
    }),
    item({
      id: "jumpHack", cat: "player", kind: "toggle", def: false,
      en: "Jump Hack", es: "Hack de salto",
      get: () => !!window.jumpHack,
      set: (v) => { window.jumpHack = !!v; }
    }),
    item({
      id: "freezePlayer", cat: "player", kind: "toggle", def: false,
      en: "Freeze Player", es: "Congelar jugador",
      get: () => !!window.freezePlayer,
      set: (v) => { window.freezePlayer = !!v; }
    }),
    item({
      id: "autoPractice", cat: "player", kind: "toggle", def: false,
      en: "Auto Practice Mode", es: "Modo práctica automático",
      get: () => !!window.autoPractice,
      set: (v) => { window.autoPractice = !!v; }
    }),
    item({
      id: "autoKill", cat: "player", kind: "number", def: 0, min: 0, max: 100, step: 1, unit: "%",
      en: "Auto Kill at %", es: "Auto-morir al %",
      get: () => Number(window.autoKillPercent) || 0,
      set: (v) => { window.autoKillPercent = Math.max(0, Math.min(100, Number(v) || 0)); }
    }),

    /* ── 3. Level ─────────────────────────────────────────────── */
    item({
      id: "showLayout", cat: "level", kind: "toggle", def: false,
      en: "Show Layout", es: "Mostrar layout",
      get: () => !!hack.showLayout,
      set: (v) => {
        hack.showLayout = !!v;
        window.showLayout = !!v;
        const s = getScene();
        if (typeof s?._applyMegaHackLayout === "function") s._applyMegaHackLayout(!!v);
      }
    }),
    item({
      id: "coinFinder", cat: "level", kind: "toggle", def: false,
      en: "Coin Finder", es: "Buscador de monedas",
      get: () => !!window.coinFinder,
      set: (v) => {
        window.coinFinder = !!v;
        const s = getScene();
        if (typeof s?._applyMegaHackCoinFinder === "function") s._applyMegaHackCoinFinder(!!v);
      }
    }),
    item({
      id: "hidePauseMenu", cat: "level", kind: "toggle", def: false,
      en: "Hide Pause Menu", es: "Ocultar menú de pausa",
      get: () => !!hack.hidePauseMenu,
      set: (v) => {
        hack.hidePauseMenu = !!v;
        window.hidePauseMenu = !!v;
        window.hidePauseBtn = !!v;
        const s = getScene();
        if (s?._pauseBtn) {
          s._pauseBtn.setAlpha(v ? 0 : 75 / 255);
          if (v) s._pauseBtn.disableInteractive();
          else s._pauseBtn.setInteractive();
        }
      }
    }),
    item({
      id: "confirmExit", cat: "level", kind: "toggle", def: false,
      en: "Confirm Exit / Restart", es: "Confirmar salir / reiniciar",
      get: () => !!window.confirmExit,
      set: (v) => { window.confirmExit = !!v; }
    }),
    item({
      id: "forcePlatformer", cat: "level", kind: "toggle", def: false,
      en: "Force Platformer Mode", es: "Forzar modo plataformas",
      get: () => !!window.forcePlatformer,
      set: (v) => {
        window.forcePlatformer = !!v;
        if (v) toast("Force Platformer: se aplicará en niveles compatibles.");
      }
    }),
    item({
      id: "noMirror", cat: "level", kind: "toggle", def: false,
      en: "No Mirror", es: "Sin espejos",
      get: () => !!window.noMirror,
      set: (v) => {
        window.noMirror = !!v;
        const s = getScene();
        if (s?._restoreMirrorTransforms) s._restoreMirrorTransforms();
      }
    }),
    item({
      id: "noShaders", cat: "level", kind: "toggle", def: false,
      en: "No Shaders", es: "Sin shaders",
      get: () => !!window.noShaders,
      set: (v) => {
        window.noShaders = !!v;
        getScene()?._applyMegaHackGlow?.();
      }
    }),

    /* ── 4. Creator ───────────────────────────────────────────── */
    item({
      id: "levelEdit", cat: "creator", kind: "action",
      en: "Level Edit", es: "Editar nivel",
      action() {
        const s = getScene();
        if (s?._level && typeof s._startCreatedLevel === "function" && window.currentlevel) {
          toast("Abre el editor desde el botón de edición del nivel.");
        } else {
          toast("Entra a un nivel y usa el botón Editar del menú de niveles.");
        }
      }
    }),
    item({
      id: "verifyHack", cat: "creator", kind: "toggle", def: false,
      en: "Verify Hack", es: "Bypass de verificación",
      get: () => !!window.verifyHack,
      set: (v) => { window.verifyHack = !!v; }
    }),
    item({
      id: "freeScroll", cat: "creator", kind: "toggle", def: false,
      en: "Free Scroll & Zoom Bypass", es: "Scroll y zoom libres",
      get: () => !!window.editorFreeScroll,
      set: (v) => { window.editorFreeScroll = !!v; }
    }),
    item({
      id: "multipleTrails", cat: "creator", kind: "toggle", def: false,
      en: "Multiple Editor Trails", es: "Múltiples trails de editor",
      get: () => !!window.editorMultipleTrails,
      set: (v) => { window.editorMultipleTrails = !!v; }
    }),
    item({
      id: "rotationScale", cat: "creator", kind: "toggle", def: false,
      en: "Rotation & Scale Hack", es: "Hack de rotación y escala",
      get: () => !!window.editorRotationScale,
      set: (v) => { window.editorRotationScale = !!v; }
    }),
    item({
      id: "placeOver", cat: "creator", kind: "toggle", def: false,
      en: "Place Over", es: "Colocar encima",
      get: () => !!window.editorPlaceOver,
      set: (v) => { window.editorPlaceOver = !!v; }
    }),

    /* ── 5. Cosmetics ─────────────────────────────────────────── */
    item({
      id: "rainbowIcon", cat: "cosmetics", kind: "toggle", def: false,
      en: "Rainbow Icon", es: "Icono arcoíris",
      get: () => !!hack.rainbowIcon,
      set: (v) => {
        hack.rainbowIcon = !!v;
        try { localStorage.setItem("megaHackRainbowIcon", String(!!v)); } catch (e) {}
        const s = getScene();
        if (s?._player) s._player._rainbowTextureName = null;
      }
    }),
    item({
      id: "iconStealer", cat: "cosmetics", kind: "action",
      en: "Icon Stealer", es: "Robar iconos",
      action() {
        try { localStorage.setItem("megaHackIconStealer", "true"); } catch (e) {}
        toast("Icon Stealer listo: abre el perfil de un jugador para copiar sus iconos.");
      }
    }),
    item({
      id: "noGlow", cat: "cosmetics", kind: "toggle", def: false,
      en: "No Glow", es: "Sin brillo",
      get: () => !!hack.noGlow,
      set: (v) => {
        hack.noGlow = !!v;
        window.noGlow = !!v;
        try { localStorage.setItem("megaHackNoGlow", String(!!v)); } catch (e) {}
        getScene()?._applyMegaHackGlow?.();
      }
    }),
    item({
      id: "noParticles", cat: "cosmetics", kind: "toggle", def: false,
      en: "No Particles", es: "Sin partículas",
      get: () => window.noParticles === true,
      set: (v) => {
        window.noParticles = !!v;
        hack.noParticles = !!v;
        try { localStorage.setItem("gd_noParticles", String(!!v)); } catch (e) {}
        try { localStorage.setItem("megaHackNoParticles", String(!!v)); } catch (e) {}
        getScene()?._applyMegaHackParticles?.();
      }
    }),
    item({
      id: "noPulse", cat: "cosmetics", kind: "toggle", def: false,
      en: "No Pulse", es: "Sin pulso",
      get: () => !!hack.noPulse,
      set: (v) => {
        hack.noPulse = !!v;
        window.noPulse = !!v;
        try { localStorage.setItem("megaHackNoPulse", String(!!v)); } catch (e) {}
        getScene()?._applyMegaHackPulse?.();
      }
    }),
    item({
      id: "classicWave", cat: "cosmetics", kind: "toggle", def: false,
      en: "Classic Wave Trail", es: "Trail de wave clásico",
      get: () => !!window.classicWave,
      set: (v) => {
        window.classicWave = !!v;
        getScene()?._player?._waveTrail?.reset?.();
      }
    }),
    item({
      id: "solidWave", cat: "cosmetics", kind: "toggle", def: false,
      en: "Solid Wave Trail", es: "Trail de wave sólido",
      get: () => !!window.solidWave,
      set: (v) => { window.solidWave = !!v; }
    }),
    item({
      id: "noDeathEffect", cat: "cosmetics", kind: "toggle", def: false,
      en: "No Death Effect", es: "Sin efecto de muerte",
      get: () => !!window.noDeathEffect,
      set: (v) => { window.noDeathEffect = !!v; }
    }),
    item({
      id: "noDeathX", cat: "cosmetics", kind: "toggle", def: false,
      en: "No Death X", es: "Sin X de muerte",
      get: () => !!window.noDeathX,
      set: (v) => { window.noDeathX = !!v; }
    }),
    item({
      id: "iconScale", cat: "cosmetics", kind: "number", def: 1, min: 0.5, max: 2, step: 0.05, unit: "x",
      en: "In-Level Icon Size", es: "Tamaño del icono en nivel",
      get: () => Number(window.iconScale) || 1,
      set: (v) => { window.iconScale = Math.max(0.5, Math.min(2, Number(v) || 1)); }
    }),
    item({
      id: "ghostTrail", cat: "cosmetics", kind: "toggle", def: false,
      en: "Ghost Trail", es: "Estela fantasma",
      get: () => !!window.ghostTrail,
      set: (v) => { window.ghostTrail = !!v; }
    }),

    /* ── 6. Universal ─────────────────────────────────────────── */
    item({
      id: "speedhack", cat: "universal", kind: "number", def: 1, min: 0.1, max: 10, step: 0.1, unit: "x",
      en: "Speedhack", es: "Speedhack",
      get: () => Number(window.speedHack) || 1,
      set: (v) => { window.speedHack = Math.max(0.1, Math.min(10, Number(v) || 1)); }
    }),
    item({
      id: "fpsBypass", cat: "universal", kind: "toggle", def: false,
      en: "FPS Bypass & VSync", es: "Bypass de FPS y VSync",
      get: () => window.fpsUnlocked === true,
      set: (v) => {
        const changed = (window.fpsUnlocked === true) !== !!v;
        window.fpsUnlocked = !!v;
        hack.fpsBypass = !!v;
        try { localStorage.setItem("gd_fpsUnlocked", String(!!v)); } catch (e) {}
        if (changed) toast(!!v ? "FPS sin límite: recarga con Ctrl+F5 para aplicarlo." : "Límite de FPS restaurado: recarga con Ctrl+F5.");
      }
    }),
    item({
      id: "safeMode", cat: "universal", kind: "toggle", def: false,
      en: "Safe Mode", es: "Safe Mode",
      get: () => !!hack.safeMode,
      set: (v) => {
        hack.safeMode = !!v;
        try { localStorage.setItem("megaHackSafeMode", String(!!v)); } catch (e) {}
        if (v) toast("Safe Mode: no se guardará ningún progreso.");
      }
    }),
    item({
      id: "autoSafeMode", cat: "universal", kind: "toggle", def: false,
      en: "Auto Safe Mode", es: "Auto Safe Mode",
      get: () => !!hack.autoSafeMode,
      set: (v) => {
        hack.autoSafeMode = !!v;
        try { localStorage.setItem("megaHackAutoSafeMode", String(!!v)); } catch (e) {}
      }
    }),
    item({
      id: "respawnTime", cat: "universal", kind: "number", def: 1, min: 0, max: 10, step: 0.1, unit: "s",
      en: "Respawn Time", es: "Tiempo de reaparición",
      get: () => window.respawnDelay !== undefined ? Number(window.respawnDelay) : 1,
      set: (v) => {
        window.respawnDelay = Math.max(0, Math.min(10, Number(v)));
        hack.respawnTime = window.respawnDelay;
      }
    }),
    item({
      id: "transitionSpeed", cat: "universal", kind: "number", def: 1, min: 0.2, max: 3, step: 0.1, unit: "x",
      en: "Transition Speed", es: "Velocidad de transiciones",
      get: () => Number(window.transitionSpeed) || 1,
      set: (v) => { window.transitionSpeed = Math.max(0.2, Math.min(3, Number(v) || 1)); }
    }),

    /* ── 7. Labels ────────────────────────────────────────────── */
    item({
      id: "showFPS", cat: "labels", kind: "toggle", def: true,
      en: "Show FPS", es: "Mostrar FPS",
      get: () => window.showFPS !== false,
      set: (v) => {
        window.showFPS = !!v;
        const s = getScene();
        if (s?._fpsText) s._fpsText.setVisible(!!v);
      }
    }),
    item({
      id: "showCPS", cat: "labels", kind: "toggle", def: true,
      en: "Show CPS", es: "Mostrar CPS",
      get: () => !!window.showCPS,
      set: (v) => {
        window.showCPS = !!v;
        const s = getScene();
        if (s?._cpsIndicator) s._cpsIndicator.setVisible(!!v && !s._menuActive);
      }
    }),
    item({
      id: "showPercentage", cat: "labels", kind: "toggle", def: true,
      en: "Show Percentage", es: "Mostrar porcentaje",
      get: () => !!window.showPercentage,
      set: (v) => {
        window.showPercentage = !!v;
        const s = getScene();
        if (s?._percentageLabel) s._percentageLabel.setVisible(!!v && !s._menuActive);
      }
    }),
    item({
      id: "cheatIndicator", cat: "labels", kind: "toggle", def: false,
      en: "Cheat Indicator", es: "Indicador de cheats",
      get: () => !!window.cheatIndicator,
      set: (v) => { window.cheatIndicator = !!v; }
    }),
    item({
      id: "noclipAccuracy", cat: "labels", kind: "toggle", def: false,
      en: "Noclip Accuracy & Deaths", es: "Precisión y muertes de noclip",
      get: () => !!window.noClipAccuracy,
      set: (v) => { window.noClipAccuracy = !!v; }
    }),
    item({
      id: "attemptsJumpsClock", cat: "labels", kind: "toggle", def: false,
      en: "Attempts / Jumps / Clock", es: "Intentos / saltos / reloj",
      get: () => !!window.showStatsClock,
      set: (v) => { window.showStatsClock = !!v; }
    }),

    /* ── 8. Replay ────────────────────────────────────────────── */
    item({
      id: "macroRecorder", cat: "replay", kind: "action",
      en: "Macro Recorder & Player", es: "Grabador y reproductor de macros",
      action() {
        const s = getScene();
        if (s && typeof s._buildMacroPopup === "function") {
          s._closeMegaHackPopup?.();
          s._buildMacroPopup();
        }
      }
    }),
    item({
      id: "frameStepper", cat: "replay", kind: "toggle", def: false,
      en: "Frame Stepper", es: "Avanzar frame a frame",
      get: () => !!window.frameStepper,
      set: (v) => {
        window.frameStepper = !!v;
        if (v) toast("Frame Stepper: pausa y pulsa F6 para avanzar un frame.");
      }
    }),

    /* ── 9. Shortcuts ─────────────────────────────────────────── */
    item({
      id: "keybinds", cat: "shortcuts", kind: "action",
      en: "Keybinds / Shortcuts", es: "Atajos de teclado",
      action() {
        const s = getScene();
        if (s && typeof s._buildKeybindsPopup === "function") {
          s._closeMegaHackPopup?.();
          s._buildKeybindsPopup();
        }
      }
    }),
    item({
      id: "menuKey", cat: "shortcuts", kind: "key",
      en: "Mega Hack Menu Key", es: "Tecla del menú Mega Hack",
      get: () => window.hackKeyCode || "KeyL"
    }),
    item({
      id: "resetMegaHack", cat: "shortcuts", kind: "action",
      en: "Reset All Mega Hack Settings", es: "Restablecer todo el Mega Hack",
      action() {
        try {
          const keys = Object.keys(localStorage).filter((k) => k.startsWith("megaHack"));
          for (const k of keys) localStorage.removeItem(k);
        } catch (e) {}
        for (const it of LIST) {
          if (it.kind === "action" || it.kind === "key") continue;
          try { applyItem(it, it.def); } catch (e) {}
        }
        toast("Ajustes del Mega Hack restablecidos.");
      }
    }),

    /* ── 10. Config ───────────────────────────────────────────── */
    item({
      id: "menuTheme", cat: "config", kind: "select", def: "dark",
      options: [
        { value: "dark", en: "Dark", es: "Oscuro" },
        { value: "blue", en: "Blue", es: "Azul" },
        { value: "green", en: "Green", es: "Verde" },
        { value: "purple", en: "Purple", es: "Morado" }
      ],
      en: "Menu Theme", es: "Tema del menú",
      get: () => store.get("menuTheme", "dark"),
      set: (v) => {
        const valid = ["dark", "blue", "green", "purple"];
        store.set("menuTheme", valid.includes(v) ? v : "dark");
      }
    }),
    item({
      id: "menuScale", cat: "config", kind: "number", def: 1, min: 0.8, max: 1.2, step: 0.05, unit: "x",
      en: "Menu Scale", es: "Escala del menú",
      get: () => {
        const v = Number(store.get("menuScale", 1));
        return Number.isFinite(v) ? Math.max(0.8, Math.min(1.2, v)) : 1;
      },
      set: (v) => { store.set("menuScale", Math.max(0.8, Math.min(1.2, Number(v) || 1))); }
    }),
    item({
      id: "menuOpacity", cat: "config", kind: "number", def: 1, min: 0.6, max: 1, step: 0.05, unit: "",
      en: "Menu Opacity", es: "Opacidad del menú",
      get: () => {
        const v = Number(store.get("menuOpacity", 1));
        return Number.isFinite(v) ? Math.max(0.6, Math.min(1, v)) : 1;
      },
      set: (v) => { store.set("menuOpacity", Math.max(0.6, Math.min(1, Number(v) || 1))); }
    }),
    item({
      id: "language", cat: "config", kind: "select", def: "es",
      options: [
        { value: "es", en: "Español", es: "Español" },
        { value: "en", en: "English", es: "Inglés" }
      ],
      en: "Language", es: "Idioma",
      get: () => store.get("language", "es"),
      set: (v) => { store.set("language", v === "en" ? "en" : "es"); }
    })
  ];

  const CATEGORIES = [
    { id: "bypass", en: "Bypass", es: "Bypass", color: 0xff6b6b },
    { id: "player", en: "Player", es: "Jugador", color: 0x6bb5ff },
    { id: "level", en: "Level", es: "Nivel", color: 0x7ef29a },
    { id: "creator", en: "Creator", es: "Creador", color: 0xffc46b },
    { id: "cosmetics", en: "Cosmetics", es: "Estética", color: 0xff8ad8 },
    { id: "universal", en: "Universal", es: "Universal", color: 0xb18cff },
    { id: "labels", en: "Labels", es: "Contadores", color: 0x6bf2e0 },
    { id: "replay", en: "Replay", es: "Repetición", color: 0xffe36b },
    { id: "shortcuts", en: "Shortcuts", es: "Atajos", color: 0xc9d4ff },
    { id: "config", en: "Config", es: "Ajustes", color: 0xffffff }
  ];

  const byId = new Map(LIST.map((it) => [it.id, it]));

  const getItem = (id) => byId.get(id) || null;

  const label = (entry) => {
    const lang = store.get("language", "es");
    return (lang === "en" ? entry.en : entry.es) || entry.en || entry.id;
  };

  const valueOf = (it) => {
    if (!it) return false;
    if (typeof it.get === "function") return it.get();
    return store.get(it.id, it.def);
  };

  const applyItem = (it, value) => {
    if (!it) return;
    if (it.kind === "action") {
      if (typeof it.action === "function") it.action();
      return;
    }
    if (it.kind === "number") {
      let n = Number(value);
      if (!Number.isFinite(n)) n = it.def;
      n = Math.max(it.min, Math.min(it.max, n));
      store.set(it.id, n);
      if (typeof it.set === "function") it.set(n);
      return;
    }
    if (it.kind === "select") {
      const ok = (it.options || []).some((o) => o.value === value);
      const v = ok ? value : it.def;
      store.set(it.id, v);
      if (typeof it.set === "function") it.set(v);
      return;
    }
    const v = !!value;
    store.set(it.id, v);
    if (typeof it.set === "function") it.set(v);
  };

  const M = {
    CATEGORIES,
    get categories() { return CATEGORIES; },
    items(cat) { return LIST.filter((it) => it.cat === cat); },
    item: getItem,
    label,
    valueOf,
    get(id) { return valueOf(getItem(id)); },
    set(id, value) { applyItem(getItem(id), value); },
    toggle(id) {
      const it = getItem(id);
      if (!it || it.kind === "action") return;
      applyItem(it, !valueOf(it));
    },
    run(id) {
      const it = getItem(id);
      if (it) applyItem(it, valueOf(it));
    },
    themeColor() {
      const theme = store.get("menuTheme", "dark");
      return { dark: 0xffffff, blue: 0x8fc4ff, green: 0x9dffb0, purple: 0xd9a6ff }[theme] || 0xffffff;
    },
    number(id) {
      const it = getItem(id);
      return it ? (Number(valueOf(it)) || 0) : 0;
    },
    store,
    toast,
    applyAll(silent) {
      const prev = window.__megaHackBooting;
      if (silent) window.__megaHackBooting = true;
      try { applySaved(); } finally { window.__megaHackBooting = prev; }
    }
  };

  const applySaved = () => {
    for (const it of LIST) {
      if (it.kind === "action") continue;
      const saved = store.get(it.id, undefined);
      if (saved !== undefined) {
        try { applyItem(it, saved); } catch (e) {}
      }
    }
  };

  window.MegaHack = M;

  window.megaHackCheatsActive = function () {
    return !!(
      window.noClip ||
      window.jumpHack ||
      window.freezePlayer ||
      window.showTrajectory ||
      window.physicsBypass ||
      (window.speedHack && Number(window.speedHack) !== 1) ||
      window.showLayout
    );
  };

  window.megaHackSafeModeActive = function () {
    if (hack.safeMode) return true;
    if (hack.autoSafeMode && window.megaHackCheatsActive()) return true;
    return false;
  };

  window.megaHackLabel = label;
  window.megaHackValue = (id) => M.get(id);

  window.__megaHackBooting = true;
  applySaved();
  window.__megaHackBooting = false;
})();
