// Umbra Runner — entry point
// Bloque 11: niveles múltiples, validador, progresión y récord por nivel

import { createLoop } from './engine/loop.js';
import { createRenderer } from './engine/renderer.js';
import { createInput } from './engine/input.js';
import { createCamera } from './engine/camera.js';
import { createParticles } from './engine/particles.js';
import { createScreens, SCREEN } from './engine/screens.js';
import { createAudio } from './engine/audio.js';
import { createBackground } from './engine/background.js';
import { getItem, setItem } from './engine/storage.js';
import { createPlayer } from './game/player.js';
import { createLevel, renderLevel, validateLevel } from './game/level.js';
import { createHazards } from './game/hazards.js';
import { createCollectibles } from './game/collectibles.js';
import { LEVELS } from './data/levels.js';

// --- DOM ---
const loading = document.getElementById('loading');
const canvas = document.getElementById('game-canvas');
const scoreEl = document.getElementById('score-value');
const bestEl = document.getElementById('best-value');
const gameoverScoreEl = document.getElementById('gameover-score');
const muteBtn = document.getElementById('btn-mute');
const livesContainer = document.getElementById('lives-container');
const levelButtonsEl = document.getElementById('level-buttons');

const screenMenu = document.getElementById('screen-menu');
const screenPaused = document.getElementById('screen-paused');
const screenGameover = document.getElementById('screen-gameover');
const screenVictory = document.getElementById('screen-victory');

const victoryLevelNameEl = document.getElementById('victory-level-name');
const victoryScoreEl = document.getElementById('victory-score');
const victoryBestEl = document.getElementById('victory-best');

const btnPlay = document.getElementById('btn-play');
const btnResume = document.getElementById('btn-resume');
const btnRestartPause = document.getElementById('btn-restart-pause');
const btnRetry = document.getElementById('btn-retry');
const btnMenu = document.getElementById('btn-menu');
const btnNext = document.getElementById('btn-next');
const btnRetryVictory = document.getElementById('btn-retry-victory');
const btnMenuVictory = document.getElementById('btn-menu-victory');
const btnMenuPause = document.getElementById('btn-menu-pause');

// --- Sistemas ---
const renderer = createRenderer(canvas);
const input = createInput();
const cam = createCamera(canvas);
const particles = createParticles(renderer, 200);
const screens = createScreens();
const audio = createAudio();
const background = createBackground(renderer, canvas);

// --- Progreso y récords ---
let maxUnlocked = getItem('maxUnlocked', 0); // índice del nivel máximo desbloqueado (0-based)
let bestByLevel = getItem('bestByLevel', {}); // { "0": 5, "1": 8, ... }
let currentLevelIndex = 0;

// --- Estado del nivel actual (se recrea al cargar nivel) ---
let level = null;
let playerCtl = null;
let hazards = null;
let collectibles = null;

const MAX_LIVES = 3;
let lives = MAX_LIVES;
let globalTime = 0;
let lastCollectCount = 0;

// --- Mute persistente ---
let muted = getItem('muted', false);
if (muted) {
  audio.setMuted(true);
  if (muteBtn) {
    muteBtn.textContent = '🔇';
    muteBtn.classList.add('muted');
  }
}

