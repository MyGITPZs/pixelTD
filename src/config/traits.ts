import { TraitConfig, TraitId } from '../types/game';

export const DOUBLE_TRAIT_CHANCE = 0.08;

export const TRAIT_CONFIGS: TraitConfig[] = [
  {
    id: 'none',
    name: 'None',
    rarity: 'Common',
    description: 'ไม่มีโบนัสพิเศษ',
    color: '#8c85a6',
    weight: 0,
    dmgMult: 1,
    cdMult: 1,
    rangeMult: 1,
    farmMult: 1,
  },
  {
    id: 'strong1',
    name: 'Strong I',
    rarity: 'Common',
    description: 'DMG +8%',
    color: '#549cff',
    weight: 22,
    dmgMult: 1.08,
    cdMult: 1,
    rangeMult: 1,
    farmMult: 1,
  },
  {
    id: 'strong2',
    name: 'Strong II',
    rarity: 'Epic',
    description: 'DMG +15%',
    color: '#b470f4',
    weight: 12,
    dmgMult: 1.15,
    cdMult: 1,
    rangeMult: 1,
    farmMult: 1,
  },
  {
    id: 'strong3',
    name: 'Strong III',
    rarity: 'Legendary',
    description: 'DMG +25%',
    color: '#ffd03c',
    weight: 6,
    dmgMult: 1.25,
    cdMult: 1,
    rangeMult: 1,
    farmMult: 1,
  },
  {
    id: 'cd1',
    name: 'Cooldown I',
    rarity: 'Common',
    description: 'Cooldown -5%',
    color: '#549cff',
    weight: 20,
    dmgMult: 1,
    cdMult: 0.95,
    rangeMult: 1,
    farmMult: 1,
  },
  {
    id: 'cd2',
    name: 'Cooldown II',
    rarity: 'Epic',
    description: 'Cooldown -10%',
    color: '#b470f4',
    weight: 11,
    dmgMult: 1,
    cdMult: 0.9,
    rangeMult: 1,
    farmMult: 1,
  },
  {
    id: 'cd3',
    name: 'Cooldown III',
    rarity: 'Legendary',
    description: 'Cooldown -18%',
    color: '#ffd03c',
    weight: 5,
    dmgMult: 1,
    cdMult: 0.82,
    rangeMult: 1,
    farmMult: 1,
  },
  {
    id: 'range1',
    name: 'Precision I',
    rarity: 'Common',
    description: 'Crit DMG +12%',
    color: '#549cff',
    weight: 18,
    dmgMult: 1,
    cdMult: 1,
    rangeMult: 1.12,
    farmMult: 1,
  },
  {
    id: 'range2',
    name: 'Precision II',
    rarity: 'Epic',
    description: 'Crit DMG +22%',
    color: '#b470f4',
    weight: 9,
    dmgMult: 1,
    cdMult: 1,
    rangeMult: 1.22,
    farmMult: 1,
  },
  {
    id: 'range3',
    name: 'Precision III',
    rarity: 'Legendary',
    description: 'Crit DMG +35%',
    color: '#ffd03c',
    weight: 4,
    dmgMult: 1,
    cdMult: 1,
    rangeMult: 1.35,
    farmMult: 1,
  },
  {
    id: 'power',
    name: 'Power',
    rarity: 'Epic',
    description: 'DMG +20%',
    color: '#ff5d47',
    weight: 14,
    dmgMult: 1.2,
    cdMult: 1,
    rangeMult: 1,
    farmMult: 1,
  },
  {
    id: 'swift',
    name: 'Swift',
    rarity: 'Epic',
    description: 'ATK SPD +18% (CD -15%)',
    color: '#58d68d',
    weight: 12,
    dmgMult: 1,
    cdMult: 0.85,
    rangeMult: 1,
    farmMult: 1,
  },
  {
    id: 'eagle',
    name: 'Deadeye',
    rarity: 'Epic',
    description: 'Crit DMG +25%, DMG +6%',
    color: '#4aa3ff',
    weight: 10,
    dmgMult: 1.06,
    cdMult: 1,
    rangeMult: 1.25,
    farmMult: 1,
  },
  {
    id: 'midas',
    name: 'Midas',
    rarity: 'Legendary',
    description: 'Gold Drop +35%, DMG +5%',
    color: '#ffce60',
    weight: 7,
    dmgMult: 1.05,
    cdMult: 1,
    rangeMult: 1,
    farmMult: 1.35,
  },
  {
    id: 'monarch',
    name: 'Monarch',
    rarity: 'Mythic',
    description: 'DMG +45%, ATK SPD +25%, Crit DMG +15%, Gold +25%',
    color: '#c77dff',
    weight: 3.5,
    dmgMult: 1.45,
    cdMult: 0.8,
    rangeMult: 1.15,
    farmMult: 1.25,
  },
  {
    id: 'sovereign',
    name: 'Sovereign',
    rarity: 'Mythic',
    description: 'DMG +300%, ATK SPD +50%, Crit DMG +30%, Gold +120%',
    color: '#ff3b8b',
    weight: 1.5,
    dmgMult: 4.0,
    cdMult: 0.65,
    rangeMult: 1.3,
    farmMult: 2.2,
  },
];

export const TRAIT_MAP: Record<TraitId, TraitConfig> = Object.fromEntries(
  TRAIT_CONFIGS.map((t) => [t.id, t])
) as Record<TraitId, TraitConfig>;

const ROLLABLE_TRAITS = TRAIT_CONFIGS.filter((t) => t.weight > 0);
const TOTAL_ROLL_WEIGHT = ROLLABLE_TRAITS.reduce((sum, t) => sum + t.weight, 0);

export function getTraitRates(): Array<TraitConfig & { chancePct: number }> {
  return ROLLABLE_TRAITS.map((t) => ({
    ...t,
    chancePct: Number(((t.weight / TOTAL_ROLL_WEIGHT) * 100).toFixed(1)),
  }));
}

export function rollRandomTrait(exclude?: TraitId): TraitId {
  let total = TOTAL_ROLL_WEIGHT;
  if (exclude && exclude !== 'none') {
    for (let i = 0; i < ROLLABLE_TRAITS.length; i++) {
      if (ROLLABLE_TRAITS[i].id === exclude) {
        total -= ROLLABLE_TRAITS[i].weight;
        break;
      }
    }
  }
  let r = Math.random() * total;
  for (let i = 0; i < ROLLABLE_TRAITS.length; i++) {
    const t = ROLLABLE_TRAITS[i];
    if (t.id === exclude) continue;
    r -= t.weight;
    if (r <= 0) return t.id;
  }
  return ROLLABLE_TRAITS[0].id;
}

export function getCombinedTraitModifiers(trait: TraitId, trait2?: TraitId) {
  const t1 = TRAIT_MAP[trait] ?? TRAIT_MAP.none;
  const t2 = trait2 && trait2 !== 'none' ? TRAIT_MAP[trait2] : TRAIT_MAP.none;
  return {
    dmgMult: t1.dmgMult * t2.dmgMult,
    cdMult: Math.max(0.4, t1.cdMult * t2.cdMult),
    rangeMult: t1.rangeMult * t2.rangeMult,
    farmMult: t1.farmMult * t2.farmMult,
  };
}
