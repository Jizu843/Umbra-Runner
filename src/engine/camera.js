// engine/camera.js
// Cámara con seguimiento suavizado, límites, screen shake y zoom.

export function createCamera(canvas) {
  const camera = {
    x: 0,
    y: 0,
    smoothing: 8,
    zoom: 1.5, // factor de zoom: 1 = sin zoom, 1.5 = 50% más cerca
    shakeTime: 0,
    shakeDuration: 0,
    shakeMagnitude: 0,
    shakeX: 0,
    shakeY: 0,
  };

  // Viewport visible en coordenadas de mundo (con zoom aplicado)
  function getViewWidth() {
    return canvas.width / camera.zoom;
  }
  function getViewHeight() {
    return canvas.height / camera.zoom;
  }

  function update(dt, target, level) {
    const viewW = getViewWidth();
    const viewH = getViewHeight();

    // Centrar en el jugador
    const targetX = target.x - viewW / 2;
    const targetY = target.y - viewH / 2;

    const t = 1 - Math.exp(-camera.smoothing * dt);
    camera.x += (targetX - camera.x) * t;
    camera.y += (targetY - camera.y) * t;

    // Límites: no mostrar fuera del nivel
    const maxX = Math.max(0, level.pixelWidth - viewW);
    const maxY = Math.max(0, level.pixelHeight - viewH);
    camera.x = Math.max(0, Math.min(maxX, camera.x));
    camera.y = Math.max(0, Math.min(maxY, camera.y));

    // Shake
    if (camera.shakeTime > 0) {
      camera.shakeTime -= dt;
      const k = Math.max(0, camera.shakeTime / camera.shakeDuration);
      const mag = camera.shakeMagnitude * k;
      camera.shakeX = (Math.random() * 2 - 1) * mag;
      camera.shakeY = (Math.random() * 2 - 1) * mag;
    } else {
      camera.shakeX = 0;
      camera.shakeY = 0;
    }
  }

  function shake(magnitude, duration) {
    if (magnitude * duration > camera.shakeMagnitude * camera.shakeTime) {
      camera.shakeMagnitude = magnitude;
      camera.shakeDuration = duration;
      camera.shakeTime = duration;
    }
  }

  function getRenderCamera() {
  return {
    x: camera.x + camera.shakeX,
    y: camera.y + camera.shakeY,
    zoom: camera.zoom,
  };
}

  return { camera, update, shake, getRenderCamera };
}