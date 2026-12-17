export interface EndlessReward {
  gems: number;
  tokens: number;
  guaranteedDrop: boolean;
  dropChance: number;
}

export interface DailyBossReward {
  tier: number;
  gems: number;
  tokens: number;
}

export interface PvpReward {
  gems: number;
  ratingDelta: number;
}

export const ENDLESS_DROP_CHANCE = 0.45;

export function getEndlessReward(floor: number): EndlessReward {
  const safeFloor = Math.max(1, Math.floor(floor));
  const guaranteedDrop = safeFloor % 2 === 0;
  return {
    gems: 45 + safeFloor * 14,
    tokens: safeFloor % 5 === 0 ? 5 : safeFloor % 3 === 0 ? 3 : 1,
    guaranteedDrop,
    dropChance: guaranteedDrop ? 1 : ENDLESS_DROP_CHANCE,
  };
}

export function getDailyBossReward(damageDealt: number): DailyBossReward {
  const dmg = Math.max(100, Math.round(damageDealt));
  const tier = dmg >= 50000 ? 4 : dmg >= 20000 ? 3 : dmg >= 8000 ? 2 : 1;
  return {
    tier,
    gems: 80 + tier * 65 + Math.min(180, Math.floor(dmg / 2000) * 10),
    tokens: 3 + tier * 2,
  };
}

export function getPvpReward(won: boolean): PvpReward {
  return won
    ? { gems: 45, ratingDelta: 25 }
    : { gems: 15, ratingDelta: -12 };
}
