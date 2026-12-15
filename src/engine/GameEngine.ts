import { sfx } from '../audio/sfx';
import { ENEMY_MAP, WAVES } from '../config/enemies';
import { getElementMultiplier } from '../config/elements';
import { buildPathTileSet, MAP_BY_ID, STARTER_MAP, tileToWorldCenter } from '../config/maps';
import { DOT_COLORS } from '../config/sprites';
import { getUnitStatsAtLevel, UNIT_MAP } from '../config/units';
import { formatCompactNumber } from '../utils/format';
import {
  ActiveEnemy,
  DotType,
  ElementType,
  FloatingText,
  GameMode,
  GameStatus,
  HudSnapshot,
  MapConfig,
  OwnedUnit,
  PlacedUnit,
  Projectile,
  SpeedMultiplier,
  TargetMode,
  Vec2,
  VisualEffect,
} from '../types/game';

interface SpawnEvent {
  enemyId: string;
  timeRemaining: number;
}

interface SavedPlacement {
  ownedUid?: string;
  configId: string;
  col: number;
  row: number;
}

const QUICKPLACE_STORAGE_KEY = 'anime_pixel_defense_quickplace_v1';

export class GameEngine {
  map: MapConfig = STARTER_MAP;
  pathTiles: Set<string>;
  blockedTiles: Set<string>;
  worldWaypoints: Vec2[];

  mode: GameMode = 'story';
  gold = 450;
  baseHp = 100;
  maxBaseHp = 100;
  wave = 0;
  status: GameStatus = 'idle';
  speedMultiplier: SpeedMultiplier = 1;
  autoWave = false;
  autoSkip = false;
  autoSkill = false;
  autoRetry = false;
  autoQuickPlace = false;
  timeStopTimer = 0;
  overdriveTimer = 0;

  private savedLayouts: Record<string, SavedPlacement[]> = {};
  private availableInventory: OwnedUnit[] = [];

  units: PlacedUnit[] = [];
  enemies: ActiveEnemy[] = [];
  projectiles: Projectile[] = [];
  floatingTexts: FloatingText[] = [];
  effects: VisualEffect[] = [];

  selectedUnitId: string | null = null;
  totalDamageDealt = 0;
  matchElapsed = 0;
  totalKills = 0;
  totalUpgrades = 0;

  private spawnQueue: SpawnEvent[] = [];
  private waveActive = false;
  private idCounter = 1;
  private onHudChange?: (snapshot: HudSnapshot) => void;

  constructor(onHudChange?: (snapshot: HudSnapshot) => void) {
    this.onHudChange = onHudChange;
    this.pathTiles = buildPathTileSet(this.map);
    this.blockedTiles = new Set(this.map.blockedTiles.map((t) => `${t.x},${t.y}`));
    this.worldWaypoints = this.map.waypoints.map((wp) =>
      tileToWorldCenter(wp, this.map.tileSize)
    );
    try {
      const raw = localStorage.getItem(QUICKPLACE_STORAGE_KEY);
      if (raw) this.savedLayouts = JSON.parse(raw) as Record<string, SavedPlacement[]>;
    } catch {
      this.savedLayouts = {};
    }
  }

  setAvailableInventory(inventory: OwnedUnit[]) {
    this.availableInventory = inventory;
  }

  saveCurrentLayout(): number {
    const list: SavedPlacement[] = this.units.map((u) => ({
      ownedUid: u.ownedUid,
      configId: u.configId,
      col: u.col,
      row: u.row,
    }));
    this.savedLayouts[this.map.id] = list;
    try {
      localStorage.setItem(QUICKPLACE_STORAGE_KEY, JSON.stringify(this.savedLayouts));
    } catch {
      // Ignore storage errors
    }
    this.addFloatingText(400, 120, `SAVED ${list.length} POSITIONS!`, '#7df9ff');
    this.emitHud();
    return list.length;
  }

  toggleAutoQuickPlace() {
    this.autoQuickPlace = !this.autoQuickPlace;
    this.emitHud();
  }

  applyQuickPlace(inventory = this.availableInventory): number {
    const layout = this.savedLayouts[this.map.id];
    if (!layout || layout.length === 0) return 0;
    let placedCount = 0;
    for (const slot of layout) {
      if (!this.canPlaceAt(slot.col, slot.row)) continue;
      const owned =
        (slot.ownedUid ? inventory.find((u) => u.uid === slot.ownedUid) : undefined) ??
        inventory.find((u) => u.configId === slot.configId);
      if (!owned) continue;
      if (this.placeUnit(owned, slot.col, slot.row)) {
        placedCount += 1;
      }
    }
    return placedCount;
  }

  private nextId(prefix: string): string {
    this.idCounter += 1;
    return `${prefix}_${this.idCounter}`;
  }

  setHudListener(cb: (snapshot: HudSnapshot) => void) {
    this.onHudChange = cb;
    this.emitHud();
  }

  setMap(mapId: string) {
    if (this.wave > 0) return;
    const nextMap = MAP_BY_ID[mapId];
    if (!nextMap) return;
    this.map = nextMap;
    this.pathTiles = buildPathTileSet(this.map);
    this.blockedTiles = new Set(this.map.blockedTiles.map((t) => `${t.x},${t.y}`));
    this.worldWaypoints = this.map.waypoints.map((wp) =>
      tileToWorldCenter(wp, this.map.tileSize)
    );
    this.reset();
  }

  setMode(mode: GameMode) {
    if (this.wave > 0) return;
    this.mode = mode;
    this.emitHud();
  }

