export interface BattlePassTier {
  tier: number;
  xpRequired: number;
  rewardGems: number;
  rewardTokens: number;
  premiumGems: number;
  premiumTokens: number;
  exclusiveUnitId?: string;
  label: string;
}

export const PREMIUM_BP_COST_GEMS = 250000;
export const BP_XP_BASE = 280;

export const BATTLE_PASS_TIERS: BattlePassTier[] = Array.from({ length: 100 }, (_, idx) => {
  const tier = idx + 1;
  const isMilestone = tier % 10 === 0;
  const isExclusive = tier === 50 || tier === 100;
  const xpRequired = Math.round(tier * BP_XP_BASE + tier * tier * 20);
  const exclusiveUnitId = tier === 50 ? 'bp_valkyrie' : tier === 100 ? 'bp_chronos' : undefined;

  return {
    tier,
    xpRequired,
    rewardGems: isExclusive ? 1500 + tier * 25 : isMilestone ? 350 + tier * 12 : 80 + tier * 5,
    rewardTokens: isExclusive ? 25 : isMilestone ? 6 + Math.floor(tier / 20) : 1 + (tier >= 30 ? 1 : 0) + (tier >= 70 ? 1 : 0),
    premiumGems: isExclusive ? 5000 + tier * 60 : isMilestone ? 900 + tier * 25 : 220 + tier * 12,
    premiumTokens: isExclusive ? 60 : isMilestone ? 15 + Math.floor(tier / 10) : 3 + Math.floor(tier / 25),
    exclusiveUnitId,
    label:
      tier === 50
        ? 'LV.50 EXCLUSIVE: ASTRAL VALKYRIE'
        : tier === 100
          ? 'LV.100 EXCLUSIVE: CHRONOS OVERLORD'
          : isMilestone
            ? `MILESTONE LV.${tier}`
            : `LEVEL ${tier}`,
  };
});

export function getPlayerLevel(xp: number): { level: number; currentXp: number; nextXp: number } {
  const perLevel = 320;
  const level = 1 + Math.floor(xp / perLevel);
  return {
    level,
    currentXp: xp % perLevel,
    nextXp: perLevel,
  };
}
