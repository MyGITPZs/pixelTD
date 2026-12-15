import { EnemyConfig, WaveConfig } from '../types/game';

export const ENEMY_MAP: Record<string, EnemyConfig> = {
  slime: {
    id: 'slime',
    name: 'Pixel Slime',
    element: 'Water',
    maxHp: 55,
    speed: 62,
    reward: 14,
    damageToBase: 5,
    radius: 11,
    color: '#56c7ff',
  },
  goblin: {
    id: 'goblin',
    name: 'Forest Goblin',
    element: 'Wind',
    maxHp: 95,
    speed: 74,
    reward: 20,
    damageToBase: 8,
    radius: 12,
    color: '#63d471',
  },
  wolf: {
    id: 'wolf',
    name: 'Shadow Wolf',
    element: 'Dark',
    maxHp: 85,
    speed: 118,
    reward: 24,
    damageToBase: 10,
    radius: 12,
    color: '#a569bd',
  },
  golem: {
    id: 'golem',
    name: 'Magma Golem',
    element: 'Fire',
    maxHp: 280,
    speed: 44,
    reward: 42,
    damageToBase: 15,
    radius: 15,
    color: '#e67e22',
  },
  boss: {
    id: 'boss',
    name: 'Demon Overlord',
    element: 'Dark',
    maxHp: 1150,
    speed: 40,
    reward: 180,
    damageToBase: 40,
    radius: 20,
    color: '#e8424e',
    isBoss: true,
  },
  boss_magma: {
    id: 'boss_magma',
    name: 'Magma Titan',
    element: 'Fire',
    maxHp: 1450,
    speed: 36,
    reward: 230,
    damageToBase: 45,
    radius: 22,
    color: '#ff6f00',
    isBoss: true,
  },
  boss_frost: {
    id: 'boss_frost',
    name: 'Frost Queen',
    element: 'Water',
    maxHp: 1350,
    speed: 42,
    reward: 240,
    damageToBase: 45,
    radius: 20,
    color: '#7df9ff',
    isBoss: true,
  },
};

export const WAVES: WaveConfig[] = [
  {
    waveNumber: 1,
    clearBonus: 40,
    groups: [{ enemyId: 'slime', count: 6, interval: 1.1 }],
  },
  {
    waveNumber: 2,
    clearBonus: 50,
    groups: [
      { enemyId: 'slime', count: 6, interval: 0.9 },
      { enemyId: 'goblin', count: 4, interval: 1.0, delayBefore: 1.2 },
    ],
  },
  {
    waveNumber: 3,
    clearBonus: 65,
    groups: [
      { enemyId: 'goblin', count: 8, interval: 0.85 },
      { enemyId: 'wolf', count: 4, interval: 0.9, delayBefore: 1.0 },
    ],
  },
  {
    waveNumber: 4,
    clearBonus: 80,
    groups: [
      { enemyId: 'golem', count: 3, interval: 1.8 },
      { enemyId: 'goblin', count: 8, interval: 0.75, delayBefore: 1.0 },
    ],
  },
  {
    waveNumber: 5,
    clearBonus: 120,
    groups: [
      { enemyId: 'wolf', count: 6, interval: 0.7 },
      { enemyId: 'boss', count: 1, interval: 1.0, delayBefore: 2.0 },
    ],
  },
  {
    waveNumber: 6,
    clearBonus: 110,
    groups: [
      { enemyId: 'golem', count: 5, interval: 1.4 },
      { enemyId: 'wolf', count: 8, interval: 0.65, delayBefore: 1.0 },
    ],
  },
  {
    waveNumber: 7,
    clearBonus: 130,
    groups: [
      { enemyId: 'goblin', count: 14, interval: 0.55 },
      { enemyId: 'golem', count: 5, interval: 1.3, delayBefore: 1.0 },
    ],
  },
  {
    waveNumber: 8,
    clearBonus: 150,
    groups: [
      { enemyId: 'wolf', count: 14, interval: 0.5 },
      { enemyId: 'golem', count: 6, interval: 1.2, delayBefore: 1.0 },
    ],
  },
  {
    waveNumber: 9,
    clearBonus: 180,
    groups: [
      { enemyId: 'golem', count: 8, interval: 1.0 },
      { enemyId: 'wolf', count: 12, interval: 0.5, delayBefore: 0.8 },
      { enemyId: 'boss', count: 1, interval: 1.0, delayBefore: 2.0 },
    ],
  },
  {
    waveNumber: 10,
    clearBonus: 300,
    groups: [
      { enemyId: 'wolf', count: 14, interval: 0.45 },
      { enemyId: 'golem', count: 8, interval: 1.0, delayBefore: 1.0 },
      { enemyId: 'boss', count: 2, interval: 3.5, delayBefore: 2.0 },
    ],
  },
];
