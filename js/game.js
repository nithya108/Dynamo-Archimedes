"use strict";

/**
 * G1580: Dynamo Archimedes — Core Physics, Pumps, Flywheels, Water, Fog & Torque
 */

const LEVELS_REF =
  typeof window !== "undefined" && window.DYNAMO_LEVELS
    ? window.DYNAMO_LEVELS
    : require("./levels.js");
const AUDIO_REF =
  typeof window !== "undefined" && window.DynamoAudio
    ? window.DynamoAudio
    : require("./audio.js");

const CONFIG = {
  WIDTH: 960,
  HEIGHT: 560,
  RESERVOIR_Y: 475,
  CISTERN_Y: 105,
  FLYWHEEL_Y: 410,
  STORAGE_KEY: "dynamo_archimedes_progress_v1",
};

const GAME_STATES = {
  MENU: "MENU",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  WON: "WON",
  LOST: "LOST",
};

const hasDOM = typeof document !== "undefined";
const canvas = hasDOM ? document.getElementById("gameCanvas") : null;
const ctx = canvas ? canvas.getContext("2d") : null;

const ui = hasDOM
  ? {
      levelBadge: document.getElementById("levelBadge"),
      levelSubtitle: document.getElementById("levelSubtitle"),
      hudPump: document.getElementById("hudPump"),
      hudSpeed: document.getElementById("hudSpeed"),
      energyFill: document.getElementById("energyFill"),
      hudEnergy: document.getElementById("hudEnergy"),
      hudTorque: document.getElementById("hudTorque"),
      hudFog: document.getElementById("hudFog"),
      hudCisterns: document.getElementById("hudCisterns"),
      hudTimer: document.getElementById("hudTimer"),
      incRotBtn: document.getElementById("incRotBtn"),
      decRotBtn: document.getElementById("decRotBtn"),
      revRotBtn: document.getElementById("revRotBtn"),
      counterBtn: document.getElementById("counterBtn"),
      soundBtn: document.getElementById("soundBtn"),
      pauseBtn: document.getElementById("pauseBtn"),
      levelsBtn: document.getElementById("levelsBtn"),
      restartBtn: document.getElementById("restartBtn"),
      menuOverlay: document.getElementById("menuOverlay"),
      playBtn: document.getElementById("playBtn"),
      menuLevelsBtn: document.getElementById("menuLevelsBtn"),
      levelSelectOverlay: document.getElementById("levelSelectOverlay"),
      closeLevelsBtn: document.getElementById("closeLevelsBtn"),
      levelCardsGrid: document.getElementById("levelCardsGrid"),
      pauseOverlay: document.getElementById("pauseOverlay"),
      resumeBtn: document.getElementById("resumeBtn"),
      pauseRestartBtn: document.getElementById("pauseRestartBtn"),
      pauseMenuBtn: document.getElementById("pauseMenuBtn"),
      resultOverlay: document.getElementById("resultOverlay"),
      resultCard: document.getElementById("resultCard"),
      resultTitle: document.getElementById("resultTitle"),
      resultBody: document.getElementById("resultBody"),
      nextLevelBtn: document.getElementById("nextLevelBtn"),
      retryBtn: document.getElementById("retryBtn"),
      resultMenuBtn: document.getElementById("resultMenuBtn"),
    }
  : null;

let progress = loadProgress();
let state = null;
let lastTime = 0;

function loadProgress() {
  const fallback = { unlockedLevel: 1, completed: {} };
  try {
    if (typeof localStorage === "undefined") return fallback;
    const raw = localStorage.getItem(CONFIG.STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      unlockedLevel: Math.max(1, Math.min(LEVELS_REF.length, Number(parsed.unlockedLevel) || 1)),
      completed: parsed.completed && typeof parsed.completed === "object" ? parsed.completed : {},
    };
  } catch {
    return fallback;
  }
}

function saveProgress() {
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage errors
  }
}

