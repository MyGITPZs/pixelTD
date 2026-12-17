import { sfx } from '../audio/sfx';
import { getElementMultiplier } from '../config/elements';
import { ENEMY_MAP } from '../config/enemies';
import { MAPS, MAP_BY_ID } from '../config/maps';
import { getCombinedTraitModifiers } from '../config/traits';
import { getUnitStatsAtLevel, UNIT_CONFIGS, UNIT_MAP } from '../config/units';
import {
  ActiveDot,
  DotType,
  ElementType,
  FloatingText,
  OwnedUnit,
  RelicBonuses,
  SpeedMultiplier,
  VisualEffect,
} from '../types/game';

export type UpgradeBulkMode = '1' | '10' | 'max';
export type IdleGameMode = 'story' | 'boss_rush' | 'daily_boss' | 'endless' | 'pvp';

export interface PvpRivalUnit {
  configId: string;
  shiny?: boolean;
  evolved?: boolean;
}

export interface ArenaResultEvent {
  mode: 'daily_boss' | 'endless' | 'pvp';
  won: boolean;
  damageDealt: number;
  floor?: number;
  rivalName?: string;
  enemyElement?: ElementType;
  rivalPower?: number;
  rivalTeam?: PvpRivalUnit[];
}
export const MAX_CRIT_LEVEL = 951; // 5.0% + 950 * 0.1% = 100.0%

export interface SquadHero {
  uid: string;
  configId: string;
  slotIndex: number;
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  shiny: boolean;
  evolved: boolean;
  stars: number;
  trait: OwnedUnit['trait'];
  trait2?: OwnedUnit['trait2'];
  cooldownTimer: number;
  skillCooldownTimer: number;
  attackAnimTimer: number;
  damageDealt: number;
  kills: number;
}

export interface SideEnemy {
  instanceId: string;
  configId: string;
  name: string;
  element: ElementType;
  hp: number;
  maxHp: number;
  speed: number;
  reward: number;
  atk: number;
  radius: number;
  color: string;
  isBoss: boolean;
  x: number;
  y: number;
  attackTimer: number;
  slowTimer: number;
  slowFactor: number;
  dots: ActiveDot[];
  hitFlashTimer: number;
  isHeroSprite?: boolean;
  shiny?: boolean;
  evolved?: boolean;
  targetX?: number;
  attackAnimTimer?: number;
}

export interface SideProjectile {
  id: string;
  x: number;
  y: number;
  targetId: string;
  targetX: number;
  targetY: number;
  speed: number;
  damage: number;
  isCrit: boolean;
  element: ElementType;
  color: string;
  aoeRadius?: number;
  slowPercent?: number;
  slowDuration?: number;
  dotType?: DotType;
  dotMult?: number;
  dotDuration?: number;
  sourceHeroId: string;
}

export interface IdleSkillSlot {
  id: string;
  name: string;
  color: string;
  icon: string;
  cooldown: number;
  maxCooldown: number;
  description: string;
}

export interface IdleQuestState {
  questNumber: number;
  targetKills: number;
  progress: number;
  rewardGems: number;
}

export interface IdleUpgrades {
  atkLevel: number;
  hpLevel: number;
  spdLevel: number;
  critLevel: number;
}

export interface DustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface OfflineRewardSummary {
  elapsedSeconds: number;
  goldEarned: number;
  killsEarned: number;
}

export interface IdleSaveData {
  stage: number;
  maxUnlockedStage: number;
  mapId: string;
  gold: number;
  upgrades: IdleUpgrades;
  quest: IdleQuestState;
  autoSkill: boolean;
  autoClaimQuest: boolean;
  speedMultiplier: SpeedMultiplier;
  adBuffTimer?: number;
  lastSavedAt?: number;
}

export interface IdleHudSnapshot {
  stage: number;
  maxUnlockedStage: number;
  mode: IdleGameMode;
  subWave: number; // 1..5 (5 = Boss)
  subWaveProgress: number; // 0..1
  mapId: string;
  gold: number;
  squadHp: number;
  squadMaxHp: number;
  squadAtkPower: number;
  critChancePct: number;
  critDmgPct: number;
  atkSpeedMult: number;
  goldBonusPct: number;
  teamSupportBuffPct: number;
  unlockedSpeed3x: boolean;
  speedMultiplier: SpeedMultiplier;
  autoSkill: boolean;
  autoClaimQuest: boolean;
  buffActive: boolean;
  buffTimer: number;
  adBuffTimer: number;
  timeStopTimer: number;
  isBossWave: boolean;
  bossHpRatio: number | null;
  bossName: string | null;
  bossElement: ElementType | null;
  bossTimer: number | null;
  bossFarmMode: boolean;
  arenaLabel: string | null;
  arenaTimer: number | null;
  arenaDamage: number;
  reducedEffects: boolean;
  goldPerMinute: number;
  upgrades: IdleUpgrades;
  skills: IdleSkillSlot[];
  quest: IdleQuestState;
  totalKills: number;
  totalDamage: number;
  elapsed: number;
  stageClearedBannerTimer: number;
  squadDefeatedTimer: number;
  pendingOfflineReward: OfflineRewardSummary | null;
  heroDpsList: { name: string; damage: number; shiny: boolean }[];
}

const FORMATION_OFFSETS: { x: number; y: number }[] = [
  { x: 136, y: 340 }, // front top
  { x: 132, y: 382 }, // front bot
  { x: 80, y: 336 },  // back top
  { x: 76, y: 378 },  // back bot
];

export class IdleEngine {
  public readonly width = 420;
  public readonly height = 460;

  public stage = 1;
  public maxUnlockedStage = 1;
  public mode: IdleGameMode = 'story';
  public subWave = 1; // 1..5 (5 is Boss)
  public mapId = MAPS[0].id;
  public gold = 250;
  public unlockedSpeed3x = false;
  public speedMultiplier: SpeedMultiplier = 1;
  public autoSkill = true;
  public autoClaimQuest = true;
  public buffActive = false;
  public buffTimer = 0;
  public adBuffTimer = 0; // Global +50% ATK & 2x Gold buff
  public timeStopTimer = 0;

  public upgrades: IdleUpgrades = {
    atkLevel: 1,
    hpLevel: 1,
    spdLevel: 1,
    critLevel: 1,
  };

  public squadHp = 500;
  public squadMaxHp = 500;
  public scrollOffset = 0;
  public marchTime = 0;

  public heroes: SquadHero[] = [];
  public enemies: SideEnemy[] = [];
  public projectiles: SideProjectile[] = [];
  public effects: VisualEffect[] = [];
  public dustParticles: DustParticle[] = [];
  public floatingTexts: FloatingText[] = [];
  public pendingOfflineReward: OfflineRewardSummary | null = null;
  public bossTimer = 0;
  public bossFarmMode = false;
  public reducedEffects = false;
  public relicBonuses: RelicBonuses = { atkPct: 0, hpPct: 0, spdPct: 0, critPct: 0, goldPct: 0 };
  public arenaTimer = 0;
  public arenaFloor = 1;
  public arenaDamage = 0;
  public arenaRivalName = '';
  public arenaRivalPower = 500;
  public arenaRivalTeam: PvpRivalUnit[] = [];
  public arenaElement: ElementType = 'Dark';
  private arenaSavedStage = 1;
  private arenaSavedSubWave = 1;
  private arenaSavedMapId = MAPS[0].id;
  private arenaSavedFarmMode = false;
  private onArenaResult?: (result: ArenaResultEvent) => void;
  private sessionGoldEarned = 0;
  private sessionElapsed = 0;

  public skills: IdleSkillSlot[] = [
    {
      id: 'meteor',
      name: 'Meteor Strike',
      color: '#ff5d47',
      icon: '☄️',
      cooldown: 0,
      maxCooldown: 8,
      description: 'เรียกลูกอุกกาบาตถล่มศัตรูทั้งจอ (4.5x ATK)',
    },
    {
      id: 'slash',
      name: 'Infinite Void',
      color: '#7df9ff',
      icon: '🌀',
      cooldown: 0,
      maxCooldown: 14,
      description: 'หยุดเวลาศัตรูทั้งฉาก 3.5 วิ + ดาเมจ 3x',
    },
    {
      id: 'frenzy',
      name: 'Battle Cry',
      color: '#ffce60',
      icon: '⚡',
      cooldown: 0,
      maxCooldown: 12,
      description: 'เร่งความเร็วโจมตีและพลังโจมตีทีม +60% นาน 5 วิ',
    },
    {
      id: 'heal',
      name: 'Heavenly Heal',
      color: '#58d68d',
      icon: '💚',
      cooldown: 0,
      maxCooldown: 10,
      description: 'ฟื้นฟูเลือดทีม 42% ทันที',
    },
  ];