  emitHud() {
    if (!this.onHudChange) return;
    const selectedUnit =
      this.units.find((u) => u.instanceId === this.selectedUnitId) ?? null;

    const unitBreakdown = this.units
      .map((u) => ({
        name: UNIT_MAP[u.configId]?.name ?? u.configId,
        damage: Math.round(u.damageDealt),
        kills: u.kills,
        shiny: u.shiny,
      }))
      .sort((a, b) => b.damage - a.damage);

    const placedCounts: Record<string, number> = {};
    for (const u of this.units) {
      placedCounts[u.configId] = (placedCounts[u.configId] ?? 0) + 1;
    }

    this.onHudChange({
      gold: this.gold,
      baseHp: this.baseHp,
      maxBaseHp: this.maxBaseHp,
      wave: this.wave,
      totalWaves: this.mode === 'story' || this.mode === 'challenge' ? WAVES.length : null,
      mode: this.mode,
      mapId: this.map.id,
      status: this.status,
      speedMultiplier: this.speedMultiplier,
      autoWave: this.autoWave,
      autoSkip: this.autoSkip,
      autoSkill: this.autoSkill,
      autoRetry: this.autoRetry,
      autoQuickPlace: this.autoQuickPlace,
      savedLayoutCount: (this.savedLayouts[this.map.id] ?? []).length,
      timeStopTimer: Number(this.timeStopTimer.toFixed(1)),
      overdriveTimer: Number(this.overdriveTimer.toFixed(1)),
      waveActive: this.waveActive,
      enemiesRemaining: this.enemies.length + this.spawnQueue.length,
      selectedUnit: selectedUnit ? { ...selectedUnit } : null,
      totalDamageDealt: Math.round(this.totalDamageDealt),
      matchElapsed: this.matchElapsed,
      placedCounts,
      unitBreakdown,
    });
  }

  reset() {
    this.gold = 450;
    this.baseHp = 100;
    this.maxBaseHp = 100;
    this.wave = 0;
    this.status = 'idle';
    this.units = [];
    this.enemies = [];
    this.projectiles = [];
    this.floatingTexts = [];
    this.effects = [];
    this.spawnQueue = [];
    this.waveActive = false;
    this.selectedUnitId = null;
    this.totalDamageDealt = 0;
    this.matchElapsed = 0;
    this.totalKills = 0;
    this.totalUpgrades = 0;
    this.timeStopTimer = 0;
    this.overdriveTimer = 0;
    this.emitHud();
  }

  toggleSpeed() {
    const speeds: SpeedMultiplier[] = [1, 2, 3, 5, 10];
    const nextIdx = (speeds.indexOf(this.speedMultiplier) + 1) % speeds.length;
    this.speedMultiplier = speeds[nextIdx];
    this.emitHud();
  }

  toggleAutoWave() {
    this.autoWave = !this.autoWave;
    if (this.autoWave && !this.waveActive && this.status !== 'victory' && this.status !== 'defeat') {
      this.startNextWave();
    } else {
      this.emitHud();
    }
  }

  toggleAutoSkip() {
    this.autoSkip = !this.autoSkip;
    this.emitHud();
  }

  toggleAutoSkill() {
    this.autoSkill = !this.autoSkill;
    this.emitHud();
  }

  toggleAutoRetry() {
    this.autoRetry = !this.autoRetry;
    this.emitHud();
  }

  triggerUnitSkill(instanceId?: string): boolean {
    if (this.status === 'victory' || this.status === 'defeat') return false;
    const targetId = instanceId ?? this.selectedUnitId;
    if (!targetId) return false;
    const unit = this.units.find((u) => u.instanceId === targetId);
    if (!unit || unit.stunTimer > 0 || unit.skillCooldownTimer > 0) return false;

    const cfg = UNIT_MAP[unit.configId];
    const skill = cfg?.skill;
    if (!cfg || !skill) return false;

    const stats = getUnitStatsAtLevel(
      cfg,
      unit.level,
      unit.trait,
      unit.shiny,
      unit.buffedDamagePct,
      unit.stars,
      unit.evolved,
      unit.trait2
    );

    const skillCdMult = unit.evolved && cfg.evolve?.skillCdMult ? cfg.evolve.skillCdMult : 1;
    unit.skillCooldownTimer = Number((skill.cooldown * skillCdMult).toFixed(1));
    unit.attackAnimTimer = 0.25;
    this.addFloatingText(unit.x, unit.y - 24, `${skill.name.toUpperCase()}!`, cfg.accentColor);

    if (skill.effect === 'timestop') {
      this.timeStopTimer = Math.max(this.timeStopTimer, skill.duration ?? 4.0);
      this.effects.push({
        id: this.nextId('fx'),
        kind: 'circle',
        x: unit.x,
        y: unit.y,
        radius: stats.range,
        color: '#4aa3ff',
        life: 0.45,
        maxLife: 0.45,
      });
      sfx.playUpgrade();
    } else if (skill.effect === 'overdrive') {
      this.overdriveTimer = Math.max(this.overdriveTimer, skill.duration ?? 6.0);
      for (const u of this.units) {
        this.effects.push({
          id: this.nextId('fx'),
          kind: 'circle',
          x: u.x,
          y: u.y,
          radius: 26,
          color: '#ffce60',
          life: 0.35,
          maxLife: 0.35,
        });
      }
      sfx.playWaveClear();
    } else if (skill.effect === 'gold_burst') {
      const bonus = Math.max(40, Math.round(stats.farmGoldPerWave * (skill.power ?? 0.4)));
      this.gold += bonus;
      this.effects.push({
        id: this.nextId('fx'),
        kind: 'circle',
        x: unit.x,
        y: unit.y,
        radius: 34,
        color: '#ffce60',
        life: 0.35,
        maxLife: 0.35,
      });
      this.addFloatingText(unit.x, unit.y - 12, `+${bonus}G`, '#ffce60');
      sfx.playWaveClear();
      this.emitHud();
      return true;
    } else {
      this.effects.push({
        id: this.nextId('fx'),
        kind: 'circle',
        x: unit.x,
        y: unit.y,
        radius: stats.range,
        color: cfg.color,
        life: 0.35,
        maxLife: 0.35,
      });
      sfx.playShoot('circle');
    }

    if (skill.power && stats.damage > 0) {
      const burstDmg = Math.round(stats.damage * skill.power);
      const targets = this.enemies.filter(
        (e) => Math.hypot(e.x - unit.x, e.y - unit.y) <= stats.range + e.radius
      );
      for (const enemy of targets) {
        this.applyDirectDamage(
          enemy,
          burstDmg,
          cfg.element,
          unit.instanceId,
          skill.effect === 'slow_field' ? 0.55 : cfg.slowPercent,
          skill.effect === 'slow_field' ? (skill.duration ?? 3.5) : cfg.slowDuration
        );
        if (cfg.dotType && cfg.dotMult && cfg.dotDuration && enemy.hp > 0) {
          const evoDot = unit.evolved ? (cfg.evolve?.dotMultBonus ?? 1) : 1;
          this.applyDot(enemy, cfg.dotType, burstDmg, cfg.dotMult * evoDot, cfg.dotDuration, unit.instanceId);
        }
      }
    }

    this.emitHud();
    return true;
  }