function createLevelState(levelIndex, gameState = GAME_STATES.PLAYING) {
  const idx = Math.max(0, Math.min(LEVELS_REF.length - 1, levelIndex));
  const spec = LEVELS_REF[idx];
  return {
    gameState,
    levelIndex: idx,
    levelId: spec.id,
    levelName: spec.name,
    difficulty: spec.difficulty,
    timeLeft: spec.timeLimit,
    energy: 100,
    fog: 0,
    torqueSpike: 0,
    backspinTimer: spec.backspinInterval || 0,
    selectedPumpIdx: 0,
    elapsed: 0,
    pumps: spec.pumps.map((p) => ({
      ...p,
      speed: p.initialSpeed, // positive = lifting
      dir: 1,
      angle: 0,
      cisternCount: 0,
      spawnTimer: 0.5,
      parcels: [],
    })),
  };
}

function hideAllOverlays() {
  if (!hasDOM) return;
  ui.menuOverlay.classList.add("hidden");
  ui.levelSelectOverlay.classList.add("hidden");
  ui.pauseOverlay.classList.add("hidden");
  ui.resultOverlay.classList.add("hidden");
}

function startLevel(levelIndex) {
  const targetId = (LEVELS_REF[levelIndex] && LEVELS_REF[levelIndex].id) || 1;
  if (targetId > progress.unlockedLevel) return false;
  state = createLevelState(levelIndex, GAME_STATES.PLAYING);
  hideAllOverlays();
  updateHUD();
  return true;
}

function restartLevel() {
  startLevel(state ? state.levelIndex : 0);
}

function selectPump(idx) {
  if (!state || idx < 0 || idx >= state.pumps.length) return;
  state.selectedPumpIdx = idx;
  updateHUD();
}

function adjustPumpSpeed(delta) {
  if (!state || state.gameState !== GAME_STATES.PLAYING) return;
  const p = state.pumps[state.selectedPumpIdx];
  if (!p) return;
  p.speed = Math.max(0.2, Math.min(3.0, Math.round((p.speed + delta) * 100) / 100));
  updateHUD();
}

function reversePump() {
  if (!state || state.gameState !== GAME_STATES.PLAYING) return;
  const p = state.pumps[state.selectedPumpIdx];
  if (!p) return;
  p.dir *= -1;
  updateHUD();
}

function counterRotate() {
  if (!state || state.gameState !== GAME_STATES.PLAYING) return;
  state.torqueSpike = Math.max(0, state.torqueSpike - 45);
  AUDIO_REF.sfx("counter");
  updateHUD();
}

function activateVentilation() {
  if (!state || state.gameState !== GAME_STATES.PLAYING) return;
  state.fog = Math.max(0, state.fog - 25);
  const p = state.pumps[state.selectedPumpIdx];
  if (p) p.speed = Math.min(3.0, p.speed + 0.35);
  updateHUD();
}

function triggerEnd(won, reason) {
  if (!state) return;
  state.gameState = won ? GAME_STATES.WON : GAME_STATES.LOST;
  if (won) {
    progress.completed[state.levelId] = true;
    if (state.levelId >= progress.unlockedLevel && state.levelId < LEVELS_REF.length) {
      progress.unlockedLevel = state.levelId + 1;
    }
    saveProgress();
    AUDIO_REF.sfx("win");
  } else {
    AUDIO_REF.sfx("lose");
  }
  if (!hasDOM) return;
  ui.resultOverlay.classList.remove("hidden");
  ui.resultCard.classList.toggle("lose", !won);
  if (won) {
    const hasNext = state.levelIndex < LEVELS_REF.length - 1;
    ui.resultTitle.textContent = hasNext ? `LEVEL ${state.levelId} RESTORED!` : "THE GRAND DYNAMO IS RESTORED!";
    ui.resultBody.textContent = reason;
    ui.nextLevelBtn.classList.toggle("hidden", !hasNext);
  } else {
    ui.resultTitle.textContent = "TURBINE STALLED";
    ui.resultBody.textContent = reason;
    ui.nextLevelBtn.classList.add("hidden");
  }
  updateHUD();
}