  public quest: IdleQuestState = {
    questNumber: 1,
    targetKills: 15,
    progress: 0,
    rewardGems: 80,
  };

  public totalKills = 0;
  public totalDamage = 0;
  public elapsed = 0;
  public stageClearedBannerTimer = 0;
  public squadDefeatedTimer = 0;

  private subWaveKills = 0;
  private subWaveTarget = 5;
  private spawnTimer = 0.4;
  private nextId = 1;
  private onHudUpdate: (hud: IdleHudSnapshot) => void;
  private onStageClearRewards?: (stage: number, kills: number) => void;
  private onQuestClaim?: (gems: number) => void;
  private hudSyncTimer = 0;

  constructor(
    onHudUpdate: (hud: IdleHudSnapshot) => void,
    onStageClearRewards?: (stage: number, kills: number) => void,
    onQuestClaim?: (gems: number) => void,
    onArenaResult?: (result: ArenaResultEvent) => void
  ) {
    this.onHudUpdate = onHudUpdate;
    this.onStageClearRewards = onStageClearRewards;
    this.onQuestClaim = onQuestClaim;
    this.onArenaResult = onArenaResult;
    this.recalcSquadHp(true);
    this.startSubWave(1);
  }

  public setReducedEffects(enabled: boolean) {
    this.reducedEffects = enabled;
    if (enabled) {
      this.dustParticles = [];
      this.effects = this.effects.slice(-4);
    }
    this.emitHud();
  }

  public setRelicBonuses(bonuses: RelicBonuses) {
    const prevHpPct = this.relicBonuses.hpPct;
    this.relicBonuses = { ...bonuses };
    if (prevHpPct !== bonuses.hpPct) {
      const oldMax = this.squadMaxHp;
      this.recalcSquadHp(false);
      if (this.squadMaxHp > oldMax) {
        this.squadHp = Math.min(this.squadMaxHp, this.squadHp + (this.squadMaxHp - oldMax));
      }
    }
    this.emitHud();
  }

  public isSpecialArena(): boolean {
    return this.mode === 'daily_boss' || this.mode === 'endless' || this.mode === 'pvp';
  }

  private saveArenaReturnState() {
    if (this.isSpecialArena()) return;
    this.arenaSavedStage = this.stage;
    this.arenaSavedSubWave = this.subWave;
    this.arenaSavedMapId = this.mapId;
    this.arenaSavedFarmMode = this.bossFarmMode;
  }

  private restoreStoryAfterArena(bannerMsg?: string) {
    this.mode = 'story';
    this.stage = this.arenaSavedStage;
    this.mapId = this.arenaSavedMapId;
    this.bossFarmMode = this.arenaSavedFarmMode;
    this.arenaTimer = 0;
    this.squadHp = this.squadMaxHp;
    this.enemies = [];
    this.projectiles = [];
    this.startSubWave(this.arenaSavedSubWave);
    if (bannerMsg) {
      this.floatingTexts.push({
        id: `ft_${this.nextId++}`,
        x: this.width / 2,
        y: 160,
        text: bannerMsg,
        color: '#ffce60',
        life: 1.5,
        maxLife: 1.5,
      });
    }
    this.emitHud();
  }

  public startDailyBoss() {
    this.saveArenaReturnState();
    this.mode = 'daily_boss';
    this.mapId = 'shadow_citadel';
    this.arenaTimer = 25;
    this.arenaDamage = 0;
    this.squadHp = this.squadMaxHp;
    this.enemies = [];
    this.projectiles = [];
    this.subWave = 5;
    this.subWaveKills = 0;
    this.subWaveTarget = 1;
    this.spawnTimer = 99;
    const bossHp = Math.max(10_000, this.getSquadAtkPower() * 220);
    this.enemies.push({
      instanceId: `e_${this.nextId++}`,
      configId: 'boss_shadow',
      name: 'DAILY RAID BOSS',
      element: 'Dark',
      hp: bossHp,
      maxHp: bossHp,
      speed: 55,
      reward: 0,
      atk: Math.max(12, Math.round(this.squadMaxHp * 0.055)),
      radius: 34,
      color: '#ff5d47',
      isBoss: true,
      x: this.width - 52,
      y: 360,
      attackTimer: 1.2,
      slowTimer: 0,
      slowFactor: 0,
      dots: [],
      hitFlashTimer: 0,
    });
    sfx.playPlace();
    this.emitHud();
  }

  public startEndlessFloor(floor: number) {
    this.saveArenaReturnState();
    this.mode = 'endless';
    this.arenaFloor = Math.max(1, Math.floor(floor));
    this.mapId = this.getMapForStage((this.arenaFloor - 1) * 10 + 1).id;
    this.arenaTimer = 35;
    this.arenaDamage = 0;
    this.squadHp = this.squadMaxHp;
    this.enemies = [];
    this.projectiles = [];
    this.subWave = 5;
    this.subWaveKills = 0;
    this.subWaveTarget = 4;
    this.spawnTimer = 0.3;

    // Scale HP & ATK cleanly with floor
    const hpScale = Math.pow(1.26, this.arenaFloor - 1);
    const bossHp = Math.round(900 * hpScale);
    this.enemies.push({
      instanceId: `e_${this.nextId++}`,
      configId: 'boss_celestial',
      name: `TOWER F${this.arenaFloor} GUARDIAN`,
      element: (['Fire', 'Water', 'Wind', 'Thunder', 'Light', 'Dark'] as ElementType[])[this.arenaFloor % 6],
      hp: bossHp,
      maxHp: bossHp,
      speed: 48,
      reward: 40 + this.arenaFloor * 15,
      atk: Math.round(28 * Math.pow(1.18, this.arenaFloor - 1)),
      radius: 30,
      color: '#7df9ff',
      isBoss: true,
      x: this.width - 42,
      y: 362,
      attackTimer: 1.1,
      slowTimer: 0,
      slowFactor: 0,
      dots: [],
      hitFlashTimer: 0,
    });
    sfx.playPlace();
    this.emitHud();
  }

  public startPvpMatch(
    rivalName: string,
    rivalPower: number,
    enemyElement: ElementType,
    rivalTeam?: PvpRivalUnit[]
  ) {
    this.saveArenaReturnState();
    this.mode = 'pvp';
    this.mapId = 'celestial_ruins';
    this.arenaRivalName = rivalName;
    this.arenaRivalPower = Math.max(100, rivalPower);
    this.arenaElement = enemyElement;
    this.arenaTimer = 30;
    this.arenaDamage = 0;
    this.squadHp = this.squadMaxHp;
    this.enemies = [];
    this.projectiles = [];
    this.subWave = 5;
    this.subWaveKills = 0;
    this.spawnTimer = 99;

    const pool = UNIT_CONFIGS.filter((u) => u.role === 'DPS' && u.id !== 'businessman');
    const resolvedTeam: PvpRivalUnit[] =
      rivalTeam && rivalTeam.length > 0
        ? rivalTeam.slice(0, 4)
        : Array.from({ length: 4 }, (_, i) => {
            const pick = pool[(Math.floor(Math.random() * pool.length) + i) % pool.length];
            return {
              configId: pick?.id ?? 'kenshin',
              shiny: Math.random() < 0.2,
              evolved: Math.random() < 0.25,
            };
          });
    this.arenaRivalTeam = resolvedTeam;
    this.subWaveTarget = resolvedTeam.length;

    const enemySlots = [
      { x: 282, y: 336 }, // front top
      { x: 286, y: 382 }, // front bot
      { x: 342, y: 334 }, // back top
      { x: 346, y: 378 }, // back bot
    ];

    const perUnitHp = Math.round((this.arenaRivalPower * 4.2) / Math.max(1, resolvedTeam.length / 4));
    const perUnitAtk = Math.max(6, Math.round(this.arenaRivalPower * 0.055));

    resolvedTeam.forEach((member, idx) => {
      const cfg = UNIT_MAP[member.configId] ?? pool[0];
      const slot = enemySlots[idx] ?? { x: 300, y: 356 };
      const isLead = idx === 0;
      this.enemies.push({
        instanceId: `pvp_${this.nextId++}`,
        configId: cfg?.id ?? member.configId,
        name: cfg?.name ?? member.configId,
        element: cfg?.element ?? enemyElement,
        hp: isLead ? Math.round(perUnitHp * 1.2) : perUnitHp,
        maxHp: isLead ? Math.round(perUnitHp * 1.2) : perUnitHp,
        speed: 78,
        reward: 0,
        atk: isLead ? Math.round(perUnitAtk * 1.15) : perUnitAtk,
        radius: 20,
        color: cfg?.color ?? '#ff3b8b',
        isBoss: isLead,
        x: this.width + 20 + idx * 18,
        y: slot.y,
        targetX: slot.x,
        attackTimer: 0.7 + idx * 0.16,
        slowTimer: 0,
        slowFactor: 0,
        dots: [],
        hitFlashTimer: 0,
        isHeroSprite: true,
        shiny: Boolean(member.shiny),
        evolved: Boolean(member.evolved),
      });
    });

    sfx.playPlace();
    this.emitHud();
  }