  adminAddGold(amount: number) {
    this.gold += amount;
    this.emitHud();
  }

  adminHealBase() {
    this.baseHp = this.maxBaseHp;
    this.emitHud();
  }

  adminClearWave() {
    if (!this.waveActive) return;
    this.spawnQueue = [];
    this.enemies = [];
    this.emitHud();
  }

  startNextWave(): boolean {
    if (this.waveActive || this.status === 'victory' || this.status === 'defeat') {
      return false;
    }
    if ((this.mode === 'story' || this.mode === 'challenge') && this.wave >= WAVES.length) return false;

    this.wave += 1;
    this.status = 'playing';
    this.waveActive = true;
    this.queueWaveSpawns(this.wave);

    this.emitHud();
    return true;
  }

  private queueWaveSpawns(waveNum: number) {
    this.spawnQueue = [];
    if (this.mode === 'tower') {
      const bossPool = ['boss', 'boss_magma', 'boss_frost'];
      const bossCount = 1 + Math.floor((waveNum - 1) / 3);
      for (let b = 0; b < bossCount; b++) {
        this.spawnQueue.push({
          enemyId: bossPool[(waveNum + b) % bossPool.length],
          timeRemaining: b === 0 ? 0.5 : 2.8,
        });
      }
      const escortCount = 4 + waveNum;
      for (let i = 0; i < escortCount; i++) {
        this.spawnQueue.push({
          enemyId: i % 2 === 0 ? 'golem' : 'wolf',
          timeRemaining: 0.65,
        });
      }
      return;
    }

    if (waveNum <= WAVES.length) {
      const waveCfg = WAVES[waveNum - 1];
      let delay = 0.25;
      for (const group of waveCfg.groups) {
        delay += group.delayBefore ?? 0;
        for (let i = 0; i < group.count; i++) {
          this.spawnQueue.push({
            enemyId: group.enemyId,
            timeRemaining: i === 0 ? delay : group.interval,
          });
          delay = 0;
        }
      }
    } else {
      const extra = waveNum - WAVES.length;
      const count = 14 + extra * 2;
      const interval = Math.max(0.28, 0.7 - extra * 0.025);
      const pool = ['goblin', 'wolf', 'golem'];
      for (let i = 0; i < count; i++) {
        const enemyId = pool[i % pool.length];
        this.spawnQueue.push({ enemyId, timeRemaining: i === 0 ? 0.3 : interval });
      }
      if (waveNum % 5 === 0) {
        const bossCount = Math.min(4, 1 + Math.floor(extra / 5));
        for (let b = 0; b < bossCount; b++) {
          this.spawnQueue.push({ enemyId: 'boss', timeRemaining: b === 0 ? 1.5 : 2.5 });
        }
      }
    }
  }

  canPlaceAt(col: number, row: number): boolean {
    if (col < 0 || col >= this.map.cols || row < 0 || row >= this.map.rows) return false;
    const key = `${col},${row}`;
    if (this.pathTiles.has(key) || this.blockedTiles.has(key)) return false;
    return !this.units.some((u) => u.col === col && u.row === row);
  }

  placeUnit(owned: OwnedUnit, col: number, row: number): boolean {
    if (this.status === 'victory' || this.status === 'defeat') return false;
    const cfg = UNIT_MAP[owned.configId];
    if (!cfg) return false;
    if (this.gold < cfg.cost) return false;
    if (!this.canPlaceAt(col, row)) return false;

    const center = tileToWorldCenter({ x: col, y: row }, this.map.tileSize);
    if (this.mode === 'challenge' && cfg.rarity === 'Secret') {
      this.addFloatingText(center.x, center.y - 16, 'NO SECRET IN CHALLENGE!', '#e8424e');
      return false;
    }
    if (cfg.role === 'Farm' && this.units.some((u) => UNIT_MAP[u.configId]?.role === 'Farm')) {
      this.addFloatingText(center.x, center.y - 16, 'MAX 1 FARM!', '#e8424e');
      return false;
    }

    const isSovereign = owned.trait === 'sovereign' || owned.trait2 === 'sovereign';
    const limit = isSovereign ? 1 : cfg.maxPlace;
    const currentCount = this.units.filter((u) => u.configId === owned.configId).length;
    if (currentCount >= limit) {
      this.addFloatingText(
        center.x,
        center.y - 16,
        isSovereign ? 'MAX 1 (SOVEREIGN)!' : `MAX ${limit} ${cfg.name.toUpperCase()}!`,
        '#e8424e'
      );
      return false;
    }

    const unit: PlacedUnit = {
      instanceId: this.nextId('unit'),
      ownedUid: owned.uid,
      configId: owned.configId,
      col,
      row,
      x: center.x,
      y: center.y,
      level: 1,
      stars: owned.stars ?? 0,
      evolved: Boolean(owned.evolved),
      trait: owned.trait,
      trait2: owned.trait2,
      shiny: owned.shiny,
      totalSpent: cfg.cost,
      cooldownTimer: 0,
      skillCooldownTimer: 0,
      targetMode: 'First',
      facingAngle: 0,
      attackAnimTimer: 0,
      stunTimer: 0,
      kills: 0,
      damageDealt: 0,
      buffedDamagePct: 0,
      autoUpgrade: false,
    };

    this.gold -= cfg.cost;
    this.units.push(unit);
    this.selectedUnitId = unit.instanceId;
    this.recalculateBuffs();
    sfx.playPlace();
    this.addFloatingText(center.x, center.y - 18, `-${cfg.cost}G`, '#ffce60');
    this.emitHud();
    return true;
  }

