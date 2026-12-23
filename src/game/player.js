// game/player.js
// Jugador con física, colisiones, coyote time, jump buffer,
// salto variable, squash & stretch, eventos y render con silueta animada.

import { TILE_SIZE } from './tiles.js';

export function createPlayer(renderer, level) {
  const player = {
    x: level.spawn.x,
    y: level.spawn.y,
    w: 14,
    h: 22,
    vx: 0,
    vy: 0,
    onGround: false,
    facing: 1,
    scaleX: 1,
    scaleY: 1,
    dead: false,
    respawnTimer: 0,
    // Animación
    animState: 'idle',   // idle | run | jump | fall
    animTime: 0,
    blinkTimer: 0,
    isBlinking: false,
  };

  const GRAVITY = 900;
  const MAX_FALL_SPEED = 600;
  const MOVE_ACCEL = 1400;
  const MAX_SPEED = 150;
  const FRICTION = 1200;
  const JUMP_VELOCITY = -380;
  const JUMP_CUT_MULT = 0.5;

  const COYOTE_TIME = 0.1;
  const JUMP_BUFFER_TIME = 0.12;
  let coyoteTimer = 0;
  let jumpBufferTimer = 0;

  const events = {
    onJump: null,
    onLand: null,
    onDeath: null,
    onRespawn: null,
  };

  // --- Colisiones (igual que antes) ---
  function moveX(dt) {
    player.x += player.vx * dt;

    const halfW = player.w / 2;
    const halfH = player.h / 2;
    const top = player.y - halfH;
    const bottom = player.y + halfH;

    const tyMin = Math.floor(top / TILE_SIZE);
    const tyMax = Math.floor((bottom - 0.001) / TILE_SIZE);

    if (player.vx > 0) {
      const tx = Math.floor((player.x + halfW) / TILE_SIZE);
      for (let ty = tyMin; ty <= tyMax; ty++) {
        if (level.isSolidAt(tx, ty)) {
          player.x = tx * TILE_SIZE - halfW - 0.001;
          player.vx = 0;
          break;
        }
      }
    } else if (player.vx < 0) {
      const tx = Math.floor((player.x - halfW) / TILE_SIZE);
      for (let ty = tyMin; ty <= tyMax; ty++) {
        if (level.isSolidAt(tx, ty)) {
          player.x = (tx + 1) * TILE_SIZE + halfW + 0.001;
          player.vx = 0;
          break;
        }
      }
    }

    if (player.x < halfW) {
      player.x = halfW;
      if (player.vx < 0) player.vx = 0;
    }
    const maxX = level.pixelWidth - halfW;
    if (player.x > maxX) {
      player.x = maxX;
      if (player.vx > 0) player.vx = 0;
    }
  }

  function moveY(dt) {
    const wasOnGround = player.onGround;
    const fallSpeed = player.vy;

    player.y += player.vy * dt;

    const halfW = player.w / 2;
    const halfH = player.h / 2;
    const left = player.x - halfW;
    const right = player.x + halfW;

    const txMin = Math.floor(left / TILE_SIZE);
    const txMax = Math.floor((right - 0.001) / TILE_SIZE);

    player.onGround = false;

    if (player.vy > 0) {
      const ty = Math.floor((player.y + halfH) / TILE_SIZE);
      for (let tx = txMin; tx <= txMax; tx++) {
        if (level.isSolidAt(tx, ty)) {
          player.y = ty * TILE_SIZE - halfH - 0.001;
          player.vy = 0;
          player.onGround = true;
          break;
        }
      }
    } else if (player.vy < 0) {
      const ty = Math.floor((player.y - halfH) / TILE_SIZE);
      for (let tx = txMin; tx <= txMax; tx++) {
        if (level.isSolidAt(tx, ty)) {
          player.y = (ty + 1) * TILE_SIZE + halfH + 0.001;
          player.vy = 0;
          break;
        }
      }
    }

    if (player.onGround && !wasOnGround) {
      const impact = Math.min(1, fallSpeed / 500);
      // Squash más visible que antes
      player.scaleX = 1 + 0.45 * impact;
      player.scaleY = 1 - 0.45 * impact;
      if (events.onLand) events.onLand(player, fallSpeed);
    }
  }

  function update(dt, input) {
    if (player.dead) {
      player.respawnTimer -= dt;
      if (player.respawnTimer <= 0) {
        respawn();
      }
      return;
    }

    const s = input.state;

    // Horizontal
    if (s.left && !s.right) {
      player.vx -= MOVE_ACCEL * dt;
    } else if (s.right && !s.left) {
      player.vx += MOVE_ACCEL * dt;
    } else {
      if (player.vx > 0) player.vx = Math.max(0, player.vx - FRICTION * dt);
      else if (player.vx < 0) player.vx = Math.min(0, player.vx + FRICTION * dt);
    }
    if (player.vx > MAX_SPEED) player.vx = MAX_SPEED;
    if (player.vx < -MAX_SPEED) player.vx = -MAX_SPEED;

    // Coyote
    if (player.onGround) {
      coyoteTimer = COYOTE_TIME;
    } else {
      coyoteTimer = Math.max(0, coyoteTimer - dt);
    }

    // Buffer
    if (s.jumpPressed) {
      jumpBufferTimer = JUMP_BUFFER_TIME;
    } else {
      jumpBufferTimer = Math.max(0, jumpBufferTimer - dt);
    }

    // Salto
    if (jumpBufferTimer > 0 && coyoteTimer > 0) {
      player.vy = JUMP_VELOCITY;
      player.onGround = false;
      coyoteTimer = 0;
      jumpBufferTimer = 0;

      // Stretch más visible al saltar
      player.scaleX = 0.7;
      player.scaleY = 1.4;

      if (events.onJump) events.onJump(player);
    }

    // Salto variable
    if (!s.jumpHeld && player.vy < 0) {
      player.vy *= JUMP_CUT_MULT;
    }

    // Gravedad
    player.vy += GRAVITY * dt;
    if (player.vy > MAX_FALL_SPEED) player.vy = MAX_FALL_SPEED;

    // Mover
    moveX(dt);
    moveY(dt);

    // Kill plane
    if (player.y > level.pixelHeight + 50) {
      kill();
    }

    // Dirección
    if (player.vx > 0) player.facing = 1;
    else if (player.vx < 0) player.facing = -1;

    // Recuperar squash & stretch
    const recover = 1 - Math.exp(-12 * dt);
    player.scaleX += (1 - player.scaleX) * recover;
    player.scaleY += (1 - player.scaleY) * recover;

    // --- Estado de animación ---
    if (!player.onGround) {
      player.animState = player.vy < 0 ? 'jump' : 'fall';
    } else if (Math.abs(player.vx) > 10) {
      player.animState = 'run';
    } else {
      player.animState = 'idle';
    }

    player.animTime += dt;

    // Parpadeo en idle
    if (player.animState === 'idle') {
      player.blinkTimer += dt;
      if (player.blinkTimer > 2.5) {
        player.isBlinking = true;
        if (player.blinkTimer > 2.65) {
          player.isBlinking = false;
          player.blinkTimer = 0;
        }
      }
    } else {
      player.isBlinking = false;
      player.blinkTimer = 0;
    }
  }

  function kill() {
    if (player.dead) return;
    player.dead = true;
    player.respawnTimer = 0.35;
    if (events.onDeath) events.onDeath(player);
  }

  function respawn() {
    player.dead = false;
    player.x = level.spawn.x;
    player.y = level.spawn.y;
    player.vx = 0;
    player.vy = 0;
    player.scaleX = 1;
    player.scaleY = 1;
    player.animState = 'idle';
    player.animTime = 0;
    if (events.onRespawn) events.onRespawn(player);
  }

  // --- Render con silueta y animaciones ---
  function render(camera) {
    const palette = renderer.palette;
    const halfW = player.w / 2;
    const halfH = player.h / 2;

    // Colores del personaje
    const BODY = '#1a1a2e';
    const CAPE = '#0f0f1e';
    const OUTLINE = palette.neonCyan;
    const EYE = palette.neonCyan;
    const EYE_CORE = palette.white;
    const ACCENT = palette.neonMagenta;
    const CAPE_EDGE = palette.neonViolet;

    // Centro del dibujo (con squash & stretch aplicado)
    const cx = player.x;
    const cy = player.y;
    const sx = player.scaleX;
    const sy = player.scaleY;

    // Helper: rect en coordenadas locales (relativas al centro), escalado y con facing
    function localRect(lx, ly, lw, lh, color) {
      // lx,ly = esquina superior izquierda local (respecto al centro, sin escalar)
      // Aplicamos facing al eje X (si mira izquierda, espejamos)
      const fx = player.facing === 1 ? lx : -(lx + lw);
      const wx = cx + fx * sx;
      const wy = cy + ly * sy;
      renderer.rectWorld(wx, wy, lw * sx, lh * sy, color, camera);
    }

    // --- Animación: offsets según estado ---
    let bodyTilt = 0;       // inclinación (no usamos rotación real, solo offset)
    let legPhase = 0;       // fase de piernas al correr
    let capeWave = 0;       // ondulación de capa
    let capeLift = 0;       // capa hacia arriba al caer
    let breathe = 0;        // respiración en idle

    if (player.animState === 'run') {
      legPhase = Math.sin(player.animTime * 18);
      capeWave = Math.sin(player.animTime * 12) * 2;
      bodyTilt = 1.5; // ligera inclinación hacia adelante
    } else if (player.animState === 'idle') {
      breathe = Math.sin(player.animTime * 2.5) * 0.5;
      capeWave = Math.sin(player.animTime * 3) * 0.8;
    } else if (player.animState === 'jump') {
      capeWave = -1.5; // capa hacia abajo
    } else if (player.animState === 'fall') {
      capeLift = -2;   // capa hacia arriba
      capeWave = Math.sin(player.animTime * 20) * 1.5;
    }

    // --- CAPA (detrás de todo) ---
    // Rectángulo oscuro que sobresale por detrás del cuerpo
    localRect(-halfW - 3 + capeWave, -halfH + 4 + capeLift, 6, player.h - 6, CAPE);
    // Borde violeta de la capa (línea fina)
    localRect(-halfW - 3 + capeWave, -halfH + 4 + capeLift, 6, 1.5, CAPE_EDGE);

    // --- PIERNAS ---
    // Dos piernas que alternan al correr
    const legOffsetL = player.animState === 'run' ? legPhase * 2 : 0;
    const legOffsetR = player.animState === 'run' ? -legPhase * 2 : 0;
    const legTop = halfH - 7; // parte superior de las piernas (local)
    localRect(-halfW + 2, legTop + legOffsetL, 4, 7, BODY);
    localRect(halfW - 6, legTop + legOffsetR, 4, 7, BODY);

    // --- TORSO ---
    localRect(-halfW + bodyTilt, -halfH + 7 + breathe, player.w, 12, BODY);
    // Acento magenta en el pecho
    localRect(-1.5, -halfH + 11 + breathe, 3, 4, ACCENT);
    // Brillo cian en el borde superior del torso
    localRect(-halfW + bodyTilt, -halfH + 7 + breathe, player.w, 1.5, OUTLINE);

    // --- CABEZA ---
    localRect(-halfW + 2 + bodyTilt, -halfH + 1 + breathe, player.w - 4, 6, BODY);
    // Contorno cian sutil de la cabeza (parte superior)
    localRect(-halfW + 2 + bodyTilt, -halfH + 1 + breathe, player.w - 4, 1, OUTLINE);

    // --- OJOS ---
    if (!player.isBlinking) {
      const eyeY = -halfH + 3 + breathe;
      const eyeSize = 2;
      const eyeGap = 2;
      // Los ojos miran hacia la dirección de facing
      const eyeShift = player.facing * 1;
      // Ojo izquierdo
      localRect(-halfW + 4 + bodyTilt + eyeShift, eyeY, eyeSize, eyeSize, EYE);
      localRect(-halfW + 4 + bodyTilt + eyeShift, eyeY, eyeSize, 1, EYE_CORE);
      // Ojo derecho
      localRect(-halfW + 4 + eyeSize + eyeGap + bodyTilt + eyeShift, eyeY, eyeSize, eyeSize, EYE);
      localRect(-halfW + 4 + eyeSize + eyeGap + bodyTilt + eyeShift, eyeY, eyeSize, 1, EYE_CORE);
    } else {
      // Parpadeo: línea fina
      const eyeY = -halfH + 4 + breathe;
      localRect(-halfW + 4 + bodyTilt, eyeY, player.w - 8, 1, EYE);
    }
  }

  return { player, update, render, events, kill, respawn };
}