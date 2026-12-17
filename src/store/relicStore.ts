import {
  getRelicPowerScore,
  getRelicUpgradeCost,
  MAX_RELIC_LEVEL,
  RELIC_SALVAGE_GEMS,
  RELIC_SALVAGE_TOKENS,
} from '../config/relics';
import { OwnedRelic, PlayerProfile, RelicRarity, RelicSlot } from '../types/game';

export function grantRelic(profile: PlayerProfile, relic: OwnedRelic): PlayerProfile {
  const relics = [...(profile.relics ?? []), { ...relic, level: relic.level ?? 1, locked: Boolean(relic.locked) }];
  return { ...profile, relics };
}

export function equipRelic(profile: PlayerProfile, uid: string): PlayerProfile {
  const relic = (profile.relics ?? []).find((r) => r.uid === uid);
  if (!relic) return profile;
  const equippedRelics = { ...(profile.equippedRelics ?? {}), [relic.slot]: uid };
  return { ...profile, equippedRelics };
}

export function unequipRelic(profile: PlayerProfile, slot: RelicSlot): PlayerProfile {
  const equippedRelics = { ...(profile.equippedRelics ?? {}) };
  delete equippedRelics[slot];
  return { ...profile, equippedRelics };
}

export function toggleLockRelic(profile: PlayerProfile, uid: string): PlayerProfile {
  const relics = (profile.relics ?? []).map((r) =>
    r.uid === uid ? { ...r, locked: !r.locked } : r
  );
  return { ...profile, relics };
}

export function upgradeRelic(
  profile: PlayerProfile,
  uid: string
): { profile: PlayerProfile; newLevel: number } | null {
  const relics = profile.relics ?? [];
  const idx = relics.findIndex((r) => r.uid === uid);
  if (idx === -1) return null;

  const target = relics[idx];
  const currentLv = target.level ?? 1;
  if (currentLv >= MAX_RELIC_LEVEL) return null;

  const cost = getRelicUpgradeCost(target);
  if (profile.gems < cost.gems || profile.traitTokens < cost.tokens) return null;

  const nextLevel = currentLv + 1;
  const nextRelics = [...relics];
  nextRelics[idx] = { ...target, level: nextLevel };

  return {
    profile: {
      ...profile,
      gems: profile.gems - cost.gems,
      traitTokens: profile.traitTokens - cost.tokens,
      relics: nextRelics,
    },
    newLevel: nextLevel,
  };
}

export function autoEquipBestRelics(profile: PlayerProfile): PlayerProfile {
  const relics = profile.relics ?? [];
  const nextEquipped: Partial<Record<RelicSlot, string>> = { ...(profile.equippedRelics ?? {}) };

  for (const slot of ['weapon', 'armor', 'artifact'] as RelicSlot[]) {
    const candidates = relics
      .filter((r) => r.slot === slot)
      .sort((a, b) => getRelicPowerScore(b) - getRelicPowerScore(a));
    if (candidates.length > 0) {
      nextEquipped[slot] = candidates[0].uid;
    }
  }
  return { ...profile, equippedRelics: nextEquipped };
}

export function salvageRelic(
  profile: PlayerProfile,
  uid: string
): { profile: PlayerProfile; gemsEarned: number; tokensEarned: number } | null {
  const relics = profile.relics ?? [];
  const target = relics.find((r) => r.uid === uid);
  if (!target || target.locked) return null;

  const equipped = profile.equippedRelics ?? {};
  if (equipped[target.slot] === uid) return null;

  const lvBonus = Math.max(0, (target.level ?? 1) - 1);
  const gemsEarned = RELIC_SALVAGE_GEMS[target.rarity] + lvBonus * 20;
  const tokensEarned = RELIC_SALVAGE_TOKENS[target.rarity] + Math.floor(lvBonus / 2);

  return {
    profile: {
      ...profile,
      gems: profile.gems + gemsEarned,
      traitTokens: profile.traitTokens + tokensEarned,
      relics: relics.filter((r) => r.uid !== uid),
    },
    gemsEarned,
    tokensEarned,
  };
}

export function salvageRelicsByRarity(
  profile: PlayerProfile,
  maxRarity: RelicRarity
): { profile: PlayerProfile; count: number; gemsEarned: number; tokensEarned: number } | null {
  const rankMap: Record<RelicRarity, number> = { Common: 1, Rare: 2, Epic: 3, Mythic: 4, Secret: 5 };
  const threshold = rankMap[maxRarity];
  const equippedSet = new Set(Object.values(profile.equippedRelics ?? {}).filter(Boolean));
  const relics = profile.relics ?? [];

  let count = 0;
  let gemsEarned = 0;
  let tokensEarned = 0;

  const remaining = relics.filter((r) => {
    if (r.locked || equippedSet.has(r.uid) || rankMap[r.rarity] > threshold) {
      return true;
    }
    const lvBonus = Math.max(0, (r.level ?? 1) - 1);
    count += 1;
    gemsEarned += RELIC_SALVAGE_GEMS[r.rarity] + lvBonus * 20;
    tokensEarned += RELIC_SALVAGE_TOKENS[r.rarity] + Math.floor(lvBonus / 2);
    return false;
  });

  if (count === 0) return null;

  return {
    profile: {
      ...profile,
      gems: profile.gems + gemsEarned,
      traitTokens: profile.traitTokens + tokensEarned,
      relics: remaining,
    },
    count,
    gemsEarned,
    tokensEarned,
  };
}
