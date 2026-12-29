import { LEVEL_1 } from './level1.js';

export const LEVELS = [LEVEL_1];

export function getLevelById(id) {
  return LEVELS.find((lvl) => lvl.id === id) || LEVELS[0];
}
