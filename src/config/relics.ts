import { OwnedRelic, RelicBonuses, RelicRarity, RelicSlot } from '../types/game';

export const MAX_RELIC_LEVEL = 10;

export const RELIC_SLOTS: { id: RelicSlot; label: string; icon: string }[] = [
  { id: 'weapon', label: 'อาวุธ (Weapon)', icon: '⚔️' },
  { id: 'armor', label: 'เกราะ (Armor)', icon: '🛡️' },
  { id: 'artifact', label: 'อาร์ติแฟกต์ (Artifact)', icon: '💎' },
];

export const RELIC_RARITY_COLORS: Record<RelicRarity, string> = {
  Common: '#b8b2cc',
  Rare: '#4aa3ff',
  Epic: '#c77dff',
  Mythic: '#ffce60',
  Secret: '#ff3b8b',
};

export const RELIC_RARITY_ORDER: Record<RelicRarity, number> = {
  Secret: 0,
  Mythic: 1,
  Epic: 2,
  Rare: 3,
  Common: 4,
};

const NAMES_BY_SLOT: Record<RelicSlot, string[]> = {
  weapon: ['Pixel Blade', 'Dragon Fang', 'Void Katana', 'Chronos Edge', 'Astral Lance'],
  armor: ['Iron Cloak', 'Aegis Mail', 'Shadow Mantle', 'Frost Plate', 'Celestial Guard'],
  artifact: ['Lucky Coin', 'Mana Prism', 'Soul Compass', 'Infinity Ring', 'Crown of Dawn'],
};

const RARITY_MULT: Record<RelicRarity, number> = {
  Common: 1,
  Rare: 1.6,
  Epic: 2.5,
  Mythic: 3.8,
  Secret: 5.5,
};

export const RELIC_SALVAGE_GEMS: Record<RelicRarity, number> = {
  Common: 25,
  Rare: 60,
  Epic: 140,
  Mythic: 350,
  Secret: 900,
};

export const RELIC_SALVAGE_TOKENS: Record<RelicRarity, number> = {
  Common: 1,
  Rare: 2,
  Epic: 4,
  Mythic: 9,
  Secret: 20,
};

export function getRelicLevelMult(level = 1): number {
  const safeLv = Math.max(1, Math.min(MAX_RELIC_LEVEL, Math.floor(level)));
  return 1 + (safeLv - 1) * 0.15;
}

export function getRelicUpgradeCost(relic: OwnedRelic): { gems: number; tokens: number } {
  const lv = Math.max(1, relic.level ?? 1);
  const mult = RARITY_MULT[relic.rarity];
  return {
    gems: Math.round(45 * lv * mult),
    tokens: Math.max(1, Math.floor(lv * 0.8 + (RELIC_RARITY_ORDER[relic.rarity] <= 1 ? 1 : 0))),
  };
}

export function getRelicEffectiveStats(relic: OwnedRelic): RelicBonuses {
  const lvMult = getRelicLevelMult(relic.level);
  return {
    atkPct: Math.round((relic.atkPct ?? 0) * lvMult),
    hpPct: Math.round((relic.hpPct ?? 0) * lvMult),
    spdPct: Math.round((relic.spdPct ?? 0) * lvMult),
    critPct: Number(((relic.critPct ?? 0) * lvMult).toFixed(1)),
    goldPct: Math.round((relic.goldPct ?? 0) * lvMult),
  };
}

export function getRelicPowerScore(relic: OwnedRelic): number {
  const st = getRelicEffectiveStats(relic);
  return st.atkPct * 3.0 + st.hpPct * 1.4 + st.spdPct * 2.5 + st.critPct * 4.5 + st.goldPct * 1.2;
}

export function rollRelicDrop(source: 'daily_boss' | 'endless', tierHint = 1): OwnedRelic {
  const slots: RelicSlot[] = ['weapon', 'armor', 'artifact'];
  const slot = slots[Math.floor(Math.random() * slots.length)];

  const r = Math.random();
  const bonusLuck = Math.min(0.18, tierHint * 0.01);
  let rarity: RelicRarity = 'Common';
  if (r < (source === 'daily_boss' ? 0.03 : 0.015) + bonusLuck * 0.15) {
    rarity = 'Secret';
  } else if (r < (source === 'daily_boss' ? 0.14 : 0.09) + bonusLuck * 0.35) {
    rarity = 'Mythic';
  } else if (r < (source === 'daily_boss' ? 0.38 : 0.28) + bonusLuck * 0.5) {
    rarity = 'Epic';
  } else if (r < 0.72) {
    rarity = 'Rare';
  }

  const mult = RARITY_MULT[rarity];
  const names = NAMES_BY_SLOT[slot];
  const nameIdx = Math.min(names.length - 1, Math.max(0, 4 - RELIC_RARITY_ORDER[rarity]));
  const name = names[nameIdx];

  const relic: OwnedRelic = {
    uid: `rel_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name,
    slot,
    rarity,
    level: 1,
    locked: false,
    atkPct: 0,
    hpPct: 0,
    spdPct: 0,
    critPct: 0,
    goldPct: 0,
  };

  if (slot === 'weapon') {
    relic.atkPct = Math.round((4 + Math.random() * 4) * mult);
    relic.critPct = Number(((0.6 + Math.random() * 0.8) * mult).toFixed(1));
  } else if (slot === 'armor') {
    relic.hpPct = Math.round((6 + Math.random() * 5) * mult);
    relic.spdPct = Math.round((1.5 + Math.random() * 2) * mult);
  } else {
    relic.goldPct = Math.round((5 + Math.random() * 5) * mult);
    relic.atkPct = Math.round((2 + Math.random() * 2) * mult);
    relic.spdPct = Math.round((1 + Math.random() * 1.5) * mult);
  }

  return relic;
}

export function computeRelicBonuses(
  relics: OwnedRelic[] = [],
  equipped: Partial<Record<RelicSlot, string>> = {}
): RelicBonuses {
  const out: RelicBonuses = { atkPct: 0, hpPct: 0, spdPct: 0, critPct: 0, goldPct: 0 };
  const map = new Map(relics.map((r) => [r.uid, r]));
  for (const slot of ['weapon', 'armor', 'artifact'] as RelicSlot[]) {
    const uid = equipped[slot];
    if (!uid) continue;
    const rel = map.get(uid);
    if (!rel) continue;
    const st = getRelicEffectiveStats(rel);
    out.atkPct += st.atkPct;
    out.hpPct += st.hpPct;
    out.spdPct += st.spdPct;
    out.critPct = Number((out.critPct + st.critPct).toFixed(1));
    out.goldPct += st.goldPct;
  }
  return out;
}
