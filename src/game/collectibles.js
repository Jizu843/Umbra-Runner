// game/collectibles.js
// Coleccionables que el jugador recoge al tocarlos.
// Gestiona estado, colisión y render con animación de "bob".

export function createCollectibles(renderer, level, particles) {
  const items = level.collectibleSpawns.map((sp, i) => ({
    x: sp.x,
    y: sp.y,
    w: 10,
    h: 10,
    collected: false,
    // Fase para animación de flotación (desfase por índice)
    phase: i * 0.7,
  }));

  let collectedCount = 0;
  const total = items.length;

  function update(dt, player) {
    const halfW = player.w / 2;
    const halfH = player.h / 2;

    for (const it of items) {
      if (it.collected) continue;
      it.phase += dt * 3;

      // Colisión AABB simple
      if (
        Math.abs(it.x - player.x) < (it.w + player.w) / 2 &&
        Math.abs(it.y - player.y) < (it.h + player.h) / 2
      ) {
        it.collected = true;
        collectedCount++;

        // Partículas de recogida
        if (particles) {
          for (let k = 0; k < 10; k++) {
            const ang = (k / 10) * Math.PI * 2;
            particles.spawn({
              x: it.x,
              y: it.y,
              vx: Math.cos(ang) * 70,
              vy: Math.sin(ang) * 70,
              life: 0.35,
              size: 2,
              color: renderer.palette.neonCyan,
              gravity: 0,
            });
          }
        }
      }
    }
  }

  function render(camera) {
    for (const it of items) {
      if (it.collected) continue;

      // Flotación: desplazamiento vertical senoidal
      const bob = Math.sin(it.phase) * 2;
      const drawX = it.x - it.w / 2;
      const drawY = it.y - it.h / 2 + bob;

      // Núcleo cian
      renderer.rectWorld(drawX, drawY, it.w, it.h, renderer.palette.neonCyan, camera);
      // Brillo interior magenta
      renderer.rectWorld(drawX + 2, drawY + 2, it.w - 4, it.h - 4, renderer.palette.neonMagenta, camera);
    }
  }

  return {
    items,
    update,
    render,
    getCount: () => collectedCount,
    getTotal: () => total,
    reset() {
      for (const it of items) it.collected = false;
      collectedCount = 0;
    },
  };
}