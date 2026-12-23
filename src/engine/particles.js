// engine/particles.js
// Sistema de partículas con pooling. Sin allocations por frame.

export function createParticles(renderer, maxParticles = 200) {
  // Pool fijo de partículas
  const pool = [];
  for (let i = 0; i < maxParticles; i++) {
    pool.push({
      active: false,
      x: 0, y: 0,
      vx: 0, vy: 0,
      life: 0, maxLife: 0,
      size: 2,
      color: '#ffffff',
      gravity: 0,
    });
  }

  let cursor = 0;

  function spawn(opts) {
    // Buscar una partícula libre desde el cursor (round-robin)
    for (let i = 0; i < maxParticles; i++) {
      const p = pool[cursor];
      cursor = (cursor + 1) % maxParticles;
      if (!p.active) {
        p.active = true;
        p.x = opts.x;
        p.y = opts.y;
        p.vx = opts.vx || 0;
        p.vy = opts.vy || 0;
        p.life = opts.life || 0.5;
        p.maxLife = p.life;
        p.size = opts.size || 2;
        p.color = opts.color || '#ffffff';
        p.gravity = opts.gravity || 0;
        return;
      }
    }
  }

  function update(dt) {
    for (let i = 0; i < maxParticles; i++) {
      const p = pool[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  function render(camera) {
    const { ctx } = renderer;
    for (let i = 0; i < maxParticles; i++) {
      const p = pool[i];
      if (!p.active) continue;
      // Alpha proporcional a la vida restante
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - camera.x, p.y - camera.y, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  return { spawn, update, render };
}