  selectUnitAt(col: number, row: number): PlacedUnit | null {
    const unit = this.units.find((u) => u.col === col && u.row === row) ?? null;
    this.selectedUnitId = unit ? unit.instanceId : null;
    this.emitHud();
    return unit;
  }

  clearSelection() {
    this.selectedUnitId = null;
    this.emitHud();
  }

  upgradeSelectedUnit(): boolean {
    const unit = this.units.find((u) => u.instanceId === this.selectedUnitId);
    if (!unit) return false;
    const ok = this.upgradeUnit(unit, false);
    if (ok) this.emitHud();
    return ok;
  }

  toggleSelectedAutoUpgrade() {
    const unit = this.units.find((u) => u.instanceId === this.selectedUnitId);
    if (!unit) return;
    unit.autoUpgrade = !unit.autoUpgrade;
    this.emitHud();
  }

  setAllAutoUpgrade(enabled: boolean) {
    for (const unit of this.units) {
      unit.autoUpgrade = enabled;
    }
    this.emitHud();
  }

  private upgradeUnit(unit: PlacedUnit, isAuto: boolean): boolean {
    const cfg = UNIT_MAP[unit.configId];
    if (!cfg) return false;
    const stats = getUnitStatsAtLevel(
      cfg,
      unit.level,
      unit.trait,
      unit.shiny,
      unit.buffedDamagePct,
      unit.stars,
      unit.evolved,
      unit.trait2
    );
    if (stats.nextCost === null || this.gold < stats.nextCost) return false;

    this.gold -= stats.nextCost;
    unit.totalSpent += stats.nextCost;
    unit.level += 1;
    this.totalUpgrades += 1;
    this.recalculateBuffs();
    sfx.playUpgrade();
    this.effects.push({
      id: this.nextId('fx'),
      kind: 'circle',
      x: unit.x,
      y: unit.y,
      radius: 28,
      color: '#ffce60',
      life: 0.35,
      maxLife: 0.35,
    });
    this.addFloatingText(
      unit.x,
      unit.y - 20,
      isAuto ? `AUTO LV.${unit.level}!` : `LV.${unit.level}!`,
      isAuto ? '#58d68d' : '#ffce60'
    );
    return true;
  }

  sellSelectedUnit(): boolean {
    const idx = this.units.findIndex((u) => u.instanceId === this.selectedUnitId);
    if (idx === -1) return false;
    const unit = this.units[idx];
    const refund = Math.floor(unit.totalSpent * 0.6);
    this.gold += refund;
    this.units.splice(idx, 1);
    this.selectedUnitId = null;
    this.recalculateBuffs();
    this.addFloatingText(unit.x, unit.y - 16, `+${refund}G`, '#58d68d');
    this.emitHud();
    return true;
  }

  sellAllUnits(): number {
    if (this.units.length === 0) return 0;
    let totalRefund = 0;
    for (const unit of this.units) {
      totalRefund += Math.floor(unit.totalSpent * 0.6);
    }
    this.gold += totalRefund;
    this.units = [];
    this.selectedUnitId = null;
    this.addFloatingText(400, 200, `SELL ALL +${totalRefund}G`, '#58d68d');
    this.emitHud();
    return totalRefund;
  }

  cycleSelectedTargetMode() {
    const unit = this.units.find((u) => u.instanceId === this.selectedUnitId);
    if (!unit) return;
    const modes: TargetMode[] = ['First', 'Strongest', 'Closest'];
    const nextIdx = (modes.indexOf(unit.targetMode) + 1) % modes.length;
    unit.targetMode = modes[nextIdx];
    this.emitHud();
  }

  private recalculateBuffs() {
    const supports = this.units.filter((u) => UNIT_MAP[u.configId]?.role === 'Support');
    for (const unit of this.units) {
      let bestBuff = 0;
      for (const sup of supports) {
        if (sup.instanceId === unit.instanceId) continue;
        const supCfg = UNIT_MAP[sup.configId];
        if (!supCfg) continue;
        const supStats = getUnitStatsAtLevel(
          supCfg,
          sup.level,
          sup.trait,
          sup.shiny,
          0,
          sup.stars,
          sup.evolved,
          sup.trait2
        );
        const dist = Math.hypot(unit.x - sup.x, unit.y - sup.y);
        if (dist <= supStats.range) {
          bestBuff = Math.max(bestBuff, supStats.buffDamagePct);
        }
      }
      unit.buffedDamagePct = bestBuff;
    }
  }

  update(rawDt: number) {
    if (this.status === 'victory' || this.status === 'defeat') return;

    let remaining = Math.min(rawDt, 0.05) * this.speedMultiplier;
    const maxStep = 0.04;
    let hudDirty = false;

    while (remaining > 0) {
      const dt = Math.min(remaining, maxStep);
      remaining -= dt;
      if (this.stepSimulation(dt)) {
        hudDirty = true;
      }
      if (this.status !== 'playing' && this.status !== 'idle') break;
    }

    if (hudDirty) {
      this.emitHud();
    }
  }