  public exitArenaMode() {
    if (!this.isSpecialArena()) return;
    this.restoreStoryAfterArena('กลับสู่โหมดเนื้อเรื่อง');
  }

  public exportData(): IdleSaveData {
    return {
      stage: this.stage,
      maxUnlockedStage: this.maxUnlockedStage,
      mapId: this.mapId,
      gold: this.gold,
      upgrades: { ...this.upgrades },
      quest: { ...this.quest },
      autoSkill: this.autoSkill,
      autoClaimQuest: this.autoClaimQuest,
      speedMultiplier: this.speedMultiplier,
      adBuffTimer: this.adBuffTimer,
      lastSavedAt: Date.now(),
    };
  }

  public importData(data: Partial<IdleSaveData>) {
    if (typeof data.stage === 'number' && data.stage >= 1) this.stage = Math.floor(data.stage);
    if (typeof data.maxUnlockedStage === 'number' && data.maxUnlockedStage >= this.stage) {
      this.maxUnlockedStage = Math.floor(data.maxUnlockedStage);
    } else {
      this.maxUnlockedStage = Math.max(this.maxUnlockedStage, this.stage);
    }
    this.mapId = this.getMapForStage(this.stage).id;
    if (typeof data.gold === 'number' && data.gold >= 0) this.gold = Math.floor(data.gold);
    if (data.upgrades) {
      this.upgrades = {
        atkLevel: Math.max(1, data.upgrades.atkLevel ?? 1),
        hpLevel: Math.max(1, data.upgrades.hpLevel ?? 1),
        spdLevel: Math.max(1, data.upgrades.spdLevel ?? 1),
        critLevel: Math.max(1, data.upgrades.critLevel ?? 1),
      };
    }
    if (data.quest) {
      this.quest = {
        questNumber: Math.max(1, data.quest.questNumber ?? 1),
        targetKills: Math.max(5, data.quest.targetKills ?? 15),
        progress: Math.max(0, data.quest.progress ?? 0),
        rewardGems: Math.max(20, data.quest.rewardGems ?? 80),
      };
    }
    if (typeof data.autoSkill === 'boolean') this.autoSkill = data.autoSkill;
    if (typeof data.autoClaimQuest === 'boolean') this.autoClaimQuest = data.autoClaimQuest;
    if (typeof data.adBuffTimer === 'number' && data.adBuffTimer > 0) {
      this.adBuffTimer = data.adBuffTimer;
    }
    if (data.speedMultiplier && [1, 2, 3].includes(data.speedMultiplier)) {
      this.speedMultiplier = data.speedMultiplier === 3 && !this.unlockedSpeed3x ? 2 : data.speedMultiplier;
    }

    // Calculate Offline AFK rewards if away for >= 60 seconds (capped at 8 hours)
    if (typeof data.lastSavedAt === 'number' && data.lastSavedAt > 0) {
      const offlineSec = Math.min(8 * 3600, Math.max(0, (Date.now() - data.lastSavedAt) / 1000));
      if (offlineSec >= 60) {
        const map = MAP_BY_ID[this.mapId] ?? MAPS[0];
        const killsPerSec = 0.45 * (1 + Math.min(2, (this.upgrades.spdLevel - 1) * 0.05));
        const killsEarned = Math.max(1, Math.floor(offlineSec * killsPerSec));
        const goldPerKill = Math.round(12 * (1 + (this.stage - 1) * 0.14) * map.difficultyMult);
        const goldEarned = Math.max(25, killsEarned * goldPerKill);

        this.gold += goldEarned;
        this.totalKills += killsEarned;
        this.quest.progress += killsEarned;
        if (this.autoClaimQuest) {
          let guard = 0;
          while (this.quest.progress >= this.quest.targetKills && guard < 15) {
            this.claimQuest();
            guard += 1;
          }
        }
        this.pendingOfflineReward = {
          elapsedSeconds: Math.floor(offlineSec),
          goldEarned,
          killsEarned,
        };
      }
    }

    this.recalcSquadHp(true);
    this.enemies = [];
    this.projectiles = [];
    this.startSubWave(1);
    this.emitHud();
  }

  public dismissOfflineReward() {
    this.pendingOfflineReward = null;
    sfx.playPlace();
    this.emitHud();
  }

  public syncTeam(equipped: OwnedUnit[]) {
    const prevStats = new Map(this.heroes.map((h) => [h.uid, h]));
    this.heroes = equipped.slice(0, 4).map((owned, idx) => {
      const pos = FORMATION_OFFSETS[idx] ?? { x: 80, y: 320 };
      const old = prevStats.get(owned.uid);
      return {
        uid: owned.uid,
        configId: owned.configId,
        slotIndex: idx,
        x: pos.x,
        y: pos.y,
        baseX: pos.x,
        baseY: pos.y,
        shiny: owned.shiny,
        evolved: Boolean(owned.evolved),
        stars: owned.stars,
        trait: owned.trait,
        trait2: owned.trait2,
        cooldownTimer: old ? Math.min(old.cooldownTimer, 0.5) : idx * 0.12,
        skillCooldownTimer: old ? old.skillCooldownTimer : 0,
        attackAnimTimer: old ? old.attackAnimTimer : 0,
        damageDealt: old ? old.damageDealt : 0,
        kills: old ? old.kills : 0,
      };
    });
    this.rebuildSquadSkills();
    this.recalcSquadHp(this.elapsed < 0.5 && this.stage === 1);
    this.emitHud();
  }

  private rebuildSquadSkills() {
    const prevCd = new Map(this.skills.map((s) => [s.id, s.cooldown]));
    const nextSkills: IdleSkillSlot[] = [];
    const seenIds = new Set<string>();

    const addSkill = (slot: Omit<IdleSkillSlot, 'cooldown'>) => {
      if (seenIds.has(slot.id) || nextSkills.length >= 4) return;
      seenIds.add(slot.id);
      nextSkills.push({ ...slot, cooldown: prevCd.get(slot.id) ?? 0 });
    };

    for (const hero of this.heroes) {
      const cfg = UNIT_MAP[hero.configId];
      if (!cfg) continue;
      const cdScale = hero.evolved && cfg.evolve?.skillCdMult ? cfg.evolve.skillCdMult : 1.0;
      if (cfg.id === 'bp_chronos') {
        addSkill({
          id: 'chronos_collapse',
          name: 'Chronos Collapse',
          color: '#d977ff',
          icon: '⏳',
          maxCooldown: Math.max(5, Math.round((hero.evolved ? 11 : 14) * cdScale)),
          description: 'Chronos: หยุดเวลา 4 วิ + พังทลายมิติทั้งฉาก (5.5x ATK)',
        });
      } else if (cfg.id === 'bp_valkyrie') {
        addSkill({
          id: 'valkyrie_judgment',
          name: 'Valkyrie Judgment',
          color: '#ffe066',
          icon: '⚔️',
          maxCooldown: Math.max(5, Math.round((hero.evolved ? 9 : 11) * cdScale)),
          description: 'Valkyrie: ดาบพิพากษาแสงทั้งฉาก (4.8x ATK) + ฮีลทีม 18%',
        });
      } else if (cfg.id === 'satoru') {
        addSkill({
          id: 'slash',
          name: 'Infinite Void',
          color: '#7df9ff',
          icon: '🌀',
          maxCooldown: Math.max(5, Math.round((hero.evolved ? 10 : 13) * cdScale)),
          description: 'Satoru: หยุดเวลาศัตรู 3.5 วิ + ดาเมจ 3x',
        });
      } else if (cfg.id === 'cursed_king') {
        addSkill({
          id: 'shrine',
          name: 'Malevolent Shrine',
          color: '#ff2e63',
          icon: '⛩️',
          maxCooldown: Math.max(5, Math.round((hero.evolved ? 10 : 13) * cdScale)),
          description: 'Sukuna: อาณาเขตสังหารทั้งฉาก (5.0x ATK + Bleed)',
        });
      } else if (cfg.role === 'Support') {
        addSkill({
          id: 'heal',
          name: 'Heavenly Heal',
          color: '#58d68d',
          icon: '💚',
          maxCooldown: 9,
          description: `${cfg.name}: ฟื้นฟูเลือดทีม 42% ทันที`,
        });
      } else if (cfg.element === 'Fire') {
        addSkill({
          id: 'meteor',
          name: 'Inferno Nova',
          color: '#ff5d47',
          icon: '🔥',
          maxCooldown: 8,
          description: `${cfg.name}: ระเบิดเพลิงเผาศัตรูทั้งจอ (4.5x ATK)`,
        });
      } else if (cfg.element === 'Thunder') {
        addSkill({
          id: 'frenzy',
          name: 'Electro Overdrive',
          color: '#ffd147',
          icon: '⚡',
          maxCooldown: 11,
          description: `${cfg.name}: เร่งความเร็วและพลังโจมตีทีม +60%`,
        });
      } else if (cfg.element === 'Water') {
        addSkill({
          id: 'frost_wave',
          name: 'Glacier Wave',
          color: '#4aa3ff',
          icon: '❄️',
          maxCooldown: 9,
          description: `${cfg.name}: คลื่นน้ำแข็งแช่แข็งศัตรู (3.5x ATK)`,
        });
      }
    }

    addSkill({
      id: 'meteor',
      name: 'Meteor Strike',
      color: '#ff5d47',
      icon: '☄️',
      maxCooldown: 8,
      description: 'เรียกลูกอุกกาบาตถล่มศัตรูทั้งจอ (4.5x ATK)',
    });
    addSkill({
      id: 'frenzy',
      name: 'Battle Cry',
      color: '#ffce60',
      icon: '⚡',
      maxCooldown: 12,
      description: 'เร่งความเร็วโจมตีและพลังโจมตีทีม +60% นาน 5 วิ',
    });
    addSkill({
      id: 'heal',
      name: 'Heavenly Heal',
      color: '#58d68d',
      icon: '💚',
      maxCooldown: 10,
      description: 'ฟื้นฟูเลือดทีม 42% ทันที',
    });
    addSkill({
      id: 'slash',
      name: 'Time Freeze',
      color: '#7df9ff',
      icon: '🌀',
      maxCooldown: 14,
      description: 'หยุดเวลาศัตรูทั้งฉาก 3.5 วิ + ดาเมจ 3x',
    });

    this.skills = nextSkills;
  }