// --- Funciones de nivel ---
function loadLevel(index) {
  const data = LEVELS[index];
  if (!data) return;

  currentLevelIndex = index;

  // Validar al cargar
  validateLevel(data.rows, data.name);

  level = createLevel(data.rows);
  playerCtl = createPlayer(renderer, level);
  hazards = createHazards(renderer, level);
  collectibles = createCollectibles(renderer, level, particles);
  lastCollectCount = 0;
  lives = MAX_LIVES;

  // Conectar eventos del jugador
  playerCtl.events.onJump = (player) => {
    audio.sfx.jump();
    for (let i = 0; i < 6; i++) {
      particles.spawn({
        x: player.x + (Math.random() * 2 - 1) * 6,
        y: player.y + player.h / 2,
        vx: (Math.random() * 2 - 1) * 40,
        vy: Math.random() * 20,
        life: 0.25 + Math.random() * 0.15,
        size: 2,
        color: renderer.palette.neonCyan,
        gravity: 200,
      });
    }
  };

  playerCtl.events.onLand = (player, fallSpeed) => {
    const impact = Math.min(1, fallSpeed / 500);
    if (impact < 0.15) return;
    audio.sfx.land(impact);
    const count = Math.round(4 + 8 * impact);
    for (let i = 0; i < count; i++) {
      particles.spawn({
        x: player.x + (Math.random() * 2 - 1) * 8,
        y: player.y + player.h / 2,
        vx: (Math.random() * 2 - 1) * 60 * impact,
        vy: -Math.random() * 40 * impact,
        life: 0.3 + Math.random() * 0.2,
        size: 2,
        color: renderer.palette.neonViolet,
        gravity: 300,
      });
    }
    if (impact > 0.4) cam.shake(3 * impact, 0.12);
  };

  playerCtl.events.onDeath = (player) => {
    audio.sfx.death();
    for (let i = 0; i < 20; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 120;
      particles.spawn({
        x: player.x,
        y: player.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.4 + Math.random() * 0.3,
        size: 2,
        color: i % 2 === 0 ? renderer.palette.bloodRed : renderer.palette.neonMagenta,
        gravity: 150,
      });
    }
    cam.shake(6, 0.25);

    lives = Math.max(0, lives - 1);
    renderLives();

    if (lives <= 0) {
      checkBest();
      if (gameoverScoreEl) {
        gameoverScoreEl.textContent = `${collectibles.getCount()} orbes`;
      }
      screens.set(SCREEN.GAMEOVER);
    }
  };

  playerCtl.events.onRespawn = (player) => {
    audio.sfx.respawn();
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      particles.spawn({
        x: player.x,
        y: player.y,
        vx: Math.cos(ang) * 80,
        vy: Math.sin(ang) * 80,
        life: 0.3,
        size: 2,
        color: renderer.palette.neonCyan,
        gravity: 0,
      });
    }
  };

  // Cámara inicial centrada en el jugador
  cam.camera.x = Math.max(0, playerCtl.player.x - canvas.width / 2);
  cam.camera.y = Math.max(0, playerCtl.player.y - canvas.height / 2);

  updateScoreDisplay();
  renderLives();
  renderLevelButtons();
}

function resetRun() {
  checkBest();
  lives = MAX_LIVES;
  renderLives();
  playerCtl.respawn();
  collectibles.reset();
  lastCollectCount = 0;
  updateScoreDisplay();
  hazards.reset();
}

// --- Puntuación / récord por nivel ---
function updateScoreDisplay() {
  if (scoreEl && collectibles) {
    scoreEl.textContent = `${collectibles.getCount()} / ${collectibles.getTotal()}`;
  }
  if (bestEl) {
    bestEl.textContent = bestByLevel[currentLevelIndex] || 0;
  }
}

function checkBest() {
  if (!collectibles) return;
  const count = collectibles.getCount();
  const prev = bestByLevel[currentLevelIndex] || 0;
  if (count > prev) {
    bestByLevel[currentLevelIndex] = count;
    setItem('bestByLevel', bestByLevel);
    if (bestEl) bestEl.textContent = count;
  }
}

// --- Vidas ---
function renderLives() {
  if (!livesContainer) return;
  livesContainer.innerHTML = '';
  for (let i = 0; i < MAX_LIVES; i++) {
    const el = document.createElement('div');
    el.className = 'life-icon' + (i >= lives ? ' lost' : '');
    livesContainer.appendChild(el);
  }
}

