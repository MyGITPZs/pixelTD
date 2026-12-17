export type ElementType = 'Fire' | 'Water' | 'Wind' | 'Thunder' | 'Light' | 'Dark';

export type TargetMode = 'First' | 'Strongest' | 'Closest';

export type Rarity = 'Rare' | 'Epic' | 'Mythic' | 'Secret';

export type UnitRole = 'DPS' | 'Support' | 'Farm';

export type AttackShape = 'single' | 'circle' | 'line' | 'cone';

export type GameMode = 'story' | 'infinite' | 'tower' | 'challenge';

export type SpeedMultiplier = 1 | 2 | 3;

export type TraitRarity = 'Common' | 'Epic' | 'Legendary' | 'Mythic';

export type TraitId =
  | 'none'
  | 'strong1'
  | 'strong2'
  | 'strong3'
  | 'cd1'
  | 'cd2'
  | 'cd3'
  | 'range1'
  | 'range2'
  | 'range3'
  | 'power'
  | 'swift'
  | 'eagle'
  | 'midas'
  | 'monarch'
  | 'sovereign';

export type DotType = 'bleed' | 'burn' | 'bloodclot' | 'moonlit';

export interface ActiveDot {
  type: DotType;
  dps: number;
  remaining: number;
  slowFactor: number;
  sourceUnitId: string;
}

export interface TraitConfig {
  id: TraitId;
  name: string;
  rarity: TraitRarity;
  description: string;
  color: string;
  weight: number;
  dmgMult: number;
  cdMult: number;
  rangeMult: number;
  farmMult: number;
}

export interface Vec2 {
  x: number;
  y: number;
}

export interface UnitUpgradeTier {
  cost: number;
  damage: number;
  range: number;
  cooldown: number; // seconds
  buffDamagePct?: number;
  farmGoldPerWave?: number;
}

export type UnitSkillEffect = 'timestop' | 'overdrive' | 'nuke' | 'slow_field' | 'gold_burst';

export interface UnitSkillConfig {
  name: string;
  description: string;
  cooldown: number;
  effect: UnitSkillEffect;
  power?: number;
  duration?: number;
}

export interface UnitEvolveConfig {
  title: string;
  passiveDesc: string;
  cdMult?: number;
  dotMultBonus?: number;
  skillCdMult?: number;
  slowBonus?: number;
  extraGoldMult?: number;
}

export interface UnitConfig {
  id: string;
  name: string;
  title: string;
  rarity: Rarity;
  role: UnitRole;
  element: ElementType;
  attackShape: AttackShape;
  exclusive?: boolean;
  maxPlace: number;
  cost: number;
  damage: number;
  range: number; // in pixels
  cooldown: number; // seconds
  aoeRadius?: number;
  slowPercent?: number;
  slowDuration?: number;
  dotType?: DotType;
  dotMult?: number;
  dotDuration?: number;
  buffDamagePct?: number;
  farmGoldPerWave?: number;
  skill?: UnitSkillConfig;
  evolve?: UnitEvolveConfig;
  color: string;
  accentColor: string;
  description: string;
  upgrades: UnitUpgradeTier[];
}

export interface OwnedUnit {
  uid: string;
  configId: string;
  trait: TraitId;
  trait2?: TraitId;
  shiny: boolean;
  stars: number; // 0..5 from fusing dupes (+10% per star)
  evolved?: boolean; // Evolution Tier 2 (+35% DMG, +15% Range)
  locked?: boolean; // Prevent selling or consuming in fuse/transfer
}

export interface TeamPreset {
  name: string;
  loadoutIds: string[];
}

export interface ActiveBoosts {
  luckyPulls: number;
  shinyPulls: number;
  gemMatches: number;
}

export interface DailyProgress {
  date: string;
  kills: number;
  wavesCleared: number;
  upgrades: number;
  claimedIds: string[];
}

export interface DailyBossState {
  date: string;
  attemptsUsed: number;
  bestDamage: number;
}

export interface GuildState {
  id?: string;
  name: string;
  level: number;
  xp: number;
  lastCheckInDate: string;
}

export type RelicSlot = 'weapon' | 'armor' | 'artifact';
export type RelicRarity = 'Common' | 'Rare' | 'Epic' | 'Mythic' | 'Secret';

export interface OwnedRelic {
  uid: string;
  name: string;
  slot: RelicSlot;
  rarity: RelicRarity;
  level: number;
  locked?: boolean;
  atkPct: number;
  hpPct: number;
  spdPct: number;
  critPct: number;
  goldPct: number;
}

export interface RelicBonuses {
  atkPct: number;
  hpPct: number;
  spdPct: number;
  critPct: number;
  goldPct: number;
}

