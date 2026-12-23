// engine/storage.js
// Persistencia simple en localStorage con prefijo y manejo de errores.

const PREFIX = 'umbra-runner:';

export function getItem(key, fallback = null) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function setItem(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // localStorage lleno o bloqueado (modo privado): ignorar
  }
}