/* Laser Defender - Canvas 2D Arcade Space Shooter */
(function () {
  "use strict";

  const STORAGE_KEYS = {
    highScore: "laser_defender_high_score_v1",
    autoFire: "laser_defender_auto_fire_v1",
    mouseControl: "laser_defender_mouse_control_v1",
    unlockedLevel: "laser_defender_unlocked_level_v1",
  };

  const MAX_LIVES = 5;
  const EMP_MAX_CHARGE = 100;
  const COMBO_DURATION = 3.2;
  const INITIAL_TIME = 60;

  const POWERUP_META = {
    spread: { label: "S", name: "SPREAD", color: "#4de8ff", duration: 10 },
    rapid: { label: "R", name: "RAPID", color: "#ffbe44", duration: 9 },
    shield: { label: "⛨", name: "SHIELD", color: "#5ea4ff", duration: 12 },
    repair: { label: "+", name: "REPAIR", color: "#4effa1", duration: 0 },
    boost: { label: "×2", name: "2X BOOST", color: "#ff4fa3", duration: 10 },
  };

  // DOM Elements
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const hud = document.getElementById("hud");
  const statusStrip = document.getElementById("statusStrip");
  const scoreValue = document.getElementById("scoreValue");
  const highScoreValue = document.getElementById("highScoreValue");
  const startHighScore = document.getElementById("startHighScore");
  const levelSelectRow = document.getElementById("levelSelectRow");
  const waveValue = document.getElementById("waveValue");
  const timerValue = document.getElementById("timerValue");
  const timerBadge = timerValue.parentElement;
  const comboValue = document.getElementById("comboValue");
  const comboBar = document.getElementById("comboBar");
  const livesContainer = document.getElementById("livesContainer");
  const shieldIndicator = document.getElementById("shieldIndicator");
  const powerupStrip = document.getElementById("powerupStrip");
  const bossHud = document.getElementById("bossHud");
  const bossBarFill = document.getElementById("bossBarFill");
  const empBtn = document.getElementById("empBtn");
  const empBarFill = document.getElementById("empBarFill");

  const banner = document.getElementById("banner");
  const bannerSub = document.getElementById("bannerSub");
  const bannerMain = document.getElementById("bannerMain");

  const startScreen = document.getElementById("startScreen");
  const pauseScreen = document.getElementById("pauseScreen");
  const gameOverScreen = document.getElementById("gameOverScreen");
  const victoryScreen = document.getElementById("victoryScreen");

  const startBtn = document.getElementById("startBtn");
  const resumeBtn = document.getElementById("resumeBtn");
  const restartFromPauseBtn = document.getElementById("restartFromPauseBtn");
  const menuFromPauseBtn = document.getElementById("menuFromPauseBtn");
  const playAgainBtn = document.getElementById("playAgainBtn");
  const menuFromOverBtn = document.getElementById("menuFromOverBtn");
  const victoryPlayAgainBtn = document.getElementById("victoryPlayAgainBtn");
  const menuFromVictoryBtn = document.getElementById("menuFromVictoryBtn");
  const pauseBtn = document.getElementById("pauseBtn");
  const hudRestartBtn = document.getElementById("hudRestartBtn");
  const muteBtn = document.getElementById("muteBtn");
  const soundOnIcon = document.getElementById("soundOnIcon");
  const soundOffIcon = document.getElementById("soundOffIcon");

  const autoFireToggle = document.getElementById("autoFireToggle");
  const mouseControlToggle = document.getElementById("mouseControlToggle");
  const pauseAutoFireToggle = document.getElementById("pauseAutoFireToggle");
  const pauseMouseControlToggle = document.getElementById("pauseMouseControlToggle");

  const finalScore = document.getElementById("finalScore");
  const finalBest = document.getElementById("finalBest");
  const finalWave = document.getElementById("finalWave");
  const finalKills = document.getElementById("finalKills");
  const gameOverEyebrow = document.getElementById("gameOverEyebrow");
  const newRecordBadge = document.getElementById("newRecordBadge");
  const victoryScore = document.getElementById("victoryScore");
  const victoryBest = document.getElementById("victoryBest");
  const victoryKills = document.getElementById("victoryKills");
  const victoryTime = document.getElementById("victoryTime");

  const sound = new window.SoundEngine();

  function loadNumber(key, fallback) {
    try {
      const val = Number(localStorage.getItem(key));
      return Number.isFinite(val) && val >= 0 ? val : fallback;
    } catch {
      return fallback;
    }
  }

  function loadBool(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      return raw === "1";
    } catch {
      return fallback;
    }
  }

  function saveSetting(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Ignore storage errors
    }
  }

  const state = {
    mode: "menu", // menu | playing | paused | gameover
    width: 1280,
    height: 760,
    dpr: 1,
    time: 0,
    lastFrame: 0,
    rafId: null,
    hitstop: 0,
    shakeTime: 0,
    shakeMag: 0,
    flashAlpha: 0,
    flashColor: "#4de8ff",

    score: 0,
    highScore: loadNumber(STORAGE_KEYS.highScore, 0),
    unlockedLevel: clamp(loadNumber(STORAGE_KEYS.unlockedLevel, 1) || 1, 1, 5),
    selectedStartLevel: 1,
    kills: 0,
    wave: 1,
    subWave: 1,
    subWavesPerLevel: 3,
    timeLeft: INITIAL_TIME,
    waveState: "spawning", // intro | spawning | clearing | boss
    waveTimer: 0,
    spawnQueue: [],
    spawnCooldown: 0,
    warpBoost: 0,

    combo: 1,
    comboTimer: 0,
    comboHits: 0,

    empCharge: 0,
    bannerTimer: 0,

    autoFire: loadBool(STORAGE_KEYS.autoFire, true),
    mouseControl: loadBool(STORAGE_KEYS.mouseControl, false),

    player: null,
    cannon: {
      angle: -Math.PI / 2,
      cooldown: 0.6,
      recoil: 0,
      muzzleFlash: 0,
    },
    bullets: [],
    enemyBullets: [],
    enemies: [],
    obstacles: [],
    boss: null,
    powerups: [],
    particles: [],
    shockwaves: [],
    popups: [],
    stars: [],
    nebulae: [],

    keys: Object.create(null),
    pointer: {
      active: false,
      x: 640,
      y: 600,
      dragging: false,
    },

    hudDirty: true,
    lastLivesRendered: -1,
    lastPowerupSig: "",
  };

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function distSq(ax, ay, bx, by) {
    const dx = ax - bx;
    const dy = ay - by;
    return dx * dx + dy * dy;
  }

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    state.width = Math.max(320, Math.floor(rect.width));
    state.height = Math.max(400, Math.floor(rect.height));
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.floor(state.width * state.dpr);
    canvas.height = Math.floor(state.height * state.dpr);
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

    if (state.player) {
      state.player.x = clamp(state.player.x, 34, state.width - 34);
      state.player.y = clamp(state.player.y, 80, state.height - 54);
    }

    initBackdrop();
  }

  function initBackdrop() {
    state.stars = [];
    const count = clamp(Math.floor((state.width * state.height) / 6800), 90, 210);
    for (let i = 0; i < count; i++) {
      const layer = Math.random();
      state.stars.push({
        x: Math.random() * state.width,
        y: Math.random() * state.height,
        size: layer < 0.6 ? 1.1 : layer < 0.88 ? 1.9 : 2.6,
        speed: layer < 0.6 ? rand(18, 40) : layer < 0.88 ? rand(52, 96) : rand(120, 195),
        alpha: rand(0.3, 0.95),
        tint: layer > 0.86 ? pick(["#9ef0ff", "#ffd1f0", "#fff4c9"]) : "#dfeaff",
        twinkle: rand(0, Math.PI * 2),
      });
    }

    state.nebulae = [
      {
        x: state.width * 0.2,
        y: state.height * 0.28,
        r: Math.max(state.width, state.height) * 0.42,
        color: "rgba(38, 92, 190, 0.13)",
        drift: 9,
      },
      {
        x: state.width * 0.78,
        y: state.height * 0.62,
        r: Math.max(state.width, state.height) * 0.4,
        color: "rgba(182, 46, 128, 0.10)",
        drift: 13,
      },
      {
        x: state.width * 0.52,
        y: state.height * 0.14,
        r: Math.max(state.width, state.height) * 0.34,
        color: "rgba(32, 178, 196, 0.09)",
        drift: 7,
      },
    ];
  }

  function createPlayer() {
    return {
      x: state.width * 0.5,
      y: state.height - 96,
      vx: 0,
      vy: 0,
      speed: 440,
      radius: 17,
      tilt: 0,
      lives: 3,
      shield: true, // Start with 1 protective energy shield
      invulnTimer: 1.5,
      fireCooldown: 0,
      muzzleFlash: 0,
      thrusterPhase: 0,
      powerups: {
        spread: 0,
        rapid: 0,
        boost: 0,
        shield: 0,
      },
    };
  }

  function renderLevelSelect() {
    if (!levelSelectRow) return;
    levelSelectRow.innerHTML = "";
    for (let lvl = 1; lvl <= 5; lvl++) {
      const btn = document.createElement("button");
      btn.type = "button";
      const unlocked = lvl <= state.unlockedLevel;
      btn.className = "level-btn" + (state.selectedStartLevel === lvl ? " selected" : "");
      btn.disabled = !unlocked;
      btn.textContent = unlocked ? `LVL ${lvl}` : `🔒 ${lvl}`;
      btn.addEventListener("click", () => {
        state.selectedStartLevel = lvl;
        sound.unlock();
        sound.playClick();
        renderLevelSelect();
      });
      levelSelectRow.appendChild(btn);
    }
  }

  function resetRun() {
    state.score = 0;
    state.kills = 0;
    state.wave = 1;
    state.subWave = 1;
    state.timeLeft = INITIAL_TIME;
    state.combo = 1;
    state.comboTimer = 0;
    state.comboHits = 0;
    state.empCharge = 35; // Start partially charged so players discover it quickly
    state.hitstop = 0;
    state.shakeTime = 0;
    state.shakeMag = 0;
    state.flashAlpha = 0;
    state.warpBoost = 0.8;

    state.bullets = [];
    state.enemyBullets = [];
    state.enemies = [];
    state.obstacles = [];
    state.boss = null;
    state.powerups = [];
    state.particles = [];
    state.shockwaves = [];
    state.popups = [];
    state.spawnQueue = [];

    state.player = createPlayer();
    state.lastLivesRendered = -1;
    state.lastPowerupSig = "";
    state.hudDirty = true;

    beginWave(state.selectedStartLevel || 1);
  }

  function showBanner(sub, main, isBoss = false, duration = 2.0) {
    bannerSub.textContent = sub;
    bannerMain.textContent = main;
    banner.classList.toggle("boss", isBoss);
    banner.classList.remove("hidden");
    banner.style.animation = "none";
    void banner.offsetWidth;
    banner.style.animation = "";
    state.bannerTimer = duration;
  }

  function beginWave(waveNum) {
    state.wave = waveNum;
    state.subWave = 1;
    state.spawnQueue = [];
    state.spawnCooldown = 0.45;
    state.warpBoost = 1.0;

    const isBossWave = waveNum >= 5 && waveNum % 3 === 2;
    const waveLabel = String(waveNum).padStart(2, "0");

    if (waveNum >= 4) {
      spawnObstaclesForWave(waveNum);
    } else {
      state.obstacles = [];
    }

    if (isBossWave) {
      state.waveState = "intro";
      state.waveTimer = 1.8;
      if (waveNum === 5) {
        state.timeLeft = Math.min(state.timeLeft, 35);
        showBanner("STRICT COUNTDOWN · 35S", "LEVEL 05 // DREADNOUGHT", true, 2.5);
      } else {
        showBanner("WARNING // CAPITAL CLASS", `DREADNOUGHT MK-${Math.floor(waveNum / 3)}`, true, 2.3);
      }
      sound.playWaveBanner(true);
    } else {
      state.waveState = "intro";
      state.waveTimer = 1.35;
      showBanner(waveNum === 1 ? "DEFENSE ACTIVE" : "SECTOR CLEAR", `WAVE ${waveLabel}`, false, 1.7);
      sound.playWaveBanner(false);
      state.spawnQueue = buildWaveQueue(waveNum);
    }
    state.hudDirty = true;
  }

  function buildWaveQueue(waveNum) {
    if (waveNum === 1) {
      return [
        { kind: "scout", count: 3, pattern: "wave", delay: 2.1 },
        { kind: "striker", count: 2, pattern: "vee", delay: 2.1 },
        { kind: "heavy", count: 1, pattern: "line", delay: 2.2 },
        { kind: "bomber", count: 1, pattern: "spread", delay: 2.1 },
      ];
    }

    if (waveNum === 2) {
      return [
        { kind: "striker", count: 3, pattern: "vee", delay: 1.5 },
        { kind: "scout", count: 4, pattern: "wave", delay: 1.45 },
        { kind: "bomber", count: 2, pattern: "spread", delay: 1.55 },
        { kind: "striker", count: 4, pattern: "vee", delay: 1.5 },
        { kind: "heavy", count: 1, pattern: "line", delay: 1.65 },
      ];
    }

    if (waveNum === 3) {
      const types = ["scout", "striker", "bomber", "heavy"];
      const patterns = ["vee", "wave", "spread", "line"];
      const queue = [];
      for (let g = 0; g < 6; g++) {
        const kind = pick(types);
        const count = kind === "heavy" ? 2 : kind === "bomber" ? 3 : 4;
        queue.push({
          kind,
          count,
          pattern: pick(patterns),
          delay: rand(1.15, 1.45),
        });
      }
      return queue;
    }

    const queue = [];
    const totalGroups = 3 + Math.min(5, Math.floor(waveNum * 0.7));
    for (let g = 0; g < totalGroups; g++) {
      const roll = Math.random();
      if (waveNum >= 2 && roll < 0.24) {
        // Heavy cruiser pair
        queue.push({ kind: "heavy", count: waveNum >= 5 ? 2 : 1, pattern: "line", delay: 2.0 });
      } else if (waveNum >= 2 && roll < 0.44) {
        // Kamikaze bomber squad
        queue.push({ kind: "bomber", count: 2 + Math.min(2, Math.floor(waveNum / 4)), pattern: "spread", delay: 1.65 });
      } else if (roll < 0.72) {
        // Fast V-formation strikers
        queue.push({ kind: "striker", count: 3 + Math.min(3, Math.floor(waveNum / 3)), pattern: "vee", delay: 1.45 });
      } else {
        // Sinusoidal scout drones
        queue.push({ kind: "scout", count: 4 + Math.min(3, Math.floor(waveNum / 2)), pattern: "wave", delay: 1.55 });
      }
    }
    return queue;
  }

  function spawnGroup(group) {
    const margin = 76;
    const usableW = Math.max(180, state.width - margin * 2);
    const centerX = rand(margin + 60, state.width - margin - 60);
    const entryDir = pick(["top", "top", "left", "right"]);

    for (let i = 0; i < group.count; i++) {
      const t = group.count === 1 ? 0.5 : i / (group.count - 1);
      let x = margin + t * usableW;
      let y = -44 - i * 36;
      let vxOverride = null;
      let vyOverride = null;

      if (entryDir === "left") {
        x = -34 - i * 44;
        y = rand(80, state.height * 0.38);
        vxOverride = rand(110, 165);
        vyOverride = rand(28, 64);
      } else if (entryDir === "right") {
        x = state.width + 34 + i * 44;
        y = rand(80, state.height * 0.38);
        vxOverride = -rand(110, 165);
        vyOverride = rand(28, 64);
      } else if (group.pattern === "vee") {
        const offset = i - (group.count - 1) / 2;
        x = clamp(centerX + offset * 56, margin, state.width - margin);
        y = -40 - Math.abs(offset) * 34;
      } else if (group.pattern === "wave") {
        x = clamp(centerX + (i - (group.count - 1) / 2) * 36, margin, state.width - margin);
        y = -38 - i * 48;
      } else if (group.pattern === "spread") {
        x = margin + ((i + 0.5) / group.count) * usableW;
        y = -46 - Math.random() * 40;
      }

      spawnEnemy(group.kind, x, y, i * 0.65, vxOverride, vyOverride);
    }
  }

  function spawnEnemy(kind, x, y, phase = 0, vxOverride = null, vyOverride = null) {
    const scale = 1 + (state.wave - 1) * 0.14 + (state.subWave - 1) * 0.08;
    const speedTable = [0.72, 0.95, 1.12, 1.22, 1.28];
    const baseSpeed = speedTable[state.wave - 1] || (1.28 + (state.wave - 5) * 0.05);
    const speedMult = baseSpeed * (1 + (state.subWave - 1) * 0.07);
    if (kind === "scout") {
      state.enemies.push({
        kind,
        x,
        y,
        baseX: x,
        vx: (vxOverride !== null ? vxOverride : 0) * speedMult,
        vy: (vyOverride !== null ? vyOverride : rand(105, 138) * (1 + (state.wave - 1) * 0.04)) * speedMult,
        radius: 17,
        hp: Math.round(18 * scale),
        maxHp: Math.round(18 * scale),
        points: 100,
        phase,
        amp: vxOverride !== null ? 0 : rand(42, 74),
        freq: rand(2.1, 2.9),
        fireTimer: state.wave === 1 ? rand(2.6, 3.8) : rand(0.9, 2.0),
        hitFlash: 0,
      });
    } else if (kind === "striker") {
      state.enemies.push({
        kind,
        x,
        y,
        baseX: x,
        vx: vxOverride !== null ? vxOverride : rand(-35, 35),
        vy: vyOverride !== null ? vyOverride : rand(155, 195) * (1 + (state.wave - 1) * 0.03),
        radius: 16,
        hp: Math.round(22 * scale),
        maxHp: Math.round(22 * scale),
        points: 140,
        phase,
        amp: 26,
        freq: 3.4,
        fireTimer: rand(0.8, 1.8),
        hitFlash: 0,
      });
    } else if (kind === "heavy") {
      const hp = Math.round(78 * scale);
      state.enemies.push({
        kind,
        x,
        y,
        baseX: x,
        vx: vxOverride !== null ? vxOverride : rand(-48, 48),
        vy: vyOverride !== null ? vyOverride : 66,
        targetY: rand(110, 210),
        radius: 28,
        hp,
        maxHp: hp,
        points: 350,
        phase,
        fireTimer: rand(1.1, 1.9),
        hitFlash: 0,
      });
    } else if (kind === "bomber") {
      const hp = Math.round(28 * scale);
      state.enemies.push({
        kind,
        x,
        y,
        baseX: x,
        vx: vxOverride !== null ? vxOverride : 0,
        vy: vyOverride !== null ? vyOverride : 96,
        targetY: rand(95, 170),
        radius: 19,
        hp,
        maxHp: hp,
        points: 200,
        phase,
        state: "approach", // approach | lock | dash
        timer: 0,
        dashVx: 0,
        dashVy: 0,
        hitFlash: 0,
      });
    }
  }

  function spawnBoss(waveNum) {
    const tier = Math.max(1, Math.floor(waveNum / 3));
    const maxHp = Math.round(820 + (tier - 1) * 480);
    state.boss = {
      tier,
      x: state.width * 0.5,
      y: -120,
      targetY: 128,
      width: 196,
      height: 82,
      radius: 62,
      hp: maxHp,
      maxHp,
      phase: 1,
      moveTime: 0,
      fireTimer: 1.4,
      radialTimer: 2.8,
      laserState: "idle", // idle | telegraph | fire
      laserTimer: 4.5,
      laserX: state.width * 0.5,
      hitFlash: 0,
      entering: true,
    };
    state.waveState = "boss";
    bossHud.classList.remove("hidden");
    bossBarFill.style.width = "100%";
  }

  function triggerShake(mag, duration) {
    state.shakeMag = Math.max(state.shakeMag, mag);
    state.shakeTime = Math.max(state.shakeTime, duration);
  }

  function triggerFlash(color, alpha = 0.28) {
    state.flashColor = color;
    state.flashAlpha = Math.max(state.flashAlpha, alpha);
  }

  function spawnExplosion(x, y, color, count = 16, speedScale = 1) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = rand(50, 250) * speedScale;
      state.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: rand(1.8, 4.6) * Math.min(1.4, speedScale),
        life: rand(0.28, 0.72),
        maxLife: 0.72,
        color: i % 3 === 0 ? "#ffffff" : color,
        drag: 0.94,
      });
    }
  }

  function spawnPopup(x, y, text, color = "#edf6ff", scale = 1) {
    state.popups.push({
      x,
      y,
      vy: -58,
      text,
      color,
      life: 0.85,
      maxLife: 0.85,
      scale,
    });
  }

  function addScore(basePoints, x, y, showPopupText = null) {
    const boostMult = state.player && state.player.powerups.boost > 0 ? 2 : 1;
    const total = Math.round(basePoints * state.combo * boostMult);
    state.score += total;

    if (state.score > state.highScore) {
      state.highScore = state.score;
      saveSetting(STORAGE_KEYS.highScore, String(state.highScore));
    }

    if (x !== undefined && y !== undefined) {
      const label = showPopupText || `+${total}`;
      const color = boostMult > 1 ? "#ff77ba" : state.combo >= 4 ? "#ffbe44" : "#d8f5ff";
      spawnPopup(x, y, label, color, state.combo >= 5 ? 1.15 : 1);
    }
    state.hudDirty = true;
  }

  function bumpCombo() {
    state.comboHits += 1;
    state.comboTimer = COMBO_DURATION;
    state.combo = clamp(1 + Math.floor(state.comboHits / 3), 1, 8);
    state.hudDirty = true;
  }

  function chargeEMP(amount) {
    if (state.empCharge >= EMP_MAX_CHARGE) return;
    state.empCharge = Math.min(EMP_MAX_CHARGE, state.empCharge + amount);
    if (state.empCharge >= EMP_MAX_CHARGE) {
      spawnPopup(state.player.x, state.player.y - 36, "EMP READY!", "#4de8ff", 1.15);
    }
    state.hudDirty = true;
  }

  function activateEMP() {
    if (state.mode !== "playing" || !state.player || state.empCharge < EMP_MAX_CHARGE) return;
    state.empCharge = 0;
    state.hudDirty = true;

    const px = state.player.x;
    const py = state.player.y;
    const maxR = Math.hypot(state.width, state.height) * 0.95;

    state.shockwaves.push({
      x: px,
      y: py,
      r: 22,
      maxR,
      speed: 1450,
      color: "#4de8ff",
      alpha: 1,
    });

    triggerShake(12, 0.35);
    triggerFlash("#4de8ff", 0.35);
    sound.playEMP();

    // Clear all enemy bullets with sparkle bursts
    for (const b of state.enemyBullets) {
      spawnExplosion(b.x, b.y, "#4de8ff", 4, 0.55);
    }
    const cleared = state.enemyBullets.length;
    state.enemyBullets = [];
    if (cleared > 0) {
      addScore(cleared * 15, px, py - 24, `EMP +${cleared * 15}`);
    }

    // Damage all enemies
    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      damageEnemy(e, i, 70);
    }

    // Damage boss
    if (state.boss) {
      damageBoss(110);
    }
  }

  function maybeDropPowerup(x, y, force = false) {
    if (state.powerups.length >= 4) return;
    const lowHullBonus = state.player && state.player.lives <= 1 ? 0.08 : 0;
    if (!force && Math.random() > 0.16 + lowHullBonus) return;

    const pool = ["spread", "rapid", "shield", "boost"];
    if (state.player && state.player.lives < MAX_LIVES && Math.random() < 0.24) {
      pool.push("repair", "repair");
    }
    const type = pick(pool);
    state.powerups.push({
      x,
      y,
      vy: 92,
      type,
      radius: 15,
      phase: Math.random() * Math.PI * 2,
    });
  }

  function applyPowerup(type) {
    const p = state.player;
    if (!p) return;
    sound.playPowerUp();
    const meta = POWERUP_META[type];

    if (type === "spread" || type === "rapid" || type === "boost") {
      p.powerups[type] = meta.duration;
    } else if (type === "shield") {
      p.shield = true;
      p.powerups.shield = meta.duration;
    } else if (type === "repair") {
      if (p.lives < MAX_LIVES) {
        p.lives += 1;
      } else {
        addScore(300, p.x, p.y - 30, "FULL HULL +300");
      }
    }

    spawnPopup(p.x, p.y - 34, meta.name, meta.color, 1.1);
    spawnExplosion(p.x, p.y, meta.color, 12, 0.7);
    state.hudDirty = true;
  }

  function firePlayerLaser() {
    const p = state.player;
    if (!p) return;

    const isSpread = p.powerups.spread > 0;
    const isRapid = p.powerups.rapid > 0;
    const speed = isRapid ? 960 : 860;
    const damage = isRapid ? 13 : 14;
    const color = isSpread ? "#5bf2ff" : isRapid ? "#ffd25a" : "#4de8ff";

    const muzzleY = p.y - 20;
    const makeBolt = (x, y, vx, vy, dmg = damage) => ({
      x,
      y,
      vx,
      vy,
      damage: dmg,
      radius: 5,
      len: isRapid ? 20 : 24,
      color,
    });

    if (isSpread) {
      const angles = [-0.26, -0.13, 0, 0.13, 0.26];
      angles.forEach((ang, idx) => {
        const vx = Math.sin(ang) * speed;
        const vy = -Math.cos(ang) * speed;
        state.bullets.push(makeBolt(p.x + (idx - 2) * 5, muzzleY, vx, vy, idx === 2 ? 15 : 11));
      });
    } else {
      state.bullets.push(makeBolt(p.x - 10, muzzleY + 6, 0, -speed));
      state.bullets.push(makeBolt(p.x + 10, muzzleY + 6, 0, -speed));
    }

    p.fireCooldown = isRapid ? 0.088 : isSpread ? 0.155 : 0.135;
    p.muzzleFlash = 0.06;
    spawnMuzzleSparks(p.x - 10, muzzleY + 4, -Math.PI / 2, color, 3);
    spawnMuzzleSparks(p.x + 10, muzzleY + 4, -Math.PI / 2, color, 3);
    sound.playLaser(isSpread, isRapid);
  }

  function spawnMuzzleSparks(x, y, angle, color, count = 4) {
    for (let i = 0; i < count; i++) {
      const spread = angle + rand(-0.45, 0.45);
      const spd = rand(90, 220);
      state.particles.push({
        x,
        y,
        vx: Math.cos(spread) * spd,
        vy: Math.sin(spread) * spd,
        size: rand(1.6, 3.2),
        life: rand(0.12, 0.22),
        maxLife: 0.22,
        color: i === 0 ? "#ffffff" : color,
        drag: 0.9,
      });
    }
  }

  function fireEnemyBullet(x, y, vx, vy, radius = 5.5, color = "#ff4d6a") {
    state.enemyBullets.push({ x, y, vx, vy, radius, color });
  }

  function damageEnemy(enemy, index, dmg) {
    enemy.hp -= dmg;
    enemy.hitFlash = 0.08;
    if (enemy.hp <= 0) {
      state.enemies.splice(index, 1);
      state.kills += 1;
      bumpCombo();
      chargeEMP(enemy.kind === "heavy" ? 13 : 6);

      const color =
        enemy.kind === "heavy" ? "#ff9248" : enemy.kind === "bomber" ? "#ff4fa3" : "#ff5a76";
      const size = enemy.kind === "heavy" ? "large" : "small";
      sound.playExplosion(size);
      spawnExplosion(enemy.x, enemy.y, color, enemy.kind === "heavy" ? 28 : 14, enemy.kind === "heavy" ? 1.25 : 0.9);
      triggerShake(enemy.kind === "heavy" ? 7 : 3, enemy.kind === "heavy" ? 0.2 : 0.09);

      if (enemy.kind === "heavy") {
        state.shockwaves.push({
          x: enemy.x,
          y: enemy.y,
          r: 12,
          maxR: 92,
          speed: 320,
          color: "#ff9248",
          alpha: 0.85,
        });
      }

      addScore(enemy.points, enemy.x, enemy.y);
      maybeDropPowerup(enemy.x, enemy.y, enemy.kind === "heavy" && Math.random() < 0.55);
      return true;
    }
    sound.playHit();
    return false;
  }

  function damageBoss(dmg) {
    const boss = state.boss;
    if (!boss || boss.entering) return;
    boss.hp -= dmg;
    boss.hitFlash = 0.07;

    if (boss.hp <= boss.maxHp * 0.5 && boss.phase === 1) {
      boss.phase = 2;
      triggerShake(9, 0.3);
      spawnExplosion(boss.x - 56, boss.y + 10, "#ff9248", 22, 1.2);
      spawnExplosion(boss.x + 56, boss.y + 10, "#ff4d6a", 22, 1.2);
      spawnPopup(boss.x, boss.y - 54, "PHASE II!", "#ff9248", 1.35);
      sound.playExplosion("large");
    }

    if (boss.hp <= 0) {
      const bx = boss.x;
      const by = boss.y;
      state.boss = null;
      bossHud.classList.add("hidden");
      state.kills += 1;
      bumpCombo();
      chargeEMP(35);

      // Clear enemy bullets on boss kill
      for (const b of state.enemyBullets) {
        spawnExplosion(b.x, b.y, "#ffbe44", 3, 0.5);
      }
      state.enemyBullets = [];

      // Dramatic explosions
      sound.playExplosion("boss");
      spawnExplosion(bx, by, "#ff4d6a", 46, 1.7);
      spawnExplosion(bx - 55, by + 12, "#ffbe44", 30, 1.3);
      spawnExplosion(bx + 55, by - 10, "#4de8ff", 30, 1.3);
      state.shockwaves.push({
        x: bx,
        y: by,
        r: 20,
        maxR: 340,
        speed: 520,
        color: "#ffbe44",
        alpha: 1,
      });

      triggerShake(18, 0.55);
      triggerFlash("#ffbe44", 0.36);
      state.hitstop = 0.08;

      addScore(2500 * boss.tier, bx, by, `BOSS +${2500 * boss.tier}`);
      state.timeLeft += 25;
      spawnPopup(bx, by + 26, "+25s TIME", "#4effa1", 1.15);
      maybeDropPowerup(bx - 36, by, true);
      maybeDropPowerup(bx + 36, by, true);

      state.waveState = "clearing";
      state.waveTimer = 1.9;
    } else {
      bossBarFill.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
      sound.playHit();
    }
  }

  function damagePlayer() {
    const p = state.player;
    if (!p || p.invulnTimer > 0) return;

    if (p.shield) {
      p.shield = false;
      p.powerups.shield = 0;
      p.invulnTimer = 1.65;
      sound.playPlayerHit(true);
      triggerShake(8, 0.24);
      triggerFlash("#5ea4ff", 0.28);
      spawnExplosion(p.x, p.y, "#5ea4ff", 22, 1.15);
      spawnPopup(p.x, p.y - 34, "SHIELD BROKEN", "#5ea4ff", 1.05);
      state.hudDirty = true;
      return;
    }

    p.lives -= 1;
    p.invulnTimer = 2.0;
    state.combo = 1;
    state.comboHits = 0;
    state.comboTimer = 0;

    sound.playPlayerHit(false);
    triggerShake(14, 0.38);
    triggerFlash("#ff4d6a", 0.38);
    spawnExplosion(p.x, p.y, "#ff4d6a", 30, 1.25);
    state.hitstop = 0.06;
    state.hudDirty = true;

    if (p.lives <= 0) {
      endGame("HULL BREACHED");
    }
  }

  function endGame(reason = "HULL BREACHED") {
    const isNewRecord = state.score > 0 && state.score >= state.highScore;
    state.mode = "gameover";
    sound.playGameOver();

    gameOverEyebrow.textContent = reason;

    finalScore.textContent = state.score.toLocaleString();
    finalBest.textContent = state.highScore.toLocaleString();
    finalWave.textContent = String(state.wave);
    finalKills.textContent = String(state.kills);
    newRecordBadge.classList.toggle("hidden", !isNewRecord);

    hud.classList.add("hidden");
    statusStrip.classList.add("hidden");
    banner.classList.add("hidden");
    bossHud.classList.add("hidden");
    gameOverScreen.classList.remove("hidden");
    pauseScreen.classList.add("hidden");
  }

  function victoryGame() {
    state.mode = "victory";
    sound.playWaveBanner(false);

    victoryScore.textContent = state.score.toLocaleString();
    victoryBest.textContent = state.highScore.toLocaleString();
    victoryKills.textContent = String(state.kills);
    victoryTime.textContent = `${Math.ceil(state.timeLeft)}s`;

    hud.classList.add("hidden");
    statusStrip.classList.add("hidden");
    banner.classList.add("hidden");
    bossHud.classList.add("hidden");
    victoryScreen.classList.remove("hidden");
  }

  function restartFromBeginning() {
    state.selectedStartLevel = 1;
    state.unlockedLevel = 1;
    saveSetting(STORAGE_KEYS.unlockedLevel, "1");
    renderLevelSelect();
    startGame();
  }

  function startGame() {
    sound.unlock();
    sound.playClick();
    state.mode = "playing";
    startScreen.classList.add("hidden");
    pauseScreen.classList.add("hidden");
    gameOverScreen.classList.add("hidden");
    victoryScreen.classList.add("hidden");
    hud.classList.remove("hidden");
    statusStrip.classList.remove("hidden");
    bossHud.classList.add("hidden");
    resetRun();
  }

  function togglePause() {
    if (state.mode === "playing") {
      state.mode = "paused";
      pauseScreen.classList.remove("hidden");
      syncToggleUI();
      sound.playClick();
    } else if (state.mode === "paused") {
      state.mode = "playing";
      pauseScreen.classList.add("hidden");
      state.lastFrame = performance.now();
      sound.playClick();
    }
  }

  function returnToMenu() {
    sound.playClick();
    state.mode = "menu";
    state.boss = null;
    state.enemies = [];
    state.bullets = [];
    state.enemyBullets = [];
    state.powerups = [];
    hud.classList.add("hidden");
    statusStrip.classList.add("hidden");
    banner.classList.add("hidden");
    bossHud.classList.add("hidden");
    pauseScreen.classList.add("hidden");
    gameOverScreen.classList.add("hidden");
    victoryScreen.classList.add("hidden");
    startScreen.classList.remove("hidden");
    startHighScore.textContent = state.highScore.toLocaleString();
    renderLevelSelect();
  }

  function syncToggleUI() {
    autoFireToggle.checked = state.autoFire;
    pauseAutoFireToggle.checked = state.autoFire;
    mouseControlToggle.checked = state.mouseControl;
    pauseMouseControlToggle.checked = state.mouseControl;

    soundOnIcon.classList.toggle("hidden", sound.muted);
    soundOffIcon.classList.toggle("hidden", !sound.muted);
  }

  function update(dt) {
    state.time += dt;

    // Update backdrop always for lively menu/pause background
    const warpMult = 1 + state.warpBoost * 3.2;
    state.warpBoost = Math.max(0, state.warpBoost - dt * 0.9);
    for (const s of state.stars) {
      s.y += s.speed * warpMult * dt;
      if (s.y > state.height + 10) {
        s.y = -10;
        s.x = Math.random() * state.width;
      }
    }

    if (state.mode !== "playing") {
      // Gently decay particles on game over / menu
      updateParticles(dt);
      return;
    }

    // Banner timer
    if (state.bannerTimer > 0) {
      state.bannerTimer -= dt;
      if (state.bannerTimer <= 0) {
        banner.classList.add("hidden");
      }
    }

    // Screen shake & flash decay
    if (state.shakeTime > 0) {
      state.shakeTime = Math.max(0, state.shakeTime - dt);
      if (state.shakeTime === 0) state.shakeMag = 0;
    }
    if (state.flashAlpha > 0) {
      state.flashAlpha = Math.max(0, state.flashAlpha - dt * 1.45);
    }

    // Micro hitstop for juicy impacts
    if (state.hitstop > 0) {
      state.hitstop -= dt;
      return;
    }

    // Combo decay
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.combo = 1;
        state.comboHits = 0;
      }
      state.hudDirty = true;
    }

    // Countdown timer
    if (state.timeLeft > 0) {
      state.timeLeft = Math.max(0, state.timeLeft - dt);
      if (state.timeLeft <= 0) {
        endGame("TIME EXPIRED");
        return;
      }
    }

    updatePlayer(dt);
    updateDefenseCannon(dt);
    updateWaves(dt);
    updateEnemies(dt);
    updateObstacles(dt);
    updateBoss(dt);
    updateBullets(dt);
    updatePowerups(dt);
    updateParticles(dt);
    updatePopups(dt);
    updateHUD();
  }

  function updatePlayer(dt) {
    const p = state.player;
    if (!p) return;

    p.thrusterPhase += dt * 32;
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.muzzleFlash > 0) p.muzzleFlash = Math.max(0, p.muzzleFlash - dt);
    if (p.fireCooldown > 0) p.fireCooldown -= dt;

    let powerChanged = false;
    for (const k of ["spread", "rapid", "boost", "shield"]) {
      if (p.powerups[k] > 0) {
        p.powerups[k] = Math.max(0, p.powerups[k] - dt);
        if (k === "shield" && p.powerups[k] === 0) {
          p.shield = false;
        }
        powerChanged = true;
      }
    }
    if (powerChanged) state.hudDirty = true;

    let ix = 0;
    let iy = 0;
    if (state.keys["ArrowLeft"] || state.keys["KeyA"]) ix -= 1;
    if (state.keys["ArrowRight"] || state.keys["KeyD"]) ix += 1;
    if (state.keys["ArrowUp"] || state.keys["KeyW"]) iy -= 1;
    if (state.keys["ArrowDown"] || state.keys["KeyS"]) iy += 1;

    if (ix !== 0 || iy !== 0) {
      const len = Math.hypot(ix, iy);
      p.vx = (ix / len) * p.speed;
      p.vy = (iy / len) * p.speed;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    } else if (state.pointer.active && (state.mouseControl || state.pointer.dragging)) {
      const dx = state.pointer.x - p.x;
      const dy = state.pointer.y - p.y;
      const followRate = Math.min(1, dt * 15);
      p.vx = (dx * followRate) / Math.max(dt, 0.008);
      p.vy = (dy * followRate) / Math.max(dt, 0.008);
      p.x += dx * followRate;
      p.y += dy * followRate;
    } else {
      p.vx *= 0.8;
      p.vy *= 0.8;
    }

    p.x = clamp(p.x, 30, state.width - 30);
    p.y = clamp(p.y, 76, state.height - 54);

    const targetTilt = clamp(p.vx / 480, -1, 1) * 0.28;
    p.tilt += (targetTilt - p.tilt) * Math.min(1, dt * 12);

    // Firing
    const wantFire =
      state.autoFire ||
      state.keys["Space"] ||
      state.pointer.dragging;

    if (wantFire && p.fireCooldown <= 0) {
      firePlayerLaser();
    }
  }

  function updateWaves(dt) {
    if (state.waveState === "intro") {
      state.waveTimer -= dt;
      if (state.waveTimer <= 0) {
        if (state.wave >= 5 && state.wave % 3 === 2) {
          spawnBoss(state.wave);
          if (state.wave === 5) {
            spawnGroup({ kind: "heavy", count: 2, pattern: "line", delay: 0 });
            spawnGroup({ kind: "bomber", count: 2, pattern: "spread", delay: 0 });
            spawnGroup({ kind: "striker", count: 2, pattern: "vee", delay: 0 });
            spawnGroup({ kind: "scout", count: 2, pattern: "wave", delay: 0 });
          }
        } else {
          state.waveState = "spawning";
        }
      }
      return;
    }

    if (state.waveState === "spawning") {
      state.spawnCooldown -= dt;
      if (state.spawnQueue.length > 0 && state.spawnCooldown <= 0) {
        const nextGroup = state.spawnQueue.shift();
        spawnGroup(nextGroup);
        state.spawnCooldown = nextGroup.delay;
      } else if (state.spawnQueue.length === 0 && state.enemies.length === 0) {
        if (state.subWave < state.subWavesPerLevel) {
          state.subWave += 1;
          state.spawnQueue = buildWaveQueue(state.wave);
          state.spawnCooldown = 0.7;
          showBanner(`LEVEL ${String(state.wave).padStart(2, "0")}`, `WAVE ${state.subWave} / ${state.subWavesPerLevel}`, false, 1.3);
          state.hudDirty = true;
        } else {
          state.waveState = "clearing";
          state.waveTimer = 1.4;
          state.timeLeft += 12;
          if (state.wave < 5 && state.wave + 1 > state.unlockedLevel) {
            state.unlockedLevel = state.wave + 1;
            saveSetting(STORAGE_KEYS.unlockedLevel, String(state.unlockedLevel));
          }
          addScore(250 * state.wave, state.width * 0.5, state.height * 0.36, `LEVEL CLEAR +${250 * state.wave} · +12s`);
        }
      }
      return;
    }

    if (state.waveState === "clearing") {
      state.waveTimer -= dt;
      if (state.waveTimer <= 0) {
        if (state.wave >= 5) {
          victoryGame();
        } else {
          beginWave(state.wave + 1);
        }
      }
    }
  }

  function updateEnemies(dt) {
    const p = state.player;
    const cannonX = state.width * 0.5;
    const cannonY = state.height - 24;

    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      e.phase += dt * (e.freq || 2.2);
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

      const toCannonAng = Math.atan2(cannonY - e.y, cannonX - e.x);

      if (e.kind === "scout") {
        const spd = Math.hypot(e.vx, e.vy) || 120;
        const steerX = Math.cos(toCannonAng) * spd * 0.55;
        const steerY = Math.sin(toCannonAng) * spd * 0.85;
        e.x += (steerX + Math.sin(e.phase) * (e.amp || 36) * 0.7) * dt;
        e.y += steerY * dt;
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && e.y > 40 && e.y < state.height * 0.72) {
          const ang = Math.atan2(p.y - e.y, p.x - e.x);
          const bSpd = 280 + state.wave * 10;
          fireEnemyBullet(e.x, e.y + 14, Math.cos(ang) * bSpd, Math.sin(ang) * bSpd, 5, "#ff5a76");
          sound.playEnemyShot();
          e.fireTimer = rand(1.9, 3.0);
        }
      } else if (e.kind === "striker") {
        const spd = Math.hypot(e.vx, e.vy) || 175;
        e.x += (Math.cos(toCannonAng) * spd * 0.75 + Math.sin(e.phase) * 38) * dt;
        e.y += Math.sin(toCannonAng) * spd * 0.9 * dt;
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && e.y > 50 && e.y < state.height * 0.6) {
          fireEnemyBullet(e.x, e.y + 14, 0, 355 + state.wave * 10, 4.8, "#ffbe44");
          e.fireTimer = rand(1.5, 2.4);
        }
      } else if (e.kind === "heavy") {
        if (e.y < e.targetY) {
          e.y += e.vy * dt;
        } else {
          // Drift steadily toward central cannon X
          const dx = cannonX - e.x;
          e.x += clamp(dx * 0.35, -55, 55) * dt;
        }
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && e.y > 40) {
          const baseSpd = 240 + state.wave * 8;
          for (const spread of [-0.34, 0, 0.34]) {
            fireEnemyBullet(
              e.x,
              e.y + 22,
              Math.sin(spread) * baseSpd,
              Math.cos(spread) * baseSpd,
              6.2,
              "#ff9248"
            );
          }
          sound.playEnemyShot();
          e.fireTimer = rand(1.7, 2.5);
        }
      } else if (e.kind === "bomber") {
        if (e.state === "approach") {
          e.y += e.vy * dt;
          e.x += Math.cos(toCannonAng) * 45 * dt;
          if (e.y >= e.targetY) {
            e.state = "lock";
            e.timer = 0.72;
          }
        } else if (e.state === "lock") {
          e.timer -= dt;
          if (e.timer <= 0) {
            const dashSpd = 430 + state.wave * 12;
            e.dashVx = Math.cos(toCannonAng) * dashSpd;
            e.dashVy = Math.sin(toCannonAng) * dashSpd;
            e.state = "dash";
          }
        } else {
          e.x += e.dashVx * dt;
          e.y += e.dashVy * dt;
          if (Math.random() < 0.65) {
            state.particles.push({
              x: e.x,
              y: e.y,
              vx: rand(-25, 25),
              vy: rand(-25, 25),
              size: rand(2, 4),
              life: 0.25,
              maxLife: 0.25,
              color: "#ff4fa3",
              drag: 0.92,
            });
          }
        }
      }

      // Cull off-screen
      if (e.y > state.height + 70 || e.x < -90 || e.x > state.width + 90) {
        state.enemies.splice(i, 1);
        continue;
      }

      // Protected center (defense cannon) breach check
      const centerHitR = e.radius + 32;
      if (distSq(e.x, e.y, cannonX, cannonY) < centerHitR * centerHitR) {
        spawnExplosion(e.x, e.y, "#ff4d6a", 18, 1.05);
        spawnPopup(cannonX, cannonY - 36, "CENTER BREACH!", "#ff4d6a", 1.1);
        state.enemies.splice(i, 1);
        damagePlayer();
        continue;
      }

      // Player collision
      if (p && p.invulnTimer <= 0) {
        const hitR = e.radius + p.radius - 4;
        if (distSq(e.x, e.y, p.x, p.y) < hitR * hitR) {
          damagePlayer();
          if (e.kind !== "heavy") {
            spawnExplosion(e.x, e.y, "#ff5a76", 14, 0.9);
            state.enemies.splice(i, 1);
          }
        }
      }
    }
  }

  function updateBoss(dt) {
    const b = state.boss;
    const p = state.player;
    if (!b || !p) return;

    if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);

    if (b.entering) {
      b.y += 110 * dt;
      if (b.y >= b.targetY) {
        b.y = b.targetY;
        b.entering = false;
      }
      return;
    }

    b.moveTime += dt * (b.phase === 2 ? 1.05 : 0.72);
    const sway = Math.max(80, state.width * 0.5 - 150);
    b.x = state.width * 0.5 + Math.sin(b.moveTime) * sway;

    // Wing cannon volleys
    b.fireTimer -= dt;
    if (b.fireTimer <= 0) {
      const spd = b.phase === 2 ? 290 : 250;
      const spreadAngles = b.phase === 2 ? [-0.36, -0.18, 0, 0.18, 0.36] : [-0.24, 0, 0.24];
      for (const side of [-66, 66]) {
        const sx = b.x + side;
        const sy = b.y + 32;
        const baseAngle = Math.atan2(p.y - sy, p.x - sx);
        for (const off of spreadAngles) {
          const ang = baseAngle + off * 0.6;
          fireEnemyBullet(sx, sy, Math.cos(ang) * spd, Math.sin(ang) * spd, 6, "#ff4d6a");
        }
      }
      sound.playEnemyShot();
      b.fireTimer = b.phase === 2 ? 1.35 : 1.75;
    }

    // Radial plasma burst
    b.radialTimer -= dt;
    if (b.radialTimer <= 0) {
      const spokes = b.phase === 2 ? 14 : 10;
      const offset = b.moveTime * 0.8;
      for (let i = 0; i < spokes; i++) {
        const ang = offset + (i / spokes) * Math.PI * 2;
        fireEnemyBullet(b.x, b.y + 10, Math.cos(ang) * 200, Math.sin(ang) * 200, 5.5, "#ffbe44");
      }
      b.radialTimer = b.phase === 2 ? 2.6 : 3.4;
    }

    // Telegraphed central beam laser
    b.laserTimer -= dt;
    if (b.laserState === "idle" && b.laserTimer <= 0) {
      b.laserState = "telegraph";
      b.laserTimer = 1.05;
      b.laserX = b.x;
    } else if (b.laserState === "telegraph") {
      b.laserX = b.x;
      if (b.laserTimer <= 0) {
        b.laserState = "fire";
        b.laserTimer = 0.85;
        triggerShake(6, 0.45);
        sound.playExplosion("large");
      }
    } else if (b.laserState === "fire") {
      b.laserX = b.x;
      if (p.invulnTimer <= 0 && Math.abs(p.x - b.laserX) < 26 && p.y > b.y) {
        damagePlayer();
      }
      if (b.laserTimer <= 0) {
        b.laserState = "idle";
        b.laserTimer = b.phase === 2 ? 4.2 : 5.6;
      }
    }

    // Body collision with player
    if (p.invulnTimer <= 0) {
      const hitR = b.radius + p.radius - 10;
      if (distSq(b.x, b.y, p.x, p.y) < hitR * hitR) {
        damagePlayer();
      }
    }
  }

  function updateBullets(dt) {
    // Player bullets
    for (let i = state.bullets.length - 1; i >= 0; i--) {
      const b = state.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.y < -30 || b.x < -30 || b.x > state.width + 30) {
        state.bullets.splice(i, 1);
        continue;
      }

      let hit = false;

      // Hit boss
      if (state.boss) {
        const boss = state.boss;
        const dx = b.x - boss.x;
        const dy = b.y - boss.y;
        if (Math.abs(dx) < boss.width * 0.48 && Math.abs(dy) < boss.height * 0.5) {
          damageBoss(b.damage);
          spawnExplosion(b.x, b.y, b.color, 4, 0.45);
          hit = true;
        }
      }

      // Hit enemies
      if (!hit) {
        for (let j = state.enemies.length - 1; j >= 0; j--) {
          const e = state.enemies[j];
          const r = e.radius + b.radius;
          if (distSq(b.x, b.y, e.x, e.y) < r * r) {
            spawnExplosion(b.x, b.y, b.color, 3, 0.35);
            damageEnemy(e, j, b.damage);
            hit = true;
            break;
          }
        }
      }

      // Hit moving obstacles
      if (!hit) {
        for (const ob of state.obstacles) {
          const r = ob.radius + b.radius;
          if (distSq(b.x, b.y, ob.x, ob.y) < r * r) {
            spawnExplosion(b.x, b.y, "#5ea4ff", 4, 0.45);
            ob.hitFlash = 0.08;
            hit = true;
            break;
          }
        }
      }

      if (hit) {
        state.bullets.splice(i, 1);
      }
    }

    // Enemy bullets
    const p = state.player;
    for (let i = state.enemyBullets.length - 1; i >= 0; i--) {
      const b = state.enemyBullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.y < -40 || b.y > state.height + 40 || b.x < -40 || b.x > state.width + 40) {
        state.enemyBullets.splice(i, 1);
        continue;
      }

      if (p && p.invulnTimer <= 0) {
        const r = b.radius + p.radius - 5;
        if (distSq(b.x, b.y, p.x, p.y) < r * r) {
          state.enemyBullets.splice(i, 1);
          damagePlayer();
        }
      }
    }
  }

  function updatePowerups(dt) {
    const p = state.player;
    for (let i = state.powerups.length - 1; i >= 0; i--) {
      const pu = state.powerups[i];
      pu.phase += dt * 4.5;
      pu.y += pu.vy * dt;

      // Gentle magnetic pull when player is close
      if (p) {
        const d2 = distSq(pu.x, pu.y, p.x, p.y);
        if (d2 < 140 * 140 && d2 > 1) {
          const d = Math.sqrt(d2);
          const pull = (1 - d / 140) * 380;
          pu.x += ((p.x - pu.x) / d) * pull * dt;
          pu.y += ((p.y - pu.y) / d) * pull * dt;
        }
        const hitR = pu.radius + p.radius + 6;
        if (d2 < hitR * hitR) {
          state.powerups.splice(i, 1);
          applyPowerup(pu.type);
          continue;
        }
      }

      if (pu.y > state.height + 40) {
        state.powerups.splice(i, 1);
      }
    }
  }

  function updateParticles(dt) {
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        state.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.pow(pt.drag, dt * 60);
      pt.vy *= Math.pow(pt.drag, dt * 60);
    }

    for (let i = state.shockwaves.length - 1; i >= 0; i--) {
      const sw = state.shockwaves[i];
      sw.r += sw.speed * dt;
      sw.alpha = 1 - sw.r / sw.maxR;
      if (sw.r >= sw.maxR) {
        state.shockwaves.splice(i, 1);
      }
    }
  }

  function updatePopups(dt) {
    for (let i = state.popups.length - 1; i >= 0; i--) {
      const pop = state.popups[i];
      pop.life -= dt;
      pop.y += pop.vy * dt;
      pop.vy *= 0.94;
      if (pop.life <= 0) {
        state.popups.splice(i, 1);
      }
    }
  }

  function updateHUD() {
    if (!state.player) return;

    scoreValue.textContent = state.score.toLocaleString();
    highScoreValue.textContent = state.highScore.toLocaleString();
    waveValue.textContent = `${String(state.wave).padStart(2, "0")}-${state.subWave}`;
    const secs = Math.ceil(state.timeLeft);
    timerValue.textContent = String(secs).padStart(2, "0");
    timerBadge.classList.toggle("urgent", secs <= 10);
    comboValue.textContent = `x${state.combo}`;
    comboBar.style.width = `${clamp((state.comboTimer / COMBO_DURATION) * 100, 0, 100)}%`;

    const empPct = clamp((state.empCharge / EMP_MAX_CHARGE) * 100, 0, 100);
    empBarFill.style.width = `${empPct}%`;
    const empReady = state.empCharge >= EMP_MAX_CHARGE;
    empBtn.disabled = !empReady;
    empBtn.classList.toggle("ready", empReady);

    shieldIndicator.classList.toggle("hidden", !state.player.shield);

    if (state.lastLivesRendered !== state.player.lives) {
      state.lastLivesRendered = state.player.lives;
      livesContainer.innerHTML = "";
      for (let i = 0; i < state.player.lives; i++) {
        const pip = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        pip.setAttribute("viewBox", "0 0 24 20");
        pip.classList.add("life-pip");
        pip.innerHTML =
          '<polygon points="12,1 22,18 12,14 2,18" fill="#4de8ff" stroke="#d5fbff" stroke-width="1"/>';
        livesContainer.appendChild(pip);
      }
    }

    const activeBuffs = [];
    for (const k of ["spread", "rapid", "boost", "shield"]) {
      const rem = state.player.powerups[k];
      if (rem > 0) {
        activeBuffs.push({ key: k, rem: Math.ceil(rem), label: POWERUP_META[k].name });
      }
    }
    const sig = activeBuffs.map((b) => `${b.key}:${b.rem}`).join("|");
    if (sig !== state.lastPowerupSig) {
      state.lastPowerupSig = sig;
      powerupStrip.innerHTML = activeBuffs
        .map((b) => `<div class="buff-chip ${b.key}">${b.label} ${b.rem}s</div>`)
        .join("");
    }

    state.hudDirty = false;
  }

  /* ---- Rendering ---- */

  function render() {
    ctx.save();

    // Screen shake offset
    if (state.shakeTime > 0 && state.shakeMag > 0) {
      const sx = (Math.random() * 2 - 1) * state.shakeMag;
      const sy = (Math.random() * 2 - 1) * state.shakeMag;
      ctx.translate(sx, sy);
    }

    // Deep space background
    ctx.fillStyle = "#040712";
    ctx.fillRect(-20, -20, state.width + 40, state.height + 40);

    // Subtle nebulae
    for (const n of state.nebulae) {
      const nx = n.x + Math.sin(state.time * 0.08 + n.drift) * 32;
      const ny = n.y + Math.cos(state.time * 0.06 + n.drift) * 20;
      const g = ctx.createRadialGradient(nx, ny, 0, nx, ny, n.r);
      g.addColorStop(0, n.color);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, state.width, state.height);
    }

    // Starfield
    const stretch = state.warpBoost * 24;
    for (const s of state.stars) {
      const alpha = s.alpha * (0.72 + 0.28 * Math.sin(state.time * 2.5 + s.twinkle));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.tint;
      if (stretch > 2 && s.speed > 75) {
        ctx.fillRect(s.x, s.y - stretch * 0.5, s.size * 0.85, s.size + stretch);
      } else {
        ctx.fillRect(s.x, s.y, s.size, s.size);
      }
    }
    ctx.globalAlpha = 1;

    // Subtle tactical grid & arcade sector decorations
    drawSpaceDecorations();
    drawShiftingArena();

    // Shockwaves
    for (const sw of state.shockwaves) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sw.alpha);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 4;
      ctx.shadowColor = sw.color;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Power-ups
    for (const pu of state.powerups) {
      drawPowerup(pu);
    }

    // Player bullets (animated glow beams)
    for (const b of state.bullets) {
      ctx.save();
      ctx.translate(b.x, b.y);
      const ang = Math.atan2(b.vy, b.vx) + Math.PI / 2;
      ctx.rotate(ang);
      const shimmer = 0.88 + 0.22 * Math.sin(state.time * 40 + b.x * 0.1);

      // Outer neon aura
      ctx.globalAlpha = 0.26;
      ctx.fillStyle = b.color;
      ctx.fillRect(-5.2 * shimmer, -b.len * 0.65, 10.4 * shimmer, b.len * 1.35);

      // Glowing mid-beam
      ctx.globalAlpha = 1;
      ctx.fillStyle = b.color;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 16;
      ctx.fillRect(-2.6 * shimmer, -b.len * 0.6, 5.2 * shimmer, b.len);

      // White-hot plasma core
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(-1.1, -b.len * 0.54, 2.2, b.len * 0.78);
      ctx.restore();
    }

    // Enemies
    for (const e of state.enemies) {
      drawEnemy(e);
    }

    // Moving obstacles
    drawObstacles();

    // Boss & Laser
    if (state.boss) {
      drawBoss(state.boss);
    }

    // Enemy bullets
    for (const b of state.enemyBullets) {
      ctx.save();
      ctx.fillStyle = b.color;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff4f6";
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Central defense cannon
    drawDefenseCannon();

    // Player ship
    if (state.player && state.mode !== "gameover") {
      drawPlayer(state.player);
    }

    // Particles
    for (const pt of state.particles) {
      const a = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size * 0.5, pt.y - pt.size * 0.5, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // Floating score popups
    for (const pop of state.popups) {
      const a = clamp(pop.life / pop.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `700 ${Math.round(15 * pop.scale)}px Orbitron, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillStyle = pop.color;
      ctx.shadowColor = "rgba(0,0,0,0.85)";
      ctx.shadowBlur = 6;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    // Full-screen flash
    if (state.flashAlpha > 0) {
      ctx.fillStyle = state.flashColor;
      ctx.globalAlpha = state.flashAlpha;
      ctx.fillRect(0, 0, state.width, state.height);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  function spawnObstaclesForWave(waveNum) {
    state.obstacles = [];
    const count = Math.min(6, 3 + Math.floor((waveNum - 4) * 0.5));
    for (let i = 0; i < count; i++) {
      state.obstacles.push({
        x: rand(120, state.width - 120),
        y: rand(120, state.height * 0.62),
        vx: rand(65, 115) * (i % 2 === 0 ? 1 : -1),
        vy: rand(-28, 28),
        radius: rand(20, 28),
        rot: rand(0, Math.PI * 2),
        rotSpeed: rand(-1.4, 1.4),
        hitFlash: 0,
      });
    }
  }

  function updateObstacles(dt) {
    if (state.obstacles.length === 0) return;
    const p = state.player;
    const wallInset = state.wave >= 4 ? 26 + Math.sin(state.time * 1.1) * 24 : 0;

    // Clamp player inside shifting arena walls
    if (p && state.wave >= 4) {
      p.x = clamp(p.x, 30 + wallInset, state.width - 30 - wallInset);
    }

    for (const ob of state.obstacles) {
      ob.x += ob.vx * dt;
      ob.y += ob.vy * dt;
      ob.rot += ob.rotSpeed * dt;
      if (ob.hitFlash > 0) ob.hitFlash = Math.max(0, ob.hitFlash - dt);

      const minX = wallInset + ob.radius + 14;
      const maxX = state.width - wallInset - ob.radius - 14;
      if (ob.x < minX) {
        ob.x = minX;
        ob.vx = Math.abs(ob.vx);
      } else if (ob.x > maxX) {
        ob.x = maxX;
        ob.vx = -Math.abs(ob.vx);
      }

      if (ob.y < 85 + ob.radius) {
        ob.y = 85 + ob.radius;
        ob.vy = Math.abs(ob.vy);
      } else if (ob.y > state.height * 0.68) {
        ob.y = state.height * 0.68;
        ob.vy = -Math.abs(ob.vy);
      }

      if (p && p.invulnTimer <= 0) {
        const hitR = ob.radius + p.radius - 4;
        if (distSq(ob.x, ob.y, p.x, p.y) < hitR * hitR) {
          damagePlayer();
        }
      }
    }
  }

  function drawShiftingArena() {
    if (state.wave < 4 || state.mode !== "playing") return;
    const wallInset = 26 + Math.sin(state.time * 1.1) * 24;
    ctx.save();
    ctx.fillStyle = "rgba(94, 164, 255, 0.08)";
    ctx.fillRect(0, 0, wallInset, state.height);
    ctx.fillRect(state.width - wallInset, 0, wallInset, state.height);

    ctx.strokeStyle = "rgba(77, 232, 255, 0.55)";
    ctx.lineWidth = 2;
    ctx.shadowColor = "#4de8ff";
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(wallInset, 0);
    ctx.lineTo(wallInset, state.height);
    ctx.moveTo(state.width - wallInset, 0);
    ctx.lineTo(state.width - wallInset, state.height);
    ctx.stroke();
    ctx.restore();
  }

  function drawObstacles() {
    for (const ob of state.obstacles) {
      ctx.save();
      ctx.translate(ob.x, ob.y);
      ctx.rotate(ob.rot);
      const flashing = ob.hitFlash > 0;
      ctx.fillStyle = flashing ? "#ffffff" : "#12213f";
      ctx.strokeStyle = flashing ? "#ffffff" : "#5ea4ff";
      ctx.lineWidth = 2.2;
      ctx.shadowColor = "#5ea4ff";
      ctx.shadowBlur = 12;

      ctx.beginPath();
      const sides = 6;
      for (let i = 0; i < sides; i++) {
        const ang = (i / sides) * Math.PI * 2;
        const r = ob.radius * (i % 2 === 0 ? 1 : 0.84);
        const px = Math.cos(ang) * r;
        const py = Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "rgba(77, 232, 255, 0.45)";
      ctx.beginPath();
      ctx.arc(0, 0, ob.radius * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawSpaceDecorations() {
    ctx.save();

    // Distant ringed planet silhouette
    const px = state.width * 0.82;
    const py = state.height * 0.24 + Math.sin(state.time * 0.12) * 8;
    const pr = Math.min(state.width, state.height) * 0.095;
    const planetGrad = ctx.createRadialGradient(px - pr * 0.35, py - pr * 0.35, pr * 0.1, px, py, pr);
    planetGrad.addColorStop(0, "rgba(77, 232, 255, 0.16)");
    planetGrad.addColorStop(0.65, "rgba(22, 46, 98, 0.14)");
    planetGrad.addColorStop(1, "rgba(4, 7, 18, 0)");
    ctx.fillStyle = planetGrad;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();

    // Orbital ring
    ctx.strokeStyle = "rgba(77, 232, 255, 0.12)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(px, py, pr * 1.75, pr * 0.36, -0.24, 0, Math.PI * 2);
    ctx.stroke();

    // Scrolling tactical grid
    ctx.strokeStyle = "rgba(77, 232, 255, 0.045)";
    ctx.lineWidth = 1;
    const gridGap = 64;
    const scrollY = (state.time * 42) % gridGap;
    for (let y = scrollY; y < state.height; y += gridGap) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(state.width, y);
      ctx.stroke();
    }
    for (let x = gridGap; x < state.width; x += gridGap * 2) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, state.height);
      ctx.stroke();
    }

    // Faint central arcade radar rings
    const cx = state.width * 0.5;
    const cy = state.height * 0.52;
    ctx.strokeStyle = "rgba(77, 232, 255, 0.05)";
    ctx.beginPath();
    ctx.arc(cx, cy, Math.min(state.width, state.height) * 0.24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, Math.min(state.width, state.height) * 0.38, 0, Math.PI * 2);
    ctx.stroke();

    // Side-rail arcade calibration ticks
    ctx.fillStyle = "rgba(77, 232, 255, 0.18)";
    for (let y = 90; y < state.height - 90; y += 48) {
      ctx.fillRect(10, y, 6, 1.5);
      ctx.fillRect(state.width - 16, y, 6, 1.5);
    }

    ctx.restore();
  }

  function updateDefenseCannon(dt) {
    const c = state.cannon;
    if (!c) return;

    c.recoil = Math.max(0, c.recoil - dt * 28);
    c.muzzleFlash = Math.max(0, c.muzzleFlash - dt);
    if (c.cooldown > 0) c.cooldown -= dt;

    const cx = state.width * 0.5;
    const cy = state.height - 24;

    // Acquire nearest target (enemies or boss)
    let target = null;
    let bestDist = Infinity;
    for (const e of state.enemies) {
      if (e.y < 10) continue;
      const d = distSq(cx, cy, e.x, e.y);
      if (d < bestDist) {
        bestDist = d;
        target = e;
      }
    }
    if (!target && state.boss && !state.boss.entering) {
      target = state.boss;
    }

    let desiredAngle = -Math.PI / 2;
    if (state.pointer.active) {
      desiredAngle = clamp(
        Math.atan2(state.pointer.y - cy, state.pointer.x - cx),
        -Math.PI + 0.2,
        -0.2
      );
    } else if (target) {
      desiredAngle = clamp(
        Math.atan2(target.y - cy, target.x - cx),
        -Math.PI + 0.2,
        -0.2
      );
    }

    // Smooth turret tracking
    const diff = desiredAngle - c.angle;
    c.angle += diff * Math.min(1, dt * 14);

    const wantCannonFire =
      state.autoFire || state.keys["Space"] || state.pointer.dragging || Boolean(target);

    if (wantCannonFire && c.cooldown <= 0) {
      const spd = 760;
      const muzzleDist = 28;
      const bx = cx + Math.cos(c.angle) * muzzleDist;
      const by = cy + Math.sin(c.angle) * muzzleDist;
      state.bullets.push({
        x: bx,
        y: by,
        vx: Math.cos(c.angle) * spd,
        vy: Math.sin(c.angle) * spd,
        damage: 12,
        radius: 5,
        len: 20,
        color: "#4effa1",
      });
      c.cooldown = 0.95;
      c.recoil = 7;
      c.muzzleFlash = 0.08;
      spawnMuzzleSparks(bx, by, c.angle, "#4effa1", 5);
      sound.playLaser(false, true);
    }
  }

  function drawDefenseCannon() {
    const c = state.cannon;
    if (!c) return;

    const cx = state.width * 0.5;
    const cy = state.height - 24;

    ctx.save();
    ctx.translate(cx, cy);

    // Armored octagonal base platform
    ctx.fillStyle = "#0e1a36";
    ctx.strokeStyle = "rgba(77, 232, 255, 0.55)";
    ctx.lineWidth = 2;
    ctx.shadowColor = "#4de8ff";
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(-34, 16);
    ctx.lineTo(-26, -8);
    ctx.lineTo(26, -8);
    ctx.lineTo(34, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Base energy vents
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#4effa1";
    ctx.fillRect(-18, 4, 8, 3);
    ctx.fillRect(10, 4, 8, 3);

    // Rotating twin-rail turret head
    ctx.save();
    ctx.rotate(c.angle + Math.PI / 2);
    const rec = c.recoil;

    // Twin rails
    ctx.fillStyle = "#1c335c";
    ctx.strokeStyle = "#4de8ff";
    ctx.lineWidth = 1.6;
    ctx.fillRect(-9, -30 + rec, 5, 22);
    ctx.strokeRect(-9, -30 + rec, 5, 22);
    ctx.fillRect(4, -30 + rec, 5, 22);
    ctx.strokeRect(4, -30 + rec, 5, 22);

    // Central plasma barrel
    ctx.fillStyle = "#4effa1";
    ctx.shadowColor = "#4effa1";
    ctx.shadowBlur = 10;
    ctx.fillRect(-2, -26 + rec, 4, 16);

    // Muzzle flash
    if (c.muzzleFlash > 0) {
      ctx.fillStyle = "#eafff4";
      ctx.beginPath();
      ctx.arc(0, -32 + rec, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Turret dome
    ctx.shadowBlur = 12;
    ctx.fillStyle = "#14274a";
    ctx.strokeStyle = "#4de8ff";
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing reactor core
    ctx.fillStyle = "#4effa1";
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    ctx.restore();
  }

  function drawPlayer(p) {
    // Blink slightly during invulnerability
    if (p.invulnTimer > 0 && Math.floor(state.time * 18) % 2 === 0 && !p.shield) {
      ctx.save();
      ctx.globalAlpha = 0.45;
    } else {
      ctx.save();
    }

    ctx.translate(p.x, p.y);
    ctx.rotate(p.tilt);

    // Thruster flames
    const flicker = 0.8 + Math.sin(p.thrusterPhase) * 0.25;
    for (const tx of [-9, 9]) {
      const g = ctx.createLinearGradient(tx, 12, tx, 12 + 22 * flicker);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.35, "#4de8ff");
      g.addColorStop(1, "rgba(77,232,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(tx - 4, 12);
      ctx.lineTo(tx + 4, 12);
      ctx.lineTo(tx, 14 + 22 * flicker);
      ctx.closePath();
      ctx.fill();
    }

    // Wing shadows & main fuselage
    ctx.shadowColor = "#4de8ff";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#162d4c";
    ctx.strokeStyle = "#4de8ff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(8, -6);
    ctx.lineTo(24, 12);
    ctx.lineTo(18, 17);
    ctx.lineTo(7, 13);
    ctx.lineTo(0, 18);
    ctx.lineTo(-7, 13);
    ctx.lineTo(-18, 17);
    ctx.lineTo(-24, 12);
    ctx.lineTo(-8, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner bright hull stripe
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#d9f7ff";
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(5, 4);
    ctx.lineTo(0, 10);
    ctx.lineTo(-5, 4);
    ctx.closePath();
    ctx.fill();

    // Cockpit canopy
    ctx.fillStyle = "#22d3ee";
    ctx.beginPath();
    ctx.ellipse(0, -4, 3.6, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wingtip laser pods
    ctx.fillStyle = p.powerups.rapid > 0 ? "#ffbe44" : "#4de8ff";
    ctx.fillRect(-13, -2, 3, 10);
    ctx.fillRect(10, -2, 3, 10);

    // Muzzle flash
    if (p.muzzleFlash > 0) {
      ctx.fillStyle = "#e8fdff";
      ctx.beginPath();
      ctx.arc(-11.5, -10, 4.5, 0, Math.PI * 2);
      ctx.arc(11.5, -10, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Active energy shield bubble
    if (p.shield) {
      const pulse = 1 + Math.sin(state.time * 6) * 0.06;
      ctx.strokeStyle = "rgba(94, 164, 255, 0.85)";
      ctx.fillStyle = "rgba(94, 164, 255, 0.12)";
      ctx.lineWidth = 2;
      ctx.shadowColor = "#5ea4ff";
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(0, 0, 29 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawEnemy(e) {
    ctx.save();
    ctx.translate(e.x, e.y);
    const flashing = e.hitFlash > 0;

    if (e.kind === "scout") {
      ctx.fillStyle = flashing ? "#ffffff" : "#2f1225";
      ctx.strokeStyle = flashing ? "#ffffff" : "#ff5a76";
      ctx.lineWidth = 2;
      ctx.shadowColor = "#ff5a76";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(0, 17);
      ctx.lineTo(18, -6);
      ctx.lineTo(10, -14);
      ctx.lineTo(0, -8);
      ctx.lineTo(-10, -14);
      ctx.lineTo(-18, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = flashing ? "#ffffff" : "#ff9fb0";
      ctx.beginPath();
      ctx.arc(0, 1, 4.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === "striker") {
      ctx.fillStyle = flashing ? "#ffffff" : "#3a250d";
      ctx.strokeStyle = flashing ? "#ffffff" : "#ffbe44";
      ctx.lineWidth = 2;
      ctx.shadowColor = "#ffbe44";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(0, 19);
      ctx.lineTo(15, -4);
      ctx.lineTo(5, -14);
      ctx.lineTo(0, -8);
      ctx.lineTo(-5, -14);
      ctx.lineTo(-15, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fff1b8";
      ctx.fillRect(-2, -3, 4, 11);
    } else if (e.kind === "heavy") {
      ctx.fillStyle = flashing ? "#ffffff" : "#381b12";
      ctx.strokeStyle = flashing ? "#ffffff" : "#ff9248";
      ctx.lineWidth = 2.5;
      ctx.shadowColor = "#ff9248";
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(-26, -12);
      ctx.lineTo(-14, -22);
      ctx.lineTo(14, -22);
      ctx.lineTo(26, -12);
      ctx.lineTo(28, 12);
      ctx.lineTo(10, 22);
      ctx.lineTo(-10, 22);
      ctx.lineTo(-28, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Core
      ctx.fillStyle = flashing ? "#ffffff" : "#ffb770";
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();

      // Mini health bar
      if (e.hp < e.maxHp) {
        ctx.shadowBlur = 0;
        const pct = clamp(e.hp / e.maxHp, 0, 1);
        ctx.fillStyle = "rgba(0,0,0,0.65)";
        ctx.fillRect(-22, -30, 44, 5);
        ctx.fillStyle = "#ff9248";
        ctx.fillRect(-22, -30, 44 * pct, 5);
      }
    } else if (e.kind === "bomber") {
      // Laser lock reticle line
      if (e.state === "lock" && state.player) {
        ctx.save();
        ctx.strokeStyle = "rgba(255, 79, 163, 0.72)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(state.player.x - e.x, state.player.y - e.y);
        ctx.stroke();
        ctx.restore();
      }

      ctx.fillStyle = flashing ? "#ffffff" : "#3a0e29";
      ctx.strokeStyle = flashing ? "#ffffff" : "#ff4fa3";
      ctx.lineWidth = 2;
      ctx.shadowColor = "#ff4fa3";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(0, 18);
      ctx.lineTo(18, 0);
      ctx.lineTo(0, -18);
      ctx.lineTo(-18, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#ffaad4";
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawBoss(b) {
    // Laser telegraph or active beam
    if (b.laserState === "telegraph") {
      ctx.save();
      const pulse = 0.45 + 0.45 * Math.sin(state.time * 28);
      ctx.strokeStyle = `rgba(255, 77, 106, ${pulse})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.moveTo(b.laserX, b.y + 34);
      ctx.lineTo(b.laserX, state.height);
      ctx.stroke();
      ctx.restore();
    } else if (b.laserState === "fire") {
      ctx.save();
      const beamW = 36 + Math.sin(state.time * 50) * 6;
      const g = ctx.createLinearGradient(b.laserX - beamW, 0, b.laserX + beamW, 0);
      g.addColorStop(0, "rgba(255, 77, 106, 0)");
      g.addColorStop(0.28, "rgba(255, 77, 106, 0.85)");
      g.addColorStop(0.5, "#ffffff");
      g.addColorStop(0.72, "rgba(255, 77, 106, 0.85)");
      g.addColorStop(1, "rgba(255, 77, 106, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(b.laserX - beamW, b.y + 28, beamW * 2, state.height - b.y);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(b.x, b.y);
    const flashing = b.hitFlash > 0;
    const accent = b.phase === 2 ? "#ffbe44" : "#ff4d6a";

    // Main Dreadnought Hull
    ctx.fillStyle = flashing ? "#ffffff" : "#220c1b";
    ctx.strokeStyle = flashing ? "#ffffff" : accent;
    ctx.lineWidth = 3;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 22;

    ctx.beginPath();
    ctx.moveTo(-98, -10);
    ctx.lineTo(-76, -38);
    ctx.lineTo(-28, -32);
    ctx.lineTo(0, -44);
    ctx.lineTo(28, -32);
    ctx.lineTo(76, -38);
    ctx.lineTo(98, -10);
    ctx.lineTo(86, 26);
    ctx.lineTo(54, 38);
    ctx.lineTo(30, 26);
    ctx.lineTo(0, 42);
    ctx.lineTo(-30, 26);
    ctx.lineTo(-54, 38);
    ctx.lineTo(-86, 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Wing Turrets
    ctx.shadowBlur = 0;
    for (const side of [-66, 66]) {
      ctx.fillStyle = flashing ? "#ffffff" : "#3b172c";
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(side, 10, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffe3e8";
      ctx.fillRect(side - 3.5, 18, 7, 18);
    }

    // Glowing reactor core
    const corePulse = 1 + Math.sin(state.time * 8) * 0.14;
    ctx.fillStyle = b.phase === 2 ? "#ffbe44" : "#ff4d6a";
    ctx.shadowColor = accent;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(0, 4, 18 * corePulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff5f7";
    ctx.beginPath();
    ctx.arc(0, 4, 8 * corePulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawPowerup(pu) {
    const meta = POWERUP_META[pu.type];
    const pulse = 1 + Math.sin(pu.phase) * 0.12;
    ctx.save();
    ctx.translate(pu.x, pu.y);

    // Outer halo
    ctx.strokeStyle = meta.color;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 18 * pulse, 0, Math.PI * 2);
    ctx.stroke();

    // Core capsule
    ctx.globalAlpha = 1;
    ctx.fillStyle = "rgba(8, 16, 36, 0.9)";
    ctx.shadowColor = meta.color;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.fillStyle = meta.color;
    ctx.font = "900 12px Orbitron, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(meta.label, 0, 1);

    ctx.restore();
  }

  function loop(now) {
    if (!state.lastFrame) state.lastFrame = now;
    const rawDt = (now - state.lastFrame) / 1000;
    state.lastFrame = now;
    const dt = clamp(rawDt, 0, 0.05);

    update(dt);
    render();
    state.rafId = requestAnimationFrame(loop);
  }

  /* ---- Input & UI Wiring ---- */

  function onKeyDown(e) {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
    }

    state.keys[e.code] = true;

    if (e.repeat) return;

    if (e.code === "KeyM") {
      sound.unlock();
      sound.toggleMute();
      syncToggleUI();
      return;
    }

    if (e.code === "KeyP" || e.code === "Escape") {
      if (state.mode === "playing" || state.mode === "paused") {
        togglePause();
      }
      return;
    }

    if (e.code === "KeyE" || e.code === "ShiftLeft" || e.code === "ShiftRight") {
      activateEMP();
      return;
    }

    if (e.code === "Enter" && (state.mode === "menu" || state.mode === "gameover")) {
      startGame();
    }
  }

  function onKeyUp(e) {
    state.keys[e.code] = false;
  }

  function updatePointerCoords(e) {
    const rect = canvas.getBoundingClientRect();
    state.pointer.x = e.clientX - rect.left;
    state.pointer.y = e.clientY - rect.top;
  }

  canvas.addEventListener("pointerdown", (e) => {
    sound.unlock();
    updatePointerCoords(e);
    state.pointer.active = true;
    state.pointer.dragging = true;
  });

  canvas.addEventListener("pointermove", (e) => {
    updatePointerCoords(e);
    state.pointer.active = true;
  });

  window.addEventListener("pointerup", () => {
    state.pointer.dragging = false;
  });

  window.addEventListener("keydown", onKeyDown, { passive: false });
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("resize", resize);

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && state.mode === "playing") {
      togglePause();
    }
  });

  function bindAutoFireToggle(el) {
    el.addEventListener("change", () => {
      state.autoFire = el.checked;
      saveSetting(STORAGE_KEYS.autoFire, state.autoFire ? "1" : "0");
      syncToggleUI();
    });
  }

  function bindMouseToggle(el) {
    el.addEventListener("change", () => {
      state.mouseControl = el.checked;
      saveSetting(STORAGE_KEYS.mouseControl, state.mouseControl ? "1" : "0");
      syncToggleUI();
    });
  }

  bindAutoFireToggle(autoFireToggle);
  bindAutoFireToggle(pauseAutoFireToggle);
  bindMouseToggle(mouseControlToggle);
  bindMouseToggle(pauseMouseControlToggle);

  startBtn.addEventListener("click", startGame);
  playAgainBtn.addEventListener("click", restartFromBeginning);
  victoryPlayAgainBtn.addEventListener("click", restartFromBeginning);
  restartFromPauseBtn.addEventListener("click", restartFromBeginning);
  hudRestartBtn.addEventListener("click", restartFromBeginning);
  resumeBtn.addEventListener("click", togglePause);
  pauseBtn.addEventListener("click", togglePause);
  menuFromPauseBtn.addEventListener("click", returnToMenu);
  menuFromOverBtn.addEventListener("click", returnToMenu);
  menuFromVictoryBtn.addEventListener("click", returnToMenu);
  empBtn.addEventListener("click", activateEMP);

  muteBtn.addEventListener("click", () => {
    sound.unlock();
    sound.toggleMute();
    syncToggleUI();
  });

  // Boot
  startHighScore.textContent = state.highScore.toLocaleString();
  highScoreValue.textContent = state.highScore.toLocaleString();
  renderLevelSelect();
  syncToggleUI();
  resize();
  state.lastFrame = performance.now();
  state.rafId = requestAnimationFrame(loop);
})();