export interface PlayerProfile {
  gems: number;
  traitTokens: number;
  pityCount: number;
  bestInfiniteWave: number;
  bestTowerWave: number;
  xp: number;
  bpXp: number;
  claimedBpTiers: number[];
  premiumBattlePass?: boolean;
  claimedPremiumBpTiers?: number[];
  unlockedSpeed3x?: boolean;
  winStreak: number;
  unlockedUnitIds: string[];
  shinyUnitIds: string[];
  redeemedCodes: string[];
  clearedMapIds: string[];
  evolvedCount: number;
  claimedAchievements: string[];
  claimedIndexRewards: string[];
  teamPresets: TeamPreset[];
  boosts: ActiveBoosts;
  pvpWins: number;
  pvpRating: number;
  daily: DailyProgress;
  dailyLogin?: { lastClaimDate: string; streak: number };
  claimedMailIds?: string[];
  dailyBoss?: DailyBossState;
  guild?: GuildState;
  relics?: OwnedRelic[];
  equippedRelics?: Partial<Record<RelicSlot, string>>;
  inventory: OwnedUnit[];
  loadoutIds: string[]; // max 4 owned unit uids
}

export interface EnemyConfig {
  id: string;
  name: string;
  element: ElementType;
  maxHp: number;
  speed: number; // pixels per second
  reward: number;
  damageToBase: number;
  radius: number;
  color: string;
  isBoss?: boolean;
}

export interface WaveGroup {
  enemyId: string;
  count: number;
  interval: number; // seconds between spawns
  delayBefore?: number;
}

export interface WaveConfig {
  waveNumber: number;
  groups: WaveGroup[];
  clearBonus: number;
}

export interface MapTheme {
  grassA: string;
  grassB: string;
  pathA: string;
  pathB: string;
  obstacleDark: string;
  obstacleMid: string;
  obstacleLight: string;
}

export interface MapConfig {
  id: string;
  name: string;
  difficultyMult: number;
  cols: number;
  rows: number;
  tileSize: number;
  theme: MapTheme;
  waypoints: Vec2[]; // grid coordinates (col, row)
  blockedTiles: Vec2[]; // decorative obstacles where units cannot be placed
}

export interface PlacedUnit {
  instanceId: string;
  ownedUid?: string;
  configId: string;
  col: number;
  row: number;
  x: number;
  y: number;
  level: number; // 1-based
  stars: number;
  evolved: boolean;
  trait: TraitId;
  trait2?: TraitId;
  shiny: boolean;
  totalSpent: number;
  cooldownTimer: number;
  skillCooldownTimer: number;
  targetMode: TargetMode;
  facingAngle: number;
  attackAnimTimer: number;
  stunTimer: number;
  kills: number;
  damageDealt: number;
  buffedDamagePct: number;
  autoUpgrade: boolean;
}

export interface ActiveEnemy {
  instanceId: string;
  configId: string;
  name: string;
  element: ElementType;
  hp: number;
  maxHp: number;
  baseSpeed: number;
  speed: number;
  reward: number;
  damageToBase: number;
  radius: number;
  color: string;
  isBoss: boolean;
  x: number;
  y: number;
  waypointIndex: number;
  distanceTraveled: number;
  slowTimer: number;
  slowFactor: number;
  dots: ActiveDot[];
  hitFlashTimer: number;
  bossSkillTimer: number;
}

export interface Projectile {
  id: string;
  x: number;
  y: number;
  targetId: string;
  targetX: number;
  targetY: number;
  speed: number;
  damage: number;
  element: ElementType;
  color: string;
  aoeRadius?: number;
  slowPercent?: number;
  slowDuration?: number;
  dotType?: DotType;
  dotMult?: number;
  dotDuration?: number;
  sourceUnitId: string;
}

export interface FloatingText {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface VisualEffect {
  id: string;
  kind: 'circle' | 'line' | 'cone';
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  angle?: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
}

export type GameStatus = 'idle' | 'playing' | 'victory' | 'defeat';

export interface MatchUnitBreakdown {
  name: string;
  damage: number;
  kills: number;
  shiny: boolean;
}

export interface HudSnapshot {
  gold: number;
  baseHp: number;
  maxBaseHp: number;
  wave: number;
  totalWaves: number | null; // null in infinite mode
  mode: GameMode;
  mapId: string;
  status: GameStatus;
  speedMultiplier: SpeedMultiplier;
  autoWave: boolean;
  autoSkip: boolean;
  autoSkill: boolean;
  autoRetry: boolean;
  autoQuickPlace: boolean;
  savedLayoutCount: number;
  timeStopTimer: number;
  overdriveTimer: number;
  waveActive: boolean;
  enemiesRemaining: number;
  selectedUnit: PlacedUnit | null;
  totalDamageDealt: number;
  matchElapsed: number;
  placedCounts: Record<string, number>;
  unitBreakdown: MatchUnitBreakdown[];
}
