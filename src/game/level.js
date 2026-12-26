// game/level.js
// Nivel desde array de strings. Calcula tamaño, spawn, enemigos y expone tiles.

import { TILE_SIZE, isSolid, tileColor, isHazard, isEnemySpawn, isCollectible, isGoal } from './tiles.js';

export function createLevel(rows) {
  const height = rows.length;
  const width = Math.max(...rows.map((r) => r.length));
  const grid = rows.map((r) => r.padEnd(width, '.'));

  let spawn = { x: TILE_SIZE * 2, y: TILE_SIZE * 2 };
  let goal = null;
  const enemySpawns = [];
  const collectibleSpawns = [];

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const ch = grid[y][x];
      if (ch === 'P') {
        spawn = {
          x: x * TILE_SIZE + TILE_SIZE / 2,
          y: y * TILE_SIZE + TILE_SIZE / 2,
        };
        grid[y] = grid[y].substring(0, x) + '.' + grid[y].substring(x + 1);
      } else if (isEnemySpawn(ch)) {
        enemySpawns.push({
          x: x * TILE_SIZE + TILE_SIZE / 2,
          y: y * TILE_SIZE + TILE_SIZE / 2,
        });
        grid[y] = grid[y].substring(0, x) + '.' + grid[y].substring(x + 1);
      } else if (isCollectible(ch)) {
        collectibleSpawns.push({
          x: x * TILE_SIZE + TILE_SIZE / 2,
          y: y * TILE_SIZE + TILE_SIZE / 2,
        });
        grid[y] = grid[y].substring(0, x) + '.' + grid[y].substring(x + 1);
      } else if (isGoal(ch)) {
        goal = {
          x: x * TILE_SIZE + TILE_SIZE / 2,
          y: y * TILE_SIZE + TILE_SIZE / 2,
        };
        grid[y] = grid[y].substring(0, x) + '.' + grid[y].substring(x + 1);
      }
    }
  }

  return {
    grid,
    width,
    height,
    pixelWidth: width * TILE_SIZE,
    pixelHeight: height * TILE_SIZE,
    spawn,
    enemySpawns,
    collectibleSpawns,
    goal,

    tileAt(tx, ty) {
      if (tx < 0 || ty < 0 || tx >= width || ty >= height) return '.';
      return grid[ty][tx];
    },

    isSolidAt(tx, ty) {
      return isSolid(this.tileAt(tx, ty));
    },

    isHazardAt(tx, ty) {
      return isHazard(this.tileAt(tx, ty));
    },

    isHazardAtPixel(px, py) {
      const tx = Math.floor(px / TILE_SIZE);
      const ty = Math.floor(py / TILE_SIZE);
      return this.isHazardAt(tx, ty);
    },
  };
}

// --- Render de tiles con estética cyberpunk-gótica ---
export function renderLevel(renderer, level, camera, time = 0) {

  const { ctx, canvas } = renderer;
  const zoom = camera.zoom || 1;
  const viewW = canvas.width / zoom;
  const viewH = canvas.height / zoom;

  const startX = Math.max(0, Math.floor(camera.x / TILE_SIZE));
  const startY = Math.max(0, Math.floor(camera.y / TILE_SIZE));
  const endX = Math.min(level.width, Math.ceil((camera.x + viewW) / TILE_SIZE));
  const endY = Math.min(level.height, Math.ceil((camera.y + viewH) / TILE_SIZE));


  for (let ty = startY; ty < endY; ty++) {
    for (let tx = startX; tx < endX; tx++) {
      const char = level.tileAt(tx, ty);
      if (char === '.') continue;

      const screenX = tx * TILE_SIZE - camera.x;
      const screenY = ty * TILE_SIZE - camera.y;

      if (isSolid(char)) {
        // Distinguir tipo de sólido por color (tiles.js)
        const baseColor = tileColor(char);
        drawSolidTile(ctx, screenX, screenY, char, baseColor, level, tx, ty);
      } else if (isHazard(char)) {
        drawSpikeTile(ctx, screenX, screenY, time, tx, ty);
      }
    }
  }

  // Meta: portal brillante
  if (level.goal) {
    const gx = level.goal.x - camera.x;
    const gy = level.goal.y - camera.y;

    // Halo exterior pulsante
    const pulse = 0.5 + 0.5 * Math.sin(time * 3);
    ctx.globalAlpha = 0.25 + 0.25 * pulse;
    ctx.fillStyle = '#00e5ff';
    ctx.fillRect(gx - 14, gy - 22, 28, 44);

    // Cuerpo del portal
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#0a0a14';
    ctx.fillRect(gx - 8, gy - 16, 16, 32);

    // Borde cian
    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 2;
    ctx.strokeRect(gx - 8, gy - 16, 16, 32);

    // Núcleo magenta
    ctx.fillStyle = '#ff2a6d';
    ctx.fillRect(gx - 3, gy - 10, 6, 20);

    // Línea de brillo interior
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.fillRect(gx - 1, gy - 14, 2, 28);
  }
}

