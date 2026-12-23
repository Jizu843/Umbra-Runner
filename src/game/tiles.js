// game/tiles.js
// Definición de tipos de tile y helpers.

export const TILE_SIZE = 16;

export const TILE_TYPES = {
  '.': { solid: false, color: null },
  '#': { solid: true, color: '#1a1a2e' },
  '=': { solid: true, color: '#a855f7' },
  '^': { solid: false, color: '#ff3b3b' },
  'o': { solid: false, color: null },
  'M': { solid: false, color: null }, 
  'P': { solid: false, color: null },
  'E': { solid: false, color: null },
};

export function isGoal(char) {
  return char === 'M';
}

export function isCollectible(char) {
  return char === 'o';
}

export function isSolid(char) {
  const t = TILE_TYPES[char];
  return t ? t.solid : false;
}

export function tileColor(char) {
  const t = TILE_TYPES[char];
  return t ? t.color : null;
}

export function isHazard(char) {
  return char === '^';
}

export function isEnemySpawn(char) {
  return char === 'E';
}