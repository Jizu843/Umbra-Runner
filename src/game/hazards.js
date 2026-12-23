// game/hazards.js
// Enemigos que patrullan. Matan al contacto con el jugador.

import { TILE_SIZE } from './tiles.js';

export function createHazards(renderer, level) {
  const enemies = level.enemySpawns.map((sp) => ({
    x: sp.x,
    y: sp.y,
    w: 14,
    h: 14,
    vx: 40, // px/s
    dir: 1, // 1 derecha, -1 izquierda
  }));

  const SPEED = 40;

  function update(dt) {
  for (const e of enemies) {
    const halfW = e.w / 2;
    const halfH = e.h / 2;

    let nextX = e.x + e.dir * SPEED * dt;

    const frontX = nextX + e.dir * (halfW + 1);
    const footY = e.y + halfH + 1;
    const midY = e.y;

    const txFront = Math.floor(frontX / TILE_SIZE);
    const tyFoot = Math.floor(footY / TILE_SIZE);
    const tyMid = Math.floor(midY / TILE_SIZE);

    const wallAhead = level.isSolidAt(txFront, tyMid);
    const groundAhead = level.isSolidAt(txFront, tyFoot);
    const spikeAhead = level.isHazardAt(txFront, tyMid) || level.isHazardAt(txFront, tyFoot);

    if (wallAhead || !groundAhead || spikeAhead) {
      e.dir *= -1;
      const tx = Math.floor(e.x / TILE_SIZE);
      e.x = tx * TILE_SIZE + TILE_SIZE / 2;
    } else {
      e.x = nextX;
    }
  }
}

  function render(camera) {
    for (const e of enemies) {
      const halfW = e.w / 2;
      const halfH = e.h / 2;
      // Cuerpo (rojo sangre)
      renderer.rectWorld(e.x - halfW, e.y - halfH, e.w, e.h, renderer.palette.bloodRed, camera);
      // "Ojos" blancos pequeños para dar personalidad
      const eyeY = e.y - halfH + 4;
      renderer.rectWorld(e.x - 3, eyeY, 2, 2, renderer.palette.white, camera);
      renderer.rectWorld(e.x + 1, eyeY, 2, 2, renderer.palette.white, camera);
    }
  }

  // Devuelve el primer enemigo que solapa el AABB dado, o null
  function collideWith(rect) {
    for (const e of enemies) {
      if (
        Math.abs(e.x - rect.x) < (e.w + rect.w) / 2 &&
        Math.abs(e.y - rect.y) < (e.h + rect.h) / 2
      ) {
        return e;
      }
    }
    return null;
  }

  return {
  enemies,
  update,
  render,
  collideWith,
  reset() {
    for (let i = 0; i < enemies.length; i++) {
      const sp = level.enemySpawns[i];
      if (sp) {
        enemies[i].x = sp.x;
        enemies[i].y = sp.y;
        enemies[i].dir = 1;
      }
    }
  },
};
}