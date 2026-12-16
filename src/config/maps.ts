import { MapConfig, Vec2 } from '../types/game';

export const MAPS: MapConfig[] = [
  {
    id: 'pixel_valley',
    name: 'Pixel Valley',
    difficultyMult: 1.0,
    cols: 20,
    rows: 13,
    tileSize: 40,
    theme: {
      grassA: '#273832',
      grassB: '#2d4139',
      pathA: '#4a3e54',
      pathB: '#53465e',
      obstacleDark: '#1b2622',
      obstacleMid: '#3d634d',
      obstacleLight: '#528065',
    },
    waypoints: [
      { x: 0, y: 2 },
      { x: 3, y: 2 },
      { x: 5, y: 4 },
      { x: 5, y: 5 },
      { x: 3, y: 7 },
      { x: 3, y: 9 },
      { x: 4, y: 10 },
      { x: 8, y: 10 },
      { x: 10, y: 8 },
      { x: 10, y: 4 },
      { x: 12, y: 2 },
      { x: 15, y: 2 },
      { x: 17, y: 4 },
      { x: 15, y: 6 },
      { x: 14, y: 7 },
      { x: 14, y: 9 },
      { x: 16, y: 11 },
      { x: 19, y: 11 },
    ],
    blockedTiles: [
      { x: 1, y: 4 },
      { x: 1, y: 5 },
      { x: 1, y: 8 },
      { x: 6, y: 0 },
      { x: 15, y: 0 },
      { x: 18, y: 4 },
      { x: 18, y: 7 },
      { x: 1, y: 11 },
    ],
  },
  {
    id: 'magma_core',
    name: 'Magma Core',
    difficultyMult: 1.25,
    cols: 20,
    rows: 13,
    tileSize: 40,
    theme: {
      grassA: '#331d21',
      grassB: '#3d2227',
      pathA: '#54352c',
      pathB: '#613d33',
      obstacleDark: '#1f1012',
      obstacleMid: '#7d3c2e',
      obstacleLight: '#c45b3b',
    },
    waypoints: [
      { x: 0, y: 6 },
      { x: 3, y: 6 },
      { x: 4, y: 5 },
      { x: 4, y: 3 },
      { x: 5, y: 2 },
      { x: 7, y: 2 },
      { x: 9, y: 4 },
      { x: 13, y: 4 },
      { x: 13, y: 6 },
      { x: 10, y: 9 },
      { x: 10, y: 10 },
      { x: 11, y: 11 },
      { x: 14, y: 11 },
      { x: 16, y: 9 },
      { x: 16, y: 8 },
      { x: 18, y: 6 },
      { x: 19, y: 6 },
    ],
    blockedTiles: [
      { x: 1, y: 1 },
      { x: 1, y: 10 },
      { x: 15, y: 1 },
      { x: 18, y: 1 },
      { x: 17, y: 11 },
      { x: 18, y: 11 },
    ],
  },
  {
    id: 'frost_pass',
    name: 'Frostbite Pass',
    difficultyMult: 1.4,
    cols: 20,
    rows: 13,
    tileSize: 40,
    theme: {
      grassA: '#223042',
      grassB: '#28394f',
      pathA: '#435770',
      pathB: '#4c627d',
      obstacleDark: '#16202e',
      obstacleMid: '#5d83a8',
      obstacleLight: '#9bc4e8',
    },
    waypoints: [
      { x: 0, y: 2 },
      { x: 5, y: 2 },
      { x: 6, y: 3 },
      { x: 6, y: 5 },
      { x: 3, y: 8 },
      { x: 3, y: 9 },
      { x: 4, y: 10 },
      { x: 7, y: 10 },
      { x: 8, y: 9 },
      { x: 8, y: 8 },
      { x: 9, y: 7 },
      { x: 11, y: 7 },
      { x: 12, y: 8 },
      { x: 12, y: 9 },
      { x: 13, y: 10 },
      { x: 16, y: 10 },
      { x: 17, y: 9 },
      { x: 17, y: 8 },
      { x: 13, y: 4 },
      { x: 13, y: 3 },
      { x: 14, y: 2 },
      { x: 19, y: 2 },
    ],
    blockedTiles: [
      { x: 1, y: 5 },
      { x: 1, y: 11 },
      { x: 8, y: 1 },
      { x: 11, y: 1 },
      { x: 18, y: 5 },
      { x: 18, y: 11 },
    ],
  },
  {
    id: 'shadow_citadel',
    name: 'Shadow Citadel',
    difficultyMult: 1.6,
    cols: 20,
    rows: 13,
    tileSize: 40,
    theme: {
      grassA: '#1d162b',
      grassB: '#261d38',
      pathA: '#3b2e4d',
      pathB: '#47375c',
      obstacleDark: '#120d1c',
      obstacleMid: '#5b3f7a',
      obstacleLight: '#9d74cc',
    },
    waypoints: [
      { x: 0, y: 6 },
      { x: 5, y: 6 },
      { x: 7, y: 4 },
      { x: 12, y: 4 },
      { x: 14, y: 8 },
      { x: 19, y: 8 },
    ],
    blockedTiles: [
      { x: 2, y: 2 },
      { x: 2, y: 10 },
      { x: 16, y: 2 },
      { x: 16, y: 11 },
    ],
  },
  {
    id: 'celestial_ruins',
    name: 'Celestial Ruins',
    difficultyMult: 1.85,
    cols: 20,
    rows: 13,
    tileSize: 40,
    theme: {
      grassA: '#1c2b3a',
      grassB: '#25394d',
      pathA: '#544a3a',
      pathB: '#665a47',
      obstacleDark: '#111a24',
      obstacleMid: '#688ea8',
      obstacleLight: '#ffce60',
    },
    waypoints: [
      { x: 0, y: 4 },
      { x: 6, y: 4 },
      { x: 8, y: 8 },
      { x: 13, y: 8 },
      { x: 15, y: 5 },
      { x: 19, y: 5 },
    ],
    blockedTiles: [
      { x: 3, y: 1 },
      { x: 3, y: 10 },
      { x: 14, y: 2 },
      { x: 17, y: 10 },
    ],
  },
];

export const MAP_BY_ID: Record<string, MapConfig> = Object.fromEntries(
  MAPS.map((m) => [m.id, m])
);

export const STARTER_MAP = MAPS[0];

export function buildPathTileSet(map: MapConfig): Set<string> {
  const pathSet = new Set<string>();
  for (let i = 0; i < map.waypoints.length - 1; i++) {
    const a = map.waypoints[i];
    const b = map.waypoints[i + 1];
    const dx = Math.sign(b.x - a.x);
    const dy = Math.sign(b.y - a.y);
    let cx = a.x;
    let cy = a.y;
    pathSet.add(`${cx},${cy}`);
    while (cx !== b.x || cy !== b.y) {
      cx += dx;
      cy += dy;
      pathSet.add(`${cx},${cy}`);
    }
  }
  return pathSet;
}

export function tileToWorldCenter(tile: Vec2, tileSize: number): Vec2 {
  return {
    x: tile.x * tileSize + tileSize / 2,
    y: tile.y * tileSize + tileSize / 2,
  };
}