// --- Selector de nivel ---
function renderLevelButtons() {
  if (!levelButtonsEl) return;
  levelButtonsEl.innerHTML = '';
  for (let i = 0; i < LEVELS.length; i++) {
    const btn = document.createElement('button');
    btn.className = 'level-btn' + (i > maxUnlocked ? ' locked' : '');
    btn.textContent = i + 1;
    btn.title = LEVELS[i].name;
    if (i <= maxUnlocked) {
      btn.addEventListener('click', () => {
        audio.resume();
        audio.sfx.click();
        loadLevel(i);
        screens.set(SCREEN.PLAYING);
        if (!audio.isMuted()) audio.startMusic();
      });
    }
    levelButtonsEl.appendChild(btn);
  }
}

// --- Pantallas ---
const screenEls = {
  [SCREEN.MENU]: screenMenu,
  [SCREEN.PAUSED]: screenPaused,
  [SCREEN.GAMEOVER]: screenGameover,
  victory: screenVictory,
};

function applyScreen(next) {
  for (const [state, el] of Object.entries(screenEls)) {
    if (el) el.classList.toggle('active', state === next);
  }
}

screens.onChange((next) => {
  applyScreen(next);
  if (next === SCREEN.MENU) renderLevelButtons();
});

// --- Botones ---
function onButton(el, fn) {
  if (!el) return;
  el.addEventListener('click', (e) => {
    e.preventDefault();
    audio.resume();
    audio.sfx.click();
    fn();
  });
  el.addEventListener('touchstart', (e) => {
    e.preventDefault();
    audio.resume();
    audio.sfx.click();
    fn();
  }, { passive: false });
}

onButton(btnPlay, () => {
  loadLevel(maxUnlocked);
  audio.startMusic();
  screens.set(SCREEN.PLAYING);
});

onButton(btnResume, () => {
  screens.set(SCREEN.PLAYING);
});

onButton(btnRestartPause, () => {
  resetRun();
  screens.set(SCREEN.PLAYING);
});

onButton(btnRetry, () => {
  resetRun();
  screens.set(SCREEN.PLAYING);
});

onButton(btnMenu, () => {
  screens.set(SCREEN.MENU);
});

onButton(btnNext, () => {
  const nextIndex = currentLevelIndex + 1;
  if (nextIndex < LEVELS.length) {
    loadLevel(nextIndex);
    screens.set(SCREEN.PLAYING);
  } else {
    // Último nivel completado: volver al menú
    screens.set(SCREEN.MENU);
  }
});

onButton(btnRetryVictory, () => {
  resetRun();
  screens.set(SCREEN.PLAYING);
});

onButton(btnMenuVictory, () => {
  screens.set(SCREEN.MENU);
});

onButton(btnMenuPause, () => {
  screens.set(SCREEN.MENU);
});

// --- Botón de mute ---
if (muteBtn) {
  const toggle = (e) => {
    e.preventDefault();
    audio.resume();
    const isMuted = audio.toggleMute();
    muted = isMuted;
    setItem('muted', muted);
    muteBtn.textContent = isMuted ? '🔇' : '🔊';
    muteBtn.classList.toggle('muted', isMuted);
  };
  muteBtn.addEventListener('click', toggle);
  muteBtn.addEventListener('touchstart', toggle, { passive: false });
}

// --- Inicializar ---
loadLevel(0);
renderLevelButtons();
updateScoreDisplay();
renderLives();
loading.classList.add('hidden');
applyScreen(SCREEN.MENU);