function update(dt) {
  if (!state || state.gameState !== GAME_STATES.PLAYING) return;
  const spec = LEVELS_REF[state.levelIndex];
  state.elapsed += dt;
  state.timeLeft = Math.max(0, state.timeLeft - dt);

  if (state.timeLeft <= 0) {
    triggerEnd(false, "Hydroelectric timer expired before all cisterns were filled!");
    return;
  }

  // Fog & Energy
  if (spec.fogRate > 0) {
    state.fog = Math.min(95, state.fog + spec.fogRate * dt);
  }
  if (spec.energyDrain > 0) {
    const avgSpd = state.pumps.reduce((s, p) => s + p.speed, 0) / state.pumps.length;
    state.energy = Math.max(0, Math.min(100, state.energy + (avgSpd * 1.4 - spec.energyDrain) * dt));
    if (state.energy <= 0) {
      triggerEnd(false, "Flywheel energy depleted!");
      return;
    }
  }

  // Backspin torque spikes
  if (spec.backspinInterval > 0) {
    state.backspinTimer -= dt;
    if (state.backspinTimer <= 0) {
      state.backspinTimer = spec.backspinInterval;
      state.torqueSpike = Math.min(100, state.torqueSpike + 60);
      AUDIO_REF.sfx("torque");
    }
  }
  state.torqueSpike = Math.max(0, state.torqueSpike - 8 * dt);

  const torqueFactor = state.torqueSpike > 65 ? -0.4 : 1 - (state.torqueSpike / 100) * 0.5;

  // Update each pump & its water parcels
  let filledCisterns = 0;
  for (const p of state.pumps) {
    const effVel = p.speed * p.dir * p.baseSpeed * torqueFactor;
    p.angle += effVel * 2.2 * dt;

    if (p.cisternCount < p.cisternTarget && effVel > 0) {
      p.spawnTimer -= dt;
      if (p.spawnTimer <= 0) {
        p.spawnTimer = 1.6 / Math.max(0.4, p.speed);
        p.parcels.push({ y: CONFIG.RESERVOIR_Y - 15 });
      }
    }

    for (let i = p.parcels.length - 1; i >= 0; i--) {
      const wp = p.parcels[i];
      wp.y -= effVel * 85 * dt;
      if (wp.y <= CONFIG.CISTERN_Y + 20) {
        p.parcels.splice(i, 1);
        if (p.cisternCount < p.cisternTarget) {
          p.cisternCount += 1;
          AUDIO_REF.sfx("transfer");
        }
      } else if (wp.y > CONFIG.RESERVOIR_Y) {
        p.parcels.splice(i, 1);
      }
    }

    if (p.cisternCount >= p.cisternTarget) filledCisterns += 1;
  }

  if (filledCisterns === state.pumps.length) {
    triggerEnd(true, "All elevated cisterns reached their target fill levels!");
  }
}

function updateHUD() {
  if (!hasDOM || !state) return;
  const p = state.pumps[state.selectedPumpIdx];
  ui.levelBadge.textContent = `LVL ${state.levelId} / ${LEVELS_REF.length}`;
  ui.levelSubtitle.textContent = `${state.levelName} (${state.difficulty})`;
  ui.hudPump.textContent = p ? p.id : "--";
  ui.hudSpeed.textContent = p ? `${Math.round(p.speed * p.dir * 60)} rpm` : "0";
  ui.energyFill.style.width = `${Math.round(state.energy)}%`;
  ui.hudEnergy.textContent = `${Math.round(state.energy)}%`;
  ui.hudTorque.textContent = `${Math.round(state.torqueSpike)}%`;
  ui.hudFog.textContent = `${Math.round(state.fog)}%`;
  const done = state.pumps.filter((pm) => pm.cisternCount >= pm.cisternTarget).length;
  ui.hudCisterns.textContent = `${done} / ${state.pumps.length}`;
  ui.hudTimer.textContent = `${Math.ceil(state.timeLeft)}s`;
  ui.pauseBtn.textContent = state.gameState === GAME_STATES.PAUSED ? "Resume" : "Pause";
}

