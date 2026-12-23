// engine/screens.js
// Máquina de estados simple para pantallas del juego.

export const SCREEN = {
  MENU: 'menu',
  PLAYING: 'playing',
  PAUSED: 'paused',
  GAMEOVER: 'gameover',
};

export function createScreens() {
  let current = SCREEN.MENU;
  const listeners = new Set();

  function set(next) {
    if (next === current) return;
    const prev = current;
    current = next;
    for (const fn of listeners) fn(current, prev);
  }

  function onChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  return {
    get current() {
      return current;
    },
    set,
    onChange,
  };
}