// --- Bucle principal ---
function update(dt) {
  globalTime += dt;
  background.update(dt);

  if (input.state.pausePressed) {
    audio.sfx.pause();
    if (screens.current === SCREEN.PLAYING) {
      screens.set(SCREEN.PAUSED);
    } else if (screens.current === SCREEN.PAUSED) {
      screens.set(SCREEN.PLAYING);
    }
  }

  if (input.state.confirmPressed && screens.current === SCREEN.MENU) {
    audio.resume();
    loadLevel(maxUnlocked);
    audio.startMusic();
    screens.set(SCREEN.PLAYING);
  }

  if (input.state.restartPressed && screens.current === SCREEN.PLAYING) {
    resetRun();
  }

  if (screens.current === SCREEN.PLAYING) {
    playerCtl.update(dt, input);
    hazards.update(dt);
    collectibles.update(dt, playerCtl.player);
    checkCollectAudio();
    particles.update(dt);
    cam.update(dt, playerCtl.player, level);

    if (!playerCtl.player.dead) {
      const p = playerCtl.player;
      const halfW = p.w / 2;
      const halfH = p.h / 2;
      const left = p.x - halfW;
      const right = p.x + halfW;
      const bottom = p.y + halfH;
      const top = p.y - halfH;

      const hitSpikes =
        level.isHazardAtPixel(left + 1, bottom - 1) ||
        level.isHazardAtPixel(right - 1, bottom - 1) ||
        level.isHazardAtPixel(left + 1, top + 1) ||
        level.isHazardAtPixel(right - 1, top + 1) ||
        level.isHazardAtPixel(p.x, bottom - 1);

      if (hitSpikes) playerCtl.kill();

      const hitEnemy = hazards.collideWith({ x: p.x, y: p.y, w: p.w, h: p.h });
      if (hitEnemy) playerCtl.kill();

      // Meta
      if (level.goal) {
        const gx = level.goal.x;
        const gy = level.goal.y;
        if (Math.abs(gx - p.x) < 12 && Math.abs(gy - p.y) < 20) {
          checkBest();

          // Desbloquear siguiente nivel
          const nextIndex = currentLevelIndex + 1;
          if (nextIndex < LEVELS.length && nextIndex > maxUnlocked) {
            maxUnlocked = nextIndex;
            setItem('maxUnlocked', maxUnlocked);
          }

          // Preparar pantalla de victoria
          if (victoryLevelNameEl) {
            victoryLevelNameEl.textContent = `Nivel ${currentLevelIndex + 1}: ${LEVELS[currentLevelIndex].name}`;
          }
          if (victoryScoreEl) {
            victoryScoreEl.textContent = `${collectibles.getCount()} orbes`;
          }
          if (victoryBestEl) {
            victoryBestEl.textContent = `Récord: ${bestByLevel[currentLevelIndex] || 0}`;
          }

          // Si es el último nivel, cambiar texto del botón
          if (nextIndex >= LEVELS.length) {
            if (btnNext) btnNext.textContent = 'VOLVER AL MENÚ';
          } else {
            if (btnNext) btnNext.textContent = 'SIGUIENTE NIVEL';
          }

          screens.set('victory');
        }
      }
    }

    updateScoreDisplay();
  } else {
    particles.update(dt);
  }

  input.endFrame();
}

function checkCollectAudio() {
  if (!collectibles) return;
  const c = collectibles.getCount();
  if (c > lastCollectCount) {
    audio.sfx.collect();
    lastCollectCount = c;
  }
}

function render() {
  const renderCam = cam.getRenderCamera();
  const zoom = cam.camera.zoom;

  // El fondo se dibuja SIN zoom (usa su propio parallax con camera.x).
  // Si quieres que el fondo también se acerque, aplica zoom antes.
  background.render(cam.camera, globalTime);

  // Aplicar zoom al contexto para el mundo
  renderer.ctx.save();
  renderer.ctx.scale(zoom, zoom);

  // A partir de aquí, todo se dibuja en coordenadas de mundo escaladas.
  // Los módulos siguen restando camera.x/y como siempre.
  // Pero OJO: el ancho/alto del canvas en coordenadas de mundo ahora es
  // canvas.width/zoom y canvas.height/zoom. Los módulos que usan
  // `canvas.width` para calcular rangos visibles deben usar el viewport escalado.
  renderLevel(renderer, level, renderCam, globalTime);
  hazards.render(renderCam);
  collectibles.render(renderCam);
  playerCtl.render(renderCam);
  particles.render(renderCam);

  renderer.ctx.restore();

  if (screens.current === SCREEN.PLAYING) {
    renderer.text('R = reiniciar', canvas.width - 50, canvas.height - 10, {
      color: renderer.palette.neonViolet,
      size: 9,
      align: 'right',
    });
  }
}

let fpsTimer = 0;

const loop = createLoop({
  update,
  render,
});

loop.start();