  public getMapForStage(stage: number) {
    const biomeIndex = Math.floor((Math.max(1, stage) - 1) / 10) % MAPS.length;
    return MAPS[biomeIndex] ?? MAPS[0];
  }

  public setMap(mapId: string) {
    if (!MAP_BY_ID[mapId]) return;
    this.mapId = mapId;
    this.mode = 'story';
    this.bossFarmMode = false;
    this.sessionGoldEarned = 0;
    this.sessionElapsed = 0;
    this.enemies = [];
    this.projectiles = [];
    this.startSubWave(1);
    this.emitHud();
  }

  public toggleBossRush() {
    this.mode = this.mode === 'boss_rush' ? 'story' : 'boss_rush';
    this.bossFarmMode = false;
    this.sessionGoldEarned = 0;
    this.sessionElapsed = 0;
    this.squadHp = this.squadMaxHp;
    this.enemies = [];
    this.projectiles = [];
    this.startSubWave(this.mode === 'boss_rush' ? 5 : 1);
    sfx.playPlace();
    this.emitHud();
  }

  public challengeBoss() {
    if (this.mode !== 'story') return;
    this.bossFarmMode = false;
    this.squadHp = this.squadMaxHp;
    this.enemies = [];
    this.projectiles = [];
    this.startSubWave(5);
    sfx.playPlace();
    this.emitHud();
  }

  public goToStage(targetStage: number) {
    const clamped = Math.max(1, Math.min(this.maxUnlockedStage, Math.floor(targetStage)));
    if (clamped === this.stage && this.mode === 'story') return;
    this.mode = 'story';
    this.bossFarmMode = false;
    this.sessionGoldEarned = 0;
    this.sessionElapsed = 0;
    this.stage = clamped;
    this.mapId = this.getMapForStage(this.stage).id;
    this.squadHp = this.squadMaxHp;
    this.enemies = [];
    this.projectiles = [];
    this.startSubWave(1);
    sfx.playPlace();
    this.emitHud();
  }

  public setUnlockedSpeed3x(unlocked: boolean) {
    this.unlockedSpeed3x = unlocked;
    if (!unlocked && this.speedMultiplier === 3) {
      this.speedMultiplier = 2;
    }
    this.emitHud();
  }

  public toggleSpeed() {
    const order: SpeedMultiplier[] = this.unlockedSpeed3x ? [1, 2, 3] : [1, 2];
    const idx = order.indexOf(this.speedMultiplier);
    this.speedMultiplier = order[(idx + 1) % order.length];
    sfx.playPlace();
    this.emitHud();
  }

  public toggleAutoSkill() {
    this.autoSkill = !this.autoSkill;
    sfx.playPlace();
    this.emitHud();
  }

  public toggleAutoClaimQuest() {
    this.autoClaimQuest = !this.autoClaimQuest;
    sfx.playPlace();
    if (this.autoClaimQuest && this.quest.progress >= this.quest.targetKills) {
      this.claimQuest();
    } else {
      this.emitHud();
    }
  }

  public activateGlobalBuff(durationSec = 120) {
    this.adBuffTimer = Math.max(this.adBuffTimer, 0) + durationSec;
    sfx.playUpgrade();
    this.floatingTexts.push({
      id: `ft_${this.nextId++}`,
      x: 115,
      y: 225,
      text: '🔥 BUFF +50% ATK & 2x GOLD!',
      color: '#ffce60',
      life: 1.2,
      maxLife: 1.2,
    });
    this.emitHud();
  }

  private getSingleLevelCost(type: keyof IdleUpgrades, lv: number): number {
    if (type === 'critLevel') {
      return Math.round(180 * Math.pow(1.26, lv - 1));
    }
    const base = type === 'atkLevel' ? 25 : type === 'hpLevel' ? 20 : 40;
    return Math.round(base * Math.pow(1.22, lv - 1));
  }

  public getUpgradeCost(type: keyof IdleUpgrades): number {
    return this.getSingleLevelCost(type, this.upgrades[type]);
  }

  public getBulkUpgradeCost(
    type: keyof IdleUpgrades,
    mode: UpgradeBulkMode
  ): { count: number; totalCost: number } {
    const lv = this.upgrades[type];
    const remainingCap = type === 'critLevel' ? Math.max(0, MAX_CRIT_LEVEL - lv) : 9999;
    if (remainingCap === 0) {
      return { count: 0, totalCost: 0 };
    }
    if (mode === '1') {
      return { count: 1, totalCost: this.getSingleLevelCost(type, lv) };
    }
    if (mode === '10') {
      const steps = Math.min(10, remainingCap);
      let total = 0;
      for (let i = 0; i < steps; i++) {
        total += this.getSingleLevelCost(type, lv + i);
      }
      return { count: steps, totalCost: total };
    }
    // mode === 'max'
    let total = 0;
    let count = 0;
    const limit = Math.min(200, remainingCap);
    while (count < limit) {
      const nextCost = this.getSingleLevelCost(type, lv + count);
      if (total + nextCost > this.gold) break;
      total += nextCost;
      count += 1;
    }
    if (count === 0) {
      return { count: 1, totalCost: this.getSingleLevelCost(type, lv) };
    }
    return { count, totalCost: total };
  }

  public buyUpgrade(type: keyof IdleUpgrades): boolean {
    return this.buyBulkUpgrade(type, '1');
  }

  public buyBulkUpgrade(type: keyof IdleUpgrades, mode: UpgradeBulkMode): boolean {
    if (type === 'critLevel' && this.upgrades.critLevel >= MAX_CRIT_LEVEL) return false;
    const { count, totalCost } = this.getBulkUpgradeCost(type, mode);
    if (this.gold < totalCost || count <= 0) return false;
    this.gold -= totalCost;
    this.upgrades[type] = type === 'critLevel' ? Math.min(MAX_CRIT_LEVEL, this.upgrades.critLevel + count) : this.upgrades[type] + count;
    if (type === 'hpLevel') {
      const oldMax = this.squadMaxHp;
      this.recalcSquadHp(false);
      this.squadHp = Math.min(this.squadMaxHp, this.squadHp + (this.squadMaxHp - oldMax));
    }
    sfx.playUpgrade();
    this.emitHud();
    return true;
  }

