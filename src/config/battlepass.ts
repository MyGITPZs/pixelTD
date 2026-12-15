export interface BattlePassTier {
  tier: number;
  xpRequired: number;
  rewardGems: number;
  rewardTokens: number;
  label: string;
}

export const BP_XP_PER_TIER = 120;

export const BATTLE_PASS_TIERS: BattlePassTier[] = Array.from({ length: 15 }, (_, idx) => {
  const tier = idx + 1;
  const isMilestone = tier % 5 === 0;
  return {
    tier,
    xpRequired: tier * BP_XP_PER_TIER,
    rewardGems: isMilestone ? 200 + tier * 20 : 60 + tier * 10,
    rewardTokens: isMilestone ? 5 + Math.floor(tier / 3) : 1 + (tier >= 8 ? 1 : 0),
    label: isMilestone ? `MILESTONE TIER ${tier}` : `TIER ${tier}`,
  };
});

export function getPlayerLevel(xp: number): { level: number; currentXp: number; nextXp: number } {
  const perLevel = 150;
  const level = 1 + Math.floor(xp / perLevel);
  return {
    level,
    currentXp: xp % perLevel,
    nextXp: perLevel,
  };
}
