// engine/renderer.js
// Envoltorio sobre Canvas 2D con utilidades comunes.
// Centraliza el contexto y helpers de dibujo.

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d', {
    alpha: false, // sin transparencia → más rápido en móvil
    desynchronized: true, // menor latencia (bajo riesgo, buen beneficio)
  });

  // Paleta del juego centralizada
  const palette = {
    bg: '#0a0a14',
    neonCyan: '#00e5ff',
    neonMagenta: '#ff2a6d',
    neonViolet: '#a855f7',
    bloodRed: '#ff3b3b',
    white: '#f5f5ff',
  };

  return {
    ctx,
    canvas,
    palette,

    // Limpiar todo el canvas
    clear() {
      ctx.fillStyle = palette.bg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    },

    // Rectángulo relleno (coordenadas de pantalla)
    rect(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    },

    // Rectángulo con contorno
    strokeRect(x, y, w, h, color, lineWidth = 1) {
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.strokeRect(x, y, w, h);
    },

    // Texto centrado (coordenadas de pantalla)
    text(str, x, y, { color = palette.white, size = 12, align = 'center', baseline = 'middle', weight = 'normal' } = {}) {
      ctx.fillStyle = color;
      ctx.font = `${weight} ${size}px ui-monospace, monospace`;
      ctx.textAlign = align;
      ctx.textBaseline = baseline;
      ctx.fillText(str, x, y);
    },

    // Rectángulo en coordenadas de mundo (resta la cámara)
    rectWorld(x, y, w, h, color, camera) {
      ctx.fillStyle = color;
      ctx.fillRect(x - camera.x, y - camera.y, w, h);
    },

    // Texto en coordenadas de mundo (resta la cámara)
    textWorld(str, x, y, camera, opts) {
      this.text(str, x - camera.x, y - camera.y, opts);
    },
  };
}