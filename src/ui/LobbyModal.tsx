import { useEffect, useMemo, useState } from 'react';
import { sfx } from '../audio/sfx';
import { BATTLE_PASS_TIERS, getPlayerLevel, PREMIUM_BP_COST_GEMS } from '../config/battlepass';
import { ELEMENT_COLORS, getElementMultiplier } from '../config/elements';
import { ENEMY_MAP } from '../config/enemies';
import { MAPS } from '../config/maps';
import { getEnemySpriteUrl, getUnitSpriteUrl } from '../config/sprites';
import { TRAIT_MAP } from '../config/traits';
import { getUnitStatsAtLevel, RARITY_COLORS, UNIT_CONFIGS, UNIT_MAP } from '../config/units';
import { CloudLeaderboardRow, fetchGlobalLeaderboard } from '../store/cloudStore';
import {
  ACHIEVEMENTS,
  BannerType,
  BOOST_ITEMS,
  DAILY_MISSIONS,
  EVOLVE_COST_GEMS,
  getClaimableCounts,
  getSummonCost,
  getUnitSellGems,
  INDEX_REWARDS,
  InstantRerollResult,
  MAX_STARS,
  PITY_THRESHOLD,
  DAILY_BOSS_MAX_ATTEMPTS,
  SummonCount,
  UNLOCK_3X_GEMS,
} from '../store/playerStore';
import { ActiveBoosts, ElementType, OwnedUnit, PlayerProfile, Rarity } from '../types/game';
import { TraitRerollPanel } from './TraitRerollPanel';

const RARITY_ORDER: Record<Rarity, number> = {
  Secret: 0,
  Mythic: 1,
  Epic: 2,
  Rare: 3,
};

interface LobbyModalProps {
  profile: PlayerProfile;
  canEditLoadout: boolean;
  initialTab?: LobbyTab;
  onClose: () => void;
  onSummon: (
    count: SummonCount,
    banner: BannerType,
    autoSellRarities: Rarity[]
  ) => { results: OwnedUnit[]; autoSoldCount: number; autoSoldGems: number } | null;
  onRerollTrait: (uid: string) => OwnedUnit | null;
  onInstantRerollTrait: (
    uid: string,
    maxRolls: number,
    stopCheck?: (unit: OwnedUnit) => boolean
  ) => InstantRerollResult | null;
  onFuseDupe: (uid: string) => void;
  onEvolveUnit: (uid: string) => void;
  onToggleEquip: (uid: string) => void;
  onToggleLock: (uid: string) => void;
  onTransferShiny: (uid: string) => void;
  onSellUnits: (uids: string[]) => { gemsEarned: number; soldCount: number } | null;
  onClaimMission: (missionId: string) => void;
  onClaimAchievement: (achievementId: string) => void;
  onClaimIndexReward: (rewardId: string) => void;
  onSavePreset: (name: string) => void;
  onLoadPreset: (idx: number) => void;
  onDeletePreset: (idx: number) => void;
  onBuyBoost: (boostId: keyof ActiveBoosts) => void;
  onUnlockSpeed3x: () => void;
  onBuyPremiumBp: () => void;
  onBuyShopTokens: (amount: number, costGems: number) => void;
  onBuyBpXp: (xpAmount: number, costGems: number) => void;
  onRecordPvp: (won: boolean, gemsReward: number, ratingDelta: number) => void;
  onClaimBpTier: (tier: number, isPremium?: boolean) => void;
  onClaimAllBp: () => void;
  onRecordDailyBoss: (damage: number, gemsReward: number, tokensReward: number) => void;
  onRecordEndlessFloor: (floor: number, gemsReward: number, tokensReward: number) => void;
  onCreateOrRenameGuild: (name: string) => void;
  onGuildCheckIn: () => void;
  onRedeemCode: (code: string) => { message: string; ok: boolean };
}

export type LobbyTab =
  | 'gacha'
  | 'inventory'
  | 'traits'
  | 'battlepass'
  | 'shop'
  | 'events'
  | 'pvp'
  | 'missions'
  | 'achievements'
  | 'index'
  | 'guide';