// --- Validador de niveles ---
// Revisa que el nivel sea jugable y avisa en consola si algo falla.
// No bloquea la carga; solo advierte para que el diseñador lo corrija.

export function validateLevel(rows, name = '?') {
  const warnings = [];
  const height = rows.length;
  const width = Math.max(...rows.map((r) => r.length));
  const grid = rows.map((r) => r.padEnd(width, '.'));

  let spawnCount = 0;
  let goalCount = 0;
  let spawnPos = null;
  let goalPos = null;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const ch = grid[y][x];
      if (ch === 'P') {
        spawnCount++;
        spawnPos = { x, y };
      } else if (ch === 'M') {
        goalCount++;
        goalPos = { x, y };
      } else if (ch === '^' || ch === 'E') {
        // Debe tener suelo debajo (# o =)
        const below = y + 1 < height ? grid[y + 1][x] : '.';
        if (below !== '#' && below !== '=') {
          warnings.push(`[${name}] '${ch}' en (${x},${y}) no tiene suelo debajo (abajo: '${below}')`);
        }
      }
    }
  }

  if (spawnCount !== 1) warnings.push(`[${name}] Debe haber exactamente un 'P' (hay ${spawnCount})`);
  if (goalCount !== 1) warnings.push(`[${name}] Debe haber exactamente un 'M' (hay ${goalCount})`);

  // Alcanzabilidad: BFS desde spawn por tiles no sólidos (el jugador puede caer,
  // pero no atravesar sólidos). Simplificación: consideramos transitable todo
  // lo que no sea '#' o '='. La meta debe ser alcanzable.
  if (spawnPos && goalPos) {
    const visited = new Set();
    const queue = [spawnPos];
    const key = (p) => `${p.x},${p.y}`;
    visited.add(key(spawnPos));

    while (queue.length) {
      const { x, y } = queue.shift();
      if (x === goalPos.x && y === goalPos.y) break;

      // Vecinos: izquierda, derecha, arriba, abajo
      const neighbors = [
        { x: x - 1, y },
        { x: x + 1, y },
        { x, y: y - 1 },
        { x, y: y + 1 },
      ];
      for (const n of neighbors) {
        if (n.x < 0 || n.y < 0 || n.x >= width || n.y >= height) continue;
        const k = key(n);
        if (visited.has(k)) continue;
        const ch = grid[n.y][n.x];
        if (ch === '#' || ch === '=') continue; // sólido, no transitable en BFS
        visited.add(k);
        queue.push(n);
      }
    }

    if (!visited.has(key(goalPos))) {
      warnings.push(`[${name}] La meta 'M' en (${goalPos.x},${goalPos.y}) no es alcanzable desde el spawn 'P' (BFS)`);
    }
  }

  if (warnings.length) {
    console.warn(`⚠️ Validador de nivel "${name}":`);
    for (const w of warnings) console.warn('  ' + w);
  } else {
    console.log(`✅ Nivel "${name}" validado correctamente.`);
  }

  return warnings;
}