function openLevelSelect() {
  if (!hasDOM) return;
  ui.levelCardsGrid.innerHTML = "";
  LEVELS_REF.forEach((lvl, idx) => {
    const unlocked = lvl.id <= progress.unlockedLevel;
    const completed = Boolean(progress.completed[lvl.id]);
    const card = document.createElement("button");
    card.type = "button";
    card.className = `level-card${unlocked ? "" : " locked"}${completed ? " completed" : ""}`;
    card.innerHTML = `<strong>Level ${lvl.id}: ${lvl.name}</strong><span>${lvl.description}</span><small>${completed ? "COMPLETED" : unlocked ? "UNLOCKED" : "LOCKED"}</small>`;
    if (unlocked) card.addEventListener("click", () => startLevel(idx));
    ui.levelCardsGrid.appendChild(card);
  });
  hideAllOverlays();
  ui.levelSelectOverlay.classList.remove("hidden");
}

function render() {
  if (!ctx || !state) return;
  ctx.clearRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
  ctx.fillStyle = "#071019";
  ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);

  // Lower water reservoir
  ctx.fillStyle = "rgba(14, 165, 233, 0.28)";
  ctx.fillRect(0, CONFIG.RESERVOIR_Y, CONFIG.WIDTH, CONFIG.HEIGHT - CONFIG.RESERVOIR_Y);

  // Pumps, cisterns, flywheels & water parcels
  state.pumps.forEach((p, idx) => {
    const selected = idx === state.selectedPumpIdx;

    // Screw shaft
    ctx.strokeStyle = selected ? "#fbbf24" : "#64748b";
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(p.x, CONFIG.RESERVOIR_Y);
    ctx.lineTo(p.x, CONFIG.CISTERN_Y + 25);
    ctx.stroke();

    // Upper cistern
    const fillRatio = p.cisternCount / p.cisternTarget;
    ctx.fillStyle = "#0f172a";
    ctx.strokeStyle = fillRatio >= 1 ? "#22c55e" : "#38bdf8";
    ctx.lineWidth = 3;
    ctx.fillRect(p.x - 42, CONFIG.CISTERN_Y - 35, 84, 55);
    ctx.strokeRect(p.x - 42, CONFIG.CISTERN_Y - 35, 84, 55);
    ctx.fillStyle = "rgba(56, 189, 248, 0.55)";
    ctx.fillRect(p.x - 40, CONFIG.CISTERN_Y + 18 - fillRatio * 50, 80, fillRatio * 50);

    // Water parcels
    ctx.fillStyle = "#38bdf8";
    for (const wp of p.parcels) {
      ctx.beginPath();
      ctx.arc(p.x, wp.y, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Flywheel-coil assembly
    ctx.save();
    ctx.translate(p.x, CONFIG.FLYWHEEL_Y);
    ctx.rotate(p.angle);
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, Math.PI * 2);
    ctx.fillStyle = selected ? "#451a03" : "#1e293b";
    ctx.fill();
    ctx.lineWidth = selected ? 3.5 : 2.5;
    ctx.strokeStyle = selected ? "#fbbf24" : "#d97706";
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-24, 0);
    ctx.lineTo(24, 0);
    ctx.moveTo(0, -24);
    ctx.lineTo(0, 24);
    ctx.stroke();
    ctx.restore();
  });

  // Drifting fog over upper cisterns
  if (state.fog > 0) {
    ctx.fillStyle = `rgba(148, 163, 184, ${(state.fog / 100) * 0.72})`;
    ctx.fillRect(0, 0, CONFIG.WIDTH, 165);
  }
}

function gameLoop(ts) {
  if (!lastTime) lastTime = ts;
  const dt = Math.min(0.05, (ts - lastTime) / 1000);
  lastTime = ts;
  update(dt);
  updateHUD();
  render();
  if (typeof requestAnimationFrame !== "undefined") requestAnimationFrame(gameLoop);
}

