// engine/loop.js
// Game loop basado en requestAnimationFrame con deltaTime.
// Llama a update(dt) y render() en cada frame.
// dt = tiempo en segundos desde el frame anterior (con clamp para evitar saltos).

export function createLoop({ update, render, maxDelta = 0.1 }) {
  let rafId = null;
  let lastTime = 0;
  let running = false;

  // Estadísticas de rendimiento
  const stats = {
    fps: 0,
    frames: 0,
    fpsTimer: 0,
  };

  function frame(now) {
    if (!running) return;

    // Primer frame: lastTime = now para que dt = 0
    if (lastTime === 0) lastTime = now;

    // dt en segundos, con clamp para evitar saltos tras pestaña en segundo plano
    let dt = (now - lastTime) / 1000;
    if (dt > maxDelta) dt = maxDelta;
    lastTime = now;

    // Medir FPS (promedio por ventana de 1 segundo)
    stats.frames++;
    stats.fpsTimer += dt;
    if (stats.fpsTimer >= 1) {
      stats.fps = Math.round(stats.frames / stats.fpsTimer);
      stats.frames = 0;
      stats.fpsTimer = 0;
    }

    update(dt);
    render();

    rafId = requestAnimationFrame(frame);
  }

  return {
    start() {
      if (running) return;
      running = true;
      lastTime = 0;
      rafId = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = null;
    },
    getStats() {
      return stats;
    },
  };
}