function drawSolidTile(ctx, x, y, char, baseColor, level, tx, ty) {
  const TS = TILE_SIZE;

  if (char === '=') {
    // Plataforma: cuerpo semitransparente violeta + borde superior neón
    ctx.fillStyle = 'rgba(26, 16, 48, 0.75)';
    ctx.fillRect(x, y, TS, TS);

    // Borde superior brillante (superficie transitable)
    ctx.fillStyle = '#a855f7';
    ctx.fillRect(x, y, TS, 2);

    // Línea de brillo interior
    ctx.fillStyle = 'rgba(168, 85, 247, 0.35)';
    ctx.fillRect(x, y + 2, TS, 1);

    // Detalle: pequeño trazo vertical cada cierto tile (alternando)
    if ((tx + ty) % 2 === 0) {
      ctx.fillStyle = 'rgba(168, 85, 247, 0.15)';
      ctx.fillRect(x + TS - 3, y + 4, 1, TS - 6);
    }
    return;
  }

  // Sólido '#': bloque oscuro con borde cian y paneles
  ctx.fillStyle = '#14142a';
  ctx.fillRect(x, y, TS, TS);

  // Borde superior cian (si no hay sólido encima)
  const above = level.isSolidAt(tx, ty - 1);
  if (!above) {
    ctx.fillStyle = '#00e5ff';
    ctx.fillRect(x, y, TS, 2);
    // Brillo sutil debajo del borde
    ctx.fillStyle = 'rgba(0, 229, 255, 0.25)';
    ctx.fillRect(x, y + 2, TS, 1);
  }

  // Borde izquierdo cian tenue (si no hay sólido a la izquierda)
  const left = level.isSolidAt(tx - 1, ty);
  if (!left) {
    ctx.fillStyle = 'rgba(0, 229, 255, 0.5)';
    ctx.fillRect(x, y, 1, TS);
  }

  // Borde derecho cian tenue (si no hay sólido a la derecha)
  const right = level.isSolidAt(tx + 1, ty);
  if (!right) {
    ctx.fillStyle = 'rgba(0, 229, 255, 0.3)';
    ctx.fillRect(x + TS - 1, y, 1, TS);
  }

  // Líneas internas de "panel" (sutiles)
  ctx.fillStyle = 'rgba(31, 31, 63, 0.9)';
  // Línea horizontal en el tercio superior
  ctx.fillRect(x + 3, y + 6, TS - 6, 1);
  // Línea vertical descentrada
  ctx.fillRect(x + TS - 5, y + 3, 1, TS - 6);

  // Pequeño brillo en esquina superior izquierda (solo si hay borde superior)
  if (!above) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.fillRect(x + 2, y + 3, 2, 1);
  }
}

function drawSpikeTile(ctx, x, y, time, tx, ty) {
  const TS = TILE_SIZE;

  // Base oscura
  ctx.fillStyle = '#2a0a0a';
  ctx.fillRect(x, y + TS - 4, TS, 4);

  // Pulso de brillo (seno lento, desfasado por tile para que no pulsen todos igual)
  const pulse = 0.5 + 0.5 * Math.sin(time * 3 + tx * 0.7 + ty * 1.1);

  // Tres triángulos rojos
  const baseY = y + TS - 4;
  const spikeW = TS / 3;

  for (let i = 0; i < 3; i++) {
    const sx = x + i * spikeW;

    // Triángulo principal
    ctx.fillStyle = '#ff3b3b';
    ctx.beginPath();
    ctx.moveTo(sx, baseY);
    ctx.lineTo(sx + spikeW / 2, y);
    ctx.lineTo(sx + spikeW, baseY);
    ctx.closePath();
    ctx.fill();

    // Núcleo brillante (más claro, con pulso)
    ctx.fillStyle = `rgba(255, 128, 128, ${0.5 + 0.5 * pulse})`;
    ctx.beginPath();
    ctx.moveTo(sx + spikeW * 0.25, baseY);
    ctx.lineTo(sx + spikeW / 2, y + TS * 0.35);
    ctx.lineTo(sx + spikeW * 0.75, baseY);
    ctx.closePath();
    ctx.fill();
  }

  // Brillo superior tenue en la punta central
  ctx.globalAlpha = 0.35 + 0.35 * pulse;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x + TS / 2 - 1, y, 2, 2);
  ctx.globalAlpha = 1;
}