export function LobbyModal({
  profile,
  canEditLoadout,
  initialTab = 'gacha',
  onClose,
  onSummon,
  onRerollTrait,
  onInstantRerollTrait,
  onFuseDupe,
  onEvolveUnit,
  onToggleEquip,
  onToggleLock,
  onTransferShiny,
  onSellUnits,
  onClaimMission,
  onClaimAchievement,
  onClaimIndexReward,
  onSavePreset,
  onLoadPreset,
  onDeletePreset,
  onBuyBoost,
  onUnlockSpeed3x,
  onBuyPremiumBp,
  onBuyShopTokens,
  onBuyBpXp,
  onRecordPvp,
  onClaimBpTier,
  onClaimAllBp,
  onRecordDailyBoss,
  onRecordEndlessFloor,
  onCreateOrRenameGuild,
  onGuildCheckIn,
  onRedeemCode,
}: LobbyModalProps) {
  const normalizeTab = (t: LobbyTab): LobbyTab => (t === 'achievements' ? 'missions' : t);
  const [tab, setTab] = useState<LobbyTab>(() => normalizeTab(initialTab));
  const [banner, setBanner] = useState<BannerType>('standard');
  const [lastResults, setLastResults] = useState<OwnedUnit[]>([]);
  const [autoSellRare, setAutoSellRare] = useState(false);
  const [autoSellEpic, setAutoSellEpic] = useState(false);
  const [autoSellMsg, setAutoSellMsg] = useState<string | null>(null);
  const [selectedUids, setSelectedUids] = useState<string[]>([]);
  const [sellFeedback, setSellFeedback] = useState<string | null>(null);
  const [presetName, setPresetName] = useState('');
  const [pvpResult, setPvpResult] = useState<{
    won: boolean;
    mapName: string;
    enemyElement: ElementType;
    yourPower: number;
    rivalPower: number;
    rivalUnits: string[];
    gemsEarned: number;
    ratingDelta: number;
  } | null>(null);
  const [codeInput, setCodeInput] = useState('');
  const [codeFeedback, setCodeFeedback] = useState<{ message: string; ok: boolean } | null>(null);
  const [traitTargetUid, setTraitTargetUid] = useState<string | null>(null);
  const [globalLeaderboard, setGlobalLeaderboard] = useState<CloudLeaderboardRow[]>([]);
  const [invSearch, setInvSearch] = useState('');
  const [invRarity, setInvRarity] = useState<'ALL' | Rarity>('ALL');
  const [invElement, setInvElement] = useState<'ALL' | ElementType>('ALL');
  const [invShinyOnly, setInvShinyOnly] = useState(false);
  const [invLockedOnly, setInvLockedOnly] = useState(false);
  const [guildNameInput, setGuildNameInput] = useState('');
  const [eventLog, setEventLog] = useState<string | null>(null);
  const [endlessFloorInput, setEndlessFloorInput] = useState<number>(() =>
    Math.max(1, (profile.bestInfiniteWave ?? 0) + 1)
  );

  useEffect(() => {
    setTab(normalizeTab(initialTab));
  }, [initialTab]);

  useEffect(() => {
    if (tab === 'pvp') {
      void fetchGlobalLeaderboard().then(setGlobalLeaderboard);
    }
  }, [tab]);

  const claimCounts = useMemo(() => getClaimableCounts(profile), [profile]);

  const sortedInventory = useMemo(() => {
    const equippedSet = new Set(profile.loadoutIds);
    return [...profile.inventory].sort((a, b) => {
      const aEq = equippedSet.has(a.uid) ? 0 : 1;
      const bEq = equippedSet.has(b.uid) ? 0 : 1;
      if (aEq !== bEq) return aEq - bEq;

      const aCfg = UNIT_MAP[a.configId];
      const bCfg = UNIT_MAP[b.configId];
      const aRank = aCfg ? RARITY_ORDER[aCfg.rarity] : 99;
      const bRank = bCfg ? RARITY_ORDER[bCfg.rarity] : 99;
      if (aRank !== bRank) return aRank - bRank;

      if (a.shiny !== b.shiny) return a.shiny ? -1 : 1;
      if (a.stars !== b.stars) return b.stars - a.stars;
      return (aCfg?.name ?? '').localeCompare(bCfg?.name ?? '');
    });
  }, [profile.inventory, profile.loadoutIds]);

  const selectedSellGems = useMemo(() => {
    const selSet = new Set(selectedUids);
    return profile.inventory
      .filter((u) => selSet.has(u.uid) && !profile.loadoutIds.includes(u.uid) && !u.locked)
      .reduce((sum, u) => sum + getUnitSellGems(u), 0);
  }, [profile.inventory, profile.loadoutIds, selectedUids]);

  const toggleSelectUid = (uid: string) => {
    const targetUnit = profile.inventory.find((u) => u.uid === uid);
    if (profile.loadoutIds.includes(uid) || targetUnit?.locked) return;
    setSellFeedback(null);
    setSelectedUids((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const selectByRarity = (rarity: Rarity) => {
    setSellFeedback(null);
    const matching = profile.inventory
      .filter(
        (u) =>
          !profile.loadoutIds.includes(u.uid) &&
          !u.locked &&
          UNIT_MAP[u.configId]?.rarity === rarity
      )
      .map((u) => u.uid);
    setSelectedUids((prev) => Array.from(new Set([...prev, ...matching])));
  };

  const handleSellSelected = () => {
    const res = onSellUnits(selectedUids);
    if (res) {
      setSelectedUids([]);
      setSellFeedback(`ขาย ${res.soldCount} ตัว ได้รับ +${res.gemsEarned} Gems!`);
    }
  };

  const handlePull = (count: SummonCount) => {
    const autoSell: Rarity[] = [];
    if (autoSellRare) autoSell.push('Rare');
    if (autoSellEpic) autoSell.push('Epic');
    const res = onSummon(count, banner, autoSell);
    if (res) {
      setLastResults(res.results);
      setAutoSellMsg(
        res.autoSoldCount > 0
          ? `Auto-Sell ขาย ${res.autoSoldCount} ตัวอัตโนมัติ (+${res.autoSoldGems} Gems)`
          : null
      );
      const hasHigh = res.results.some((u) => {
        const r = UNIT_MAP[u.configId]?.rarity;
        return r === 'Mythic' || r === 'Secret';
      });
      sfx.playSummon(hasHigh);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(10, 8, 16, 0.85)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 50,
        padding: '16px',
      }}
    >
      <div
        className="pixel-box"
        style={{
          width: 'min(1080px, 100%)',
          height: 'min(660px, 92vh)',
          display: 'flex',
          flexDirection: 'column',
          padding: '12px',
          gap: '10px',
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', gap: '5px', overflowX: 'auto', flex: 1, minWidth: 0, whiteSpace: 'nowrap' }}>
            <button
              className="pixel-btn"
              style={{ background: tab === 'gacha' ? '#9b59b6' : '#3a3452' }}
              onClick={() => setTab('gacha')}
            >
              SUMMON
            </button>
            <button
              className="pixel-btn"
              style={{ background: tab === 'inventory' ? '#468cff' : '#3a3452' }}
              onClick={() => setTab('inventory')}
            >
              TEAM & FUSE ({profile.inventory.length})
            </button>
            <button
              className="pixel-btn"
              style={{ background: tab === 'traits' ? '#c77dff' : '#3a3452', color: tab === 'traits' ? '#0a0810' : '#fff', textShadow: tab === 'traits' ? 'none' : undefined }}
              onClick={() => setTab('traits')}
            >
              TRAITS
            </button>
            <button
              className="pixel-btn"
              style={{ background: tab === 'battlepass' ? '#58d68d' : '#3a3452', color: tab === 'battlepass' ? '#0a0810' : '#fff', textShadow: tab === 'battlepass' ? 'none' : undefined }}
              onClick={() => setTab('battlepass')}
            >
              PASS (LV.{getPlayerLevel(profile.xp).level})
              {claimCounts.bpCount > 0 && (
                <span style={{ marginLeft: '5px', background: '#e8424e', color: '#fff', padding: '0 4px', fontSize: '10px', border: '1px solid #0a0810' }}>
                  {claimCounts.bpCount}
                </span>
              )}
            </button>
            <button
              className="pixel-btn"
              style={{ background: tab === 'shop' ? '#ffce60' : '#3a3452', color: tab === 'shop' ? '#0a0810' : '#fff', textShadow: tab === 'shop' ? 'none' : undefined }}
              onClick={() => setTab('shop')}
            >
              🛒 SHOP
            </button>
            <button
              className="pixel-btn"
              style={{ background: tab === 'events' ? '#ff7043' : '#3a3452' }}
              onClick={() => setTab('events')}
            >
              🏰 RAID / GUILD
            </button>
            <button
              className="pixel-btn"
              style={{ background: tab === 'pvp' ? '#e8424e' : '#3a3452' }}
              onClick={() => setTab('pvp')}
            >
              PVP 1V1 ({profile.pvpRating})
            </button>
            <button
              className="pixel-btn"
              style={{ background: tab === 'missions' ? '#38aa54' : '#3a3452' }}
              onClick={() => setTab('missions')}
            >
              MISSIONS & CODES
              {claimCounts.missionsTabCount > 0 && (
                <span style={{ marginLeft: '5px', background: '#e8424e', color: '#fff', padding: '0 4px', fontSize: '10px', border: '1px solid #0a0810' }}>
                  {claimCounts.missionsTabCount}
                </span>
              )}
            </button>
            <button
              className="pixel-btn"
              style={{ background: tab === 'index' ? '#e67e22' : '#3a3452' }}
              onClick={() => setTab('index')}
            >
              INDEX ({profile.unlockedUnitIds.length}/{UNIT_CONFIGS.length})
              {claimCounts.indexCount > 0 && (
                <span style={{ marginLeft: '5px', background: '#e8424e', color: '#fff', padding: '0 4px', fontSize: '10px', border: '1px solid #0a0810' }}>
                  {claimCounts.indexCount}
                </span>
              )}
            </button>
            <button
              className="pixel-btn"
              style={{ background: tab === 'guide' ? '#7df9ff' : '#3a3452', color: tab === 'guide' ? '#0a0810' : '#fff', textShadow: tab === 'guide' ? 'none' : undefined }}
              onClick={() => setTab('guide')}
            >
              ? GUIDE
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '13px' }}>
            <span style={{ color: '#7df9ff', fontWeight: 700 }}>GEMS: {profile.gems}</span>
            <span style={{ color: '#c77dff', fontWeight: 700 }}>TOKENS: {profile.traitTokens}</span>
            <button className="pixel-btn" style={{ background: '#e8424e' }} onClick={onClose}>
              CLOSE
            </button>
          </div>
        </div>

        {/* Tab Content */}
        {tab === 'gacha' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', overflowY: 'auto' }}>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                className="pixel-btn"
                style={{ background: banner === 'standard' ? '#468cff' : '#3a3452', flex: 1 }}
                onClick={() => setBanner('standard')}
              >
                STANDARD BANNER (50💎)
              </button>
              <button
                className="pixel-btn"
                style={{
                  background: banner === 'featured' ? '#ff3b8b' : '#3a3452',
                  flex: 1,
                }}
                onClick={() => setBanner('featured')}
              >
                FEATURED: SATORU SECRET + MYTHIC UP! (60💎)
              </button>
            </div>

            <div
              style={{
                background:
                  banner === 'featured'
                    ? 'linear-gradient(135deg, #421938 0%, #1d243b 100%)'
                    : 'linear-gradient(135deg, #2b1d42 0%, #1d243b 100%)',
                border: `2px solid ${banner === 'featured' ? '#ff3b8b' : '#0a0810'}`,
                padding: '16px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '12px',
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: '18px',
                    fontWeight: 900,
                    color: banner === 'featured' ? '#ff3b8b' : '#ffce60',
                  }}
                >
                  {banner === 'featured'
                    ? 'FEATURED BANNER: LIMITLESS & DRAGON'
                    : 'STANDARD ANIME BANNER'}
                </div>
                <div style={{ fontSize: '12px', color: '#d0cae8', marginTop: '4px' }}>
                  {banner === 'featured'
                    ? 'Rates: Secret 0.8% (Satoru) • Mythic 5.2% (Natsu/Raiden UP!) • Epic 28% • Rare 66%'
                    : 'Rates: Secret 0.3% • Mythic 4% • Epic 26% • Rare 69.7% • Shiny 6%'}
                </div>
                <div style={{ fontSize: '12px', color: '#7df9ff', marginTop: '4px' }}>
                  Pity (Mythic/Secret): {profile.pityCount} / {PITY_THRESHOLD}
                  {profile.boosts.luckyPulls > 0 && (
                    <span style={{ color: '#ffce60', marginLeft: '10px' }}>
                      ★ Lucky x2 ({profile.boosts.luckyPulls})
                    </span>
                  )}
                  {profile.boosts.shinyPulls > 0 && (
                    <span style={{ color: '#58d68d', marginLeft: '10px' }}>
                      ✦ Shiny x2 ({profile.boosts.shinyPulls})
                    </span>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'flex-end' }}>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                  {([1, 10, 50, 100] as SummonCount[]).map((cnt) => {
                    const cost = getSummonCost(cnt, banner);
                    const bg =
                      cnt === 100
                        ? '#ff3b8b'
                        : cnt === 50
                          ? '#c77dff'
                          : cnt === 10
                            ? '#ffce60'
                            : '#468cff';
                    const darkText = cnt === 10 || cnt === 50;
                    return (
                      <button
                        key={cnt}
                        className="pixel-btn"
                        style={{
                          background: bg,
                          color: darkText ? '#0a0810' : '#fff',
                          textShadow: darkText ? 'none' : undefined,
                          fontSize: '12px',
                          padding: '6px 10px',
                        }}
                        disabled={profile.gems < cost}
                        onClick={() => handlePull(cnt)}
                      >
                        x{cnt} ({cost}💎)
                      </button>
                    );
                  })}
                </div>
                <div style={{ display: 'flex', gap: '12px', fontSize: '11px', color: '#d0cae8' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={autoSellRare}
                      onChange={(e) => setAutoSellRare(e.target.checked)}
                    />
                    Auto-Sell Rare (ไม่ขาย Shiny)
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={autoSellEpic}
                      onChange={(e) => setAutoSellEpic(e.target.checked)}
                    />
                    Auto-Sell Epic
                  </label>
                </div>
              </div>
            </div>

            {autoSellMsg && (
              <div
                style={{
                  background: '#1d3326',
                  border: '2px solid #38aa54',
                  padding: '6px 10px',
                  fontSize: '12px',
                  color: '#58d68d',
                  fontWeight: 700,
                }}
              >
                {autoSellMsg}
              </div>
            )}

            {lastResults.length > 0 && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
                  <span style={{ fontSize: '13px', fontWeight: 700, color: '#ffce60' }}>
                    SUMMON RESULTS ({lastResults.length}):
                  </span>
                  {lastResults.length > 10 && (
                    <div style={{ display: 'flex', gap: '8px', fontSize: '11px', fontWeight: 700 }}>
                      {(['Secret', 'Mythic', 'Epic', 'Rare'] as Rarity[]).map((r) => {
                        const c = lastResults.filter((u) => UNIT_MAP[u.configId]?.rarity === r).length;
                        return c > 0 ? (
                          <span key={r} style={{ color: RARITY_COLORS[r] }}>
                            {r}: {c}
                          </span>
                        ) : null;
                      })}
                      {lastResults.some((u) => u.shiny) && (
                        <span style={{ color: '#7df9ff' }}>
                          ✦ Shiny: {lastResults.filter((u) => u.shiny).length}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(225px, 1fr))',
                    gap: '8px',
                  }}
                >
                  {lastResults.map((item) => {
                    const cfg = UNIT_MAP[item.configId];
                    if (!cfg) return null;
                    return (
                      <div
                        key={item.uid}
                        style={{
                          background: 'var(--panel-light)',
                          border: `2px solid ${RARITY_COLORS[cfg.rarity]}`,
                          padding: '8px',
                          fontSize: '12px',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <img
                            src={getUnitSpriteUrl(item.configId, item.shiny, false)}
                            alt={cfg.name}
                            style={{ width: '32px', height: '32px', objectFit: 'contain', imageRendering: 'pixelated' }}
                          />
                          <div style={{ flex: 1 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                              <strong style={{ color: cfg.color }}>{cfg.name}</strong>
                              <span style={{ color: RARITY_COLORS[cfg.rarity], fontWeight: 800 }}>
                                {cfg.rarity}
                              </span>
                            </div>
                            <div style={{ fontSize: '11px', color: 'var(--muted)', marginTop: '3px' }}>
                              {cfg.role} •{' '}
                              <span style={{ color: ELEMENT_COLORS[cfg.element] }}>{cfg.element}</span>
                            </div>
                          </div>
                        </div>
                        {item.shiny && (
                          <div style={{ color: '#7df9ff', fontWeight: 800, marginTop: '3px' }}>
                            ★ SHINY (+15%)
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'inventory' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', overflowY: 'auto' }}>
            <div style={{ fontSize: '12px', color: 'var(--muted)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
              <div>
                ทีมที่เลือก: <strong style={{ color: '#ffce60' }}>{profile.loadoutIds.length} / 4</strong>
                {' • '}ตัวที่ใส่ทีมจะอยู่บนสุด & เรียงตามระดับ (Secret → Mythic → Epic → Rare)
                {!canEditLoadout && (
                  <span style={{ color: '#e8424e', marginLeft: '10px' }}>
                    (กด Reset ด่านก่อนเพื่อเปลี่ยนทีม)
                  </span>
                )}
              </div>
            </div>

            {/* Team Presets Bar */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '6px',
                background: '#161320',
                padding: '8px 10px',
                border: '2px solid #0a0810',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '11px', color: '#ffce60', fontWeight: 700 }}>
                  TEAM PRESETS:
                </span>
                {profile.teamPresets.map((pr, idx) => (
                  <div key={pr.name + idx} style={{ display: 'flex', gap: '2px' }}>
                    <button
                      className="pixel-btn"
                      style={{ padding: '3px 8px', fontSize: '11px', background: '#468cff' }}
                      disabled={!canEditLoadout}
                      onClick={() => onLoadPreset(idx)}
                    >
                      {pr.name} ({pr.loadoutIds.length})
                    </button>
                    <button
                      className="pixel-btn"
                      style={{ padding: '3px 5px', fontSize: '10px', background: '#574e75' }}
                      onClick={() => onDeletePreset(idx)}
                    >
                      X
                    </button>
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  placeholder="ชื่อทีม..."
                  style={{
                    width: '100px',
                    background: 'var(--panel-light)',
                    color: '#fff',
                    border: '2px solid #0a0810',
                    padding: '3px 6px',
                    fontSize: '11px',
                    fontFamily: 'inherit',
                  }}
                />
                <button
                  className="pixel-btn"
                  style={{ padding: '3px 8px', fontSize: '11px', background: '#38aa54' }}
                  onClick={() => {
                    onSavePreset(presetName);
                    setPresetName('');
                  }}
                >
                  SAVE TEAM
                </button>
              </div>
            </div>

            {/* Multi-select & Sell Bar */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '6px',
                background: '#161320',
                padding: '8px 10px',
                border: '2px solid #0a0810',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '11px', color: 'var(--muted)', fontWeight: 700 }}>
                  เลือกขายตามระดับ:
                </span>
                {(['Rare', 'Epic', 'Mythic', 'Secret'] as Rarity[]).map((r) => (
                  <button
                    key={r}
                    className="pixel-btn"
                    style={{
                      padding: '3px 8px',
                      fontSize: '11px',
                      background: '#2d2742',
                      borderColor: RARITY_COLORS[r],
                      color: RARITY_COLORS[r],
                    }}
                    onClick={() => selectByRarity(r)}
                  >
                    + {r}
                  </button>
                ))}
                {selectedUids.length > 0 && (
                  <button
                    className="pixel-btn"
                    style={{ padding: '3px 8px', fontSize: '11px', background: '#574e75' }}
                    onClick={() => setSelectedUids([])}
                  >
                    CLEAR ({selectedUids.length})
                  </button>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {sellFeedback && (
                  <span style={{ fontSize: '11px', color: '#58d68d', fontWeight: 700 }}>
                    {sellFeedback}
                  </span>
                )}
                <button
                  className="pixel-btn"
                  style={{
                    padding: '4px 10px',
                    fontSize: '11px',
                    background: selectedUids.length > 0 ? '#e8424e' : '#3a3452',
                  }}
                  disabled={selectedUids.length === 0}
                  onClick={handleSellSelected}
                >
                  SELL SELECTED ({selectedUids.length}) +{selectedSellGems} GEMS
                </button>
              </div>
            </div>

            {/* Search & Filter Bar */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '6px',
                background: '#161320',
                padding: '7px 10px',
                border: '2px solid #0a0810',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', flex: 1, minWidth: '200px' }}>
                <input
                  value={invSearch}
                  onChange={(e) => setInvSearch(e.target.value)}
                  placeholder="🔍 ค้นหาชื่อตัวละคร..."
                  style={{
                    minWidth: '140px',
                    flex: '1 1 140px',
                    maxWidth: '210px',
                    background: 'var(--panel-light)',
                    color: '#fff',
                    border: '2px solid #0a0810',
                    padding: '3px 7px',
                    fontSize: '11px',
                    fontFamily: 'inherit',
                  }}
                />
                {(['ALL', 'Secret', 'Mythic', 'Epic', 'Rare'] as const).map((r) => (
                  <button
                    key={r}
                    className="pixel-btn"
                    onClick={() => setInvRarity(r)}
                    style={{
                      padding: '2px 7px',
                      fontSize: '10px',
                      background: invRarity === r ? (r === 'ALL' ? '#468cff' : '#2d2742') : '#1c172b',
                      borderColor: r === 'ALL' ? '#0a0810' : RARITY_COLORS[r],
                      color: r === 'ALL' ? '#fff' : RARITY_COLORS[r],
                    }}
                  >
                    {r}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <select
                  value={invElement}
                  onChange={(e) => setInvElement(e.target.value as 'ALL' | ElementType)}
                  style={{
                    background: 'var(--panel-light)',
                    color: '#fff',
                    border: '2px solid #0a0810',
                    padding: '3px 6px',
                    fontSize: '11px',
                    fontFamily: 'inherit',
                  }}
                >
                  <option value="ALL">ทุกธาตุ</option>
                  {(['Fire', 'Water', 'Wind', 'Thunder', 'Light', 'Dark'] as ElementType[]).map((el) => (
                    <option key={el} value={el}>{el}</option>
                  ))}
                </select>
                <button
                  className="pixel-btn"
                  onClick={() => setInvShinyOnly((v) => !v)}
                  style={{
                    padding: '2px 7px',
                    fontSize: '10px',
                    background: invShinyOnly ? '#7df9ff' : '#262038',
                    color: invShinyOnly ? '#0a0810' : '#fff',
                    textShadow: invShinyOnly ? 'none' : undefined,
                  }}
                >
                  ✦ Shiny
                </button>
                <button
                  className="pixel-btn"
                  onClick={() => setInvLockedOnly((v) => !v)}
                  style={{
                    padding: '2px 7px',
                    fontSize: '10px',
                    background: invLockedOnly ? '#ffce60' : '#262038',
                    color: invLockedOnly ? '#0a0810' : '#fff',
                    textShadow: invLockedOnly ? 'none' : undefined,
                  }}
                >
                  🔒 Locked
                </button>
                {(invSearch || invRarity !== 'ALL' || invElement !== 'ALL' || invShinyOnly || invLockedOnly) && (
                  <button
                    className="pixel-btn"
                    onClick={() => {
                      setInvSearch('');
                      setInvRarity('ALL');
                      setInvElement('ALL');
                      setInvShinyOnly(false);
                      setInvLockedOnly(false);
                    }}
                    style={{ padding: '2px 7px', fontSize: '10px', background: '#574e75' }}
                  >
                    ล้างตัวกรอง
                  </button>
                )}
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(225px, 1fr))',
                gap: '8px',
              }}
            >
              {sortedInventory
                .filter((unit) => {
                  const cfg = UNIT_MAP[unit.configId];
                  if (!cfg) return false;
                  if (invRarity !== 'ALL' && cfg.rarity !== invRarity) return false;
                  if (invElement !== 'ALL' && cfg.element !== invElement) return false;
                  if (invShinyOnly && !unit.shiny) return false;
                  if (invLockedOnly && !unit.locked) return false;
                  if (invSearch.trim()) {
                    const q = invSearch.trim().toLowerCase();
                    const traitName = TRAIT_MAP[unit.trait]?.name.toLowerCase() ?? '';
                    if (
                      !cfg.name.toLowerCase().includes(q) &&
                      !cfg.element.toLowerCase().includes(q) &&
                      !traitName.includes(q)
                    ) {
                      return false;
                    }
                  }
                  return true;
                })
                .map((unit) => {
                const cfg = UNIT_MAP[unit.configId];
                if (!cfg) return null;
                const trait = TRAIT_MAP[unit.trait];
                const equipped = profile.loadoutIds.includes(unit.uid);
                const isSelectedForSale = !equipped && !unit.locked && selectedUids.includes(unit.uid);
                const sellValue = getUnitSellGems(unit);
                const hasUnequippedDupe =
                  unit.stars < MAX_STARS &&
                  profile.inventory.some(
                    (other) =>
                      other.uid !== unit.uid &&
                      other.configId === unit.configId &&
                      !other.locked &&
                      !profile.loadoutIds.includes(other.uid)
                  );
                const hasShinyDonor =
                  !unit.shiny &&
                  profile.inventory.some(
                    (other) =>
                      other.uid !== unit.uid &&
                      other.configId === unit.configId &&
                      other.shiny &&
                      !other.locked &&
                      !profile.loadoutIds.includes(other.uid)
                  );

                return (
                  <div
                    key={unit.uid}
                    style={{
                      background: isSelectedForSale ? '#382230' : 'var(--panel-light)',
                      border: `2px solid ${
                        equipped ? '#ffce60' : isSelectedForSale ? '#e8424e' : '#0a0810'
                      }`,
                      padding: '10px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                      fontSize: '12px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <img
                          src={getUnitSpriteUrl(unit.configId, unit.shiny, Boolean(unit.evolved))}
                          alt={cfg.name}
                          style={{ width: '32px', height: '32px', objectFit: 'contain', imageRendering: 'pixelated' }}
                        />
                        <strong style={{ color: cfg.color, fontSize: '14px' }}>
                          {unit.shiny ? '✦ ' : ''}
                          {unit.evolved ? '⚡' : ''}
                          {cfg.name}{' '}
                          {unit.evolved && cfg.evolve && (
                            <span style={{ color: '#c77dff', fontSize: '10px' }}>
                              [{cfg.evolve.title}]
                            </span>
                          )}
                          {unit.stars > 0 && (
                            <span style={{ color: '#ffce60', fontSize: '11px' }}>
                              {'★'.repeat(unit.stars)}
                            </span>
                          )}
                        </strong>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                        <span style={{ color: RARITY_COLORS[cfg.rarity], fontWeight: 800 }}>
                          {cfg.rarity}
                        </span>
                        <button
                          className="pixel-btn"
                          onClick={() => {
                            if (!unit.locked) {
                              setSelectedUids((prev) => prev.filter((id) => id !== unit.uid));
                            }
                            onToggleLock(unit.uid);
                          }}
                          style={{
                            padding: '2px 5px',
                            fontSize: '10px',
                            background: unit.locked ? '#ffce60' : '#262038',
                            color: unit.locked ? '#0a0810' : '#fff',
                            textShadow: unit.locked ? 'none' : undefined,
                          }}
                          title={unit.locked ? 'ปลดล็อกตัวละคร' : 'ล็อกตัวละคร (ห้ามขาย/ห้ามย่อย)'}
                        >
                          {unit.locked ? '🔒' : '🔓'}
                        </button>
                        {!equipped && !unit.locked && (
                          <button
                            className="pixel-btn"
                            onClick={() => toggleSelectUid(unit.uid)}
                            style={{
                              padding: '2px 6px',
                              fontSize: '10px',
                              background: isSelectedForSale ? '#e8424e' : '#262038',
                            }}
                            title={`เลือกขาย (+${sellValue} Gems)`}
                          >
                            {isSelectedForSale ? '✓ SELL' : `+${sellValue}💎`}
                          </button>
                        )}
                      </div>
                    </div>

                    <div style={{ fontSize: '11px', color: 'var(--muted)' }}>
                      {cfg.role} ({cfg.attackShape}) • Cost {cfg.cost}G •{' '}
                      <span style={{ color: ELEMENT_COLORS[cfg.element] }}>{cfg.element}</span>
                    </div>

                    <div
                      style={{
                        background: '#161320',
                        padding: '4px 6px',
                        fontSize: '11px',
                        borderLeft: `3px solid ${trait.color}`,
                      }}
                    >
                      <div>
                        <span style={{ color: trait.color, fontWeight: 700 }}>
                          Trait: {trait.name}
                        </span>{' '}
                        — {trait.description}
                      </div>
                      {unit.trait2 && unit.trait2 !== 'none' && (
                        <div style={{ color: TRAIT_MAP[unit.trait2].color, fontWeight: 700, marginTop: '2px' }}>
                          ✦ 2nd Trait: {TRAIT_MAP[unit.trait2].name} ({TRAIT_MAP[unit.trait2].description})
                        </div>
                      )}
                    </div>

                    {cfg.evolve && (unit.evolved || unit.stars >= MAX_STARS) && (
                      <div style={{ fontSize: '10px', color: '#c77dff', fontWeight: 700 }}>
                        ⚡ {unit.evolved ? `Passive: ${cfg.evolve.passiveDesc}` : `Evolve (${cfg.evolve.title}): ${cfg.evolve.passiveDesc}`}
                      </div>
                    )}

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginTop: '4px' }}>
                      <button
                        className="pixel-btn"
                        style={{
                          flex: 1,
                          padding: '4px 6px',
                          fontSize: '11px',
                          background: equipped ? '#38aa54' : '#574e75',
                        }}
                        disabled={!canEditLoadout || (!equipped && profile.loadoutIds.length >= 4)}
                        onClick={() => {
                          setSelectedUids((prev) => prev.filter((id) => id !== unit.uid));
                          onToggleEquip(unit.uid);
                        }}
                      >
                        {equipped ? 'EQUIPPED' : 'EQUIP'}
                      </button>

                      <button
                        className="pixel-btn"
                        style={{
                          flex: 1,
                          padding: '4px 6px',
                          fontSize: '11px',
                          background: '#9b59b6',
                        }}
                        onClick={() => {
                          setTraitTargetUid(unit.uid);
                          setTab('traits');
                        }}
                      >
                        TRAIT
                      </button>

                      <button
                        className="pixel-btn"
                        style={{
                          flex: 1,
                          padding: '4px 6px',
                          fontSize: '11px',
                          background: '#e67e22',
                        }}
                        disabled={!hasUnequippedDupe}
                        onClick={() => onFuseDupe(unit.uid)}
                      >
                        FUSE +★
                      </button>

                      {hasShinyDonor && (
                        <button
                          className="pixel-btn"
                          style={{
                            flex: 1,
                            padding: '4px 6px',
                            fontSize: '11px',
                            background: '#7df9ff',
                            color: '#0a0810',
                            textShadow: 'none',
                          }}
                          onClick={() => {
                            sfx.playUpgrade();
                            onTransferShiny(unit.uid);
                          }}
                          title="ย้ายสถานะ Shiny จากตัวซ้ำที่ไม่ได้ล็อกมาใส่ตัวนี้"
                        >
                          ✦ SHINY
                        </button>
                      )}

                      {unit.stars >= MAX_STARS && (
                        <button
                          className="pixel-btn"
                          style={{
                            flex: 1,
                            padding: '4px 6px',
                            fontSize: '11px',
                            background: unit.evolved ? '#3a3452' : '#c77dff',
                            color: unit.evolved ? '#a69ec4' : '#0a0810',
                            textShadow: unit.evolved ? undefined : 'none',
                          }}
                          disabled={Boolean(unit.evolved) || profile.gems < EVOLVE_COST_GEMS}
                          onClick={() => onEvolveUnit(unit.uid)}
                        >
                          {unit.evolved ? 'EVOLVED' : `EVO (${EVOLVE_COST_GEMS}💎)`}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'traits' && (
          <TraitRerollPanel
            units={sortedInventory}
            loadoutIds={profile.loadoutIds}
            traitTokens={profile.traitTokens}
            initialSelectedUid={traitTargetUid}
            onRerollTrait={onRerollTrait}
            onInstantRerollTrait={onInstantRerollTrait}
          />
        )}

        {tab === 'battlepass' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', overflowY: 'auto' }}>
            {(() => {
              const lvl = getPlayerLevel(profile.xp);
              const hasPremium = Boolean(profile.premiumBattlePass);
              const claimedPrem = profile.claimedPremiumBpTiers ?? [];
              return (
                <>
                  <div
                    style={{
                      background: hasPremium
                        ? 'linear-gradient(135deg, #3c2610 0%, #191628 100%)'
                        : 'linear-gradient(135deg, #1b3629 0%, #191628 100%)',
                      border: `2px solid ${hasPremium ? '#ffce60' : '#58d68d'}`,
                      padding: '12px 14px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '10px',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '16px', fontWeight: 900, color: hasPremium ? '#ffce60' : '#58d68d' }}>
                        PLAYER LEVEL {lvl.level} • BATTLE PASS (100 TIERS) {hasPremium ? '👑 PREMIUM' : ''}
                      </div>
                      <div style={{ fontSize: '12px', color: '#d0cae8', marginTop: '3px' }}>
                        Level XP: {lvl.currentXp}/{lvl.nextXp} • Total BP XP: <strong style={{ color: '#ffce60' }}>{profile.bpXp}</strong>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {!hasPremium ? (
                        <button
                          className="pixel-btn"
                          style={{ background: '#c77dff', color: '#0a0810', textShadow: 'none' }}
                          disabled={profile.gems < PREMIUM_BP_COST_GEMS}
                          onClick={onBuyPremiumBp}
                        >
                          👑 ปลดล็อก PREMIUM (250K 💎)
                        </button>
                      ) : (
                        <span style={{ background: '#ffce60', color: '#0a0810', padding: '5px 10px', fontSize: '11px', fontWeight: 900, border: '2px solid #0a0810' }}>
                          👑 PREMIUM PASS ACTIVE
                        </span>
                      )}
                      <button
                        className="pixel-btn"
                        style={{ background: '#ffce60', color: '#0a0810', textShadow: 'none' }}
                        onClick={onClaimAllBp}
                      >
                        CLAIM ALL READY
                      </button>
                    </div>
                  </div>

                  {/* Exclusive Unit Previews at Lv.50 & Lv.100 */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '8px' }}>
                    {[50, 100].map((exTier) => {
                      const unitId = exTier === 50 ? 'bp_valkyrie' : 'bp_chronos';
                      const cfg = UNIT_MAP[unitId];
                      if (!cfg) return null;
                      return (
                        <div
                          key={exTier}
                          style={{
                            background: 'linear-gradient(135deg, #2b1d42 0%, #161320 100%)',
                            border: `2px solid ${exTier === 100 ? '#ff3b8b' : '#ffce60'}`,
                            padding: '10px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '10px',
                          }}
                        >
                          <img
                            src={getUnitSpriteUrl(unitId, hasPremium, false)}
                            alt={cfg.name}
                            style={{ width: '42px', height: '42px', objectFit: 'contain', imageRendering: 'pixelated' }}
                          />
                          <div style={{ fontSize: '11px' }}>
                            <div style={{ fontWeight: 900, color: exTier === 100 ? '#ff3b8b' : '#ffce60' }}>
                              LV.{exTier} EXCLUSIVE: {cfg.name}
                            </div>
                            <div style={{ color: '#d0cae8', marginTop: '2px' }}>
                              Free: ร่างปกติ • <span style={{ color: '#7df9ff', fontWeight: 800 }}>Premium (250K💎): ✦ SHINY (+15%)</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(225px, 1fr))', gap: '8px' }}>
                    {BATTLE_PASS_TIERS.map((bp) => {
                      const bpXp = profile.bpXp ?? 0;
                      const claimedFreeList = profile.claimedBpTiers ?? [];
                      const unlocked = bpXp >= bp.xpRequired;
                      const claimedFree = claimedFreeList.includes(bp.tier);
                      const readyFree = unlocked && !claimedFree;
                      const isPremClaimed = claimedPrem.includes(bp.tier);
                      const readyPrem = hasPremium && unlocked && !isPremClaimed;
                      const isExclusive = Boolean(bp.exclusiveUnitId);
                      return (
                        <div
                          key={bp.tier}
                          style={{
                            background: isExclusive ? '#291c3d' : 'var(--panel-light)',
                            border: `2px solid ${readyFree || readyPrem ? '#58d68d' : isExclusive ? '#ff3b8b' : bp.tier % 10 === 0 ? '#ffce60' : '#0a0810'}`,
                            padding: '10px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '6px',
                            fontSize: '11px',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div style={{ fontWeight: 800, color: isExclusive ? '#ff3b8b' : bp.tier % 10 === 0 ? '#ffce60' : '#fff' }}>
                              {bp.label}
                            </div>
                            <span style={{ color: 'var(--muted)', fontSize: '10px' }}>
                              {Math.min(bpXp, bp.xpRequired).toLocaleString()}/{bp.xpRequired.toLocaleString()} XP
                            </span>
                          </div>

                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                            <span style={{ color: '#d0cae8' }}>
                              FREE: +{bp.rewardGems}💎 +{bp.rewardTokens}T {isExclusive ? '🎁 Unit' : ''}
                            </span>
                            <button
                              className="pixel-btn"
                              style={{
                                padding: '3px 8px',
                                fontSize: '10px',
                                background: claimedFree ? '#3a3452' : readyFree ? '#38aa54' : '#574e75',
                              }}
                              disabled={!readyFree}
                              onClick={() => onClaimBpTier(bp.tier, false)}
                            >
                              {claimedFree ? 'CLAIMED' : readyFree ? 'CLAIM' : 'LOCKED'}
                            </button>
                          </div>

                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', borderTop: '1px solid #2b2440', paddingTop: '4px' }}>
                            <span style={{ color: '#ffce60' }}>
                              👑 PREM: +{bp.premiumGems}💎 +{bp.premiumTokens}T {isExclusive ? '✦ Shiny' : ''}
                            </span>
                            <button
                              className="pixel-btn"
                              style={{
                                padding: '3px 8px',
                                fontSize: '10px',
                                background: isPremClaimed ? '#3a3452' : readyPrem ? '#ffce60' : '#43335c',
                                color: readyPrem ? '#0a0810' : '#fff',
                                textShadow: readyPrem ? 'none' : undefined,
                              }}
                              disabled={!readyPrem}
                              onClick={() => onClaimBpTier(bp.tier, true)}
                            >
                              {!hasPremium ? 'NO PASS' : isPremClaimed ? 'CLAIMED' : readyPrem ? 'CLAIM 👑' : 'LOCKED'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              );
            })()}
          </div>
        )}

        {tab === 'shop' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', overflowY: 'auto' }}>
            <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
              ร้านค้าเพชร (Gem Shop): ปลดล็อกฟีเจอร์ถาวร, Battle Pass, Trait Tokens และยา Boost
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(225px, 1fr))', gap: '8px' }}>
              {/* 3x Speed Unlock */}
              <div
                style={{
                  background: 'var(--panel-light)',
                  border: `2px solid ${profile.unlockedSpeed3x ? '#58d68d' : '#c77dff'}`,
                  padding: '12px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '10px',
                }}
              >
                <div>
                  <div style={{ fontWeight: 800, fontSize: '14px', color: '#c77dff' }}>
                    ⏩ ปลดล็อกความเร็ว 3x (ถาวร)
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--muted)', marginTop: '3px' }}>
                    เร่งสปีดการต่อสู้และฟาร์มได้สูงสุด 3x ตลอดกาล
                  </div>
                </div>
                <button
                  className="pixel-btn"
                  style={{ background: profile.unlockedSpeed3x ? '#38aa54' : '#9b59b6' }}
                  disabled={Boolean(profile.unlockedSpeed3x) || profile.gems < UNLOCK_3X_GEMS}
                  onClick={onUnlockSpeed3x}
                >
                  {profile.unlockedSpeed3x ? 'UNLOCKED ✓' : `BUY (${UNLOCK_3X_GEMS.toLocaleString()}💎)`}
                </button>
              </div>

              {/* Premium Battle Pass */}
              <div
                style={{
                  background: 'var(--panel-light)',
                  border: `2px solid ${profile.premiumBattlePass ? '#58d68d' : '#ffce60'}`,
                  padding: '12px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '10px',
                }}
              >
                <div>
                  <div style={{ fontWeight: 800, fontSize: '14px', color: '#ffce60' }}>
                    👑 Premium Battle Pass
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--muted)', marginTop: '3px' }}>
                    รับรางวัลสาย Premium 100 ขั้น + Exclusive Lv.50 & Lv.100 ร่าง Shiny!
                  </div>
                </div>
                <button
                  className="pixel-btn"
                  style={{
                    background: profile.premiumBattlePass ? '#38aa54' : '#ffce60',
                    color: profile.premiumBattlePass ? '#fff' : '#0a0810',
                    textShadow: profile.premiumBattlePass ? undefined : 'none',
                  }}
                  disabled={Boolean(profile.premiumBattlePass) || profile.gems < PREMIUM_BP_COST_GEMS}
                  onClick={onBuyPremiumBp}
                >
                  {profile.premiumBattlePass ? 'UNLOCKED ✓' : 'BUY (250K 💎)'}
                </button>
              </div>

              {/* Trait Tokens Packs */}
              <div
                style={{
                  background: 'var(--panel-light)',
                  border: '2px solid #0a0810',
                  padding: '12px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '10px',
                }}
              >
                <div>
                  <div style={{ fontWeight: 800, fontSize: '14px', color: '#c77dff' }}>
                    🔮 Trait Tokens x25
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--muted)', marginTop: '3px' }}>
                    ใช้สุ่ม Trait เทพให้ตัวละครในหน้า TRAITS
                  </div>
                </div>
                <button
                  className="pixel-btn"
                  style={{ background: '#468cff' }}
                  disabled={profile.gems < 1500}
                  onClick={() => onBuyShopTokens(25, 1500)}
                >
                  BUY (1,500💎)
                </button>
              </div>

              <div
                style={{
                  background: 'var(--panel-light)',
                  border: '2px solid #0a0810',
                  padding: '12px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '10px',
                }}
              >
                <div>
                  <div style={{ fontWeight: 800, fontSize: '14px', color: '#ff3b8b' }}>
                    🔮 Trait Tokens x100
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--muted)', marginTop: '3px' }}>
                    แพ็คใหญ่สุดคุ้ม ประหยัดเพชรกว่าเดิม
                  </div>
                </div>
                <button
                  className="pixel-btn"
                  style={{ background: '#468cff' }}
                  disabled={profile.gems < 5500}
                  onClick={() => onBuyShopTokens(100, 5500)}
                >
                  BUY (5,500💎)
                </button>
              </div>

              {/* Battle Pass XP */}
              <div
                style={{
                  background: 'var(--panel-light)',
                  border: '2px solid #0a0810',
                  padding: '12px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '10px',
                }}
              >
                <div>
                  <div style={{ fontWeight: 800, fontSize: '14px', color: '#58d68d' }}>
                    ⚡ Battle Pass +2,500 XP
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--muted)', marginTop: '3px' }}>
                    เร่งเลเวล Battle Pass ให้ถึง Lv.50 / Lv.100 ไวขึ้น
                  </div>
                </div>
                <button
                  className="pixel-btn"
                  style={{ background: '#38aa54' }}
                  disabled={profile.gems < 3000}
                  onClick={() => onBuyBpXp(2500, 3000)}
                >
                  BUY (3,000💎)
                </button>
              </div>
            </div>

            <strong style={{ color: '#ffce60', fontSize: '13px', marginTop: '4px' }}>ยา BOOST ชั่วคราว</strong>
            <div style={{ display: 'grid', gap: '8px' }}>
              {BOOST_ITEMS.map((item) => {
                const activeCount = profile.boosts[item.id];
                return (
                  <div
                    key={item.id}
                    style={{
                      background: 'var(--panel-light)',
                      border: `2px solid ${activeCount > 0 ? item.color : '#0a0810'}`,
                      padding: '12px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '10px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 800, fontSize: '14px', color: item.color }}>
                        {item.name}
                        {activeCount > 0 && (
                          <span style={{ color: '#fff', fontSize: '11px', marginLeft: '8px' }}>
                            (คงเหลือ: {activeCount})
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--muted)', marginTop: '3px' }}>
                        {item.description}
                      </div>
                    </div>
                    <button
                      className="pixel-btn"
                      style={{ background: '#468cff' }}
                      disabled={profile.gems < item.costGems}
                      onClick={() => onBuyBoost(item.id)}
                    >
                      BUY ({item.costGems}💎)
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'events' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', overflowY: 'auto' }}>
            {(() => {
              const today = new Date().toISOString().slice(0, 10);
              const dailyBoss = profile.dailyBoss ?? { date: today, attemptsUsed: 0, bestDamage: 0 };
              const attemptsUsed = dailyBoss.date === today ? dailyBoss.attemptsUsed : 0;
              const attemptsLeft = Math.max(0, DAILY_BOSS_MAX_ATTEMPTS - attemptsUsed);
              const guild = profile.guild ?? { name: '', level: 1, xp: 0, lastCheckInDate: '' };
              const guildCheckedIn = guild.lastCheckInDate === today;
              const equipped = profile.loadoutIds
                .map((id) => profile.inventory.find((u) => u.uid === id))
                .filter((u): u is OwnedUnit => Boolean(u));
              const teamPower = equipped.reduce((sum, u) => {
                const cfg = UNIT_MAP[u.configId];
                if (!cfg) return sum;
                const st = getUnitStatsAtLevel(cfg, 4, u.trait, u.shiny, 0, u.stars, Boolean(u.evolved), u.trait2);
                const dps = cfg.role === 'DPS' ? st.damage / Math.max(0.25, st.cooldown) : 65;
                return sum + Math.round(dps);
              }, 0);
              const bestFloor = profile.bestInfiniteWave ?? 0;
              const currentFloor = Math.max(1, endlessFloorInput);
              const reqPower = Math.round(280 * Math.pow(1.22, currentFloor - 1));
              const guildNextXp = guild.level * 120;

              return (
                <>
                  {eventLog && (
                    <div
                      style={{
                        background: '#1d3326',
                        border: '2px solid #38aa54',
                        padding: '8px 12px',
                        fontSize: '12px',
                        color: '#58d68d',
                        fontWeight: 700,
                      }}
                    >
                      {eventLog}
                    </div>
                  )}

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '10px' }}>
                    {/* Daily Boss Card */}
                    <div
                      style={{
                        background: 'linear-gradient(135deg, #3f1826 0%, #191628 100%)',
                        border: '2px solid #ff5d47',
                        padding: '12px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ fontSize: '15px', color: '#ffce60' }}>🐉 DAILY BOSS RAID</strong>
                        <span style={{ fontSize: '11px', color: attemptsLeft > 0 ? '#58d68d' : '#e8424e', fontWeight: 800 }}>
                          รอบวันนี้: {attemptsLeft}/{DAILY_BOSS_MAX_ATTEMPTS}
                        </span>
                      </div>
                      <div style={{ fontSize: '11px', color: '#d0cae8', lineHeight: 1.5 }}>
                        พลังทีมของคุณ: <strong style={{ color: '#7df9ff' }}>{teamPower.toLocaleString()} PWR</strong><br />
                        ดาเมจสูงสุดวันนี้: <strong style={{ color: '#ffce60' }}>{(dailyBoss.date === today ? dailyBoss.bestDamage : 0).toLocaleString()}</strong>
                      </div>
                      <button
                        className="pixel-btn"
                        disabled={attemptsLeft <= 0 || equipped.length === 0}
                        style={{ background: attemptsLeft > 0 ? '#e8424e' : '#3a3452', padding: '8px', fontSize: '12px' }}
                        onClick={() => {
                          const dmg = Math.round(teamPower * 28 * (0.9 + Math.random() * 0.25));
                          const gemsReward = Math.min(1200, Math.max(80, Math.round(dmg / 90)));
                          const tokensReward = Math.min(25, Math.max(2, Math.floor(dmg / 1500)));
                          onRecordDailyBoss(dmg, gemsReward, tokensReward);
                          sfx.playSummon(true);
                          setEventLog(`🐉 Daily Boss: ทำดาเมจได้ ${dmg.toLocaleString()}! รับ +${gemsReward}💎 และ +${tokensReward} Trait Tokens`);
                        }}
                      >
                        {attemptsLeft > 0 ? '⚔️ ท้าทาย Daily Boss' : 'ครบโควต้าวันนี้แล้ว'}
                      </button>
                    </div>

                    {/* Endless Dungeon Card */}
                    <div
                      style={{
                        background: 'linear-gradient(135deg, #1b2242 0%, #191628 100%)',
                        border: '2px solid #7df9ff',
                        padding: '12px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ fontSize: '15px', color: '#7df9ff' }}>🗼 ENDLESS DUNGEON</strong>
                        <span style={{ fontSize: '11px', color: '#ffce60', fontWeight: 800 }}>
                          สูงสุด: ชั้น {bestFloor}
                        </span>
                      </div>
                      <div style={{ fontSize: '11px', color: '#d0cae8', lineHeight: 1.5 }}>
                        ชั้นที่เลือก: <strong style={{ color: '#fff' }}>ชั้น {currentFloor}</strong> (พลังแนะนำ ~{reqPower.toLocaleString()} PWR)<br />
                        รางวัลเคลียร์: +{60 + currentFloor * 15}💎 • +{currentFloor % 5 === 0 ? 5 : 2} Trait Tokens
                      </div>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <input
                          type="number"
                          min={1}
                          max={bestFloor + 1}
                          value={currentFloor}
                          onChange={(e) => setEndlessFloorInput(Math.max(1, Math.min(bestFloor + 1, Number(e.target.value) || 1)))}
                          style={{
                            width: '72px',
                            background: '#161320',
                            color: '#fff',
                            border: '2px solid #0a0810',
                            padding: '4px 6px',
                            fontSize: '12px',
                            fontFamily: 'inherit',
                          }}
                        />
                        <button
                          className="pixel-btn"
                          disabled={equipped.length === 0}
                          style={{ flex: 1, background: '#468cff', padding: '8px', fontSize: '12px' }}
                          onClick={() => {
                            const powerRatio = teamPower / Math.max(1, reqPower);
                            const won = powerRatio >= 0.85;
                            if (won) {
                              const gemsReward = 60 + currentFloor * 15;
                              const tokensReward = currentFloor % 5 === 0 ? 5 : 2;
                              onRecordEndlessFloor(currentFloor, gemsReward, tokensReward);
                              sfx.playSummon(currentFloor % 5 === 0);
                              setEventLog(`🗼 เคลียร์ Endless ชั้น ${currentFloor} สำเร็จ! รับ +${gemsReward}💎 และ +${tokensReward} Tokens`);
                              setEndlessFloorInput(currentFloor + 1);
                            } else {
                              setEventLog(`🗼 พลังทีมยังไม่พอสำหรับชั้น ${currentFloor} (${teamPower.toLocaleString()} / ${reqPower.toLocaleString()} PWR) — อัปเกรดทีมหรือลองชั้นที่ต่ำกว่า`);
                            }
                          }}
                        >
                          ⚔️ ลุยชั้น {currentFloor}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Guild Card */}
                  <div
                    style={{
                      background: 'linear-gradient(135deg, #2b2140 0%, #161320 100%)',
                      border: '2px solid #ffce60',
                      padding: '12px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      <div>
                        <strong style={{ fontSize: '15px', color: '#ffce60' }}>
                          🛡️ GUILD: {guild.name || 'ยังไม่ได้สร้าง/ตั้งชื่อกิลด์'}
                        </strong>
                        <div style={{ fontSize: '11px', color: '#d0cae8', marginTop: '2px' }}>
                          Level <strong style={{ color: '#58d68d' }}>{guild.level}</strong> • XP: {guild.xp}/{guildNextXp}
                        </div>
                      </div>
                      <button
                        className="pixel-btn"
                        disabled={guildCheckedIn || !guild.name}
                        style={{
                          background: !guild.name ? '#3a3452' : guildCheckedIn ? '#3a3452' : '#38aa54',
                          padding: '7px 12px',
                          fontSize: '11px',
                        }}
                        onClick={() => {
                          onGuildCheckIn();
                          sfx.playUpgrade();
                          setEventLog(`🛡️ เช็กอินกิลด์ "${guild.name}" สำเร็จ! รับโบนัสเพชรและ Trait Tokens`);
                        }}
                      >
                        {!guild.name ? 'ตั้งชื่อกิลด์ก่อน' : guildCheckedIn ? 'เช็กอินวันนี้แล้ว ✓' : '📅 เช็กอินกิลด์รายวัน'}
                      </button>
                    </div>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <input
                        value={guildNameInput}
                        onChange={(e) => setGuildNameInput(e.target.value)}
                        placeholder={guild.name ? 'เปลี่ยนชื่อกิลด์...' : 'ตั้งชื่อกิลด์ของคุณ...'}
                        maxLength={24}
                        style={{
                          flex: '1 1 180px',
                          background: '#161320',
                          color: '#fff',
                          border: '2px solid #0a0810',
                          padding: '6px 10px',
                          fontSize: '12px',
                          fontFamily: 'inherit',
                        }}
                      />
                      <button
                        className="pixel-btn"
                        disabled={!guildNameInput.trim()}
                        style={{ background: '#9b59b6', padding: '6px 12px', fontSize: '11px' }}
                        onClick={() => {
                          onCreateOrRenameGuild(guildNameInput);
                          setEventLog(`🛡️ บันทึกชื่อกิลด์ "${guildNameInput.trim()}" เรียบร้อย!`);
                          setGuildNameInput('');
                        }}
                      >
                        {guild.name ? 'เปลี่ยนชื่อกิลด์' : 'สร้างกิลด์'}
                      </button>
                    </div>
                    <div style={{ fontSize: '10px', color: 'var(--muted)' }}>
                      *โหมดกิลด์และอีเวนต์จะบันทึกในเครื่องและซิงค์ขึ้น Cloud อัตโนมัติเมื่อเข้าสู่ระบบ
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        )}

        {tab === 'pvp' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', overflowY: 'auto' }}>
            <div
              style={{
                background: 'linear-gradient(135deg, #3b1322 0%, #191628 100%)',
                border: '2px solid #e8424e',
                padding: '14px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '10px',
              }}
            >
              <div>
                <div style={{ fontSize: '18px', fontWeight: 900, color: '#ffce60' }}>
                  PVP ARENA 1V1
                </div>
                <div style={{ fontSize: '12px', color: '#d0cae8', marginTop: '3px' }}>
                  Rating: <strong style={{ color: '#7df9ff' }}>{profile.pvpRating}</strong> • Wins:{' '}
                  <strong style={{ color: '#58d68d' }}>{profile.pvpWins}</strong> • WinStreak:{' '}
                  <strong style={{ color: '#ffce60' }}>{profile.winStreak} (+{Math.min(50, profile.winStreak * 5)}% Gems)</strong>
                </div>
              </div>
              <button
                className="pixel-btn"
                style={{ background: '#38aa54', padding: '10px 16px', fontSize: '13px' }}
                onClick={() => {
                  const map = MAPS[Math.floor(Math.random() * MAPS.length)];
                  const elems: ElementType[] = ['Fire', 'Water', 'Wind', 'Thunder', 'Light', 'Dark'];
                  const enemyElement = elems[Math.floor(Math.random() * elems.length)];

                  const equipped = profile.loadoutIds
                    .map((id) => profile.inventory.find((u) => u.uid === id))
                    .filter((u): u is OwnedUnit => Boolean(u));

                  const yourPower = equipped.reduce((sum, u) => {
                    const cfg = UNIT_MAP[u.configId];
                    if (!cfg) return sum;
                    const st = getUnitStatsAtLevel(cfg, 4, u.trait, u.shiny, 0, u.stars, Boolean(u.evolved), u.trait2);
                    const elemMult = getElementMultiplier(cfg.element, enemyElement);
                    const dps = cfg.role === 'DPS' ? (st.damage / Math.max(0.3, st.cooldown)) * elemMult : 45;
                    return sum + Math.round(dps);
                  }, 0);

                  const rivalPool = UNIT_CONFIGS.filter((u) => u.role === 'DPS');
                  const rivalUnits: string[] = [];
                  let rivalPower = 0;
                  for (let i = 0; i < Math.max(3, equipped.length); i++) {
                    const rc = rivalPool[Math.floor(Math.random() * rivalPool.length)];
                    rivalUnits.push(rc.name);
                    const st = getUnitStatsAtLevel(rc, 4, 'none', false, 0, 1, false);
                    const elemMult = getElementMultiplier(rc.element, enemyElement);
                    rivalPower += Math.round((st.damage / Math.max(0.3, st.cooldown)) * elemMult * (0.85 + Math.random() * 0.35));
                  }

                  const won = yourPower >= rivalPower;
                  const gemsEarned = won ? 45 : 15;
                  const ratingDelta = won ? 25 : -12;
                  onRecordPvp(won, gemsEarned, ratingDelta);
                  sfx.playSummon(won);
                  setPvpResult({
                    won,
                    mapName: map.name,
                    enemyElement,
                    yourPower,
                    rivalPower,
                    rivalUnits,
                    gemsEarned,
                    ratingDelta,
                  });
                }}
              >
                FIND 1V1 MATCH
              </button>
            </div>

            {pvpResult && (
              <div
                style={{
                  background: 'var(--panel-light)',
                  border: `2px solid ${pvpResult.won ? '#58d68d' : '#e8424e'}`,
                  padding: '14px',
                  display: 'grid',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: '18px', color: pvpResult.won ? '#ffce60' : '#e8424e' }}>
                    {pvpResult.won ? 'VICTORY!' : 'DEFEAT!'}
                  </strong>
                  <span style={{ fontSize: '12px', color: '#7df9ff' }}>
                    +{pvpResult.gemsEarned} Gems • {pvpResult.ratingDelta >= 0 ? `+${pvpResult.ratingDelta}` : pvpResult.ratingDelta} Rating
                  </span>
                </div>
                <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
                  Map: <strong style={{ color: '#fff' }}>{pvpResult.mapName}</strong> • Wave Element:{' '}
                  <strong style={{ color: ELEMENT_COLORS[pvpResult.enemyElement] }}>
                    {pvpResult.enemyElement.toUpperCase()}
                  </strong>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '12px' }}>
                  <div style={{ background: '#161320', padding: '8px', borderLeft: '3px solid #4aa3ff' }}>
                    <div style={{ color: '#4aa3ff', fontWeight: 700 }}>YOUR SIDE</div>
                    <div style={{ fontSize: '16px', fontWeight: 900, color: '#fff', marginTop: '4px' }}>
                      {pvpResult.yourPower} PWR
                    </div>
                  </div>
                  <div style={{ background: '#161320', padding: '8px', borderLeft: '3px solid #e8424e' }}>
                    <div style={{ color: '#e8424e', fontWeight: 700 }}>THEIR SIDE</div>
                    <div style={{ fontSize: '16px', fontWeight: 900, color: '#fff', marginTop: '4px' }}>
                      {pvpResult.rivalPower} PWR
                    </div>
                    <div style={{ fontSize: '10px', color: 'var(--muted)', marginTop: '2px' }}>
                      {pvpResult.rivalUnits.join(', ')}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Leaderboards */}
            <div
              style={{
                background: 'var(--panel-light)',
                border: '2px solid #0a0810',
                padding: '12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <strong style={{ fontSize: '13px', color: '#ffce60' }}>
                GLOBAL CLOUD LEADERBOARDS
              </strong>
              <div style={{ display: 'grid', gap: '5px' }}>
                {globalLeaderboard.length === 0 ? (
                  <div style={{ fontSize: '11px', color: 'var(--muted)' }}>
                    ยังไม่มีข้อมูลอันดับออนไลน์ (หรือกำลังโหลด...)
                  </div>
                ) : (
                  globalLeaderboard.map((row, idx) => (
                    <div
                      key={row.username}
                      style={{
                        background: '#161320',
                        padding: '6px 10px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '12px',
                        flexWrap: 'wrap',
                        gap: '8px',
                      }}
                    >
                      <span>
                        <strong style={{ color: idx === 0 ? '#ffce60' : '#7df9ff' }}>
                          #{idx + 1} {row.username}
                        </strong>{' '}
                        <span style={{ color: 'var(--muted)', fontSize: '11px' }}>
                          (Lv.{row.player_level})
                        </span>
                      </span>
                      <span style={{ color: '#d0cae8', fontSize: '11px' }}>
                        Inf: <strong>W{row.best_infinite_wave}</strong> • Boss Rush:{' '}
                        <strong>W{row.best_tower_wave}</strong> • PvP:{' '}
                        <strong>{row.pvp_rating}</strong>
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {tab === 'missions' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', overflowY: 'auto' }}>
            <div>
              <strong style={{ color: '#ffce60', fontSize: '14px' }}>DAILY MISSIONS</strong>
              <div style={{ display: 'grid', gap: '8px', marginTop: '8px' }}>
                {DAILY_MISSIONS.map((m) => {
                  const prog = Math.min(m.target, profile.daily[m.field]);
                  const claimed = profile.daily.claimedIds.includes(m.id);
                  const ready = prog >= m.target && !claimed;
                  return (
                    <div
                      key={m.id}
                      style={{
                        background: 'var(--panel-light)',
                        border: '2px solid #0a0810',
                        padding: '10px 12px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '13px' }}>{m.title}</div>
                        <div style={{ fontSize: '11px', color: 'var(--muted)', marginTop: '2px' }}>
                          Progress: {prog} / {m.target} • Reward: +{m.rewardGems} Gems, +
                          {m.rewardTokens} Tokens
                        </div>
                      </div>
                      <button
                        className="pixel-btn"
                        style={{
                          background: claimed ? '#3a3452' : ready ? '#38aa54' : '#574e75',
                        }}
                        disabled={!ready}
                        onClick={() => onClaimMission(m.id)}
                      >
                        {claimed ? 'CLAIMED' : ready ? 'CLAIM' : 'INCOMPLETE'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <strong style={{ color: '#c77dff', fontSize: '14px' }}>ACHIEVEMENTS</strong>
              <div style={{ display: 'grid', gap: '8px', marginTop: '8px' }}>
                {ACHIEVEMENTS.map((ach) => {
                  const unlocked = ach.isUnlocked(profile);
                  const claimed = profile.claimedAchievements.includes(ach.id);
                  const ready = unlocked && !claimed;
                  return (
                    <div
                      key={ach.id}
                      style={{
                        background: 'var(--panel-light)',
                        border: `2px solid ${ready ? '#c77dff' : '#0a0810'}`,
                        padding: '10px 12px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '13px', color: '#ffce60' }}>
                          {ach.title}
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--muted)', marginTop: '2px' }}>
                          {ach.description} • Reward: +{ach.rewardGems} Gems, +{ach.rewardTokens}{' '}
                          Tokens
                        </div>
                      </div>
                      <button
                        className="pixel-btn"
                        style={{
                          background: claimed ? '#3a3452' : ready ? '#c77dff' : '#574e75',
                          color: ready ? '#0a0810' : '#fff',
                          textShadow: ready ? 'none' : undefined,
                        }}
                        disabled={!ready}
                        onClick={() => onClaimAchievement(ach.id)}
                      >
                        {claimed ? 'CLAIMED' : ready ? 'CLAIM' : 'LOCKED'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div
              style={{
                background: 'var(--panel-light)',
                border: '2px solid #0a0810',
                padding: '12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <strong style={{ color: '#7df9ff', fontSize: '14px' }}>REDEEM CODE</strong>
              <div style={{ fontSize: '11px', color: 'var(--muted)' }}>
                ลองใช้โค้ด: <code>PIXEL</code>, <code>FREE</code>, <code>REROLL</code>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  placeholder="กรอกโค้ด..."
                  style={{
                    flex: 1,
                    background: '#161320',
                    color: '#fff',
                    border: '2px solid #0a0810',
                    padding: '6px 10px',
                    fontFamily: 'inherit',
                  }}
                />
                <button
                  className="pixel-btn"
                  style={{ background: '#468cff' }}
                  onClick={() => {
                    const res = onRedeemCode(codeInput);
                    setCodeFeedback({ message: res.message, ok: res.ok });
                    if (res.ok) setCodeInput('');
                  }}
                >
                  REDEEM
                </button>
              </div>
              {codeFeedback && (
                <div
                  style={{
                    fontSize: '12px',
                    color: codeFeedback.ok ? '#58d68d' : '#e8424e',
                    fontWeight: 700,
                  }}
                >
                  {codeFeedback.message}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'index' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', overflowY: 'auto' }}>
            <div>
              <strong style={{ color: '#58d68d', fontSize: '13px' }}>INDEX REWARDS</strong>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(225px, 1fr))', gap: '8px', marginTop: '6px' }}>
                {INDEX_REWARDS.map((rew) => {
                  const count =
                    rew.kind === 'units'
                      ? profile.unlockedUnitIds.length
                      : profile.shinyUnitIds.length;
                  const claimed = profile.claimedIndexRewards.includes(rew.id);
                  const ready = count >= rew.target && !claimed;
                  return (
                    <div
                      key={rew.id}
                      style={{
                        background: 'var(--panel-light)',
                        border: `2px solid ${ready ? '#58d68d' : '#0a0810'}`,
                        padding: '8px 10px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '8px',
                        fontSize: '11px',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, color: '#ffce60' }}>{rew.title}</div>
                        <div style={{ color: 'var(--muted)' }}>
                          {Math.min(count, rew.target)}/{rew.target} • +{rew.rewardGems}💎 +{rew.rewardTokens}T
                        </div>
                      </div>
                      <button
                        className="pixel-btn"
                        style={{
                          padding: '4px 8px',
                          fontSize: '10px',
                          background: claimed ? '#3a3452' : ready ? '#38aa54' : '#574e75',
                        }}
                        disabled={!ready}
                        onClick={() => onClaimIndexReward(rew.id)}
                      >
                        {claimed ? 'CLAIMED' : ready ? 'CLAIM' : 'LOCKED'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <strong style={{ color: '#ffce60', fontSize: '13px' }}>
                UNIT INDEX ({profile.unlockedUnitIds.length}/{UNIT_CONFIGS.length})
              </strong>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(225px, 1fr))',
                  gap: '8px',
                  marginTop: '8px',
                }}
              >
                {[...UNIT_CONFIGS]
                  .sort((a, b) => RARITY_ORDER[a.rarity] - RARITY_ORDER[b.rarity])
                  .map((cfg) => {
                  const unlocked = profile.unlockedUnitIds.includes(cfg.id);
                  const hasShiny = profile.shinyUnitIds.includes(cfg.id);
                  return (
                    <div
                      key={cfg.id}
                      style={{
                        background: 'var(--panel-light)',
                        border: `2px solid ${unlocked ? RARITY_COLORS[cfg.rarity] : '#0a0810'}`,
                        padding: '8px',
                        fontSize: '11px',
                        opacity: unlocked ? 1 : 0.45,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <img
                          src={getUnitSpriteUrl(cfg.id, false, false)}
                          alt={cfg.name}
                          style={{
                            width: '32px',
                            height: '32px',
                            objectFit: 'contain',
                            imageRendering: 'pixelated',
                            filter: unlocked ? undefined : 'brightness(0)',
                          }}
                        />
                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <strong style={{ color: cfg.color, fontSize: '13px' }}>
                              {unlocked ? cfg.name : '???'}
                            </strong>
                            <span style={{ color: RARITY_COLORS[cfg.rarity], fontWeight: 800 }}>
                              {cfg.rarity}
                            </span>
                          </div>
                          <div style={{ color: 'var(--muted)', marginTop: '3px' }}>
                            {cfg.role} • {cfg.attackShape.toUpperCase()} • {cfg.element}
                          </div>
                        </div>
                      </div>
                      <div style={{ marginTop: '4px', color: '#d0cae8' }}>{cfg.description}</div>
                      {hasShiny && (
                        <div style={{ color: '#7df9ff', fontWeight: 700, marginTop: '4px' }}>
                          ✦ SHINY UNLOCKED
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <strong style={{ color: '#e8424e', fontSize: '13px' }}>ENEMY INDEX</strong>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(225px, 1fr))',
                  gap: '8px',
                  marginTop: '8px',
                }}
              >
                {Object.values(ENEMY_MAP).map((enemy) => (
                  <div
                    key={enemy.id}
                    style={{
                      background: 'var(--panel-light)',
                      border: '2px solid #0a0810',
                      padding: '8px',
                      fontSize: '11px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <img
                      src={getEnemySpriteUrl(enemy.id)}
                      alt={enemy.name}
                      style={{ width: '32px', height: '32px', objectFit: 'contain', imageRendering: 'pixelated' }}
                    />
                    <div>
                      <strong style={{ color: enemy.color }}>{enemy.name}</strong>
                      <div style={{ color: 'var(--muted)', marginTop: '3px' }}>
                        HP: {enemy.maxHp} • SPD: {enemy.speed}
                      </div>
                      <div style={{ color: ELEMENT_COLORS[enemy.element], marginTop: '2px' }}>
                        {enemy.element} • +{enemy.reward}G
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
        {tab === 'guide' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', overflowY: 'auto', fontSize: '12px', lineHeight: 1.55 }}>
            <div style={{ background: 'var(--panel-light)', border: '2px solid #0a0810', padding: '10px 12px' }}>
              <strong style={{ color: '#ffce60' }}>1. ระบบต่อสู้ Idle & การเปลี่ยนแมพ</strong>
              <div style={{ color: '#d0cae8', marginTop: '4px' }}>
                • ทีมฮีโร่สูงสุด <strong>4 ตัว</strong> จะวิ่งลุยและโจมตีอัตโนมัติ พร้อมฟาร์มทองและเพชรแม้ปิดเกม (AFK)<br />
                • ทุกๆ <strong>10 Stage</strong> แมพจะเปลี่ยนธีมและศัตรูใหม่โดยอัตโนมัติ (Pixel Valley → Magma Core → Frostbite Pass → Shadow Citadel → Celestial Ruins)<br />
                • ความเร็วมี <strong>1x / 2x / 3x</strong> โดยความเร็ว <strong>3x</strong> ปลดล็อกถาวรได้ใน <strong>SHOP (10,000 💎)</strong>
              </div>
            </div>

            <div style={{ background: 'var(--panel-light)', border: '2px solid #0a0810', padding: '10px 12px' }}>
              <strong style={{ color: '#ff7043' }}>2. บอส 30 วินาที, Boss Rush & ระบบธาตุ</strong>
              <div style={{ color: '#d0cae8', marginTop: '4px' }}>
                • บอสประจำ Stage มีเวลาสู้ <strong>30 วินาที</strong> หากไม่ทันระบบจะสลับไปฟาร์มมอนปกติในด่านนั้นให้อัตโนมัติ กดปุ่ม <strong>ท้าทายบอสอีกครั้ง</strong> ได้เมื่ออัปเกรดพร้อม<br />
                • <strong>Boss Rush:</strong> สู้บอสต่อเนื่องเพื่อฟาร์มเพชร (+15💎/ตัว) และทอง x3<br />
                • <strong>ธาตุแพ้ทาง (1.25x / 0.85x):</strong> <span style={{ color: '#ff5d47' }}>Fire</span> &gt; <span style={{ color: '#58d68d' }}>Wind</span> &gt; <span style={{ color: '#ffd147' }}>Thunder</span> &gt; <span style={{ color: '#4aa3ff' }}>Water</span> &gt; <span style={{ color: '#ff5d47' }}>Fire</span> • <span style={{ color: '#fff3a1' }}>Light</span> ↔ <span style={{ color: '#b470ff' }}>Dark</span>
              </div>
            </div>

            <div style={{ background: 'var(--panel-light)', border: '2px solid #0a0810', padding: '10px 12px' }}>
              <strong style={{ color: '#7df9ff' }}>3. อัปเกรดทีม, Passive/Skill, Traits & Evolve</strong>
              <div style={{ color: '#d0cae8', marginTop: '4px' }}>
                • อัปเกรดทอง: <strong>ATK / HP / SPD</strong> และ <strong>CRIT</strong> (+0.1% ต่อเลเวล ตันที่ <strong>100%</strong>) เช็กค่าพลังรวมได้ในแท็บ <strong>ทีม</strong><br />
                • ตัวละครแต่ละตัวมีสกิลและ Passive เฉพาะ (เช่น เผาไหม้, ช็อต, เลือดไหล, เพิ่มทอง, บัฟทีม)<br />
                • รวมตัวซ้ำถึง <strong>★5</strong> แล้วกด <strong>EVO</strong> เพื่อปลดล็อกร่าง 2 และสุ่ม <strong>Traits</strong> เพิ่มพลังให้เหมาะกับสาย Idle (Crit DMG, ATK SPD, Gold Drop)
              </div>
            </div>

            <div style={{ background: 'var(--panel-light)', border: '2px solid #0a0810', padding: '10px 12px' }}>
              <strong style={{ color: '#58d68d' }}>4. Battle Pass 100 เลเวล & Exclusive Units</strong>
              <div style={{ color: '#d0cae8', marginTop: '4px' }}>
                • เก็บ BP XP จากการผ่านด่านและเควสต์เพื่อไต่ถึง <strong>Lv.100</strong><br />
                • <strong>Lv.50 (Astral Valkyrie)</strong> และ <strong>Lv.100 (Chronos Overlord)</strong>: สายฟรีรับร่างปกติ • สาย <strong>Premium (250,000 💎)</strong> รับตัวเดียวกันในร่าง <strong>✦ Shiny (+15%)</strong> พร้อมรางวัลเพชรและ Token เพิ่มทุกขั้น!
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
