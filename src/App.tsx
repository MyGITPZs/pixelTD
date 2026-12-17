import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { sfx } from './audio/sfx';
import { MAPS, MAP_BY_ID } from './config/maps';
import { computeRelicBonuses, rollRelicDrop } from './config/relics';
import { getDailyBossReward, getEndlessReward, getPvpReward } from './config/rewards';
import { getUnreadMailCount } from './config/mail';
import { getUnitSpriteUrl, preloadGameSprites } from './config/sprites';
import { UNIT_MAP } from './config/units';
import { ArenaResultEvent, IdleEngine, IdleHudSnapshot, IdleUpgrades, MAX_CRIT_LEVEL, PvpRivalUnit, UpgradeBulkMode } from './engine/IdleEngine';
import { renderIdleGame } from './engine/IdleRenderer';
import { AuthAccount, getCurrentUser, logoutAccount } from './store/authStore';
import {
  cloudGetSessionUser,
  cloudSignOut,
  loadCloudProfile,
  saveCloudProfile,
} from './store/cloudStore';
import {
  buyBattlePassXp,
  buyBoost,
  buyGuildShopItem,
  buyPremiumBattlePass,
  buyShopTokens,
  claimAchievement,
  claimAllBattlePassTiers,
  claimBattlePassTier,
  claimDailyLogin,
  claimDailyMission,
  claimGuildCheckIn,
  claimIndexReward,
  claimMailItem,
  createOrRenameGuild,
  deleteTeamPreset,
  equipRelic,
  evolveUnit,
  fuseDuplicateUnit,
  getClaimableCounts,
  grantMatchRewards,
  grantRelic,
  instantRerollUnitTrait,
  loadProfile,
  loadTeamPreset,
  normalizeProfile,
  recordDailyBossAttempt,
  recordEndlessFloor,
  recordPvpMatch,
  redeemPromoCode,
  rerollUnitTrait,
  autoEquipBestRelics,
  salvageRelic,
  salvageRelicsByRarity,
  toggleLockRelic,
  upgradeRelic,
  saveProfile,
  saveTeamPreset,
  sellUnits,
  summonGacha,
  toggleEquipUnit,
  toggleLockUnit,
  transferShiny,
  unequipRelic,
  unlockSpeed3x,
} from './store/playerStore';
import { OwnedUnit, PlayerProfile } from './types/game';
import { AuthScreen } from './ui/AuthScreen';
import type { ArenaResultSummary } from './ui/ArenaResultModal';
import type { LobbyTab } from './ui/LobbyModal';

const AdminModal = lazy(() => import('./ui/AdminModal').then((m) => ({ default: m.AdminModal })));
const LobbyModal = lazy(() => import('./ui/LobbyModal').then((m) => ({ default: m.LobbyModal })));
const SettingsModal = lazy(() => import('./ui/SettingsModal').then((m) => ({ default: m.SettingsModal })));
const ArenaResultModal = lazy(() => import('./ui/ArenaResultModal').then((m) => ({ default: m.ArenaResultModal })));
const MailModal = lazy(() => import('./ui/MailModal').then((m) => ({ default: m.MailModal })));
import { formatCompactNumber } from './utils/format';

type BottomTab = 'upgrade' | 'team' | 'dungeon' | 'summon' | 'lobby';

