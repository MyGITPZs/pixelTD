import { BATTLE_PASS_TIERS, PREMIUM_BP_COST_GEMS } from '../config/battlepass';
import { DAILY_LOGIN_REWARDS, getDailyLoginStatus } from '../config/dailyLogin';
import { MAIL_ITEMS } from '../config/mail';
import { rollRelicDrop } from '../config/relics';
import { DOUBLE_TRAIT_CHANCE, rollRandomTrait } from '../config/traits';
import { UNIT_CONFIGS, UNIT_MAP } from '../config/units';
import { ActiveBoosts, GameMode, OwnedUnit, PlayerProfile, Rarity, TraitId } from '../types/game';
import { getCurrentUser } from './authStore';
import { grantRelic } from './relicStore';

const STORAGE_KEY = 'anime_pixel_defense_profile_v1';

export type BannerType = 'standard' | 'featured';
export type SummonCount = 1 | 10 | 50 | 100;

export const SUMMON_COST_1 = 50;
export const SUMMON_COST_10 = 500;
export const SUMMON_COST_50 = 2500;
export const SUMMON_COST_100 = 5000;
export const FEATURED_COST_1 = 100;
export const FEATURED_COST_10 = 1000;
export const FEATURED_COST_50 = 5000;
export const FEATURED_COST_100 = 10000;

export function getSummonCost(count: SummonCount, banner: BannerType): number {
  if (banner === 'featured') {
    if (count === 100) return FEATURED_COST_100;
    if (count === 50) return FEATURED_COST_50;
    if (count === 10) return FEATURED_COST_10;
    return FEATURED_COST_1;
  }
  if (count === 100) return SUMMON_COST_100;
  if (count === 50) return SUMMON_COST_50;
  if (count === 10) return SUMMON_COST_10;
  return SUMMON_COST_1;
}
export const PITY_THRESHOLD = 30;
export const MAX_STARS = 5;
export const EVOLVE_COST_GEMS = 100;
export const UNLOCK_3X_GEMS = 10000;

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  rewardGems: number;
  rewardTokens: number;
  isUnlocked: (p: PlayerProfile) => boolean;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'story_clear',
    title: 'ผู้พิทักษ์มือใหม่',
    description: 'เคลียร์โหมด Story ด่านใดก็ได้ 1 ครั้ง',
    rewardGems: 150,
    rewardTokens: 2,
    isUnlocked: (p) => p.clearedMapIds.length >= 1,
  },
  {
    id: 'frost_clear',
    title: 'ผู้พิชิตแดนน้ำแข็ง',
    description: 'เคลียร์ด่าน Frostbite Pass ในโหมด Story',
    rewardGems: 250,
    rewardTokens: 3,
    isUnlocked: (p) => p.clearedMapIds.includes('frost_pass'),
  },
  {
    id: 'inf_20',
    title: 'ไร้ขีดจำกัด',
    description: 'ไปถึง Wave 20 ในโหมด Infinite',
    rewardGems: 300,
    rewardTokens: 5,
    isUnlocked: (p) => p.bestInfiniteWave >= 20,
  },
  {
    id: 'shiny_1',
    title: 'ประกายแสงหายาก',
    description: 'ครอบครองตัวละคร Shiny อย่างน้อย 1 ตัว',
    rewardGems: 120,
    rewardTokens: 2,
    isUnlocked: (p) => p.shinyUnitIds.length >= 1,
  },
  {
    id: 'evolve_1',
    title: 'การตื่นรู้ขั้นสุด',
    description: 'วิวัฒนาการตัวละครเป็นร่าง 2 (Evolve) 1 ครั้ง',
    rewardGems: 200,
    rewardTokens: 3,
    isUnlocked: (p) => p.evolvedCount >= 1,
  },
];

export interface DailyMissionDef {
  id: string;
  title: string;
  target: number;
  field: 'kills' | 'wavesCleared' | 'upgrades';
  rewardGems: number;
  rewardTokens: number;
}

export const DAILY_MISSIONS: DailyMissionDef[] = [
  {
    id: 'daily_kills',
    title: 'กำจัดศัตรู 40 ตัว',
    target: 40,
    field: 'kills',
    rewardGems: 80,
    rewardTokens: 1,
  },
  {
    id: 'daily_waves',
    title: 'เคลียร์ 5 Waves',
    target: 5,
    field: 'wavesCleared',
    rewardGems: 100,
    rewardTokens: 1,
  },
  {
    id: 'daily_upgrades',
    title: 'อัปเกรดยูนิตในด่าน 5 ครั้ง',
    target: 5,
    field: 'upgrades',
    rewardGems: 70,
    rewardTokens: 2,
  },
];