if (hasDOM) {
  canvas.addEventListener("click", (evt) => {
    if (!state) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((evt.clientX - rect.left) / rect.width) * CONFIG.WIDTH;
    const idx = state.pumps.findIndex((p) => Math.abs(p.x - x) <= 45);
    if (idx !== -1) selectPump(idx);
  });

  window.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (k === "a" || e.key === "ArrowLeft") selectPump((state.selectedPumpIdx - 1 + state.pumps.length) % state.pumps.length);
    if (k === "d" || e.key === "ArrowRight") selectPump((state.selectedPumpIdx + 1) % state.pumps.length);
    if (k === "w" || e.key === "ArrowUp") adjustPumpSpeed(0.25);
    if (k === "s" || e.key === "ArrowDown") adjustPumpSpeed(-0.25);
    if (e.code === "Space") {
      e.preventDefault();
      reversePump();
    }
    if (k === "e") activateVentilation();
    if (e.key === "Shift") counterRotate();
    if (e.key === "Escape") {
      if (state && state.gameState === GAME_STATES.PLAYING) {
        state.gameState = GAME_STATES.PAUSED;
        ui.pauseOverlay.classList.remove("hidden");
      } else if (state && state.gameState === GAME_STATES.PAUSED) {
        state.gameState = GAME_STATES.PLAYING;
        ui.pauseOverlay.classList.add("hidden");
      }
      updateHUD();
    }
  });

  ui.playBtn.addEventListener("click", () => startLevel(0));
  ui.menuLevelsBtn.addEventListener("click", openLevelSelect);
  ui.levelsBtn.addEventListener("click", openLevelSelect);
  ui.closeLevelsBtn.addEventListener("click", () => {
    ui.levelSelectOverlay.classList.add("hidden");
    if (state && state.gameState === GAME_STATES.MENU) ui.menuOverlay.classList.remove("hidden");
  });
  ui.incRotBtn.addEventListener("click", () => adjustPumpSpeed(0.25));
  ui.decRotBtn.addEventListener("click", () => adjustPumpSpeed(-0.25));
  ui.revRotBtn.addEventListener("click", reversePump);
  ui.counterBtn.addEventListener("click", counterRotate);
  ui.soundBtn.addEventListener("click", () => {
    AUDIO_REF.enabled = !AUDIO_REF.enabled;
    ui.soundBtn.textContent = AUDIO_REF.enabled ? "Sound: ON" : "Sound: OFF";
  });
  ui.pauseBtn.addEventListener("click", () => {
    if (!state) return;
    if (state.gameState === GAME_STATES.PLAYING) {
      state.gameState = GAME_STATES.PAUSED;
      ui.pauseOverlay.classList.remove("hidden");
    } else if (state.gameState === GAME_STATES.PAUSED) {
      state.gameState = GAME_STATES.PLAYING;
      ui.pauseOverlay.classList.add("hidden");
    }
    updateHUD();
  });
  ui.resumeBtn.addEventListener("click", () => {
    if (state) state.gameState = GAME_STATES.PLAYING;
    ui.pauseOverlay.classList.add("hidden");
    updateHUD();
  });
  ui.pauseRestartBtn.addEventListener("click", restartLevel);
  ui.pauseMenuBtn.addEventListener("click", () => {
    if (state) state.gameState = GAME_STATES.MENU;
    hideAllOverlays();
    ui.menuOverlay.classList.remove("hidden");
  });
  ui.restartBtn.addEventListener("click", restartLevel);
  ui.retryBtn.addEventListener("click", restartLevel);
  ui.resultMenuBtn.addEventListener("click", () => {
    if (state) state.gameState = GAME_STATES.MENU;
    hideAllOverlays();
    ui.menuOverlay.classList.remove("hidden");
  });
  ui.nextLevelBtn.addEventListener("click", () => {
    if (state && state.levelIndex < LEVELS_REF.length - 1) startLevel(state.levelIndex + 1);
  });

  state = createLevelState(0, GAME_STATES.MENU);
  updateHUD();
  requestAnimationFrame(gameLoop);
} else {
  startLevel(0);
}

const DynamoAPI = {
  CONFIG,
  GAME_STATES,
  LEVELS: LEVELS_REF,
  startLevel,
  restartLevel,
  selectPump,
  adjustPumpSpeed,
  reversePump,
  counterRotate,
  activateVentilation,
  step: update,
  getProgress: () => ({ ...progress, completed: { ...progress.completed } }),
  getState: () => state,
};

if (typeof window !== "undefined") window.DynamoArchimedes = DynamoAPI;
if (typeof module !== "undefined" && module.exports) module.exports = DynamoAPI;