  private stepSimulation(dt: number): boolean {
    let hudDirty = false;
    if (this.waveActive || this.status === 'playing') {
      this.matchElapsed += dt;
    }

    // 0. Global buff timers & per-unit skill cooldowns + auto-skill
    if (this.timeStopTimer > 0) {
      this.timeStopTimer = Math.max(0, this.timeStopTimer - dt);
      hudDirty = true;
    }
    if (this.overdriveTimer > 0) {
      this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
      hudDirty = true;
    }
    for (const unit of this.units) {
      if (unit.skillCooldownTimer > 0) {
        unit.skillCooldownTimer = Math.max(0, unit.skillCooldownTimer - dt);
        hudDirty = true;
      }
      if (
        this.autoSkill &&
        this.waveActive &&
        this.enemies.length > 0 &&
        unit.stunTimer <= 0 &&
        unit.skillCooldownTimer <= 0
      ) {
        const cfg = UNIT_MAP[unit.configId];
        if (cfg?.skill) {
          if (cfg.role !== 'DPS') {
            this.triggerUnitSkill(unit.instanceId);
          } else {
            const stats = getUnitStatsAtLevel(
              cfg,
              unit.level,
              unit.trait,
              unit.shiny,
              unit.buffedDamagePct,
              unit.stars,
              unit.evolved,
              unit.trait2
            );
            const hasEnemyInRange = this.enemies.some(
              (e) => Math.hypot(e.x - unit.x, e.y - unit.y) <= stats.range
            );
            if (hasEnemyInRange) {
              this.triggerUnitSkill(unit.instanceId);
            }
          }
        }
      }
    }

    // 1. Spawn queue
    if (this.waveActive && this.spawnQueue.length > 0) {
      this.spawnQueue[0].timeRemaining -= dt;
      while (this.spawnQueue.length > 0 && this.spawnQueue[0].timeRemaining <= 0) {
        const overflow = -this.spawnQueue[0].timeRemaining;
        const next = this.spawnQueue.shift()!;
        this.spawnEnemy(next.enemyId);
        if (this.spawnQueue.length > 0) {
          this.spawnQueue[0].timeRemaining -= overflow;
        }
        hudDirty = true;
      }
    }

    // 2. Move enemies & Boss skills
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      if (enemy.hitFlashTimer > 0) {
        enemy.hitFlashTimer = Math.max(0, enemy.hitFlashTimer - dt);
      }
      if (this.timeStopTimer > 0) {
        continue;
      }
      if (enemy.slowTimer > 0) {
        enemy.slowTimer = Math.max(0, enemy.slowTimer - dt);
        if (enemy.slowTimer === 0) {
          enemy.slowFactor = 1;
        }
      }

      // Tick DoTs
      let dotSlowMult = 1;
      if (enemy.dots.length > 0) {
        for (let d = enemy.dots.length - 1; d >= 0; d--) {
          const dot = enemy.dots[d];
          const dmgTick = dot.dps * dt;
          const actual = Math.min(enemy.hp, dmgTick);
          enemy.hp -= dmgTick;
          this.totalDamageDealt += Math.max(0, actual);
          const src = this.units.find((u) => u.instanceId === dot.sourceUnitId);
          if (src) src.damageDealt += Math.max(0, actual);
          if (dot.slowFactor < 1) {
            dotSlowMult *= dot.slowFactor;
          }
          dot.remaining -= dt;
          if (dot.remaining <= 0) {
            enemy.dots.splice(d, 1);
          }
        }
        if (enemy.hp <= 0) {
          this.enemies.splice(i, 1);
          this.gold += enemy.reward;
          this.totalKills += 1;
          this.addFloatingText(enemy.x, enemy.y - 16, `+${enemy.reward}G`, '#58d68d');
          hudDirty = true;
          continue;
        }
      }

      if (enemy.isBoss) {
        enemy.bossSkillTimer -= dt;
        if (enemy.bossSkillTimer <= 0) {
          enemy.bossSkillTimer = 6.5;
          this.triggerBossSkill(enemy);
          hudDirty = true;
        }
      }

      const currentSpeed = enemy.baseSpeed * enemy.slowFactor * dotSlowMult;
      const targetWp = this.worldWaypoints[enemy.waypointIndex + 1];
      if (!targetWp) {
        this.baseHp = Math.max(0, this.baseHp - enemy.damageToBase);
        this.addFloatingText(enemy.x, enemy.y - 14, `-${enemy.damageToBase} HP`, '#e8424e');
        this.enemies.splice(i, 1);
        hudDirty = true;
        if (this.baseHp <= 0) {
          this.status = 'defeat';
          this.waveActive = false;
          this.emitHud();
          return true;
        }
        continue;
      }

      const dx = targetWp.x - enemy.x;
      const dy = targetWp.y - enemy.y;
      const dist = Math.hypot(dx, dy);
      const step = currentSpeed * dt;

      if (dist <= step) {
        enemy.x = targetWp.x;
        enemy.y = targetWp.y;
        enemy.distanceTraveled += dist;
        enemy.waypointIndex += 1;
      } else {
        enemy.x += (dx / dist) * step;
        enemy.y += (dy / dist) * step;
        enemy.distanceTraveled += step;
      }
    }