const PROMO_CODES: Record<string, { gems: number; tokens: number; label: string }> = {
  PIXEL: { gems: 1000, tokens: 50, label: '+1000 Gems, +50 Trait Tokens' },
  FREE: { gems: 1000, tokens: 0, label: '+1000 Gems' },
  REROLL: { gems: 0, tokens: 100, label: '+100 Trait Tokens' },
};

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function makeUid(): string {
  return `u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createStarterProfile(): PlayerProfile {
  const starterUnits: OwnedUnit[] = [
    { uid: 'starter_kenshin', configId: 'kenshin', trait: 'none', shiny: false, stars: 0 },
    { uid: 'starter_yukina', configId: 'yukina', trait: 'none', shiny: false, stars: 0 },
    { uid: 'starter_homura', configId: 'homura', trait: 'none', shiny: false, stars: 0 },
  ];
  return {
    gems: 500,
    traitTokens: 6,
    pityCount: 0,
    bestInfiniteWave: 0,
    bestTowerWave: 0,
    xp: 0,
    bpXp: 0,
    claimedBpTiers: [],
    claimedPremiumBpTiers: [],
    premiumBattlePass: false,
    unlockedSpeed3x: false,
    winStreak: 0,
    unlockedUnitIds: starterUnits.map((u) => u.configId),
    shinyUnitIds: [],
    redeemedCodes: [],
    clearedMapIds: [],
    evolvedCount: 0,
    claimedAchievements: [],
    claimedIndexRewards: [],
    teamPresets: [],
    boosts: { luckyPulls: 0, shinyPulls: 0, gemMatches: 0 },
    pvpWins: 0,
    pvpRating: 1000,
    daily: {
      date: todayKey(),
      kills: 0,
      wavesCleared: 0,
      upgrades: 0,
      claimedIds: [],
    },
    dailyBoss: {
      date: todayKey(),
      attemptsUsed: 0,
      bestDamage: 0,
    },
    inventory: starterUnits,
    loadoutIds: starterUnits.map((u) => u.uid),
  };
}

function profileKey(username?: string): string {
  const user = username ?? getCurrentUser()?.username ?? 'guest';
  return `${STORAGE_KEY}_${user}`;
}

export function normalizeProfile(parsed: Partial<PlayerProfile> | null | undefined): PlayerProfile {
  if (!parsed || !Array.isArray(parsed.inventory) || parsed.inventory.length === 0) {
    return createStarterProfile();
  }

  const inventory: OwnedUnit[] = parsed.inventory
    .filter((u) => u.configId !== 'businessman')
    .map((u) => ({
      ...u,
      stars: u.stars ?? 0,
      evolved: Boolean(u.evolved),
      locked: Boolean(u.locked),
    }));
  if (inventory.length === 0) {
    return createStarterProfile();
  }

  const ownedUidSet = new Set(inventory.map((u) => u.uid));
  const rawLoadout = (parsed.loadoutIds ?? []).filter((id) => ownedUidSet.has(id)).slice(0, 4);
  const loadoutIds = rawLoadout.length > 0 ? rawLoadout : inventory.slice(0, 4).map((u) => u.uid);

  const today = todayKey();
  const daily =
    parsed.daily && parsed.daily.date === today
      ? parsed.daily
      : { date: today, kills: 0, wavesCleared: 0, upgrades: 0, claimedIds: [] };

  const unlocked = new Set((parsed.unlockedUnitIds ?? []).filter((id) => id !== 'businessman'));
  const shinies = new Set((parsed.shinyUnitIds ?? []).filter((id) => id !== 'businessman'));
  for (const u of inventory) {
    unlocked.add(u.configId);
    if (u.shiny) shinies.add(u.configId);
  }

  return {
    gems: parsed.gems ?? 500,
    traitTokens: parsed.traitTokens ?? 6,
    pityCount: parsed.pityCount ?? 0,
    bestInfiniteWave: parsed.bestInfiniteWave ?? 0,
    bestTowerWave: parsed.bestTowerWave ?? 0,
    xp: parsed.xp ?? 0,
    bpXp: parsed.bpXp ?? 0,
    claimedBpTiers: parsed.claimedBpTiers ?? [],
    claimedPremiumBpTiers: parsed.claimedPremiumBpTiers ?? [],
    premiumBattlePass: Boolean(parsed.premiumBattlePass),
    unlockedSpeed3x: Boolean(parsed.unlockedSpeed3x),
    winStreak: parsed.winStreak ?? 0,
    unlockedUnitIds: Array.from(unlocked),
    shinyUnitIds: Array.from(shinies),
    redeemedCodes: parsed.redeemedCodes ?? [],
    clearedMapIds: parsed.clearedMapIds ?? [],
    evolvedCount: parsed.evolvedCount ?? 0,
    claimedAchievements: parsed.claimedAchievements ?? [],
    claimedIndexRewards: parsed.claimedIndexRewards ?? [],
    teamPresets: parsed.teamPresets ?? [],
    boosts: parsed.boosts ?? { luckyPulls: 0, shinyPulls: 0, gemMatches: 0 },
    pvpWins: parsed.pvpWins ?? 0,
    pvpRating: parsed.pvpRating ?? 1000,
    daily,
    dailyLogin:
      parsed.dailyLogin && typeof parsed.dailyLogin.lastClaimDate === 'string'
        ? {
            lastClaimDate: parsed.dailyLogin.lastClaimDate,
            streak: Math.max(0, Number(parsed.dailyLogin.streak) || 0),
          }
        : undefined,
    claimedMailIds: Array.isArray(parsed.claimedMailIds) ? parsed.claimedMailIds : [],
    dailyBoss:
      parsed.dailyBoss && parsed.dailyBoss.date === today
        ? parsed.dailyBoss
        : { date: today, attemptsUsed: 0, bestDamage: parsed.dailyBoss?.bestDamage ?? 0 },
    guild: parsed.guild,
    relics: Array.isArray(parsed.relics) ? parsed.relics.map((r) => ({ ...r, level: r.level ?? 1, locked: Boolean(r.locked) })) : [],
    equippedRelics: parsed.equippedRelics && typeof parsed.equippedRelics === 'object' ? parsed.equippedRelics : {},
    inventory,
    loadoutIds,
  };
}

export function loadProfile(username?: string): PlayerProfile {
  try {
    const raw = localStorage.getItem(profileKey(username));
    if (!raw) return createStarterProfile();
    return normalizeProfile(JSON.parse(raw) as Partial<PlayerProfile>);
  } catch {
    return createStarterProfile();
  }
}

export function saveProfile(profile: PlayerProfile, username?: string) {
  try {
    localStorage.setItem(profileKey(username), JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

export function adminGrantResources(
  targetUsername: string,
  gemsDelta: number,
  tokensDelta: number
): PlayerProfile {
  const p = loadProfile(targetUsername);
  const next: PlayerProfile = {
    ...p,
    gems: Math.max(0, p.gems + gemsDelta),
    traitTokens: Math.max(0, p.traitTokens + tokensDelta),
  };
  saveProfile(next, targetUsername);
  return next;
}

export function adminGiveUnit(
  targetUsername: string,
  configId: string,
  shiny: boolean,
  stars: number,
  trait: TraitId,
  trait2?: TraitId
): PlayerProfile {
  const p = loadProfile(targetUsername);
  const newUnit: OwnedUnit = {
    uid: makeUid(),
    configId,
    shiny,
    stars: Math.max(0, Math.min(MAX_STARS, stars)),
    trait,
    trait2: trait2 && trait2 !== 'none' ? trait2 : undefined,
  };
  const unlocked = Array.from(new Set([...p.unlockedUnitIds, configId]));
  const shinies = shiny
    ? Array.from(new Set([...p.shinyUnitIds, configId]))
    : p.shinyUnitIds;

  const next: PlayerProfile = {
    ...p,
    unlockedUnitIds: unlocked,
    shinyUnitIds: shinies,
    inventory: [newUnit, ...p.inventory],
  };
  saveProfile(next, targetUsername);
  return next;
}

export function adminResetUser(targetUsername: string): PlayerProfile {
  const fresh = createStarterProfile();
  saveProfile(fresh, targetUsername);
  return fresh;
}

function pickUnitByRarity(rarity: Rarity, banner: BannerType) {
  if (banner === 'featured' && rarity === 'Mythic' && Math.random() < 0.65) {
    const featuredIds = ['natsu', 'raiden', 'vampire', 'sun_swordsman'];
    const pick = featuredIds[Math.floor(Math.random() * featuredIds.length)];
    const found = UNIT_MAP[pick];
    if (found && !found.exclusive) return found;
  }
  const pool = UNIT_CONFIGS.filter((u) => u.rarity === rarity && !u.exclusive);
  const fallback = UNIT_CONFIGS.filter((u) => !u.exclusive);
  return pool[Math.floor(Math.random() * pool.length)] ?? fallback[0] ?? UNIT_CONFIGS[0];
}

export function summonGacha(
  profile: PlayerProfile,
  count: SummonCount,
  banner: BannerType = 'standard',
  autoSellRarities: Rarity[] = []
): {
  profile: PlayerProfile;
  results: OwnedUnit[];
  autoSoldCount: number;
  autoSoldGems: number;
} | null {
  const cost = getSummonCost(count, banner);
  if (profile.gems < cost) return null;

  let pity = profile.pityCount;
  let luckyLeft = profile.boosts.luckyPulls;
  let shinyLeft = profile.boosts.shinyPulls;
  const results: OwnedUnit[] = [];
  const keptUnits: OwnedUnit[] = [];
  let autoSoldCount = 0;
  let autoSoldGems = 0;
  const autoSellSet = new Set(autoSellRarities);
  const unlocked = new Set(profile.unlockedUnitIds);
  const shinies = new Set(profile.shinyUnitIds);

  const baseSecret = banner === 'featured' ? 0.008 : 0.003;
  const baseMythic = banner === 'featured' ? 0.052 : 0.04;
  const epicRate = banner === 'featured' ? 0.28 : 0.26;

  for (let i = 0; i < count; i++) {
    const luckyMult = luckyLeft > 0 ? 2 : 1;
    if (luckyLeft > 0) luckyLeft -= 1;
    const shinyRate = shinyLeft > 0 ? 0.12 : 0.06;
    if (shinyLeft > 0) shinyLeft -= 1;

    const secretRate = baseSecret * luckyMult;
    const mythicRate = baseMythic * luckyMult;

    pity += 1;
    let rarity: Rarity = 'Rare';
    if (pity >= PITY_THRESHOLD) {
      rarity = Math.random() < (banner === 'featured' ? 0.12 : 0.05) ? 'Secret' : 'Mythic';
      pity = 0;
    } else {
      const roll = Math.random();
      if (roll < secretRate) {
        rarity = 'Secret';
        pity = 0;
      } else if (roll < secretRate + mythicRate) {
        rarity = 'Mythic';
        pity = 0;
      } else if (roll < secretRate + mythicRate + epicRate) {
        rarity = 'Epic';
      }
    }

    const cfg = pickUnitByRarity(rarity, banner);
    const shiny = Math.random() < shinyRate;
    unlocked.add(cfg.id);
    if (shiny) shinies.add(cfg.id);

    const pulled: OwnedUnit = {
      uid: makeUid(),
      configId: cfg.id,
      trait: 'none',
      shiny,
      stars: 0,
    };
    results.push(pulled);

    if (!shiny && autoSellSet.has(cfg.rarity)) {
      autoSoldCount += 1;
      autoSoldGems += SELL_GEMS_BY_RARITY[cfg.rarity];
    } else {
      keptUnits.push(pulled);
    }
  }

  const nextProfile: PlayerProfile = {
    ...profile,
    gems: profile.gems - cost + autoSoldGems,
    pityCount: pity,
    boosts: { ...profile.boosts, luckyPulls: luckyLeft, shinyPulls: shinyLeft },
    unlockedUnitIds: Array.from(unlocked),
    shinyUnitIds: Array.from(shinies),
    inventory: [...keptUnits, ...profile.inventory],
  };
  saveProfile(nextProfile);
  return { profile: nextProfile, results, autoSoldCount, autoSoldGems };
}

export interface InstantRerollResult {
  profile: PlayerProfile;
  unit: OwnedUnit;
  rollsUsed: number;
  stoppedEarly: boolean;
  doubleCount: number;
  trait1Counts: Partial<Record<TraitId, number>>;
  trait2Counts: Partial<Record<TraitId, number>>;
}

export const MAX_INSTANT_ROLLS = 10000;

export function instantRerollUnitTrait(
  profile: PlayerProfile,
  uid: string,
  maxRolls: number,
  stopCheck?: (unit: OwnedUnit) => boolean
): InstantRerollResult | null {
  const count = Math.min(Math.max(1, Math.floor(maxRolls)), profile.traitTokens, MAX_INSTANT_ROLLS);
  if (count < 1) return null;
  const idx = profile.inventory.findIndex((u) => u.uid === uid);
  if (idx === -1) return null;

  const scratch: OwnedUnit = { ...profile.inventory[idx] };
  let rollsUsed = 0;
  let doubleCount = 0;
  let stoppedEarly = false;
  const trait1Counts: Partial<Record<TraitId, number>> = {};
  const trait2Counts: Partial<Record<TraitId, number>> = {};

  for (let i = 0; i < count; i++) {
    const nextTrait = rollRandomTrait(scratch.trait);
    const hasDouble = Math.random() < DOUBLE_TRAIT_CHANCE;
    const nextTrait2 = hasDouble ? rollRandomTrait() : undefined;

    scratch.trait = nextTrait;
    scratch.trait2 = nextTrait2;
    rollsUsed += 1;
    trait1Counts[nextTrait] = (trait1Counts[nextTrait] ?? 0) + 1;
    if (nextTrait2) {
      doubleCount += 1;
      trait2Counts[nextTrait2] = (trait2Counts[nextTrait2] ?? 0) + 1;
    }

    if (stopCheck && stopCheck(scratch)) {
      stoppedEarly = true;
      break;
    }
  }

  const nextInventory = [...profile.inventory];
  nextInventory[idx] = { ...scratch };

  const nextProfile: PlayerProfile = {
    ...profile,
    traitTokens: profile.traitTokens - rollsUsed,
    inventory: nextInventory,
  };
  saveProfile(nextProfile);

  return {
    profile: nextProfile,
    unit: nextInventory[idx],
    rollsUsed,
    stoppedEarly,
    doubleCount,
    trait1Counts,
    trait2Counts,
  };
}

export function rerollUnitTrait(
  profile: PlayerProfile,
  uid: string
): PlayerProfile | null {
  if (profile.traitTokens < 1) return null;
  const idx = profile.inventory.findIndex((u) => u.uid === uid);
  if (idx === -1) return null;

  const target = profile.inventory[idx];
  const nextTrait = rollRandomTrait(target.trait);
  const hasDouble = Math.random() < DOUBLE_TRAIT_CHANCE;
  const nextTrait2 = hasDouble ? rollRandomTrait() : undefined;

  const nextInventory = [...profile.inventory];
  nextInventory[idx] = { ...target, trait: nextTrait, trait2: nextTrait2 };

  const nextProfile: PlayerProfile = {
    ...profile,
    traitTokens: profile.traitTokens - 1,
    inventory: nextInventory,
  };
  saveProfile(nextProfile);
  return nextProfile;
}

export function fuseDuplicateUnit(profile: PlayerProfile, targetUid: string): PlayerProfile | null {
  const targetIdx = profile.inventory.findIndex((u) => u.uid === targetUid);
  if (targetIdx === -1) return null;
  const target = profile.inventory[targetIdx];
  if (target.stars >= MAX_STARS) return null;

  const dupeIdx = profile.inventory.findIndex(
    (u) =>
      u.uid !== targetUid &&
      u.configId === target.configId &&
      !u.locked &&
      !profile.loadoutIds.includes(u.uid)
  );
  if (dupeIdx === -1) return null;

  const nextInventory = profile.inventory
    .map((u, idx) => (idx === targetIdx ? { ...u, stars: u.stars + 1 } : u))
    .filter((_, idx) => idx !== dupeIdx);

  const nextProfile: PlayerProfile = {
    ...profile,
    inventory: nextInventory,
  };
  saveProfile(nextProfile);
  return nextProfile;
}

export function evolveUnit(profile: PlayerProfile, uid: string): PlayerProfile | null {
  if (profile.gems < EVOLVE_COST_GEMS) return null;
  const idx = profile.inventory.findIndex((u) => u.uid === uid);
  if (idx === -1) return null;
  const target = profile.inventory[idx];
  if (target.stars < MAX_STARS || target.evolved) return null;

  const nextInventory = [...profile.inventory];
  nextInventory[idx] = { ...target, evolved: true };

  const nextProfile: PlayerProfile = {
    ...profile,
    gems: profile.gems - EVOLVE_COST_GEMS,
    evolvedCount: profile.evolvedCount + 1,
    inventory: nextInventory,
  };
  saveProfile(nextProfile);
  return nextProfile;
}

export function claimAchievement(
  profile: PlayerProfile,
  achievementId: string
): PlayerProfile | null {
  const ach = ACHIEVEMENTS.find((a) => a.id === achievementId);
  if (!ach) return null;
  if (profile.claimedAchievements.includes(achievementId)) return null;
  if (!ach.isUnlocked(profile)) return null;

  const nextProfile: PlayerProfile = {
    ...profile,
    gems: profile.gems + ach.rewardGems,
    traitTokens: profile.traitTokens + ach.rewardTokens,
    claimedAchievements: [...profile.claimedAchievements, achievementId],
  };
  saveProfile(nextProfile);
  return nextProfile;
}

export function toggleEquipUnit(profile: PlayerProfile, uid: string): PlayerProfile {
  const isEquipped = profile.loadoutIds.includes(uid);
  let nextLoadout: string[];

  if (isEquipped) {
    if (profile.loadoutIds.length <= 1) return profile;
    nextLoadout = profile.loadoutIds.filter((id) => id !== uid);
  } else {
    if (profile.loadoutIds.length >= 4) return profile;
    nextLoadout = [...profile.loadoutIds, uid];
  }

  const nextProfile: PlayerProfile = { ...profile, loadoutIds: nextLoadout };
  saveProfile(nextProfile);
  return nextProfile;
}

export function toggleLockUnit(profile: PlayerProfile, uid: string): PlayerProfile {
  const nextInventory = profile.inventory.map((u) =>
    u.uid === uid ? { ...u, locked: !u.locked } : u
  );
  const nextProfile: PlayerProfile = { ...profile, inventory: nextInventory };
  saveProfile(nextProfile);
  return nextProfile;
}

export function transferShiny(profile: PlayerProfile, targetUid: string): PlayerProfile | null {
  const targetIdx = profile.inventory.findIndex((u) => u.uid === targetUid);
  if (targetIdx === -1) return null;
  const target = profile.inventory[targetIdx];
  if (target.shiny) return null;

  const donorIdx = profile.inventory.findIndex(
    (u) =>
      u.uid !== targetUid &&
      u.configId === target.configId &&
      u.shiny &&
      !u.locked &&
      !profile.loadoutIds.includes(u.uid)
  );
  if (donorIdx === -1) return null;

  const nextInventory = profile.inventory.map((u, idx) => {
    if (idx === targetIdx) return { ...u, shiny: true };
    if (idx === donorIdx) return { ...u, shiny: false };
    return u;
  });

  const shinies = Array.from(new Set([...profile.shinyUnitIds, target.configId]));
  const nextProfile: PlayerProfile = {
    ...profile,
    shinyUnitIds: shinies,
    inventory: nextInventory,
  };
  saveProfile(nextProfile);
  return nextProfile;
}

export const SELL_GEMS_BY_RARITY: Record<Rarity, number> = {
  Rare: 15,
  Epic: 35,
  Mythic: 100,
  Secret: 250,
};

export function getUnitSellGems(unit: OwnedUnit): number {
  const cfg = UNIT_MAP[unit.configId];
  const base = cfg ? SELL_GEMS_BY_RARITY[cfg.rarity] : 15;
  const shinyBonus = unit.shiny ? 15 : 0;
  const starBonus = unit.stars * 10;
  return base + shinyBonus + starBonus;
}

export function sellUnits(
  profile: PlayerProfile,
  uids: string[]
): { profile: PlayerProfile; gemsEarned: number; soldCount: number } | null {
  if (uids.length === 0) return null;
  const sellSet = new Set(uids);
  let gemsEarned = 0;
  let soldCount = 0;

  const nextInventory = profile.inventory.filter((u) => {
    if (!sellSet.has(u.uid) || profile.loadoutIds.includes(u.uid) || u.locked) {
      return true;
    }
    gemsEarned += getUnitSellGems(u);
    soldCount += 1;
    return false;
  });

  if (soldCount === 0) return null;

  const nextProfile: PlayerProfile = {
    ...profile,
    gems: profile.gems + gemsEarned,
    inventory: nextInventory,
  };
  saveProfile(nextProfile);
  return { profile: nextProfile, gemsEarned, soldCount };
}

export function grantMatchRewards(
  profile: PlayerProfile,
  victory: boolean,
  wavesCleared: number,
  mode: GameMode,
  killsInMatch: number,
  upgradesInMatch: number,
  mapId = 'pixel_valley'
): { profile: PlayerProfile; gemsEarned: number; tokensEarned: number } {
  const hasGemBoost = profile.boosts.gemMatches > 0;
  let baseGems: number;
  let tokensEarned: number;

  if (mode === 'infinite') {
    baseGems = 25 + wavesCleared * 15 + Math.floor(wavesCleared * wavesCleared * 0.45);
    tokensEarned = Math.floor(wavesCleared / 5) + Math.floor(wavesCleared / 15);
  } else if (mode === 'tower') {
    baseGems = 30 + wavesCleared * 28;
    tokensEarned = wavesCleared >= 1 ? Math.max(1, Math.floor(wavesCleared * 0.8)) : 0;
  } else if (mode === 'challenge') {
    baseGems = 40 + wavesCleared * 20 + (victory ? 250 : 0);
    tokensEarned = victory ? 8 : wavesCleared >= 5 ? 2 : 0;
  } else {
    baseGems = 20 + wavesCleared * 12 + (victory ? 120 : 0);
    tokensEarned = victory ? 3 : wavesCleared >= 5 ? 1 : 0;
  }

  const streakMult = 1 + Math.min(0.5, profile.winStreak * 0.05);
  const boostMult = hasGemBoost ? 1.5 : 1.0;
  const gemsEarned = Math.round(baseGems * boostMult * streakMult);
  const xpEarned = wavesCleared * 18 + (victory ? 60 : 0);

  const today = todayKey();
  const baseDaily =
    profile.daily.date === today
      ? profile.daily
      : { date: today, kills: 0, wavesCleared: 0, upgrades: 0, claimedIds: [] };

  const nextClearedMaps =
    victory && mode === 'story' && !profile.clearedMapIds.includes(mapId)
      ? [...profile.clearedMapIds, mapId]
      : profile.clearedMapIds;

  const nextProfile: PlayerProfile = {
    ...profile,
    gems: profile.gems + gemsEarned,
    traitTokens: profile.traitTokens + tokensEarned,
    boosts: {
      ...profile.boosts,
      gemMatches: hasGemBoost ? profile.boosts.gemMatches - 1 : 0,
    },
    clearedMapIds: nextClearedMaps,
    bestInfiniteWave:
      mode === 'infinite'
        ? Math.max(profile.bestInfiniteWave, wavesCleared)
        : profile.bestInfiniteWave,
    bestTowerWave:
      mode === 'tower'
        ? Math.max(profile.bestTowerWave, wavesCleared)
        : profile.bestTowerWave,
    xp: profile.xp + xpEarned,
    bpXp: profile.bpXp + xpEarned,
    winStreak:
      mode === 'story'
        ? victory
          ? profile.winStreak + 1
          : 0
        : profile.winStreak,
    daily: {
      ...baseDaily,
      kills: baseDaily.kills + killsInMatch,
      wavesCleared: baseDaily.wavesCleared + wavesCleared,
      upgrades: baseDaily.upgrades + upgradesInMatch,
    },
  };
  saveProfile(nextProfile);
  return { profile: nextProfile, gemsEarned, tokensEarned };
}

export function claimDailyMission(
  profile: PlayerProfile,
  missionId: string
): PlayerProfile | null {
  const mission = DAILY_MISSIONS.find((m) => m.id === missionId);
  if (!mission) return null;
  if (profile.daily.claimedIds.includes(missionId)) return null;
  if (profile.daily[mission.field] < mission.target) return null;

  const nextProfile: PlayerProfile = {
    ...profile,
    gems: profile.gems + mission.rewardGems,
    traitTokens: profile.traitTokens + mission.rewardTokens,
    daily: {
      ...profile.daily,
      claimedIds: [...profile.daily.claimedIds, missionId],
    },
  };
  saveProfile(nextProfile);
  return nextProfile;
}

export function redeemPromoCode(
  profile: PlayerProfile,
  rawCode: string
): { profile: PlayerProfile; message: string; ok: boolean } {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    return { profile, message: 'กรุณากรอกโค้ด', ok: false };
  }
  const reward = PROMO_CODES[code];
  if (!reward) {
    return { profile, message: 'โค้ดไม่ถูกต้อง', ok: false };
  }
  if (profile.redeemedCodes.includes(code)) {
    return { profile, message: 'โค้ดนี้ถูกใช้งานไปแล้ว', ok: false };
  }

  const nextProfile: PlayerProfile = {
    ...profile,
    gems: profile.gems + reward.gems,
    traitTokens: profile.traitTokens + reward.tokens,
    redeemedCodes: [...profile.redeemedCodes, code],
  };
  saveProfile(nextProfile);
  return { profile: nextProfile, message: `รับรางวัลสำเร็จ: ${reward.label}`, ok: true };
}


export interface IndexRewardDef {
  id: string;
  title: string;
  kind: 'units' | 'shinies';
  target: number;
  rewardGems: number;
  rewardTokens: number;
}

export const INDEX_REWARDS: IndexRewardDef[] = [
  { id: 'idx_u6', title: 'ปลดล็อกตัวละคร 6 ตัว', kind: 'units', target: 6, rewardGems: 120, rewardTokens: 2 },
  { id: 'idx_u10', title: 'ปลดล็อกตัวละคร 10 ตัว', kind: 'units', target: 10, rewardGems: 220, rewardTokens: 4 },
  { id: 'idx_u14', title: 'ปลดล็อกตัวละคร 14 ตัว', kind: 'units', target: 14, rewardGems: 350, rewardTokens: 6 },
  { id: 'idx_u16', title: 'สะสมตัวละครครบทุกตัว (15)', kind: 'units', target: 15, rewardGems: 600, rewardTokens: 10 },
  { id: 'idx_s3', title: 'ปลดล็อก Shiny 3 ตัว', kind: 'shinies', target: 3, rewardGems: 250, rewardTokens: 4 },
];

export function claimIndexReward(profile: PlayerProfile, rewardId: string): PlayerProfile | null {
  const def = INDEX_REWARDS.find((r) => r.id === rewardId);
  if (!def || profile.claimedIndexRewards.includes(rewardId)) return null;
  const count = def.kind === 'units' ? profile.unlockedUnitIds.length : profile.shinyUnitIds.length;
  if (count < def.target) return null;

  const nextProfile: PlayerProfile = {
    ...profile,
    gems: profile.gems + def.rewardGems,
    traitTokens: profile.traitTokens + def.rewardTokens,
    claimedIndexRewards: [...profile.claimedIndexRewards, rewardId],
  };
  saveProfile(nextProfile);
  return nextProfile;
}

export function saveTeamPreset(profile: PlayerProfile, name: string): PlayerProfile {
  const cleanName = name.trim() || `Team ${profile.teamPresets.length + 1}`;
  const existingIdx = profile.teamPresets.findIndex((t) => t.name === cleanName);
  const nextPresets = [...profile.teamPresets];
  const entry = { name: cleanName, loadoutIds: [...profile.loadoutIds] };
  if (existingIdx >= 0) {
    nextPresets[existingIdx] = entry;
  } else {
    nextPresets.unshift(entry);
  }
  const nextProfile: PlayerProfile = {
    ...profile,
    teamPresets: nextPresets.slice(0, 4),
  };
  saveProfile(nextProfile);
  return nextProfile;
}

export function loadTeamPreset(profile: PlayerProfile, idx: number): PlayerProfile {
  const preset = profile.teamPresets[idx];
  if (!preset) return profile;
  const ownedSet = new Set(profile.inventory.map((u) => u.uid));
  const validIds = preset.loadoutIds.filter((id) => ownedSet.has(id)).slice(0, 4);
  if (validIds.length === 0) return profile;
  const nextProfile: PlayerProfile = { ...profile, loadoutIds: validIds };
  saveProfile(nextProfile);
  return nextProfile;
}

export function deleteTeamPreset(profile: PlayerProfile, idx: number): PlayerProfile {
  const nextProfile: PlayerProfile = {
    ...profile,
    teamPresets: profile.teamPresets.filter((_, i) => i !== idx),
  };
  saveProfile(nextProfile);
  return nextProfile;
}

export interface BoostItemDef {
  id: keyof ActiveBoosts;
  name: string;
  description: string;
  costGems: number;
  amount: number;
  color: string;
}

export const BOOST_ITEMS: BoostItemDef[] = [
  {
    id: 'luckyPulls',
    name: 'Lucky Potion (10 Pulls)',
    description: 'เพิ่มโอกาสได้ Mythic & Secret x2 เป็นเวลา 10 ครั้ง',
    costGems: 120,
    amount: 10,
    color: '#ffce60',
  },
  {
    id: 'shinyPulls',
    name: 'Shiny Charm (10 Pulls)',
    description: 'เพิ่มโอกาสได้ตัว Shiny เป็น 12% (2x) เป็นเวลา 10 ครั้ง',
    costGems: 100,
    amount: 10,
    color: '#7df9ff',
  },
  {
    id: 'gemMatches',
    name: 'Gem Boost (3 Matches)',
    description: 'รับ Gems จากการจบด่านเพิ่มขึ้น +50% เป็นเวลา 3 รอบ',
    costGems: 90,
    amount: 3,
    color: '#58d68d',
  },
];

export function buyBoost(profile: PlayerProfile, boostId: keyof ActiveBoosts): PlayerProfile | null {
  const item = BOOST_ITEMS.find((b) => b.id === boostId);
  if (!item || profile.gems < item.costGems) return null;

  const nextProfile: PlayerProfile = {
    ...profile,
    gems: profile.gems - item.costGems,
    boosts: {
      ...profile.boosts,
      [boostId]: profile.boosts[boostId] + item.amount,
    },
  };
  saveProfile(nextProfile);
  return nextProfile;
}

export function unlockSpeed3x(profile: PlayerProfile): PlayerProfile | null {
  if (profile.unlockedSpeed3x || profile.gems < UNLOCK_3X_GEMS) return null;
  const nextProfile: PlayerProfile = {
    ...profile,
    gems: profile.gems - UNLOCK_3X_GEMS,
    unlockedSpeed3x: true,
  };
  saveProfile(nextProfile);
  return nextProfile;
}

export function buyPremiumBattlePass(profile: PlayerProfile): PlayerProfile | null {
  if (profile.premiumBattlePass || profile.gems < PREMIUM_BP_COST_GEMS) return null;
  const nextProfile: PlayerProfile = {
    ...profile,
    gems: profile.gems - PREMIUM_BP_COST_GEMS,
    premiumBattlePass: true,
  };
  saveProfile(nextProfile);
  return nextProfile;
}

export function buyShopTokens(profile: PlayerProfile, amount: number, costGems: number): PlayerProfile | null {
  if (profile.gems < costGems) return null;
  const nextProfile: PlayerProfile = {
    ...profile,
    gems: profile.gems - costGems,
    traitTokens: profile.traitTokens + amount,
  };
  saveProfile(nextProfile);
  return nextProfile;
}

export function buyBattlePassXp(profile: PlayerProfile, xpAmount: number, costGems: number): PlayerProfile | null {
  if (profile.gems < costGems) return null;
  const nextProfile: PlayerProfile = {
    ...profile,
    gems: profile.gems - costGems,
    bpXp: profile.bpXp + xpAmount,
  };
  saveProfile(nextProfile);
  return nextProfile;
}

export function recordPvpMatch(
  profile: PlayerProfile,
  won: boolean,
  gemsReward: number,
  ratingDelta: number
): PlayerProfile {
  const nextStreak = won ? profile.winStreak + 1 : 0;
  const streakMult = 1 + Math.min(0.5, profile.winStreak * 0.05);
  const finalGems = Math.round(gemsReward * streakMult);
  const nextProfile: PlayerProfile = {
    ...profile,
    gems: profile.gems + finalGems,
    pvpWins: profile.pvpWins + (won ? 1 : 0),
    pvpRating: Math.max(500, profile.pvpRating + ratingDelta),
    winStreak: nextStreak,
    xp: profile.xp + (won ? 45 : 15),
    bpXp: profile.bpXp + (won ? 45 : 15),
  };
  saveProfile(nextProfile);
  return nextProfile;
}

export function claimBattlePassTier(
  profile: PlayerProfile,
  tier: number,
  isPremium = false
): PlayerProfile | null {
  const def = BATTLE_PASS_TIERS.find((t) => t.tier === tier);
  if (!def || profile.bpXp < def.xpRequired) return null;

  const claimedList = profile.claimedPremiumBpTiers ?? [];
  if (isPremium) {
    if (!profile.premiumBattlePass || claimedList.includes(tier)) return null;
  } else {
    if (profile.claimedBpTiers.includes(tier)) return null;
  }

  let nextInventory = profile.inventory;
  const unlocked = new Set(profile.unlockedUnitIds);
  const shinies = new Set(profile.shinyUnitIds);

  if (def.exclusiveUnitId) {
    const unit: OwnedUnit = {
      uid: makeUid(),
      configId: def.exclusiveUnitId,
      trait: 'none',
      shiny: isPremium,
      stars: 0,
    };
    nextInventory = [unit, ...nextInventory];
    unlocked.add(def.exclusiveUnitId);
    if (isPremium) shinies.add(def.exclusiveUnitId);
  }

  const nextProfile: PlayerProfile = {
    ...profile,
    gems: profile.gems + (isPremium ? def.premiumGems : def.rewardGems),
    traitTokens: profile.traitTokens + (isPremium ? def.premiumTokens : def.rewardTokens),
    claimedBpTiers: isPremium ? profile.claimedBpTiers : [...profile.claimedBpTiers, tier],
    claimedPremiumBpTiers: isPremium ? [...claimedList, tier] : claimedList,
    unlockedUnitIds: Array.from(unlocked),
    shinyUnitIds: Array.from(shinies),
    inventory: nextInventory,
  };
  saveProfile(nextProfile);
  return nextProfile;
}

export function claimAllBattlePassTiers(profile: PlayerProfile): PlayerProfile | null {
  const claimableFree = BATTLE_PASS_TIERS.filter(
    (t) => profile.bpXp >= t.xpRequired && !profile.claimedBpTiers.includes(t.tier)
  );
  const claimedPremList = profile.claimedPremiumBpTiers ?? [];
  const claimablePrem = profile.premiumBattlePass
    ? BATTLE_PASS_TIERS.filter(
        (t) => profile.bpXp >= t.xpRequired && !claimedPremList.includes(t.tier)
      )
    : [];

  if (claimableFree.length === 0 && claimablePrem.length === 0) return null;

  let gems = 0;
  let tokens = 0;
  const claimedFree = [...profile.claimedBpTiers];
  const claimedPrem = [...claimedPremList];
  const addedUnits: OwnedUnit[] = [];
  const unlocked = new Set(profile.unlockedUnitIds);
  const shinies = new Set(profile.shinyUnitIds);

  for (const t of claimableFree) {
    gems += t.rewardGems;
    tokens += t.rewardTokens;
    claimedFree.push(t.tier);
    if (t.exclusiveUnitId) {
      addedUnits.push({ uid: makeUid(), configId: t.exclusiveUnitId, trait: 'none', shiny: false, stars: 0 });
      unlocked.add(t.exclusiveUnitId);
    }
  }

  for (const t of claimablePrem) {
    gems += t.premiumGems;
    tokens += t.premiumTokens;
    claimedPrem.push(t.tier);
    if (t.exclusiveUnitId) {
      addedUnits.push({ uid: makeUid(), configId: t.exclusiveUnitId, trait: 'none', shiny: true, stars: 0 });
      unlocked.add(t.exclusiveUnitId);
      shinies.add(t.exclusiveUnitId);
    }
  }

  const nextProfile: PlayerProfile = {
    ...profile,
    gems: profile.gems + gems,
    traitTokens: profile.traitTokens + tokens,
    claimedBpTiers: claimedFree,
    claimedPremiumBpTiers: claimedPrem,
    unlockedUnitIds: Array.from(unlocked),
    shinyUnitIds: Array.from(shinies),
    inventory: [...addedUnits, ...profile.inventory],
  };
  saveProfile(nextProfile);
  return nextProfile;
}


export function getClaimableCounts(profile: PlayerProfile) {
  const freeBpCount = BATTLE_PASS_TIERS.filter(
    (t) => profile.bpXp >= t.xpRequired && !profile.claimedBpTiers.includes(t.tier)
  ).length;
  const claimedPrem = profile.claimedPremiumBpTiers ?? [];
  const premBpCount = profile.premiumBattlePass
    ? BATTLE_PASS_TIERS.filter(
        (t) => profile.bpXp >= t.xpRequired && !claimedPrem.includes(t.tier)
      ).length
    : 0;
  const bpCount = freeBpCount + premBpCount;
  const missionCount = DAILY_MISSIONS.filter(
    (m) => profile.daily[m.field] >= m.target && !profile.daily.claimedIds.includes(m.id)
  ).length;
  const achCount = ACHIEVEMENTS.filter(
    (a) => a.isUnlocked(profile) && !profile.claimedAchievements.includes(a.id)
  ).length;
  const missionsTabCount = missionCount + achCount;
  const indexCount = INDEX_REWARDS.filter((r) => {
    const count = r.kind === 'units' ? profile.unlockedUnitIds.length : profile.shinyUnitIds.length;
    return count >= r.target && !profile.claimedIndexRewards.includes(r.id);
  }).length;

  return {
    bpCount,
    missionsTabCount,
    indexCount,
    total: bpCount + missionsTabCount + indexCount,
  };
}

export const DAILY_BOSS_MAX_ATTEMPTS = 3;

export function recordDailyBossAttempt(
  profile: PlayerProfile,
  damage: number,
  gemsReward: number,
  tokensReward: number
): PlayerProfile | null {
  const today = todayKey();
  const current =
    profile.dailyBoss && profile.dailyBoss.date === today
      ? profile.dailyBoss
      : { date: today, attemptsUsed: 0, bestDamage: profile.dailyBoss?.bestDamage ?? 0 };
  if (current.attemptsUsed >= DAILY_BOSS_MAX_ATTEMPTS) return null;

  const guildMult = profile.guild ? 1 + Math.min(0.5, (profile.guild.level - 1) * 0.05) : 1;
  const finalGems = Math.round(gemsReward * guildMult);

  const nextProfile: PlayerProfile = {
    ...profile,
    gems: profile.gems + finalGems,
    traitTokens: profile.traitTokens + tokensReward,
    xp: profile.xp + 60,
    bpXp: profile.bpXp + 80,
    dailyBoss: {
      date: today,
      attemptsUsed: current.attemptsUsed + 1,
      bestDamage: Math.max(current.bestDamage, Math.round(damage)),
    },
  };
  saveProfile(nextProfile);
  return nextProfile;
}

export function recordEndlessFloor(
  profile: PlayerProfile,
  floor: number,
  gemsReward: number,
  tokensReward: number
): PlayerProfile {
  const guildMult = profile.guild ? 1 + Math.min(0.5, (profile.guild.level - 1) * 0.05) : 1;
  const finalGems = Math.round(gemsReward * guildMult);

  const nextProfile: PlayerProfile = {
    ...profile,
    gems: profile.gems + finalGems,
    traitTokens: profile.traitTokens + tokensReward,
    bestTowerWave: Math.max(profile.bestTowerWave, floor),
    bestInfiniteWave: Math.max(profile.bestInfiniteWave, floor),
    xp: profile.xp + 30 + floor * 2,
    bpXp: profile.bpXp + 35 + floor * 3,
  };
  saveProfile(nextProfile);
  return nextProfile;
}

export function createOrRenameGuild(profile: PlayerProfile, rawName: string): PlayerProfile {
  const cleanName = rawName.trim().slice(0, 24) || 'Pixel Knights';
  const prev = profile.guild;
  const nextProfile: PlayerProfile = {
    ...profile,
    guild: {
      name: cleanName,
      level: prev?.level ?? 1,
      xp: prev?.xp ?? 0,
      lastCheckInDate: prev?.lastCheckInDate ?? '',
    },
  };
  saveProfile(nextProfile);
  return nextProfile;
}

export function claimGuildCheckIn(profile: PlayerProfile): PlayerProfile | null {
  if (!profile.guild) return null;
  const today = todayKey();
  if (profile.guild.lastCheckInDate === today) return null;

  let nextXp = profile.guild.xp + 50;
  let nextLevel = profile.guild.level;
  const needed = nextLevel * 100;
  if (nextXp >= needed) {
    nextXp -= needed;
    nextLevel += 1;
  }

  const rewardGems = 60 + nextLevel * 15;
  const rewardTokens = 2 + Math.floor(nextLevel / 3);

  const nextProfile: PlayerProfile = {
    ...profile,
    gems: profile.gems + rewardGems,
    traitTokens: profile.traitTokens + rewardTokens,
    bpXp: profile.bpXp + 50,
    guild: {
      ...profile.guild,
      level: nextLevel,
      xp: nextXp,
      lastCheckInDate: today,
    },
  };
  saveProfile(nextProfile);
  return nextProfile;
}


// ── Relics / Equipment (modularized in ./relicStore) ────────────────────────
export {
  autoEquipBestRelics,
  equipRelic,
  grantRelic,
  salvageRelic,
  salvageRelicsByRarity,
  toggleLockRelic,
  unequipRelic,
  upgradeRelic,
} from './relicStore';

// ── Daily Login (7-Day Streak) ──────────────────────────────────────────────
export function claimDailyLogin(
  profile: PlayerProfile
): { profile: PlayerProfile; day: number; gems: number; tokens: number; relicName?: string } | null {
  const status = getDailyLoginStatus(profile.dailyLogin);
  if (!status.canClaim) return null;
  const reward = DAILY_LOGIN_REWARDS.find((r) => r.day === status.nextDay) ?? DAILY_LOGIN_REWARDS[0];

  let nextProfile: PlayerProfile = {
    ...profile,
    gems: profile.gems + reward.gems,
    traitTokens: profile.traitTokens + reward.tokens,
    dailyLogin: {
      lastClaimDate: status.today,
      streak: reward.day,
    },
  };

  let relicName: string | undefined;
  if (reward.relicDrop) {
    const relic = rollRelicDrop('daily_boss', 2);
    nextProfile = grantRelic(nextProfile, relic);
    relicName = relic.name;
  } else {
    saveProfile(nextProfile);
  }

  return { profile: nextProfile, day: reward.day, gems: reward.gems, tokens: reward.tokens, relicName };
}

// ── Mailbox / Compensation ──────────────────────────────────────────────────
export function claimMailItem(
  profile: PlayerProfile,
  mailId: string
): { profile: PlayerProfile; gems: number; tokens: number; relicName?: string } | null {
  const mail = MAIL_ITEMS.find((m) => m.id === mailId);
  if (!mail) return null;
  const claimed = profile.claimedMailIds ?? [];
  if (claimed.includes(mailId)) return null;

  let nextProfile: PlayerProfile = {
    ...profile,
    gems: profile.gems + mail.gems,
    traitTokens: profile.traitTokens + mail.tokens,
    claimedMailIds: [...claimed, mailId],
  };

  let relicName: string | undefined;
  if (mail.relicDrop) {
    const relic = rollRelicDrop('daily_boss', 2);
    nextProfile = grantRelic(nextProfile, relic);
    relicName = relic.name;
  } else {
    saveProfile(nextProfile);
  }

  return { profile: nextProfile, gems: mail.gems, tokens: mail.tokens, relicName };
}

// ── Guild Shop ──────────────────────────────────────────────────────────────
export interface GuildShopItemDef {
  id: 'guild_relic_box' | 'guild_tokens_5' | 'guild_tokens_15';
  name: string;
  description: string;
  costGems: number;
  minGuildLevel: number;
}

export const GUILD_SHOP_ITEMS: GuildShopItemDef[] = [
  {
    id: 'guild_relic_box',
    name: '🛡️ กล่องสุ่ม Relic กิลด์',
    description: 'สุ่มอุปกรณ์ 1 ชิ้น (ระดับ Rare ขึ้นไปตามเลเวลกิลด์)',
    costGems: 180,
    minGuildLevel: 1,
  },
  {
    id: 'guild_tokens_5',
    name: '🎟️ Trait Tokens x5',
    description: 'ซื้อโทเคนรีโรลสุดคุ้มสำหรับสมาชิกกิลด์',
    costGems: 120,
    minGuildLevel: 1,
  },
  {
    id: 'guild_tokens_15',
    name: '🎟️ Trait Tokens x15',
    description: 'แพ็กใหญ่ราคาพิเศษ (ต้องมีกิลด์ Lv.2+)',
    costGems: 320,
    minGuildLevel: 2,
  },
];

export function buyGuildShopItem(
  profile: PlayerProfile,
  itemId: GuildShopItemDef['id'],
  effectiveGuildLevel = 1
): { profile: PlayerProfile; label: string } | null {
  const item = GUILD_SHOP_ITEMS.find((i) => i.id === itemId);
  if (!item) return null;
  const gLevel = Math.max(effectiveGuildLevel, profile.guild?.level ?? 1);
  if (gLevel < item.minGuildLevel || profile.gems < item.costGems) return null;

  let nextProfile: PlayerProfile = {
    ...profile,
    gems: profile.gems - item.costGems,
  };

  if (itemId === 'guild_relic_box') {
    const relic = rollRelicDrop('daily_boss', Math.min(4, 1 + Math.floor(gLevel / 2)));
    nextProfile = grantRelic(nextProfile, relic);
    return { profile: nextProfile, label: `ได้รับ Relic: ${relic.name} (${relic.rarity})` };
  }

  const tokens = itemId === 'guild_tokens_15' ? 15 : 5;
  nextProfile.traitTokens += tokens;
  saveProfile(nextProfile);
  return { profile: nextProfile, label: `ได้รับ Trait Tokens +${tokens}` };
}