  public triggerSkill(skillId: string): boolean {
    const skill = this.skills.find((s) => s.id === skillId);
    if (!skill || skill.cooldown > 0 || this.squadDefeatedTimer > 0) return false;
    skill.cooldown = skill.maxCooldown;

    const teamAtk = this.getSquadAtkPower();
    if (skillId === 'meteor') {
      sfx.playShoot('circle');
      for (const e of this.enemies) {
        const dmg = Math.round(teamAtk * 4.5);
        this.damageEnemy(e, dmg, true, '#ff5d47', 'meteor');
        this.effects.push({
          id: `fx_${this.nextId++}`,
          kind: 'circle',
          x: e.x,
          y: e.y,
          radius: 42,
          color: '#ff5d47',
          life: 0.35,
          maxLife: 0.35,
        });
      }
      this.floatingTexts.push({
        id: `ft_${this.nextId++}`,
        x: this.width / 2,
        y: 160,
        text: '☄️ METEOR STRIKE!',
        color: '#ff7043',
        life: 1.0,
        maxLife: 1.0,
      });
    } else if (skillId === 'slash') {
      sfx.playShoot('line');
      this.timeStopTimer = 3.5;
      for (const e of this.enemies) {
        this.damageEnemy(e, Math.round(teamAtk * 3.0), true, '#7df9ff', 'void');
      }
      this.effects.push({
        id: `fx_${this.nextId++}`,
        kind: 'circle',
        x: this.width * 0.65,
        y: 330,
        radius: 150,
        color: '#7df9ff',
        life: 0.45,
        maxLife: 0.45,
      });
    } else if (skillId === 'frenzy') {
      sfx.playUpgrade();
      this.buffActive = true;
      this.buffTimer = 5.0;
      this.floatingTexts.push({
        id: `ft_${this.nextId++}`,
        x: 115,
        y: 235,
        text: '⚡ FRENZY +60%!',
        color: '#ffce60',
        life: 1.0,
        maxLife: 1.0,
      });
    } else if (skillId === 'heal') {
      sfx.playUpgrade();
      const healAmt = Math.round(this.squadMaxHp * 0.42);
      this.squadHp = Math.min(this.squadMaxHp, this.squadHp + healAmt);
      this.floatingTexts.push({
        id: `ft_${this.nextId++}`,
        x: 115,
        y: 255,
        text: `+${healAmt} HP`,
        color: '#58d68d',
        life: 0.9,
        maxLife: 0.9,
      });
    } else if (skillId === 'shrine') {
      sfx.playShoot('circle');
      for (const e of this.enemies) {
        this.damageEnemy(e, Math.round(teamAtk * 5.0), true, '#ff2e63', 'shrine', 'Dark', 'bleed', 1.5, 4);
        this.effects.push({
          id: `fx_${this.nextId++}`,
          kind: 'circle',
          x: e.x,
          y: e.y,
          radius: 48,
          color: '#ff2e63',
          life: 0.4,
          maxLife: 0.4,
        });
      }
      this.floatingTexts.push({
        id: `ft_${this.nextId++}`,
        x: this.width / 2,
        y: 160,
        text: '⛩️ MALEVOLENT SHRINE!',
        color: '#ff2e63',
        life: 1.0,
        maxLife: 1.0,
      });
    } else if (skillId === 'frost_wave') {
      sfx.playShoot('cone');
      this.timeStopTimer = Math.max(this.timeStopTimer, 2.0);
      for (const e of this.enemies) {
        this.damageEnemy(e, Math.round(teamAtk * 3.5), true, '#4aa3ff', 'frost', 'Water');
      }
      this.effects.push({
        id: `fx_${this.nextId++}`,
        kind: 'circle',
        x: this.width * 0.65,
        y: 330,
        radius: 130,
        color: '#4aa3ff',
        life: 0.35,
        maxLife: 0.35,
      });
    } else if (skillId === 'valkyrie_judgment') {
      sfx.playShoot('circle');
      const healAmt = Math.round(this.squadMaxHp * 0.18);
      this.squadHp = Math.min(this.squadMaxHp, this.squadHp + healAmt);
      for (const e of this.enemies) {
        this.damageEnemy(e, Math.round(teamAtk * 4.8), true, '#ffe066', 'valkyrie', 'Light');
        this.effects.push({
          id: `fx_${this.nextId++}`,
          kind: 'circle',
          x: e.x,
          y: e.y,
          radius: 44,
          color: '#ffe066',
          life: 0.35,
          maxLife: 0.35,
        });
      }
      this.floatingTexts.push({
        id: `ft_${this.nextId++}`,
        x: this.width / 2,
        y: 160,
        text: '⚔️ VALKYRIE JUDGMENT!',
        color: '#ffe066',
        life: 1.0,
        maxLife: 1.0,
      });
    } else if (skillId === 'chronos_collapse') {
      sfx.playShoot('line');
      this.timeStopTimer = Math.max(this.timeStopTimer, 4.0);
      for (const e of this.enemies) {
        this.damageEnemy(e, Math.round(teamAtk * 5.5), true, '#d977ff', 'chronos', 'Dark');
      }
      this.effects.push({
        id: `fx_${this.nextId++}`,
        kind: 'circle',
        x: this.width * 0.65,
        y: 330,
        radius: 160,
        color: '#d977ff',
        life: 0.45,
        maxLife: 0.45,
      });
      this.floatingTexts.push({
        id: `ft_${this.nextId++}`,
        x: this.width / 2,
        y: 160,
        text: '⏳ CHRONOS COLLAPSE!',
        color: '#d977ff',
        life: 1.0,
        maxLife: 1.0,
      });
    }

    this.emitHud();
    return true;
  }

  public claimQuest(): boolean {
    if (this.quest.progress < this.quest.targetKills) return false;
    const reward = this.quest.rewardGems;
    const excess = Math.max(0, this.quest.progress - this.quest.targetKills);
    this.onQuestClaim?.(reward);
    sfx.playWaveClear();
    this.quest = {
      questNumber: this.quest.questNumber + 1,
      targetKills: Math.round(this.quest.targetKills + 10),
      progress: excess,
      rewardGems: Math.round(this.quest.rewardGems + 25),
    };
    this.emitHud();
    return true;
  }

  public getCritChance(): number {
    return Math.min(1.0, 0.05 + (this.upgrades.critLevel - 1) * 0.001 + this.relicBonuses.critPct / 100);
  }

  public getTeamCritDmgBonus(): number {
    let bonus = 0;
    for (const hero of this.heroes) {
      const mods = getCombinedTraitModifiers(hero.trait, hero.trait2);
      if (mods.rangeMult > 1) bonus += mods.rangeMult - 1;
    }
    return bonus;
  }

  public getTeamGoldMult(): number {
    let bonus = this.relicBonuses.goldPct / 100;
    for (const hero of this.heroes) {
      const mods = getCombinedTraitModifiers(hero.trait, hero.trait2);
      if (mods.farmMult > 1) bonus += mods.farmMult - 1;
    }
    return 1 + bonus;
  }

  public getTeamSupportBuffPct(): number {
    let pct = 0;
    for (const hero of this.heroes) {
      const cfg = UNIT_MAP[hero.configId];
      if (!cfg) continue;
      if (cfg.role === 'Support') {
        pct += hero.evolved ? 25 : 15;
      } else if (hero.evolved && cfg.id === 'bp_valkyrie') {
        pct += 15;
      }
    }
    return pct;
  }

  public getSquadAtkPower(): number {
    let base = 0;
    for (const hero of this.heroes) {
      const cfg = UNIT_MAP[hero.configId];
      if (!cfg) continue;
      const stats = getUnitStatsAtLevel(
        cfg,
        1,
        hero.trait,
        hero.shiny,
        0,
        hero.stars,
        hero.evolved,
        hero.trait2
      );
      base += Math.max(15, stats.damage);
    }
    const atkMult = (1 + (this.upgrades.atkLevel - 1) * 0.22) * (1 + this.relicBonuses.atkPct / 100);
    const supportMult = 1 + this.getTeamSupportBuffPct() / 100;
    const buffMult = (this.buffActive ? 1.6 : 1.0) * (this.adBuffTimer > 0 ? 1.5 : 1.0);
    return Math.round(Math.max(20, base) * atkMult * supportMult * buffMult);
  }

  private recalcSquadHp(fullHeal: boolean) {
    const heroBonus = Math.max(1, this.heroes.length) * 140;
    this.squadMaxHp = Math.round((360 + heroBonus) * (1 + (this.upgrades.hpLevel - 1) * 0.25) * (1 + this.relicBonuses.hpPct / 100));
    if (fullHeal) {
      this.squadHp = this.squadMaxHp;
    } else {
      this.squadHp = Math.min(this.squadHp, this.squadMaxHp);
    }
  }