const INITIAL_HUD: IdleHudSnapshot = {
  stage: 1,
  maxUnlockedStage: 1,
  mode: 'story',
  subWave: 1,
  subWaveProgress: 0,
  mapId: MAPS[0].id,
  gold: 250,
  squadHp: 500,
  squadMaxHp: 500,
  squadAtkPower: 50,
  speedMultiplier: 1,
  autoSkill: true,
  autoClaimQuest: true,
  buffActive: false,
  buffTimer: 0,
  adBuffTimer: 0,
  timeStopTimer: 0,
  isBossWave: false,
  bossHpRatio: null,
  bossName: null,
  bossElement: null,
  bossTimer: null,
  bossFarmMode: false,
  arenaLabel: null,
  arenaTimer: null,
  arenaDamage: 0,
  reducedEffects: false,
  goldPerMinute: 0,
  critChancePct: 5.0,
  critDmgPct: 185,
  atkSpeedMult: 1,
  goldBonusPct: 0,
  teamSupportBuffPct: 0,
  unlockedSpeed3x: false,
  upgrades: { atkLevel: 1, hpLevel: 1, spdLevel: 1, critLevel: 1 },
  skills: [],
  quest: { questNumber: 1, targetKills: 15, progress: 0, rewardGems: 80 },
  totalKills: 0,
  totalDamage: 0,
  elapsed: 0,
  stageClearedBannerTimer: 0,
  squadDefeatedTimer: 0,
  pendingOfflineReward: null,
  heroDpsList: [],
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<IdleEngine | null>(null);

  const [currentUser, setCurrentUser] = useState<AuthAccount | null>(() => getCurrentUser());
  const [cloudUserId, setCloudUserId] = useState<string | null>(null);
  const [profile, setProfile] = useState<PlayerProfile>(() =>
    loadProfile(getCurrentUser()?.username)
  );
  const profileRef = useRef(profile);
  profileRef.current = profile;

  const [hud, setHud] = useState<IdleHudSnapshot>(INITIAL_HUD);
  const [bottomTab, setBottomTab] = useState<BottomTab>('upgrade');
  const [upgradeMult, setUpgradeMult] = useState<UpgradeBulkMode>('1');
  const [showLobby, setShowLobby] = useState(false);
  const [lobbyTab, setLobbyTab] = useState<LobbyTab>('gacha');
  const [showAdmin, setShowAdmin] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showMail, setShowMail] = useState(false);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [volume, setVolume] = useState<number>(() => {
    const raw = localStorage.getItem('pixel_def_volume');
    const num = raw !== null ? Number(raw) : 0.7;
    return Number.isFinite(num) ? Math.max(0, Math.min(1, num)) : 0.7;
  });
  const [muted, setMuted] = useState<boolean>(() => localStorage.getItem('pixel_def_muted') === '1');
  const [reducedEffects, setReducedEffects] = useState<boolean>(() => localStorage.getItem('pixel_def_reduced_fx') === '1');
  const [arenaToast, setArenaToast] = useState<string | null>(null);
  const [arenaResult, setArenaResult] = useState<ArenaResultSummary | null>(null);
  const lastPvpRef = useRef<{ rivalName: string; rivalPower: number; enemyElement: ArenaResultEvent['enemyElement']; rivalTeam?: PvpRivalUnit[] } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showArenaToast = (msg: string) => {
    setArenaToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setArenaToast(null), 4200);
  };

  const equippedUnits = useMemo(() => {
    const order = { Secret: 0, Mythic: 1, Epic: 2, Rare: 3 };
    return profile.loadoutIds
      .map((uid) => profile.inventory.find((u) => u.uid === uid))
      .filter((u): u is OwnedUnit => Boolean(u))
      .sort((a, b) => {
        const aR = UNIT_MAP[a.configId]?.rarity ?? 'Rare';
        const bR = UNIT_MAP[b.configId]?.rarity ?? 'Rare';
        return order[aR] - order[bR];
      });
  }, [profile]);

  const claimCounts = useMemo(() => getClaimableCounts(profile), [profile]);
  const unreadMailCount = useMemo(() => getUnreadMailCount(profile.claimedMailIds), [profile.claimedMailIds]);

  // Preload equipped hero & stage-1 enemy sprites
  useEffect(() => {
    preloadGameSprites(equippedUnits, ['slime', 'goblin', 'wolf', 'boss']);
  }, [equippedUnits]);

  // Restore Supabase Cloud session
  useEffect(() => {
    let active = true;
    cloudGetSessionUser().then(async (session) => {
      if (!active || !session) return;
      setCurrentUser(session.user);
      setCloudUserId(session.userId);
      const cloudProf = await loadCloudProfile(session.userId);
      if (!active) return;
      if (cloudProf) {
        setProfile(normalizeProfile(cloudProf));
        setCloudSyncStatus('saved');
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist profile locally so offline/guest progress survives refreshes
  useEffect(() => {
    if (!currentUser) return;
    saveProfile(profile, currentUser.username);
  }, [profile, currentUser]);

  // Sync profile changes to Supabase Cloud
  useEffect(() => {
    if (!cloudUserId || !currentUser) return;
    setCloudSyncStatus('saving');
    const timer = window.setTimeout(async () => {
      const ok = await saveCloudProfile(cloudUserId, currentUser.username, profile);
      setCloudSyncStatus(ok ? 'saved' : 'error');
    }, 500);
    return () => window.clearTimeout(timer);
  }, [profile, cloudUserId, currentUser]);

  // Initialize IdleEngine & render loop
  useEffect(() => {
    if (!currentUser) return;

    const storageKey = `pixel_def_idle_${currentUser.username}`;
    const handleArenaResult = (result: ArenaResultEvent) => {
      if (result.mode === 'daily_boss') {
        const dmg = Math.max(100, Math.round(result.damageDealt));
        const reward = getDailyBossReward(dmg);
        const drop = rollRelicDrop('daily_boss', reward.tier);
        setProfile((prev) => {
          const updated = recordDailyBossAttempt(prev, dmg, reward.gems, reward.tokens);
          const next = grantRelic(updated ?? prev, drop);
          profileRef.current = next;
          return next;
        });
        setArenaResult({
          mode: 'daily_boss',
          won: true,
          damageDealt: dmg,
          gemsEarned: reward.gems,
          tokensEarned: reward.tokens,
          droppedRelic: drop,
        });
      } else if (result.mode === 'endless') {
        const floor = result.floor ?? 1;
        if (result.won) {
          const reward = getEndlessReward(floor);
          const shouldDrop = reward.guaranteedDrop || Math.random() < reward.dropChance;
          const drop = shouldDrop ? rollRelicDrop('endless', floor) : null;
          setProfile((prev) => {
            const updated = recordEndlessFloor(prev, floor, reward.gems, reward.tokens);
            let next = updated ?? prev;
            if (drop) next = grantRelic(next, drop);
            profileRef.current = next;
            return next;
          });
          setArenaResult({
            mode: 'endless',
            won: true,
            damageDealt: Math.round(result.damageDealt),
            floor,
            gemsEarned: reward.gems,
            tokensEarned: reward.tokens,
            droppedRelic: drop,
          });
        } else {
          setArenaResult({
            mode: 'endless',
            won: false,
            damageDealt: Math.round(result.damageDealt),
            floor,
            gemsEarned: 0,
            tokensEarned: 0,
          });
        }
      } else if (result.mode === 'pvp') {
        const reward = getPvpReward(result.won);
        lastPvpRef.current = {
          rivalName: result.rivalName ?? 'Rival',
          rivalPower: result.rivalPower ?? 500,
          enemyElement: result.enemyElement ?? 'Dark',
          rivalTeam: result.rivalTeam,
        };
        setProfile((prev) => {
          const next = recordPvpMatch(prev, result.won, reward.gems, reward.ratingDelta);
          profileRef.current = next;
          return next;
        });
        setArenaResult({
          mode: 'pvp',
          won: result.won,
          damageDealt: Math.round(result.damageDealt),
          rivalName: result.rivalName,
          gemsEarned: reward.gems,
          tokensEarned: 0,
          ratingDelta: reward.ratingDelta,
        });
      }
    };

    const engine = new IdleEngine(
      (snapshot) => setHud(snapshot),
      (clearedStage, kills) => {
        setProfile((prev) => {
          const res = grantMatchRewards(prev, true, clearedStage, 'story', kills, 0, engine.mapId);
          return res.profile;
        });
      },
      (gemsReward) => {
        setProfile((prev) => ({ ...prev, gems: prev.gems + gemsReward }));
      },
      handleArenaResult
    );

    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        engine.importData(JSON.parse(saved));
      }
    } catch {
      // ignore corrupted save
    }

    engine.setUnlockedSpeed3x(Boolean(profileRef.current.unlockedSpeed3x));
    engine.setReducedEffects(reducedEffects);
    engine.setRelicBonuses(computeRelicBonuses(profileRef.current.relics, profileRef.current.equippedRelics));
    engine.syncTeam(equippedUnits);
    engineRef.current = engine;
    engine.emitHud();

    const saveIdleState = () => {
      try {
        localStorage.setItem(storageKey, JSON.stringify(engine.exportData()));
      } catch {
        // ignore storage quota errors
      }
    };

    const saveInterval = window.setInterval(saveIdleState, 2000);
    window.addEventListener('beforeunload', saveIdleState);

    let animId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      engine.update(dt);

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        renderIdleGame(ctx, engine);
      }
      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(animId);
      window.clearInterval(saveInterval);
      window.removeEventListener('beforeunload', saveIdleState);
      saveIdleState();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser]);

  // Sync team when loadout changes
  useEffect(() => {
    engineRef.current?.syncTeam(equippedUnits);
  }, [equippedUnits]);

  // Sync 3x speed unlock
  useEffect(() => {
    engineRef.current?.setUnlockedSpeed3x(Boolean(profile.unlockedSpeed3x));
  }, [profile.unlockedSpeed3x]);

  // Sync audio settings
  useEffect(() => {
    sfx.volume = volume;
    sfx.muted = muted;
    localStorage.setItem('pixel_def_volume', String(volume));
    localStorage.setItem('pixel_def_muted', muted ? '1' : '0');
  }, [volume, muted]);

  // Sync reduced effects mode
  useEffect(() => {
    localStorage.setItem('pixel_def_reduced_fx', reducedEffects ? '1' : '0');
    engineRef.current?.setReducedEffects(reducedEffects);
  }, [reducedEffects]);

  // Sync Relic bonuses into IdleEngine
  useEffect(() => {
    const bonuses = computeRelicBonuses(profile.relics, profile.equippedRelics);
    engineRef.current?.setRelicBonuses(bonuses);
  }, [profile.relics, profile.equippedRelics]);

  const handleLogout = () => {
    if (cloudUserId && currentUser) {
      void saveCloudProfile(cloudUserId, currentUser.username, profileRef.current);
    }
    void cloudSignOut();
    logoutAccount();
    setCloudUserId(null);
    setCurrentUser(null);
    setShowLobby(false);
    setShowAdmin(false);
  };

  if (!currentUser) {
    return (
      <AuthScreen
        onSuccess={async (user, nextCloudUserId) => {
          setCurrentUser(user);
          setCloudUserId(nextCloudUserId ?? null);
          if (nextCloudUserId) {
            const cloudProf = await loadCloudProfile(nextCloudUserId);
            if (cloudProf) {
              setProfile(normalizeProfile(cloudProf));
            } else {
              const local = loadProfile(user.username);
              setProfile(local);
              void saveCloudProfile(nextCloudUserId, user.username, local);
            }
          } else {
            setProfile(loadProfile(user.username));
          }
          setHud(INITIAL_HUD);
        }}
      />
    );
  }

  const leadHero = equippedUnits[0];
  const currentMap = MAP_BY_ID[hud.mapId] ?? MAPS[0];
  const questReady = hud.quest.progress >= hud.quest.targetKills;

  const upgradeItems: { key: keyof IdleUpgrades; label: string; desc: string; icon: string; color: string }[] = [
    { key: 'atkLevel', label: 'พลังโจมตี (ATK)', desc: `+22% DMG / Lv`, icon: '⚔️', color: '#ff5d47' },
    { key: 'hpLevel', label: 'พลังชีวิตทีม (HP)', desc: `+25% Max HP / Lv`, icon: '❤️', color: '#58d68d' },
    { key: 'spdLevel', label: 'ความเร็วโจมตี (SPD)', desc: `+8% ATK SPD / Lv`, icon: '⚡', color: '#ffce60' },
    { key: 'critLevel', label: 'โอกาสคริติคอล (CRIT)', desc: `+0.1% Crit Rate / Lv (ตัน 100%)`, icon: '💥', color: '#b470ff' },
  ];

  return (
    <div
      style={{
        height: '100vh',
        width: '100vw',
        background: '#090710',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      {/* Portrait Mobile Game Frame (9:16) */}
      <div
        className="pixel-box"
        style={{
          width: 'min(100vw, 440px)',
          height: 'min(100vh, 860px)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          position: 'relative',
          background: '#12101a',
        }}
      >
        {/* Top Bar: Avatar, Gems, Gold, Speed, Menu */}
        <header
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '6px 8px',
            background: 'rgba(18, 16, 26, 0.95)',
            borderBottom: '2px solid #0a0810',
            gap: '6px',
            zIndex: 2,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <div
              style={{
                width: '30px',
                height: '30px',
                borderRadius: '6px',
                background: '#2d2742',
                border: '2px solid #ffce60',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
              }}
            >
              {leadHero && (
                <img
                  src={getUnitSpriteUrl(leadHero.configId, leadHero.shiny, Boolean(leadHero.evolved))}
                  alt="avatar"
                  style={{ width: '28px', height: '28px', objectFit: 'contain' }}
                />
              )}
            </div>
            <div style={{ display: 'flex', gap: '6px', fontSize: '11px', fontWeight: 800 }}>
              <span
                style={{
                  background: '#1f1b2e',
                  border: '1px solid #3a3452',
                  padding: '3px 7px',
                  borderRadius: '10px',
                  color: '#ff5d8f',
                }}
              >
                💎 {formatCompactNumber(profile.gems)}
              </span>
              <span
                style={{
                  background: '#1f1b2e',
                  border: '1px solid #3a3452',
                  padding: '3px 7px',
                  borderRadius: '10px',
                  color: '#ffce60',
                }}
              >
                🪙 {formatCompactNumber(hud.gold)}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <button
              className="pixel-btn"
              style={{
                background: hud.speedMultiplier > 1 ? '#9b59b6' : '#3a3452',
                padding: '4px 8px',
                fontSize: '11px',
                borderRadius: '8px',
              }}
              onClick={() => engineRef.current?.toggleSpeed()}
            >
              ⏩ {hud.speedMultiplier}x
            </button>
            {!profile.unlockedSpeed3x && (
              <button
                className="pixel-btn"
                title="ปลดล็อกความเร็ว 3x ใน Shop (10,000💎)"
                style={{
                  background: '#4b2d69',
                  borderColor: '#c77dff',
                  padding: '4px 6px',
                  fontSize: '10px',
                  borderRadius: '8px',
                  color: '#ffce60',
                }}
                onClick={() => {
                  setLobbyTab('shop');
                  setShowLobby(true);
                }}
              >
                🔓3x
              </button>
            )}
            <button
              className="pixel-btn"
              style={{ background: '#3a3452', padding: '4px 7px', fontSize: '11px', borderRadius: '8px' }}
              onClick={() => setMuted((prev) => !prev)}
              title="เปิด/ปิดเสียง"
            >
              {muted ? '🔇' : '🔊'}
            </button>
            {cloudUserId && (
              <span
                title={
                  cloudSyncStatus === 'saving'
                    ? 'กำลังบันทึกขึ้น Cloud...'
                    : cloudSyncStatus === 'error'
                      ? 'บันทึก Cloud ไม่สำเร็จ (เก็บในเครื่องแล้ว)'
                      : 'บันทึก Cloud ล่าสุดแล้ว'
                }
                style={{
                  fontSize: '11px',
                  padding: '2px 5px',
                  borderRadius: '6px',
                  background: '#1f1b2e',
                  border: `1px solid ${
                    cloudSyncStatus === 'error'
                      ? '#e8424e'
                      : cloudSyncStatus === 'saving'
                        ? '#ffce60'
                        : '#58d68d'
                  }`,
                }}
              >
                {cloudSyncStatus === 'saving' ? '☁️…' : cloudSyncStatus === 'error' ? '⚠️' : '☁️✓'}
              </span>
            )}
            <button
              className="pixel-btn"
              style={{ background: '#3a3452', padding: '4px 7px', fontSize: '11px', borderRadius: '8px', position: 'relative' }}
              onClick={() => setShowMail(true)}
              title="กล่องจดหมาย & ของชดเชย"
            >
              📬
              {unreadMailCount > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: '-4px',
                    right: '-4px',
                    background: '#e8424e',
                    color: '#fff',
                    fontSize: '9px',
                    fontWeight: 900,
                    padding: '0 4px',
                    borderRadius: '8px',
                    border: '1px solid #0a0810',
                  }}
                >
                  {unreadMailCount}
                </span>
              )}
            </button>
            <button
              className="pixel-btn"
              style={{ background: '#3a3452', padding: '4px 7px', fontSize: '11px', borderRadius: '8px' }}
              onClick={() => setShowSettings(true)}
              title="ตั้งค่า / สำรองข้อมูล"
            >
              ⚙️
            </button>
            {currentUser.role === 'admin' && (
              <button
                className="pixel-btn"
                style={{ background: '#ffce60', color: '#0a0810', textShadow: 'none', padding: '4px 6px', fontSize: '10px', borderRadius: '8px' }}
                onClick={() => setShowAdmin(true)}
              >
                ADM
              </button>
            )}
            <button
              className="pixel-btn"
              style={{ background: '#e8424e', padding: '4px 6px', fontSize: '10px', borderRadius: '8px' }}
              onClick={handleLogout}
              title="Logout"
            >
              ⏻
            </button>
          </div>
        </header>

        {/* Battle Arena + Overlay HUD */}
        <div style={{ flex: 1, position: 'relative', minHeight: 0, overflow: 'hidden', background: '#0d1b2a' }}>
          <canvas
            ref={canvasRef}
            width={420}
            height={460}
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />

          {/* Top Center Stage & Boss Progress Bar */}
          <div
            style={{
              position: 'absolute',
              top: '8px',
              left: '50%',
              transform: 'translateX(-50%)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '4px',
              width: '52%',
              pointerEvents: 'none',
            }}
          >
            <div style={{ fontSize: '11px', color: '#ffe599', fontWeight: 700, textShadow: '1px 1px 2px #000' }}>
              {currentMap.name}
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                pointerEvents: 'auto',
              }}
            >
              <button
                className="pixel-btn"
                disabled={hud.stage <= 1}
                onClick={() => engineRef.current?.goToStage(hud.stage - 1)}
                title="ย้อนกลับไปฟาร์มด่านก่อนหน้า"
                style={{
                  padding: '2px 6px',
                  fontSize: '11px',
                  borderRadius: '6px',
                  background: hud.stage > 1 ? '#3a3452' : '#1f1b2e',
                  opacity: hud.stage > 1 ? 1 : 0.45,
                }}
              >
                ◀
              </button>
              <div style={{ fontSize: '18px', fontWeight: 900, color: '#fff', textShadow: '2px 2px 0 #000' }}>
                Stage {hud.stage}
              </div>
              <button
                className="pixel-btn"
                disabled={hud.stage >= hud.maxUnlockedStage}
                onClick={() => engineRef.current?.goToStage(hud.stage + 1)}
                title="ไปด่านถัดไปที่ปลดล็อกแล้ว"
                style={{
                  padding: '2px 6px',
                  fontSize: '11px',
                  borderRadius: '6px',
                  background: hud.stage < hud.maxUnlockedStage ? '#3a3452' : '#1f1b2e',
                  opacity: hud.stage < hud.maxUnlockedStage ? 1 : 0.45,
                }}
              >
                ▶
              </button>
            </div>
            {/* 5-step progress track with Boss skull */}
            <div style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <div
                style={{
                  flex: 1,
                  height: '8px',
                  background: 'rgba(10, 8, 16, 0.75)',
                  borderRadius: '6px',
                  border: '1px solid #ffce60',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${Math.min(100, Math.round(hud.subWaveProgress * 100))}%`,
                    height: '100%',
                    background: hud.isBossWave ? '#e8424e' : '#ffce60',
                    transition: 'width 0.15s linear',
                  }}
                />
              </div>
              <span style={{ fontSize: '15px', filter: hud.isBossWave ? 'drop-shadow(0 0 6px #ff3b8b)' : undefined }}>
                👹
              </span>
            </div>
            {hud.bossHpRatio !== null && (() => {
              const elBadge: Record<string, { icon: string; weak: string }> = {
                Fire: { icon: '🔥', weak: '💧น้ำ' },
                Water: { icon: '💧', weak: '⚡สายฟ้า' },
                Wind: { icon: '🍃', weak: '🔥ไฟ' },
                Thunder: { icon: '⚡', weak: '🍃ลม' },
                Light: { icon: '✨', weak: '🌑มืด' },
                Dark: { icon: '🌑', weak: '✨แสง' },
              };
              const info = hud.bossElement ? elBadge[hud.bossElement] : null;
              return (
                <div style={{ width: '95%', marginTop: '2px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '10px', color: '#ffce60', fontWeight: 800, textShadow: '1px 1px 0 #000' }}>
                    <span>{info?.icon ?? '👹'} {hud.bossName}</span>
                    <span style={{ color: hud.bossTimer !== null && hud.bossTimer <= 8 ? '#ff5d47' : '#7df9ff' }}>
                      {hud.bossTimer !== null ? `⏱️ ${hud.bossTimer}s` : ''}
                    </span>
                  </div>
                  <div style={{ height: '6px', background: '#1a1025', border: '1px solid #000', borderRadius: '4px', overflow: 'hidden' }}>
                    <div style={{ width: `${Math.round(hud.bossHpRatio * 100)}%`, height: '100%', background: '#e8424e' }} />
                  </div>
                  {info && (
                    <div style={{ fontSize: '9px', textAlign: 'center', color: '#ffe599', textShadow: '1px 1px 0 #000', marginTop: '1px' }}>
                      แพ้ทาง: {info.weak}
                    </div>
                  )}
                </div>
              );
            })()}
            {hud.bossFarmMode && (
              <button
                className="pixel-btn"
                onClick={() => engineRef.current?.challengeBoss()}
                style={{
                  pointerEvents: 'auto',
                  marginTop: '3px',
                  background: '#e8424e',
                  borderColor: '#ffce60',
                  padding: '3px 10px',
                  fontSize: '10px',
                  borderRadius: '8px',
                }}
              >
                ⚔️ ท้าทายบอสอีกครั้ง
              </button>
            )}
          </div>

          {/* Special Arena Active Banner */}
          {hud.arenaLabel && (
            <div
              style={{
                position: 'absolute',
                top: '4px',
                left: '50%',
                transform: 'translateX(-50%)',
                background: 'rgba(139, 30, 63, 0.94)',
                border: '2px solid #ffce60',
                borderRadius: '10px',
                padding: '4px 10px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                zIndex: 8,
                fontSize: '10px',
                fontWeight: 800,
                color: '#fff',
                whiteSpace: 'nowrap',
                boxShadow: '0 2px 10px rgba(0,0,0,0.6)',
              }}
            >
              <span>{hud.arenaLabel}</span>
              {hud.arenaTimer !== null && <span style={{ color: '#7df9ff' }}>⏱️ {hud.arenaTimer}s</span>}
              <span style={{ color: '#ffce60' }}>DMG {formatCompactNumber(hud.arenaDamage)}</span>
              <button
                className="pixel-btn"
                onClick={() => engineRef.current?.exitArenaMode()}
                style={{ background: '#2a2240', padding: '2px 6px', fontSize: '9px', borderRadius: '5px' }}
              >
                ออก
              </button>
            </div>
          )}

          {/* Arena Result Toast */}
          {arenaToast && (
            <div
              onClick={() => setArenaToast(null)}
              style={{
                position: 'absolute',
                top: '46px',
                left: '50%',
                transform: 'translateX(-50%)',
                maxWidth: '92%',
                background: 'rgba(20, 16, 36, 0.95)',
                border: '2px solid #7df9ff',
                borderRadius: '10px',
                padding: '6px 12px',
                fontSize: '11px',
                fontWeight: 800,
                color: '#fff',
                textAlign: 'center',
                zIndex: 12,
                cursor: 'pointer',
                boxShadow: '0 4px 14px rgba(0,0,0,0.65)',
              }}
            >
              {arenaToast}
            </div>
          )}

          {/* Left Floating Shortcut Icons (Shop, Battle Pass, Guide) */}
          <div
            style={{
              position: 'absolute',
              top: '14px',
              left: '8px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
            }}
          >
            <button
              className="pixel-btn"
              style={{ background: '#e8424e', padding: '5px 7px', fontSize: '10px', borderRadius: '8px' }}
              onClick={() => {
                setLobbyTab('shop');
                setShowLobby(true);
              }}
            >
              🛒 SHOP
            </button>
            <button
              className="pixel-btn"
              style={{ background: '#38aa54', padding: '5px 7px', fontSize: '10px', borderRadius: '8px' }}
              onClick={() => {
                setLobbyTab('battlepass');
                setShowLobby(true);
              }}
            >
              🎁 PASS
              {claimCounts.total > 0 && (
                <span style={{ marginLeft: '3px', color: '#ffce60' }}>({claimCounts.total})</span>
              )}
            </button>
          </div>

          {/* Right Floating Shortcut Icons */}
          <div
            style={{
              position: 'absolute',
              top: '14px',
              right: '8px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
            }}
          >
            <button
              className="pixel-btn"
              style={{ background: '#468cff', padding: '5px 7px', fontSize: '10px', borderRadius: '8px' }}
              onClick={() => {
                setLobbyTab('guide');
                setShowLobby(true);
              }}
            >
              ❓ GUIDE
            </button>
            <button
              className="pixel-btn"
              style={{ background: '#9b59b6', padding: '5px 7px', fontSize: '10px', borderRadius: '8px' }}
              onClick={() => {
                setLobbyTab('achievements');
                setShowLobby(true);
              }}
            >
              🏆 ACHV
            </button>
          </div>

          {/* Top-Right Compact Quest Card (tucked under ACHV so arena stays clear) */}
          <div
            onClick={() => engineRef.current?.claimQuest()}
            style={{
              position: 'absolute',
              right: '8px',
              top: '76px',
              width: '176px',
              background: questReady ? 'rgba(56, 170, 84, 0.92)' : 'rgba(18, 16, 26, 0.78)',
              border: `2px solid ${questReady ? '#ffce60' : '#4a3e54'}`,
              borderRadius: '8px',
              padding: '4px 7px',
              textAlign: 'left',
              color: '#fff',
              cursor: questReady ? 'pointer' : 'default',
              fontFamily: 'inherit',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '9px', gap: '3px' }}>
              <strong style={{ color: '#ffce60' }}>เควสต์ {hud.quest.questNumber}</strong>
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    engineRef.current?.toggleAutoClaimQuest();
                  }}
                  style={{
                    background: hud.autoClaimQuest ? '#38aa54' : '#3a3452',
                    color: '#fff',
                    border: '1px solid #0a0810',
                    borderRadius: '4px',
                    padding: '1px 4px',
                    fontSize: '8px',
                    fontWeight: 800,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                  }}
                  title="เปิด/ปิด การรับรางวัลเควสต์อัตโนมัติ"
                >
                  AUTO:{hud.autoClaimQuest ? 'ON' : 'OFF'}
                </button>
                <span style={{ color: '#7df9ff', fontWeight: 800 }}>💎+{hud.quest.rewardGems}</span>
              </div>
            </div>
            <div style={{ fontSize: '10px', marginTop: '2px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              ปราบ {hud.quest.progress}/{hud.quest.targetKills} ตัว
              {questReady && <strong style={{ color: '#ffce60', marginLeft: '3px' }}>• รับ!</strong>}
            </div>
          </div>

          {/* Bottom Overlay: Lead Hero Portrait + 4 Active Skill Buttons + AUTO/BUFF */}
          <div
            style={{
              position: 'absolute',
              left: '8px',
              right: '8px',
              bottom: '6px',
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              gap: '6px',
            }}
          >
            {/* Lead Hero Avatar */}
            <div
              style={{
                width: '52px',
                height: '52px',
                borderRadius: '10px',
                background: 'rgba(20, 16, 32, 0.85)',
                border: '2px solid #ffce60',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {leadHero && (
                <img
                  src={getUnitSpriteUrl(leadHero.configId, leadHero.shiny, Boolean(leadHero.evolved))}
                  alt="lead"
                  style={{ width: '44px', height: '44px', objectFit: 'contain' }}
                />
              )}
            </div>

            {/* 4 Skill Buttons */}
            <div style={{ display: 'flex', gap: '5px', flex: 1, justifyContent: 'center' }}>
              {hud.skills.map((skill) => {
                const ready = skill.cooldown <= 0;
                return (
                  <button
                    key={skill.id}
                    className="pixel-btn"
                    title={skill.description}
                    disabled={!ready}
                    onClick={() => engineRef.current?.triggerSkill(skill.id)}
                    style={{
                      width: '44px',
                      height: '44px',
                      padding: 0,
                      borderRadius: '8px',
                      background: ready ? skill.color : '#221c35',
                      borderColor: ready ? '#ffce60' : '#0a0810',
                      position: 'relative',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '18px',
                    }}
                  >
                    <span>{skill.icon}</span>
                    {!ready && (
                      <span
                        style={{
                          position: 'absolute',
                          inset: 0,
                          background: 'rgba(0,0,0,0.65)',
                          borderRadius: '6px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '11px',
                          fontWeight: 900,
                        }}
                      >
                        {Math.ceil(skill.cooldown)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* BUFF + AUTO Toggles */}
            <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
              <button
                className="pixel-btn"
                disabled={hud.adBuffTimer <= 0 && profile.gems < 25}
                title="เปิดบัฟ +50% ATK & 2x Gold นาน 2 นาที (25 💎)"
                style={{
                  background: hud.adBuffTimer > 0 ? '#ff9f1a' : profile.gems >= 25 ? '#b470ff' : '#3a3452',
                  color: hud.adBuffTimer > 0 ? '#0a0810' : '#fff',
                  textShadow: hud.adBuffTimer > 0 ? 'none' : undefined,
                  borderRadius: '10px',
                  padding: '4px 7px',
                  fontSize: '9px',
                  height: '38px',
                  lineHeight: 1.1,
                }}
                onClick={() => {
                  if (hud.adBuffTimer > 0) return;
                  if (profile.gems < 25) return;
                  setProfile((prev) => ({ ...prev, gems: prev.gems - 25 }));
                  engineRef.current?.activateGlobalBuff(120);
                }}
              >
                {hud.adBuffTimer > 0 ? `🔥 ${hud.adBuffTimer}s` : 'BUFF\n25💎'}
              </button>
              <button
                className="pixel-btn"
                style={{
                  background: hud.autoSkill ? '#ffce60' : '#3a3452',
                  color: hud.autoSkill ? '#0a0810' : '#fff',
                  textShadow: hud.autoSkill ? 'none' : undefined,
                  borderRadius: '10px',
                  padding: '6px 9px',
                  fontSize: '10px',
                  height: '38px',
                  flexShrink: 0,
                }}
                onClick={() => engineRef.current?.toggleAutoSkill()}
              >
                AUTO
              </button>
            </div>
          </div>

          {/* Offline AFK Rewards Overlay */}
          {hud.pendingOfflineReward && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: 'rgba(10, 8, 18, 0.78)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 10,
              }}
            >
              <div
                className="pixel-box"
                style={{
                  width: '82%',
                  background: '#1c172b',
                  padding: '14px',
                  borderRadius: '12px',
                  textAlign: 'center',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div style={{ fontSize: '14px', fontWeight: 900, color: '#ffce60' }}>
                  🌙 ยินดีต้อนรับกลับมา! (AFK {Math.max(1, Math.floor(hud.pendingOfflineReward.elapsedSeconds / 60))} นาที)
                </div>
                <div style={{ fontSize: '12px', color: '#d0cae8' }}>
                  ระหว่างที่ไม่อยู่ ทีมของคุณช่วยฟาร์มให้แล้ว:
                </div>
                <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', fontSize: '13px', fontWeight: 800 }}>
                  <span style={{ color: '#ffce60' }}>🪙 +{formatCompactNumber(hud.pendingOfflineReward.goldEarned)}</span>
                  <span style={{ color: '#7df9ff' }}>💀 +{formatCompactNumber(hud.pendingOfflineReward.killsEarned)} ตัว</span>
                </div>
                <button
                  className="pixel-btn"
                  style={{ background: '#38aa54', padding: '7px', fontSize: '12px', borderRadius: '8px' }}
                  onClick={() => engineRef.current?.dismissOfflineReward()}
                >
                  รับรางวัล
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Combat Power Sub-Header (matching อัพเกรด + Sword Power bar) */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '5px 10px',
            background: '#48286b',
            borderTop: '2px solid #0a0810',
            borderBottom: '2px solid #0a0810',
            fontSize: '12px',
            fontWeight: 800,
          }}
        >
          <span style={{ color: '#fff' }}>
            ⚔️ พลังทีม: <strong style={{ color: '#ffce60' }}>{formatCompactNumber(hud.squadAtkPower)}</strong>
          </span>
          <span style={{ color: '#7df9ff', fontSize: '10px' }}>
            DPS: {formatCompactNumber(hud.totalDamage / Math.max(1, hud.elapsed))}/s • 🪙 {formatCompactNumber(hud.goldPerMinute)}/m • ❤️ {hud.squadHp}/{hud.squadMaxHp}
          </span>
        </div>

        {/* Middle Bottom Panel Content (Upgrades / Team / Stage Select) */}
        <div
          style={{
            height: '180px',
            background: '#1c172b',
            padding: '8px',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
          }}
        >
          {bottomTab === 'upgrade' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '10px', color: 'var(--muted)' }}>จำนวนอัปเกรดต่อครั้ง:</span>
                <div style={{ display: 'flex', gap: '4px' }}>
                  {(['1', '10', 'max'] as UpgradeBulkMode[]).map((m) => (
                    <button
                      key={m}
                      className="pixel-btn"
                      onClick={() => setUpgradeMult(m)}
                      style={{
                        padding: '2px 8px',
                        fontSize: '10px',
                        borderRadius: '6px',
                        background: upgradeMult === m ? '#ffce60' : '#2a2240',
                        color: upgradeMult === m ? '#0a0810' : '#fff',
                        textShadow: upgradeMult === m ? 'none' : undefined,
                      }}
                    >
                      {m === 'max' ? 'MAX' : `x${m}`}
                    </button>
                  ))}
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                {upgradeItems.map((u) => {
                  const lv = hud.upgrades[u.key];
                  const isCritMaxed = u.key === 'critLevel' && lv >= MAX_CRIT_LEVEL;
                  const bulk = engineRef.current?.getBulkUpgradeCost(u.key, upgradeMult) ?? {
                    count: 1,
                    totalCost: 25,
                  };
                  const canBuy = !isCritMaxed && hud.gold >= bulk.totalCost && bulk.count > 0;
                  return (
                    <div
                      key={u.key}
                      style={{
                        background: '#2a2240',
                        border: '2px solid #0a0810',
                        borderRadius: '8px',
                        padding: '5px 8px',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: '3px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px' }}>
                        <span style={{ fontWeight: 800, color: u.color }}>
                          {u.icon} {u.label}
                        </span>
                        <span style={{ color: '#d0cae8', fontSize: '10px' }}>
                          Lv.{lv}{u.key === 'critLevel' ? ` (${hud.critChancePct.toFixed(1)}%)` : ''}
                        </span>
                      </div>
                      <div style={{ fontSize: '10px', color: 'var(--muted)' }}>{u.desc}</div>
                      <button
                        className="pixel-btn"
                        disabled={!canBuy}
                        onClick={() => engineRef.current?.buyBulkUpgrade(u.key, upgradeMult)}
                        style={{
                          background: isCritMaxed ? '#38aa54' : canBuy ? '#ffce60' : '#3a3452',
                          color: !isCritMaxed && canBuy ? '#0a0810' : '#fff',
                          textShadow: !isCritMaxed && canBuy ? 'none' : undefined,
                          padding: '3px 6px',
                          fontSize: '11px',
                          borderRadius: '6px',
                        }}
                      >
                        {isCritMaxed ? 'MAX 100%' : `🪙 ${formatCompactNumber(bulk.totalCost)} (+${bulk.count})`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {bottomTab === 'team' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {/* Team Status Summary */}
              <div
                style={{
                  background: '#221c35',
                  border: '1px solid #48286b',
                  borderRadius: '8px',
                  padding: '6px 8px',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, 1fr)',
                  gap: '4px',
                  fontSize: '10px',
                }}
              >
                <div>
                  <div style={{ color: 'var(--muted)', fontSize: '9px' }}>⚔️ พลังทีม</div>
                  <div style={{ color: '#ffce60', fontWeight: 800 }}>{formatCompactNumber(hud.squadAtkPower)}</div>
                </div>
                <div>
                  <div style={{ color: 'var(--muted)', fontSize: '9px' }}>❤️ Max HP</div>
                  <div style={{ color: '#58d68d', fontWeight: 800 }}>{formatCompactNumber(hud.squadMaxHp)}</div>
                </div>
                <div>
                  <div style={{ color: 'var(--muted)', fontSize: '9px' }}>⚡ ATK SPD</div>
                  <div style={{ color: '#7df9ff', fontWeight: 800 }}>x{hud.atkSpeedMult.toFixed(2)}</div>
                </div>
                <div>
                  <div style={{ color: 'var(--muted)', fontSize: '9px' }}>💥 Crit Rate</div>
                  <div style={{ color: '#b470ff', fontWeight: 800 }}>{hud.critChancePct.toFixed(1)}%</div>
                </div>
                <div>
                  <div style={{ color: 'var(--muted)', fontSize: '9px' }}>💢 Crit DMG</div>
                  <div style={{ color: '#ff5d47', fontWeight: 800 }}>{hud.critDmgPct}%</div>
                </div>
                <div>
                  <div style={{ color: 'var(--muted)', fontSize: '9px' }}>🪙 Gold+</div>
                  <div style={{ color: '#ffce60', fontWeight: 800 }}>+{hud.goldBonusPct}%</div>
                </div>
                <div style={{ gridColumn: 'span 2' }}>
                  <div style={{ color: 'var(--muted)', fontSize: '9px' }}>💚 Support Buff</div>
                  <div style={{ color: '#58d68d', fontWeight: 800 }}>+{hud.teamSupportBuffPct}% Team DMG</div>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
                {equippedUnits.map((unit) => {
                  const cfg = UNIT_MAP[unit.configId];
                  if (!cfg) return null;
                  return (
                    <div
                      key={unit.uid}
                      style={{
                        background: '#2a2240',
                        border: '2px solid #0a0810',
                        borderRadius: '8px',
                        padding: '5px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      <img
                        src={getUnitSpriteUrl(unit.configId, unit.shiny, Boolean(unit.evolved))}
                        alt={cfg.name}
                        style={{ width: '32px', height: '32px', objectFit: 'contain' }}
                      />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '10px', fontWeight: 800, color: cfg.color, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {unit.shiny ? '✦' : ''}
                          {cfg.name}
                        </div>
                        <div style={{ fontSize: '9px', color: 'var(--muted)' }}>
                          {cfg.role} {unit.evolved ? '• EVO' : ''}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              {/* Hero DPS Meter */}
              {hud.heroDpsList.length > 0 && (
                <div style={{ background: '#221c35', border: '1px solid #3a3452', borderRadius: '8px', padding: '6px 8px' }}>
                  <div style={{ fontSize: '10px', fontWeight: 800, color: '#ffce60', marginBottom: '4px' }}>
                    📊 ดาเมจสะสมของทีม (DPS Meter)
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                    {[...hud.heroDpsList]
                      .sort((a, b) => b.damage - a.damage)
                      .map((h, i) => {
                        const total = Math.max(1, hud.totalDamage);
                        const pct = Math.min(100, Math.round((h.damage / total) * 100));
                        return (
                          <div key={`${h.name}_${i}`} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '10px' }}>
                            <span style={{ width: '74px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: '#fff' }}>
                              {h.shiny ? '✦' : ''}{h.name}
                            </span>
                            <div style={{ flex: 1, height: '6px', background: '#12101a', borderRadius: '3px', overflow: 'hidden' }}>
                              <div style={{ width: `${pct}%`, height: '100%', background: '#7df9ff' }} />
                            </div>
                            <span style={{ width: '58px', textAlign: 'right', color: '#7df9ff' }}>
                              {formatCompactNumber(h.damage)} ({pct}%)
                            </span>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}
              <button
                className="pixel-btn"
                style={{ background: '#468cff', borderRadius: '8px', fontSize: '11px', padding: '7px' }}
                onClick={() => {
                  setLobbyTab('inventory');
                  setShowLobby(true);
                }}
              >
                จัดทีม / อัปเกรด / วิวัฒนาการ (เปิดคลังตัวละคร)
              </button>
            </div>
          )}

          {bottomTab === 'dungeon' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <button
                className="pixel-btn"
                onClick={() => engineRef.current?.toggleBossRush()}
                style={{
                  background: hud.mode === 'boss_rush' ? '#e8424e' : '#582040',
                  borderColor: '#ffce60',
                  borderRadius: '8px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '10px 12px',
                  fontSize: '12px',
                }}
              >
                <span>👹 Boss Rush (ฟาร์มเพชร & ทอง x3)</span>
                <span style={{ color: '#ffce60' }}>
                  {hud.mode === 'boss_rush' ? 'กำลังลุยบอส! (กดออก)' : '+15 💎 / บอส'}
                </span>
              </button>

              {(() => {
                const nextBiomeStage = Math.floor((hud.stage - 1) / 10 + 1) * 10 + 1;
                const nextBiomeMap = MAPS[Math.floor((nextBiomeStage - 1) / 10) % MAPS.length];
                return (
                  <div
                    style={{
                      background: '#221c35',
                      border: '2px solid #0a0810',
                      borderRadius: '8px',
                      padding: '10px 12px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                      fontSize: '11px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ color: '#ffce60', fontWeight: 800 }}>🗺️ แมพปัจจุบัน: {currentMap.name}</span>
                      <span style={{ color: '#7df9ff', fontWeight: 700 }}>ความยาก {currentMap.difficultyMult}x</span>
                    </div>
                    <div style={{ color: '#d0cae8', fontSize: '10px' }}>
                      ระบบจะเปลี่ยนแมพอัตโนมัติทุกๆ 10 Stage • ด่านถัดไปที่ Stage {nextBiomeStage}: <strong style={{ color: '#ffce60' }}>{nextBiomeMap.name}</strong>
                    </div>
                    {hud.stage < hud.maxUnlockedStage && (
                      <button
                        className="pixel-btn"
                        onClick={() => engineRef.current?.goToStage(hud.maxUnlockedStage)}
                        style={{
                          background: '#38aa54',
                          borderRadius: '6px',
                          padding: '6px 8px',
                          fontSize: '11px',
                          marginTop: '2px',
                        }}
                      >
                        ⚡ กลับไปด่านสูงสุด (Stage {hud.maxUnlockedStage})
                      </button>
                    )}
                  </div>
                );
              })()}
            </div>
          )}
        </div>

        {/* Bottom 5-Tab Navigation Bar (matching screenshot) */}
        <nav
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(5, 1fr)',
            background: '#8d5b32',
            borderTop: '3px solid #0a0810',
            height: '56px',
            flexShrink: 0,
          }}
        >
          {[
            { id: 'upgrade' as BottomTab, label: 'อัพเกรด', icon: '⚔️' },
            { id: 'team' as BottomTab, label: 'ทีม', icon: '👥' },
            { id: 'dungeon' as BottomTab, label: 'ด่าน', icon: '🗺️' },
            { id: 'summon' as BottomTab, label: 'อัญเชิญ', icon: '✨' },
            { id: 'lobby' as BottomTab, label: 'ล็อบบี้', icon: '🏰' },
          ].map((tab) => {
            const active = bottomTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  sfx.playPlace();
                  if (tab.id === 'summon') {
                    setLobbyTab('gacha');
                    setShowLobby(true);
                  } else if (tab.id === 'lobby') {
                    setLobbyTab('traits');
                    setShowLobby(true);
                  } else {
                    setBottomTab(tab.id);
                  }
                }}
                style={{
                  background: active ? '#b37642' : 'transparent',
                  border: 'none',
                  borderRight: '1px solid rgba(0,0,0,0.3)',
                  color: '#fff',
                  fontFamily: 'inherit',
                  fontWeight: 800,
                  fontSize: '11px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '2px',
                  cursor: 'pointer',
                  textShadow: '1px 1px 0 #000',
                }}
              >
                <span style={{ fontSize: '16px' }}>{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {showLobby && (
        <Suspense fallback={null}>
          <LobbyModal
          profile={profile}
          canEditLoadout={true}
          initialTab={lobbyTab}
          cloudUserId={cloudUserId}
          username={currentUser.username}
          onClose={() => setShowLobby(false)}
          onSummon={(count, banner, autoSellRarities) => {
            const res = summonGacha(profileRef.current, count, banner, autoSellRarities);
            if (!res) return null;
            profileRef.current = res.profile;
            setProfile(res.profile);
            return {
              results: res.results,
              autoSoldCount: res.autoSoldCount,
              autoSoldGems: res.autoSoldGems,
            };
          }}
          onRerollTrait={(uid) => {
            const next = rerollUnitTrait(profileRef.current, uid);
            if (!next) return null;
            profileRef.current = next;
            setProfile(next);
            return next.inventory.find((u) => u.uid === uid) ?? null;
          }}
          onInstantRerollTrait={(uid, maxRolls, stopCheck) => {
            const res = instantRerollUnitTrait(profileRef.current, uid, maxRolls, stopCheck);
            if (!res) return null;
            profileRef.current = res.profile;
            setProfile(res.profile);
            return res;
          }}
          onFuseDupe={(uid) => {
            const next = fuseDuplicateUnit(profile, uid);
            if (next) setProfile(next);
          }}
          onEvolveUnit={(uid) => {
            const next = evolveUnit(profile, uid);
            if (next) setProfile(next);
          }}
          onToggleEquip={(uid) => {
            setProfile((prev) => toggleEquipUnit(prev, uid));
          }}
          onToggleLock={(uid) => {
            setProfile((prev) => toggleLockUnit(prev, uid));
          }}
          onTransferShiny={(uid) => {
            const next = transferShiny(profileRef.current, uid);
            if (next) {
              profileRef.current = next;
              setProfile(next);
            }
          }}
          onSellUnits={(uids) => {
            const res = sellUnits(profile, uids);
            if (!res) return null;
            setProfile(res.profile);
            return { gemsEarned: res.gemsEarned, soldCount: res.soldCount };
          }}
          onClaimMission={(missionId) => {
            const next = claimDailyMission(profile, missionId);
            if (next) setProfile(next);
          }}
          onClaimAchievement={(achId) => {
            const next = claimAchievement(profile, achId);
            if (next) setProfile(next);
          }}
          onClaimIndexReward={(rewardId) => {
            const next = claimIndexReward(profile, rewardId);
            if (next) setProfile(next);
          }}
          onSavePreset={(name) => setProfile((prev) => saveTeamPreset(prev, name))}
          onLoadPreset={(idx) => setProfile((prev) => loadTeamPreset(prev, idx))}
          onDeletePreset={(idx) => setProfile((prev) => deleteTeamPreset(prev, idx))}
          onBuyBoost={(boostId) => {
            const next = buyBoost(profile, boostId);
            if (next) setProfile(next);
          }}
          onUnlockSpeed3x={() => {
            const next = unlockSpeed3x(profileRef.current);
            if (next) setProfile(next);
          }}
          onBuyPremiumBp={() => {
            const next = buyPremiumBattlePass(profileRef.current);
            if (next) setProfile(next);
          }}
          onBuyShopTokens={(amount, costGems) => {
            const next = buyShopTokens(profileRef.current, amount, costGems);
            if (next) setProfile(next);
          }}
          onBuyBpXp={(xpAmount, costGems) => {
            const next = buyBattlePassXp(profileRef.current, xpAmount, costGems);
            if (next) setProfile(next);
          }}
          onEquipRelic={(uid) => {
            setProfile((prev) => equipRelic(prev, uid));
          }}
          onUnequipRelic={(slot) => {
            setProfile((prev) => unequipRelic(prev, slot));
          }}
          onToggleLockRelic={(uid) => {
            setProfile((prev) => toggleLockRelic(prev, uid));
          }}
          onUpgradeRelic={(uid) => {
            const res = upgradeRelic(profileRef.current, uid);
            if (!res) return null;
            profileRef.current = res.profile;
            setProfile(res.profile);
            return { newLevel: res.newLevel };
          }}
          onAutoEquipRelics={() => {
            setProfile((prev) => autoEquipBestRelics(prev));
          }}
          onSalvageRelicsBulk={(maxRarity) => {
            const res = salvageRelicsByRarity(profileRef.current, maxRarity);
            if (!res) return null;
            profileRef.current = res.profile;
            setProfile(res.profile);
            return { count: res.count, gemsEarned: res.gemsEarned, tokensEarned: res.tokensEarned };
          }}
          onSalvageRelic={(uid) => {
            const res = salvageRelic(profileRef.current, uid);
            if (!res) return null;
            profileRef.current = res.profile;
            setProfile(res.profile);
            return { gemsEarned: res.gemsEarned, tokensEarned: res.tokensEarned };
          }}
          onStartDailyBoss={() => {
            setShowLobby(false);
            engineRef.current?.startDailyBoss();
          }}
          onStartEndlessFloor={(floor) => {
            setShowLobby(false);
            engineRef.current?.startEndlessFloor(floor);
          }}
          onStartPvpBattle={(rivalName, rivalPower, enemyElement, rivalTeam) => {
            setShowLobby(false);
            lastPvpRef.current = { rivalName, rivalPower, enemyElement, rivalTeam };
            engineRef.current?.startPvpMatch(rivalName, rivalPower, enemyElement, rivalTeam);
          }}
          onClaimBpTier={(tier, isPremium) => {
            const next = claimBattlePassTier(profileRef.current, tier, isPremium);
            if (next) setProfile(next);
          }}
          onClaimAllBp={() => {
            const next = claimAllBattlePassTiers(profileRef.current);
            if (next) setProfile(next);
          }}
          onCreateOrRenameGuild={(name) => {
            const next = createOrRenameGuild(profileRef.current, name);
            profileRef.current = next;
            setProfile(next);
          }}
          onGuildCheckIn={() => {
            const next = claimGuildCheckIn(profileRef.current);
            if (next) {
              profileRef.current = next;
              setProfile(next);
            }
          }}
          onBuyGuildShopItem={(itemId, guildLevel) => {
            const res = buyGuildShopItem(profileRef.current, itemId, guildLevel);
            if (!res) return null;
            profileRef.current = res.profile;
            setProfile(res.profile);
            return { label: res.label };
          }}
          onClaimDailyLogin={() => {
            const res = claimDailyLogin(profileRef.current);
            if (!res) return null;
            profileRef.current = res.profile;
            setProfile(res.profile);
            return { day: res.day, gems: res.gems, tokens: res.tokens, relicName: res.relicName };
          }}
          onRedeemCode={(code) => {
            const res = redeemPromoCode(profile, code);
            if (res.ok) setProfile(res.profile);
            return { message: res.message, ok: res.ok };
          }}
          />
        </Suspense>
      )}

      {showAdmin && currentUser.role === 'admin' && (
        <Suspense fallback={null}>
          <AdminModal
          currentUsername={currentUser.username}
          onProfileUpdated={(next) => setProfile(next)}
          onAddMatchGold={(amount) => {
            if (engineRef.current) {
              engineRef.current.gold += amount;
              engineRef.current.emitHud();
            }
          }}
          onHealBase={() => {
            if (engineRef.current) {
              engineRef.current.squadHp = engineRef.current.squadMaxHp;
              engineRef.current.emitHud();
            }
          }}
          onClearWave={() => {
            if (engineRef.current) {
              engineRef.current.enemies = [];
              engineRef.current.emitHud();
            }
          }}
          onClose={() => setShowAdmin(false)}
          />
        </Suspense>
      )}

      {showSettings && (
        <Suspense fallback={null}>
          <SettingsModal
            volume={volume}
            muted={muted}
            reducedEffects={reducedEffects}
            profile={profile}
            isCloudUser={Boolean(cloudUserId)}
            onChangeVolume={setVolume}
            onToggleMute={() => setMuted((prev) => !prev)}
            onToggleReducedEffects={() => setReducedEffects((prev) => !prev)}
            onImportProfile={(nextProfile) => {
              const normalized = normalizeProfile(nextProfile);
              profileRef.current = normalized;
              setProfile(normalized);
              showArenaToast('✅ นำเข้าข้อมูลเซฟเรียบร้อยแล้ว');
            }}
            onClose={() => setShowSettings(false)}
          />
        </Suspense>
      )}

      {showMail && (
        <Suspense fallback={null}>
          <MailModal
            profile={profile}
            onClaimMail={(mailId) => {
              const res = claimMailItem(profileRef.current, mailId);
              if (!res) return null;
              profileRef.current = res.profile;
              setProfile(res.profile);
              return { gems: res.gems, tokens: res.tokens, relicName: res.relicName };
            }}
            onClose={() => setShowMail(false)}
          />
        </Suspense>
      )}

      {arenaResult && (
        <Suspense fallback={null}>
          <ArenaResultModal
            summary={arenaResult}
            nextActionLabel={
              arenaResult.mode === 'endless'
                ? arenaResult.won
                  ? `ลุยชั้น ${(arenaResult.floor ?? 1) + 1} ต่อ`
                  : `ท้าชั้น ${arenaResult.floor ?? 1} อีกครั้ง`
                : arenaResult.mode === 'pvp' && lastPvpRef.current
                  ? 'ท้าดวลซ้ำ'
                  : undefined
            }
            onNextAction={
              arenaResult.mode === 'endless'
                ? () => {
                    const nextFloor = arenaResult.won
                      ? (arenaResult.floor ?? 1) + 1
                      : arenaResult.floor ?? 1;
                    setArenaResult(null);
                    engineRef.current?.startEndlessFloor(nextFloor);
                  }
                : arenaResult.mode === 'pvp' && lastPvpRef.current
                  ? () => {
                      const prev = lastPvpRef.current;
                      setArenaResult(null);
                      if (prev) {
                        engineRef.current?.startPvpMatch(
                          prev.rivalName,
                          prev.rivalPower,
                          prev.enemyElement ?? 'Dark',
                          prev.rivalTeam
                        );
                      }
                    }
                  : undefined
            }
            onClose={() => setArenaResult(null)}
          />
        </Suspense>
      )}
    </div>
  );
}
