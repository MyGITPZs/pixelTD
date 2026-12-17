import { DotType, ElementType } from '../types/game';

export interface PixelSprite {
  rows: string[];
  palette: Record<string, string>;
}

export const ELEMENT_SPRITES: Record<ElementType, PixelSprite> = {
  Fire: {
    rows: [
      '....X....',
      '...XX....',
      '...XXX.X.',
      '..XXWX.X.',
      '.XXWWXXX.',
      '.XWWWWXX.',
      '.XWWYWWX.',
      '..XWYWX..',
      '...XXX...',
    ],
    palette: { X: '#ff5d47', W: '#ffce60', Y: '#fff5b8' },
  },
  Water: {
    rows: [
      '....X....',
      '....X....',
      '...XXX...',
      '..XXXXX..',
      '.XXWXXXX.',
      '.XWWXXXX.',
      '.XWXXXXX.',
      '..XXXXX..',
      '...XXX...',
    ],
    palette: { X: '#4aa3ff', W: '#cce8ff' },
  },
  Wind: {
    rows: [
      '.......XX',
      '.....XXXX',
      '...XXXWXX',
      '..XXXWXXX',
      '.XXXWXXX.',
      '.XXWXXX..',
      '.XWXXX...',
      '.WXX.....',
      'W........',
    ],
    palette: { X: '#58d68d', W: '#d4efdf' },
  },
  Thunder: {
    rows: [
      '.....XXX.',
      '....XXX..',
      '...XXX...',
      '..XXXXXX.',
      '...XXXX..',
      '..XXX....',
      '.XXX.....',
      '.XX......',
      'X........',
    ],
    palette: { X: '#ffd147' },
  },
  Light: {
    rows: [
      'X...X...X',
      '.X..X..X.',
      '..XXXXX..',
      '..XWWWX..',
      'XXXWYWXXX',
      '..XWWWX..',
      '..XXXXX..',
      '.X..X..X.',
      'X...X...X',
    ],
    palette: { X: '#fff3a1', W: '#ffffff', Y: '#ffce60' },
  },
  Dark: {
    rows: [
      '..XXXX...',
      '.XXX.....',
      'XXX....W.',
      'XXX......',
      'XXX..W...',
      'XXX......',
      '.XXX.....',
      '..XXXX...',
      '.........',
    ],
    palette: { X: '#b470ff', W: '#e8daef' },
  },
};

export const DOT_SPRITES: Record<DotType, PixelSprite> = {
  bleed: {
    rows: [
      '....R....',
      '....R....',
      '...RrR...',
      '...RrR...',
      '..RrrrR..',
      '.RrwrrrR.',
      '.RrwrrrR.',
      '.RrrrrrR.',
      '..RRRRR..',
    ],
    palette: { R: '#6e0e1e', r: '#e0343c', w: '#ffbebe' },
  },
  burn: {
    rows: [
      '....O....',
      '...OyO...',
      '..OyyO...',
      '..OyyOO..',
      '.OyywyO..',
      '.OyywyyO.',
      '.OyyyyyO.',
      '..OyyyO..',
      '...OOO...',
    ],
    palette: { O: '#b33912', y: '#ff7043', w: '#ffe082' },
  },
  bloodclot: {
    rows: [
      'R...R...R',
      '.R.RrR.R.',
      '..RrrrR..',
      '.RrrkrrR.',
      'RrrkkkrrR',
      'RrkkwkkrR',
      'RrrkkkrrR',
      '.RrrrrrR.',
      '..RRRRR..',
    ],
    palette: { R: '#500618', r: '#b01430', k: '#28040e', w: '#ff7882' },
  },
  moonlit: {
    rows: [
      '...OOOO..',
      '..OmmwO..',
      '.OmmwO...',
      '.OmwO....',
      '.OmwO....',
      '.OmmwO...',
      '..OmmwOO.',
      '...OmmmwO',
      '....OOOO.',
    ],
    palette: { O: '#3c246e', m: '#beaaff', w: '#ffffff' },
  },
};

export const DOT_COLORS: Record<DotType, string> = {
  bleed: '#e0343c',
  burn: '#ff7043',
  bloodclot: '#b01430',
  moonlit: '#beaaff',
};


const spriteCache = new Map<string, HTMLImageElement>();

export function getUnitSpriteUrl(configId: string, shiny = false, evolved = false): string {
  const form =
    evolved && shiny
      ? 'shiny_evolved'
      : evolved
        ? 'evolved'
        : shiny
          ? 'shiny'
          : 'normal';
  return `./sprites/${configId}_${form}.png?v=2`;
}

export function getEnemySpriteUrl(configId: string): string {
  return `./sprites/enemy_${configId}.png?v=2`;
}

const IDLE_MAP_FILES: Record<string, string> = {
  pixel_valley: 'pixel_valley.png',
  magma_core: 'magma_core.png',
  frost_pass: 'frost_pass.png',
  shadow_citadel: 'shadow_citadel.jpg',
  celestial_ruins: 'celestial_ruins.jpg',
};

export function getMapBackgroundUrl(mapId: string): string {
  const filename = IDLE_MAP_FILES[mapId] ?? `${mapId}.png`;
  return `./maps/${filename}?v=4`;
}

export function getCachedSprite(url: string): HTMLImageElement | null {
  if (typeof window === 'undefined') return null;
  let img = spriteCache.get(url);
  if (!img) {
    img = new Image();
    img.src = url;
    spriteCache.set(url, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function preloadGameSprites(
  units: Array<{ configId: string; shiny?: boolean; evolved?: boolean }>,
  enemyIds: string[]
): void {
  if (typeof window === 'undefined') return;
  for (const u of units) {
    getCachedSprite(getUnitSpriteUrl(u.configId, Boolean(u.shiny), Boolean(u.evolved)));
  }
  for (const enemyId of enemyIds) {
    getCachedSprite(getEnemySpriteUrl(enemyId));
  }
}