    // 3. Units target & attack
    for (const unit of this.units) {
      if (unit.stunTimer > 0) {
        unit.stunTimer = Math.max(0, unit.stunTimer - dt);
        continue;
      }
      const cfg = UNIT_MAP[unit.configId];
      if (!cfg || cfg.role !== 'DPS') continue;

      if (unit.attackAnimTimer > 0) {
        unit.attackAnimTimer = Math.max(0, unit.attackAnimTimer - dt);
      }
      if (unit.cooldownTimer > 0) {
        unit.cooldownTimer = Math.max(0, unit.cooldownTimer - dt);
      }
      if (unit.cooldownTimer > 0) continue;

      const stats = getUnitStatsAtLevel(
        cfg,
        unit.level,
        unit.trait,
        unit.shiny,
        unit.buffedDamagePct,
        unit.stars,
        unit.evolved,
        unit.trait2
      );
      const target = this.findTarget(unit, stats.range);
      if (!target) continue;

      const odSpeedMult = this.overdriveTimer > 0 ? 0.65 : 1.0;
      const odDmgMult = this.overdriveTimer > 0 ? 1.6 : 1.0;
      unit.cooldownTimer = stats.cooldown * odSpeedMult;
      unit.attackAnimTimer = 0.16;
      unit.facingAngle = Math.atan2(target.y - unit.y, target.x - unit.x);
      sfx.playShoot(cfg.attackShape);

      const finalDmg = Math.round(stats.damage * odDmgMult);

      if (cfg.attackShape === 'line') {
        this.executeLineAttack(unit, stats.range, finalDmg, cfg.element, cfg.accentColor);
      } else if (cfg.attackShape === 'cone') {
        this.executeConeAttack(unit, stats.range, finalDmg, cfg.element, cfg.accentColor);
      } else {
        const evoSlowBonus = unit.evolved ? (cfg.evolve?.slowBonus ?? 0) : 0;
        const evoDotBonus = unit.evolved ? (cfg.evolve?.dotMultBonus ?? 1) : 1;
        this.projectiles.push({
          id: this.nextId('proj'),
          x: unit.x,
          y: unit.y - 6,
          targetId: target.instanceId,
          targetX: target.x,
          targetY: target.y,
          speed: 420,
          damage: finalDmg,
          element: cfg.element,
          color: cfg.accentColor,
          aoeRadius: cfg.aoeRadius,
          slowPercent: cfg.slowPercent ? Math.min(0.75, cfg.slowPercent + evoSlowBonus) : undefined,
          slowDuration: cfg.slowDuration ? cfg.slowDuration + (evoSlowBonus > 0 ? 1.0 : 0) : undefined,
          dotType: cfg.dotType,
          dotMult: cfg.dotMult ? cfg.dotMult * evoDotBonus : undefined,
          dotDuration: cfg.dotDuration,
          sourceUnitId: unit.instanceId,
        });
      }
    }

    // 4. Update projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      const target = this.enemies.find((e) => e.instanceId === proj.targetId);
      if (target) {
        proj.targetX = target.x;
        proj.targetY = target.y;
      }

      const dx = proj.targetX - proj.x;
      const dy = proj.targetY - proj.y;
      const dist = Math.hypot(dx, dy);
      const step = proj.speed * dt;