  private startSubWave(sub: number) {
    this.subWave = this.mode === 'boss_rush' ? 5 : sub;
    this.subWaveKills = 0;
    this.subWaveTarget = this.subWave === 5 ? 1 : 4 + Math.min(6, Math.floor(this.stage / 3));
    this.spawnTimer = 0.25;
    this.bossTimer = this.mode === 'story' && this.subWave === 5 ? 30 : 0;
  }

  private enterBossFarmMode(reasonText: string) {
    this.bossFarmMode = true;
    this.bossTimer = 0;
    this.squadHp = this.squadMaxHp;
    this.enemies = [];
    this.projectiles = [];
    this.startSubWave(1);
    this.floatingTexts.push({
      id: `ft_${this.nextId++}`,
      x: this.width / 2,
      y: 165,
      text: reasonText,
      color: '#ffce60',
      life: 1.6,
      maxLife: 1.6,
    });
  }

  public update(rawDt: number) {
    const dt = Math.min(rawDt, 0.05) * this.speedMultiplier;
    this.elapsed += dt;
    this.sessionElapsed += dt;

    if (this.adBuffTimer > 0) {
      this.adBuffTimer = Math.max(0, this.adBuffTimer - rawDt);
    }

    if (this.stageClearedBannerTimer > 0) {
      this.stageClearedBannerTimer = Math.max(0, this.stageClearedBannerTimer - dt);
    }

    if (this.squadDefeatedTimer > 0) {
      this.squadDefeatedTimer = Math.max(0, this.squadDefeatedTimer - dt);
      if (this.squadDefeatedTimer === 0) {
        this.squadHp = this.squadMaxHp;
        this.enemies = [];
        this.projectiles = [];
        this.startSubWave(this.mode === 'boss_rush' ? 5 : 1);
      }
      this.hudSyncTimer += rawDt;
      if (this.hudSyncTimer >= 0.1) {
        this.hudSyncTimer = 0;
        this.emitHud();
      }
      return;
    }

    // Timers
    if (this.buffTimer > 0) {
      this.buffTimer = Math.max(0, this.buffTimer - dt);
      if (this.buffTimer === 0) this.buffActive = false;
    }
    if (this.timeStopTimer > 0) {
      this.timeStopTimer = Math.max(0, this.timeStopTimer - dt);
    }
    const hasVisibleEnemy = this.enemies.some((e) => e.x <= this.width - 20);
    for (const s of this.skills) {
      if (s.cooldown > 0) {
        s.cooldown = Math.max(0, s.cooldown - dt);
      }
      if (this.autoSkill && s.cooldown <= 0 && hasVisibleEnemy) {
        if (s.id === 'heal' && this.squadHp > this.squadMaxHp * 0.65) continue;
        this.triggerSkill(s.id);
      }
    }

    // Scroll background when no enemies are blocking the front line
    const frontEnemy = this.enemies.reduce<SideEnemy | null>(
      (min, e) => (!min || e.x < min.x ? e : min),
      null
    );
    const isEngaged = frontEnemy !== null && frontEnemy.x <= 215;
    if (!isEngaged) {
      this.scrollOffset += 78 * dt;
      this.marchTime += dt * 7;
      if (!this.reducedEffects && this.heroes.length > 0 && Math.random() < dt * 14 && this.dustParticles.length < 24) {
        const h = this.heroes[Math.floor(Math.random() * this.heroes.length)];
        this.dustParticles.push({
          x: h.x - 6 + (Math.random() - 0.5) * 8,
          y: h.y + 18 + (Math.random() - 0.5) * 4,
          vx: -28 - Math.random() * 24,
          vy: -8 - Math.random() * 12,
          radius: 2.2 + Math.random() * 2.2,
          life: 0.35,
          maxLife: 0.35,
          color: 'rgba(235, 225, 210, 0.75)',
        });
      }
    } else {
      this.marchTime += dt * 2.5;
    }

    for (let i = this.dustParticles.length - 1; i >= 0; i--) {
      const dp = this.dustParticles[i];
      dp.x += dp.vx * dt;
      dp.y += dp.vy * dt;
      dp.life -= dt;
      if (dp.life <= 0) this.dustParticles.splice(i, 1);
    }

    // Special Arena countdown timer (Daily Boss / Endless / PvP)
    if (this.isSpecialArena() && this.timeStopTimer <= 0) {
      this.arenaTimer = Math.max(0, this.arenaTimer - dt);
      if (this.arenaTimer <= 0) {
        const endedMode = this.mode as 'daily_boss' | 'endless' | 'pvp';
        const result: ArenaResultEvent = {
          mode: endedMode,
          won: endedMode === 'daily_boss',
          damageDealt: this.arenaDamage,
          floor: this.arenaFloor,
          rivalName: this.arenaRivalName,
          enemyElement: this.arenaElement,
          rivalPower: this.arenaRivalPower,
          rivalTeam: this.arenaRivalTeam,
        };
        this.restoreStoryAfterArena(
          endedMode === 'daily_boss'
            ? `🐉 จบเรด! ดาเมจ ${this.arenaDamage.toLocaleString()}`
            : '⏱️ หมดเวลาต่อสู้!'
        );
        this.onArenaResult?.(result);
        return;
      }
    }

    // Story Boss 30s timer
    if (this.mode === 'story' && this.subWave === 5 && this.timeStopTimer <= 0) {
      this.bossTimer = Math.max(0, this.bossTimer - dt);
      if (this.bossTimer === 0 && this.enemies.length > 0) {
        this.enterBossFarmMode('⏱️ หมดเวลาบอส! วนฟาร์มเตรียมลุยใหม่');
        return;
      }
    }

    // Spawn enemies for current sub-wave
    const spawnedCount = this.subWaveKills + this.enemies.length;
    if (spawnedCount < this.subWaveTarget) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const shouldSpawnBoss = this.mode === 'endless' ? false : this.subWave === 5;
        this.spawnEnemy(shouldSpawnBoss);
        this.spawnTimer =
          this.mode === 'endless'
            ? 0.55
            : this.subWave === 5
              ? 99
              : Math.max(0.45, 1.05 - this.stage * 0.015);
      }
    }

    // Update heroes
    const spdMult = (1 + (this.upgrades.spdLevel - 1) * 0.08) * (1 + this.relicBonuses.spdPct / 100) * (this.buffActive ? 1.6 : 1.0);
    const critChance = this.getCritChance();
    const supportMult = 1 + this.getTeamSupportBuffPct() / 100;
    const atkScale =
      (1 + (this.upgrades.atkLevel - 1) * 0.22) *
      (1 + this.relicBonuses.atkPct / 100) *
      supportMult *
      (this.buffActive ? 1.6 : 1.0) *
      (this.adBuffTimer > 0 ? 1.5 : 1.0);

    for (const hero of this.heroes) {
      if (hero.attackAnimTimer > 0) hero.attackAnimTimer = Math.max(0, hero.attackAnimTimer - dt);
      const bob = Math.sin(this.marchTime + hero.slotIndex * 0.9) * 2.2;
      const lunge = hero.attackAnimTimer > 0 ? 14 : 0;
      const hop = hero.attackAnimTimer > 0 ? -3 : 0;
      hero.x = hero.baseX + lunge;
      hero.y = hero.baseY + bob + hop;

      const cfg = UNIT_MAP[hero.configId];
      if (!cfg) continue;

      const stats = getUnitStatsAtLevel(
        cfg,
        1,
        hero.trait,
        hero.shiny,
        0,
        hero.stars,
        hero.evolved,
        hero.trait2
      );

      hero.cooldownTimer -= dt * spdMult;
      if (hero.cooldownTimer > 0) continue;

      if (cfg.role === 'Support') {
        hero.cooldownTimer = 3.2;
        if (this.squadHp < this.squadMaxHp) {
          const heal = Math.round(this.squadMaxHp * 0.08);
          this.squadHp = Math.min(this.squadMaxHp, this.squadHp + heal);
          this.floatingTexts.push({
            id: `ft_${this.nextId++}`,
            x: hero.x,
            y: hero.y - 26,
            text: `+${heal}`,
            color: '#58d68d',
            life: 0.65,
            maxLife: 0.65,
          });
        }
        continue;
      }

      const target = this.enemies.reduce<SideEnemy | null>(
        (best, e) => (e.x < this.width + 20 && (!best || e.x < best.x) ? e : best),
        null
      );
      if (!target) continue;

      hero.cooldownTimer = Math.max(0.28, stats.cooldown);
      hero.attackAnimTimer = 0.16;

      const traitMods = getCombinedTraitModifiers(hero.trait, hero.trait2);
      const critDmgMult = 1.85 + Math.max(0, traitMods.rangeMult - 1);
      const isCrit = Math.random() < critChance;
      const dmg = Math.round(stats.damage * atkScale * (isCrit ? critDmgMult : 1.0));
      const evolvedDotMult = (cfg.dotMult ?? 0) + (hero.evolved && cfg.evolve?.dotMultBonus ? cfg.evolve.dotMultBonus : 0);

      if (cfg.attackShape === 'single' || cfg.attackShape === 'circle') {
        this.projectiles.push({
          id: `p_${this.nextId++}`,
          x: hero.x + 12,
          y: hero.y - 6,
          targetId: target.instanceId,
          targetX: target.x,
          targetY: target.y,
          speed: 380,
          damage: dmg,
          isCrit,
          element: cfg.element,
          color: cfg.color,
          aoeRadius: cfg.aoeRadius ? cfg.aoeRadius * 0.85 : undefined,
          slowPercent: cfg.slowPercent,
          slowDuration: cfg.slowDuration,
          dotType: cfg.dotType,
          dotMult: evolvedDotMult || cfg.dotMult,
          dotDuration: cfg.dotDuration,
          sourceHeroId: hero.uid,
        });
      } else {
        const hitEnemies = this.enemies.filter((e) => Math.abs(e.x - target.x) <= 75);
        for (const e of hitEnemies) {
          this.damageEnemy(e, dmg, isCrit, cfg.color, hero.uid, cfg.element, cfg.dotType, evolvedDotMult || cfg.dotMult, cfg.dotDuration);
        }
        this.effects.push({
          id: `fx_${this.nextId++}`,
          kind: 'line',
          x: hero.x + 12,
          y: hero.y - 4,
          x2: target.x,
          y2: target.y - 4,
          radius: 10,
          color: cfg.accentColor,
          life: 0.15,
          maxLife: 0.15,
        });
      }
      sfx.playShoot(cfg.attackShape);
    }

    // Update projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const target = this.enemies.find((e) => e.instanceId === p.targetId);
      if (target) {
        p.targetX = target.x;
        p.targetY = target.y;
      }
      const dx = p.targetX - p.x;
      const dy = p.targetY - p.y;
      const dist = Math.hypot(dx, dy);
      const step = p.speed * dt;
      if (dist <= step + 6) {
        if (p.aoeRadius) {
          for (const e of this.enemies) {
            if (Math.hypot(e.x - p.targetX, e.y - p.targetY) <= p.aoeRadius) {
              this.damageEnemy(e, p.damage, p.isCrit, p.color, p.sourceHeroId, p.element, p.dotType, p.dotMult, p.dotDuration);
            }
          }
          this.effects.push({
            id: `fx_${this.nextId++}`,
            kind: 'circle',
            x: p.targetX,
            y: p.targetY,
            radius: p.aoeRadius,
            color: p.color,
            life: 0.22,
            maxLife: 0.22,
          });
        } else if (target) {
          this.damageEnemy(target, p.damage, p.isCrit, p.color, p.sourceHeroId, p.element, p.dotType, p.dotMult, p.dotDuration);
        }
        this.projectiles.splice(i, 1);
      } else {
        p.x += (dx / dist) * step;
        p.y += (dy / dist) * step;
      }
    }

    // Update enemies
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hitFlashTimer > 0) e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
      if (e.attackAnimTimer && e.attackAnimTimer > 0) {
        e.attackAnimTimer = Math.max(0, e.attackAnimTimer - dt);
      }

      if (this.timeStopTimer <= 0) {
        for (let d = e.dots.length - 1; d >= 0; d--) {
          const dot = e.dots[d];
          dot.remaining -= dt;
          e.hp -= dot.dps * dt;
          if (dot.remaining <= 0) e.dots.splice(d, 1);
        }

        const stopX = e.targetX ?? 192;
        if (e.x > stopX) {
          e.x -= e.speed * dt;
        } else {
          e.attackTimer -= dt;
          if (e.attackTimer <= 0) {
            e.attackTimer = e.isBoss ? 1.15 : 1.35;
            e.attackAnimTimer = 0.18;
            if (e.isHeroSprite) {
              const targetHero = this.heroes[Math.floor(Math.random() * Math.max(1, this.heroes.length))];
              this.effects.push({
                id: `fx_${this.nextId++}`,
                kind: 'line',
                x: e.x - 14,
                y: e.y - 4,
                x2: targetHero ? targetHero.x + 10 : 132,
                y2: targetHero ? targetHero.y - 4 : 350,
                radius: 8,
                color: e.color,
                life: 0.18,
                maxLife: 0.18,
              });
            }
            this.squadHp = Math.max(0, this.squadHp - e.atk);
            this.floatingTexts.push({
              id: `ft_${this.nextId++}`,
              x: 132,
              y: 268,
              text: `-${e.atk}`,
              color: '#e8424e',
              life: 0.65,
              maxLife: 0.65,
            });
            if (this.squadHp <= 0) {
              if (this.isSpecialArena()) {
                const endedMode = this.mode as 'daily_boss' | 'endless' | 'pvp';
                const result: ArenaResultEvent = {
                  mode: endedMode,
                  won: endedMode === 'daily_boss',
                  damageDealt: this.arenaDamage,
                  floor: this.arenaFloor,
                  rivalName: this.arenaRivalName,
                  enemyElement: this.arenaElement,
                };
                this.restoreStoryAfterArena(
                  endedMode === 'daily_boss'
                    ? `🐉 จบเรด! ดาเมจ ${this.arenaDamage.toLocaleString()}`
                    : '💀 พ่ายแพ้!'
                );
                this.onArenaResult?.(result);
                return;
              } else if (this.mode === 'story' && this.subWave === 5) {
                this.enterBossFarmMode('💀 สู้บอสไม่ไหว! วนฟาร์มอัตโนมัติ');
              } else {
                this.squadDefeatedTimer = 2.0;
              }
              break;
            }
          }
        }
      }

      if (e.hp <= 0) {
        this.handleEnemyKilled(e, i);
      }
    }

    // Update effects & floating texts
    for (let i = this.effects.length - 1; i >= 0; i--) {
      this.effects[i].life -= dt;
      if (this.effects[i].life <= 0) this.effects.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 26 * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    // Advance subWave / Stage / Boss Rush / Special Arena
    if (this.subWaveKills >= this.subWaveTarget && this.enemies.length === 0) {
      if (this.isSpecialArena()) {
        const endedMode = this.mode as 'daily_boss' | 'endless' | 'pvp';
        const result: ArenaResultEvent = {
          mode: endedMode,
          won: true,
          damageDealt: this.arenaDamage,
          floor: this.arenaFloor,
          rivalName: this.arenaRivalName,
          enemyElement: this.arenaElement,
          rivalPower: this.arenaRivalPower,
          rivalTeam: this.arenaRivalTeam,
        };
        sfx.playWaveClear();
        this.restoreStoryAfterArena(
          endedMode === 'daily_boss'
            ? `🐉 ปราบ Daily Boss สำเร็จ!`
            : endedMode === 'endless'
              ? `🗼 เคลียร์ชั้น ${this.arenaFloor} สำเร็จ!`
              : `🏆 ชนะ PvP ${this.arenaRivalName}!`
        );
        this.onArenaResult?.(result);
        return;
      }
      if (this.mode === 'boss_rush') {
        this.stageClearedBannerTimer = 1.1;
        this.squadHp = Math.min(this.squadMaxHp, this.squadHp + Math.round(this.squadMaxHp * 0.4));
        this.onQuestClaim?.(15);
        this.floatingTexts.push({
          id: `ft_${this.nextId++}`,
          x: this.width / 2,
          y: 150,
          text: '💎 +15 GEMS (BOSS RUSH)',
          color: '#7df9ff',
          life: 1.2,
          maxLife: 1.2,
        });
        sfx.playWaveClear();
        this.startSubWave(5);
      } else if (this.subWave < (this.bossFarmMode ? 4 : 5)) {
        this.startSubWave(this.subWave + 1);
      } else if (this.bossFarmMode) {
        this.startSubWave(1);
      } else {
        this.stage += 1;
        this.maxUnlockedStage = Math.max(this.maxUnlockedStage, this.stage);
        const nextMap = this.getMapForStage(this.stage);
        if (nextMap.id !== this.mapId) {
          this.mapId = nextMap.id;
          this.floatingTexts.push({
            id: `ft_${this.nextId++}`,
            x: this.width / 2,
            y: 140,
            text: `🗺️ ${nextMap.name.toUpperCase()}!`,
            color: '#7df9ff',
            life: 1.6,
            maxLife: 1.6,
          });
        }
        this.stageClearedBannerTimer = 1.6;
        this.squadHp = Math.min(this.squadMaxHp, this.squadHp + Math.round(this.squadMaxHp * 0.3));
        this.onStageClearRewards?.(this.stage - 1, this.totalKills);
        sfx.playWaveClear();
        this.startSubWave(1);
      }
    }

    this.hudSyncTimer += rawDt;
    if (this.hudSyncTimer >= 0.08) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  private spawnEnemy(isBoss: boolean) {
    const map = MAP_BY_ID[this.mapId] ?? MAPS[0];
    const diff =
      this.mode === 'endless'
        ? Math.pow(1.24, this.arenaFloor - 1)
        : map.difficultyMult * Math.pow(1.16, this.stage - 1);

    let cfgId = 'slime';
    if (isBoss) {
      cfgId =
        this.mapId === 'magma_core'
          ? 'boss_magma'
          : this.mapId === 'frost_pass'
            ? 'boss_frost'
            : this.mapId === 'shadow_citadel'
              ? 'boss_shadow'
              : this.mapId === 'celestial_ruins'
                ? 'boss_celestial'
                : 'boss';
    } else {
      const pool =
        this.mapId === 'shadow_citadel'
          ? ['wolf', 'golem', 'shadow_knight', 'shadow_knight']
          : this.mapId === 'celestial_ruins'
            ? ['golem', 'shadow_knight', 'sky_sentinel', 'sky_sentinel']
            : this.stage <= 2
              ? ['slime', 'goblin']
              : this.stage <= 5
                ? ['slime', 'goblin', 'wolf']
                : ['goblin', 'wolf', 'golem'];
      cfgId = pool[Math.floor(Math.random() * pool.length)];
    }

    const cfg = ENEMY_MAP[cfgId] ?? ENEMY_MAP.slime;
    const hp = Math.round(cfg.maxHp * diff * (isBoss ? (this.mode === 'boss_rush' ? 1.45 : 1.2) : 0.75));
    const goldMult = (this.adBuffTimer > 0 ? 2 : 1) * (this.mode === 'boss_rush' ? 3 : 1) * this.getTeamGoldMult();
    const reward = Math.round(cfg.reward * (1 + (this.stage - 1) * 0.14) * goldMult);
    const atk = Math.max(6, Math.round(cfg.damageToBase * (1 + (this.stage - 1) * 0.12)));
    const laneY = isBoss ? 360 : 332 + Math.random() * 60;

    this.enemies.push({
      instanceId: `e_${this.nextId++}`,
      configId: cfg.id,
      name: cfg.name,
      element: cfg.element,
      hp,
      maxHp: hp,
      speed: cfg.speed * (isBoss ? 1.2 : 1.4),
      reward,
      atk,
      radius: isBoss ? 28 : 18,
      color: cfg.color,
      isBoss,
      x: this.width + 10,
      y: laneY,
      attackTimer: 0.6,
      slowTimer: 0,
      slowFactor: 0,
      dots: [],
      hitFlashTimer: 0,
    });
  }

  private damageEnemy(
    e: SideEnemy,
    rawDmg: number,
    isCrit: boolean,
    color: string,
    sourceHeroId: string,
    element?: ElementType,
    dotType?: DotType,
    dotMult?: number,
    dotDuration?: number
  ) {
    const mult = element ? getElementMultiplier(element, e.element) : 1.0;
    const finalDmg = Math.max(1, Math.round(rawDmg * mult));
    e.hp -= finalDmg;
    e.hitFlashTimer = 0.08;
    this.totalDamage += finalDmg;
    if (this.isSpecialArena()) this.arenaDamage += finalDmg;

    const hero = this.heroes.find((h) => h.uid === sourceHeroId);
    if (hero) hero.damageDealt += finalDmg;

    if (dotType && dotMult && dotDuration) {
      e.dots.push({
        type: dotType,
        dps: Math.max(2, (finalDmg * dotMult) / dotDuration),
        remaining: dotDuration,
        slowFactor: 0,
        sourceUnitId: sourceHeroId,
      });
    }

    if (this.floatingTexts.length < (this.reducedEffects ? 6 : 24)) {
      this.floatingTexts.push({
        id: `ft_${this.nextId++}`,
        x: e.x + (Math.random() - 0.5) * 34,
        y: e.y - 16 - Math.random() * 24,
        text: isCrit ? `💥${finalDmg}` : `${finalDmg}`,
        color: isCrit ? '#ffce60' : color,
        life: isCrit ? 0.65 : 0.48,
        maxLife: isCrit ? 0.65 : 0.48,
      });
    }
  }

  private handleEnemyKilled(e: SideEnemy, index: number) {
    this.enemies.splice(index, 1);
    this.subWaveKills += 1;
    this.totalKills += 1;
    this.gold += e.reward;
    this.sessionGoldEarned += e.reward;
    this.quest.progress += 1;
    if (this.autoClaimQuest && this.quest.progress >= this.quest.targetKills) {
      this.claimQuest();
    }
    this.effects.push({
      id: `fx_${this.nextId++}`,
      kind: 'circle',
      x: e.x,
      y: e.y,
      radius: e.isBoss ? 44 : 24,
      color: e.color,
      life: 0.2,
      maxLife: 0.2,
    });
    sfx.playPlace();
  }

  public emitHud() {
    const boss = this.enemies.find((e) => e.isBoss) ?? null;
    this.onHudUpdate({
      stage: this.stage,
      maxUnlockedStage: this.maxUnlockedStage,
      mode: this.mode,
      subWave: this.subWave,
      subWaveProgress: (this.subWave - 1 + this.subWaveKills / Math.max(1, this.subWaveTarget)) / 5,
      mapId: this.mapId,
      gold: this.gold,
      squadHp: Math.round(this.squadHp),
      squadMaxHp: this.squadMaxHp,
      squadAtkPower: this.getSquadAtkPower(),
      critChancePct: Number((this.getCritChance() * 100).toFixed(1)),
      critDmgPct: Math.round((1.85 + this.getTeamCritDmgBonus()) * 100),
      atkSpeedMult: Number(((1 + (this.upgrades.spdLevel - 1) * 0.08) * (1 + this.relicBonuses.spdPct / 100) * (this.buffActive ? 1.6 : 1.0)).toFixed(2)),
      goldBonusPct: Math.round((this.getTeamGoldMult() - 1) * 100),
      teamSupportBuffPct: this.getTeamSupportBuffPct(),
      unlockedSpeed3x: this.unlockedSpeed3x,
      speedMultiplier: this.speedMultiplier,
      autoSkill: this.autoSkill,
      autoClaimQuest: this.autoClaimQuest,
      buffActive: this.buffActive,
      buffTimer: Number(this.buffTimer.toFixed(1)),
      adBuffTimer: Math.ceil(this.adBuffTimer),
      timeStopTimer: Number(this.timeStopTimer.toFixed(1)),
      isBossWave: this.subWave === 5,
      bossHpRatio: boss ? Math.max(0, boss.hp / boss.maxHp) : null,
      bossName: boss ? boss.name : null,
      bossElement: boss ? boss.element : null,
      bossTimer: this.mode === 'story' && this.subWave === 5 ? Math.ceil(this.bossTimer) : null,
      bossFarmMode: this.bossFarmMode,
      arenaLabel:
        this.mode === 'daily_boss'
          ? '🐉 DAILY BOSS RAID'
          : this.mode === 'endless'
            ? `🗼 ENDLESS F${this.arenaFloor}`
            : this.mode === 'pvp'
              ? `⚔️ PVP: ${this.arenaRivalName}`
              : null,
      arenaTimer: this.isSpecialArena() ? Math.ceil(this.arenaTimer) : null,
      arenaDamage: this.arenaDamage,
      reducedEffects: this.reducedEffects,
      goldPerMinute: this.sessionElapsed >= 3 ? Math.round((this.sessionGoldEarned / this.sessionElapsed) * 60) : 0,
      upgrades: { ...this.upgrades },
      skills: this.skills.map((s) => ({ ...s })),
      quest: { ...this.quest },
      totalKills: this.totalKills,
      totalDamage: this.totalDamage,
      elapsed: this.elapsed,
      stageClearedBannerTimer: this.stageClearedBannerTimer,
      squadDefeatedTimer: this.squadDefeatedTimer,
      pendingOfflineReward: this.pendingOfflineReward,
      heroDpsList: this.heroes.map((h) => ({
        name: UNIT_MAP[h.configId]?.name ?? h.configId,
        damage: h.damageDealt,
        shiny: h.shiny,
      })),
    });
  }
}