      if (dist <= step) {
        this.resolveProjectileHit(proj, target);
        this.projectiles.splice(i, 1);
        hudDirty = true;
      } else {
        proj.x += (dx / dist) * step;
        proj.y += (dy / dist) * step;
      }
    }

    // 5. Update floating texts & visual effects
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.y -= 24 * dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i];
      fx.life -= dt;
      if (fx.life <= 0) this.effects.splice(i, 1);
    }

    // 6. Auto-skip or Wave completion + Farm income
    const isFiniteMode = this.mode === 'story' || this.mode === 'challenge';
    if (
      this.autoSkip &&
      this.waveActive &&
      this.spawnQueue.length === 0 &&
      (!isFiniteMode || this.wave < WAVES.length)
    ) {
      this.grantWaveClearIncome();
      this.wave += 1;
      this.queueWaveSpawns(this.wave);
      hudDirty = true;
    } else if (this.waveActive && this.spawnQueue.length === 0 && this.enemies.length === 0) {
      this.waveActive = false;
      this.grantWaveClearIncome();

      if (isFiniteMode && this.wave >= WAVES.length) {
        this.status = 'victory';
      } else if (this.autoWave) {
        this.startNextWave();
      }
      hudDirty = true;
    }

    // 7. Auto QuickPlace & Auto-upgrade selected units
    if (this.autoQuickPlace && this.availableInventory.length > 0) {
      if (this.applyQuickPlace(this.availableInventory) > 0) {
        hudDirty = true;
      }
    }
    for (const unit of this.units) {
      if (unit.autoUpgrade && this.upgradeUnit(unit, true)) {
        hudDirty = true;
      }
    }

    return hudDirty;
  }

  private executeLineAttack(
    unit: PlacedUnit,
    range: number,
    damage: number,
    element: ElementType,
    color: string
  ) {
    const endX = unit.x + Math.cos(unit.facingAngle) * range;
    const endY = unit.y + Math.sin(unit.facingAngle) * range;

    this.effects.push({
      id: this.nextId('fx'),
      kind: 'line',
      x: unit.x,
      y: unit.y - 4,
      x2: endX,
      y2: endY,
      radius: 18,
      color,
      life: 0.16,
      maxLife: 0.16,
    });

    const hits = this.enemies.filter(
      (e) => pointToSegmentDist(e.x, e.y, unit.x, unit.y, endX, endY) <= e.radius + 16
    );
    const cfg = UNIT_MAP[unit.configId];
    const evoDotBonus = unit.evolved ? (cfg?.evolve?.dotMultBonus ?? 1) : 1;
    for (const enemy of hits) {
      this.applyDirectDamage(enemy, damage, element, unit.instanceId);
      if (cfg?.dotType && cfg.dotMult && cfg.dotDuration && enemy.hp > 0) {
        this.applyDot(enemy, cfg.dotType, damage, cfg.dotMult * evoDotBonus, cfg.dotDuration, unit.instanceId);
      }
    }
  }

  private executeConeAttack(
    unit: PlacedUnit,
    range: number,
    damage: number,
    element: ElementType,
    color: string
  ) {
    const halfArc = 0.65; // ~75 deg total cone
    this.effects.push({
      id: this.nextId('fx'),
      kind: 'cone',
      x: unit.x,
      y: unit.y,
      angle: unit.facingAngle,
      radius: range,
      color,
      life: 0.18,
      maxLife: 0.18,
    });

    const hits = this.enemies.filter((e) => {
      const dist = Math.hypot(e.x - unit.x, e.y - unit.y);
      if (dist > range + e.radius) return false;
      const ang = Math.atan2(e.y - unit.y, e.x - unit.x);
      return Math.abs(normalizeAngle(ang - unit.facingAngle)) <= halfArc;
    });

    const cfg = UNIT_MAP[unit.configId];
    const evoDotBonus = unit.evolved ? (cfg?.evolve?.dotMultBonus ?? 1) : 1;
    for (const enemy of hits) {
      this.applyDirectDamage(enemy, damage, element, unit.instanceId);
      if (cfg?.dotType && cfg.dotMult && cfg.dotDuration && enemy.hp > 0) {
        this.applyDot(enemy, cfg.dotType, damage, cfg.dotMult * evoDotBonus, cfg.dotDuration, unit.instanceId);
      }
    }
  }

  private grantWaveClearIncome() {
    const bonus = WAVES[this.wave - 1]?.clearBonus ?? 80 + this.wave * 15;
    let farmTotal = 0;
    for (const unit of this.units) {
      const cfg = UNIT_MAP[unit.configId];
      if (cfg?.role === 'Farm') {
        const stats = getUnitStatsAtLevel(
          cfg,
          unit.level,
          unit.trait,
          unit.shiny,
          0,
          unit.stars,
          unit.evolved,
          unit.trait2
        );
        farmTotal += stats.farmGoldPerWave;
        this.addFloatingText(unit.x, unit.y - 18, `+${stats.farmGoldPerWave}G`, '#ffce60');
      }
    }
    this.gold += bonus + farmTotal;
    sfx.playWaveClear();
    this.addFloatingText(400, 120, `WAVE ${this.wave} CLEAR! +${bonus}G`, '#ffce60');
  }

  private triggerBossSkill(boss: ActiveEnemy) {
    const isMagma = boss.configId === 'boss_magma';
    const isFrost = boss.configId === 'boss_frost';
    const radius = isFrost ? 165 : isMagma ? 150 : 130;
    const stunDur = isFrost ? 2.8 : isMagma ? 2.2 : 2.0;
    const fxColor = isFrost ? '#7df9ff' : isMagma ? '#ff6f00' : '#b470ff';
    const title = isFrost ? 'ABSOLUTE ZERO!' : isMagma ? 'MAGMA ERUPTION!' : 'ABYSSAL ROAR!';

    this.effects.push({
      id: this.nextId('fx'),
      kind: 'circle',
      x: boss.x,
      y: boss.y,
      radius,
      color: fxColor,
      life: 0.4,
      maxLife: 0.4,
    });
    this.addFloatingText(boss.x, boss.y - 26, title, fxColor);

    for (const unit of this.units) {
      if (Math.hypot(unit.x - boss.x, unit.y - boss.y) <= radius) {
        unit.stunTimer = Math.max(unit.stunTimer, stunDur);
        this.addFloatingText(unit.x, unit.y - 18, isFrost ? 'FROZEN!' : 'STUN!', fxColor);
      }
    }

    const minionIds = isFrost
      ? ['slime', 'slime']
      : isMagma
        ? ['golem', 'wolf']
        : ['wolf', 'wolf'];
    const infScale = this.wave > WAVES.length ? Math.pow(1.18, this.wave - WAVES.length) : 1;

    minionIds.forEach((mId, i) => {
      const mCfg = ENEMY_MAP[mId];
      if (!mCfg) return;
      const hp = Math.round(mCfg.maxHp * this.map.difficultyMult * infScale);
      this.enemies.push({
        instanceId: this.nextId('enemy'),
        configId: mCfg.id,
        name: mCfg.name,
        element: mCfg.element,
        hp,
        maxHp: hp,
        baseSpeed: mCfg.speed,
        speed: mCfg.speed,
        reward: Math.round(mCfg.reward * this.map.difficultyMult),
        damageToBase: mCfg.damageToBase,
        radius: mCfg.radius,
        color: mCfg.color,
        isBoss: false,
        x: boss.x + (i === 0 ? -8 : 8),
        y: boss.y,
        waypointIndex: boss.waypointIndex,
        distanceTraveled: boss.distanceTraveled,
        slowTimer: 0,
        slowFactor: 1,
        dots: [],
        hitFlashTimer: 0,
        bossSkillTimer: 0,
      });
    });
  }

  private spawnEnemy(enemyId: string) {
    const resolvedId =
      enemyId === 'boss'
        ? this.map.id === 'magma_core'
          ? 'boss_magma'
          : this.map.id === 'frost_pass'
            ? 'boss_frost'
            : 'boss'
        : enemyId;
    const cfg = ENEMY_MAP[resolvedId];
    if (!cfg) return;
    const start = this.worldWaypoints[0];
    const infScale =
      this.mode === 'tower'
        ? Math.pow(1.24, Math.max(0, this.wave - 1))
        : this.mode === 'challenge'
          ? 1.6
          : this.wave > WAVES.length
            ? Math.pow(1.18, this.wave - WAVES.length)
            : 1;
    const hpMult = this.map.difficultyMult * infScale;
    const scaledHp = Math.round(cfg.maxHp * hpMult);
    const enemySpeed = this.mode === 'challenge' ? Math.round(cfg.speed * 1.45) : cfg.speed;

    this.enemies.push({
      instanceId: this.nextId('enemy'),
      configId: cfg.id,
      name: cfg.name,
      element: cfg.element,
      hp: scaledHp,
      maxHp: scaledHp,
      baseSpeed: enemySpeed,
      speed: enemySpeed,
      reward: Math.round(cfg.reward * this.map.difficultyMult),
      damageToBase: cfg.damageToBase,
      radius: cfg.radius,
      color: cfg.color,
      isBoss: Boolean(cfg.isBoss),
      x: start.x,
      y: start.y,
      waypointIndex: 0,
      distanceTraveled: 0,
      slowTimer: 0,
      slowFactor: 1,
      dots: [],
      hitFlashTimer: 0,
      bossSkillTimer: 5.5,
    });
  }

  private findTarget(unit: PlacedUnit, range: number): ActiveEnemy | null {
    const inRange = this.enemies.filter(
      (e) => Math.hypot(e.x - unit.x, e.y - unit.y) <= range
    );
    if (inRange.length === 0) return null;

    if (unit.targetMode === 'Strongest') {
      return inRange.reduce((best, cur) => (cur.hp > best.hp ? cur : best));
    }
    if (unit.targetMode === 'Closest') {
      return inRange.reduce((best, cur) => {
        const dCur = Math.hypot(cur.x - unit.x, cur.y - unit.y);
        const dBest = Math.hypot(best.x - unit.x, best.y - unit.y);
        return dCur < dBest ? cur : best;
      });
    }
    return inRange.reduce((best, cur) =>
      cur.distanceTraveled > best.distanceTraveled ? cur : best
    );
  }

  private resolveProjectileHit(proj: Projectile, directTarget?: ActiveEnemy) {
    if (proj.aoeRadius) {
      this.effects.push({
        id: this.nextId('fx'),
        kind: 'circle',
        x: proj.targetX,
        y: proj.targetY,
        radius: proj.aoeRadius,
        color: proj.color,
        life: 0.25,
        maxLife: 0.25,
      });

      const targets = this.enemies.filter(
        (e) => Math.hypot(e.x - proj.targetX, e.y - proj.targetY) <= proj.aoeRadius!
      );
      for (const enemy of targets) {
        this.applyDirectDamage(
          enemy,
          proj.damage,
          proj.element,
          proj.sourceUnitId,
          proj.slowPercent,
          proj.slowDuration
        );
        if (proj.dotType && proj.dotMult && proj.dotDuration && enemy.hp > 0) {
          this.applyDot(
            enemy,
            proj.dotType,
            proj.damage,
            proj.dotMult,
            proj.dotDuration,
            proj.sourceUnitId
          );
        }
      }
      return;
    }

    if (directTarget) {
      this.applyDirectDamage(
        directTarget,
        proj.damage,
        proj.element,
        proj.sourceUnitId,
        proj.slowPercent,
        proj.slowDuration
      );
      if (proj.dotType && proj.dotMult && proj.dotDuration && directTarget.hp > 0) {
        this.applyDot(
          directTarget,
          proj.dotType,
          proj.damage,
          proj.dotMult,
          proj.dotDuration,
          proj.sourceUnitId
        );
      }
    }
  }

  private applyDot(
    enemy: ActiveEnemy,
    type: DotType,
    baseDamage: number,
    mult: number,
    duration: number,
    sourceUnitId: string
  ) {
    const dps = (baseDamage * mult) / duration;
    const slowFactor = type === 'moonlit' ? 0.9 : 1;
    const existing = enemy.dots.find((d) => d.type === type);
    if (existing) {
      existing.dps = Math.max(existing.dps, dps);
      existing.remaining = duration;
    } else {
      enemy.dots.push({ type, dps, remaining: duration, slowFactor, sourceUnitId });
      this.addFloatingText(enemy.x, enemy.y - enemy.radius - 14, type.toUpperCase(), DOT_COLORS[type]);
    }
  }

  private applyDirectDamage(
    enemy: ActiveEnemy,
    baseDamage: number,
    element: ElementType,
    sourceUnitId: string,
    slowPercent?: number,
    slowDuration?: number
  ) {
    const mult = getElementMultiplier(element, enemy.element);
    const finalDamage = Math.round(baseDamage * mult);
    const actualDamage = Math.min(enemy.hp, finalDamage);
    enemy.hp -= finalDamage;
    enemy.hitFlashTimer = 0.08;

    this.totalDamageDealt += Math.max(0, actualDamage);
    const sourceUnit = this.units.find((u) => u.instanceId === sourceUnitId);
    if (sourceUnit) {
      sourceUnit.damageDealt += Math.max(0, actualDamage);
    }

    if (slowPercent && slowDuration) {
      enemy.slowFactor = Math.min(enemy.slowFactor, 1 - slowPercent);
      enemy.slowTimer = Math.max(enemy.slowTimer, slowDuration);
    }

    const textColor = mult > 1 ? '#ffce60' : mult < 1 ? '#a69ec4' : '#ffffff';
    this.addFloatingText(enemy.x, enemy.y - enemy.radius - 4, formatCompactNumber(finalDamage), textColor);

    if (enemy.hp <= 0) {
      const idx = this.enemies.indexOf(enemy);
      if (idx !== -1) {
        this.enemies.splice(idx, 1);
        this.gold += enemy.reward;
        this.totalKills += 1;
        this.addFloatingText(enemy.x, enemy.y - 16, `+${enemy.reward}G`, '#58d68d');
        if (sourceUnit) sourceUnit.kills += 1;
      }
    }
  }

  private addFloatingText(x: number, y: number, text: string, color: string) {
    this.floatingTexts.push({
      id: this.nextId('ft'),
      x,
      y,
      text,
      color,
      life: 0.75,
      maxLife: 0.75,
    });
  }
}

function pointToSegmentDist(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
