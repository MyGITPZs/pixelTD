import { useEffect, useMemo, useRef, useState } from 'react';
import { sfx } from './audio/sfx';
import { ELEMENT_COLORS } from './config/elements';
import { MAPS } from './config/maps';
import { getUnitSpriteUrl } from './config/sprites';
import { TRAIT_MAP } from './config/traits';
import { getUnitStatsAtLevel, UNIT_MAP } from './config/units';
import { GameEngine } from './engine/GameEngine';
import { renderGame } from './engine/Renderer';
import { AuthAccount, getCurrentUser, logoutAccount } from './store/authStore';
import {
  cloudGetSessionUser,
  cloudSignOut,
  loadCloudProfile,
  saveCloudProfile,
} from './store/cloudStore';
import {
  buyBoost,
  claimAchievement,
  claimAllBattlePassTiers,
  claimBattlePassTier,
  claimDailyMission,
  claimIndexReward,
  deleteTeamPreset,
  evolveUnit,
  fuseDuplicateUnit,
  getClaimableCounts,
  grantMatchRewards,
  instantRerollUnitTrait,
  loadProfile,
  loadTeamPreset,
  normalizeProfile,
  recordPvpMatch,
  redeemPromoCode,
  rerollUnitTrait,
  saveTeamPreset,
  sellUnits,
  summonGacha,
  toggleEquipUnit,
} from './store/playerStore';
import { HudSnapshot, OwnedUnit, PlayerProfile, Vec2 } from './types/game';
import { AdminModal } from './ui/AdminModal';
import { AuthScreen } from './ui/AuthScreen';
import { LobbyModal, LobbyTab } from './ui/LobbyModal';
import { formatCompactNumber } from './utils/format';

const INITIAL_HUD: HudSnapshot = {
  gold: 450,
  baseHp: 100,
  maxBaseHp: 100,
  wave: 0,
  totalWaves: 10,
  mode: 'story',
  mapId: MAPS[0].id,
  status: 'idle',
  speedMultiplier: 1,
  autoWave: false,
  autoSkip: false,
  autoSkill: false,
  autoRetry: false,
  autoQuickPlace: false,
  savedLayoutCount: 0,
  timeStopTimer: 0,
  overdriveTimer: 0,
  waveActive: false,
  enemiesRemaining: 0,
  selectedUnit: null,
  totalDamageDealt: 0,
  matchElapsed: 0,
  placedCounts: {},
  unitBreakdown: [],
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const hoverTileRef = useRef<Vec2 | null>(null);
  const placingOwnedRef = useRef<OwnedUnit | null>(null);
  const rewardGrantedRef = useRef(false);

  const [currentUser, setCurrentUser] = useState<AuthAccount | null>(() => getCurrentUser());
  const [cloudUserId, setCloudUserId] = useState<string | null>(null);
  const [profile, setProfile] = useState<PlayerProfile>(() =>
    loadProfile(getCurrentUser()?.username)
  );
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [placingUid, setPlacingUid] = useState<string | null>(null);
  const [showLobby, setShowLobby] = useState(false);
  const [lobbyTab, setLobbyTab] = useState<LobbyTab>('gacha');
  const [showAdmin, setShowAdmin] = useState(false);
  const [muted, setMuted] = useState(false);
  const [lastMatchReward, setLastMatchReward] = useState<{
    gems: number;
    tokens: number;
  } | null>(null);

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

  const placingOwned = useMemo(
    () => equippedUnits.find((u) => u.uid === placingUid) ?? null,
    [equippedUnits, placingUid]
  );

  const claimCounts = useMemo(() => getClaimableCounts(profile), [profile]);

  useEffect(() => {
    placingOwnedRef.current = placingOwned;
  }, [placingOwned]);

  useEffect(() => {
    engineRef.current?.setAvailableInventory(profile.inventory);
  }, [profile.inventory]);

  // Restore Supabase Cloud session on mount
  useEffect(() => {
    let active = true;
    cloudGetSessionUser().then(async (session) => {
      if (!active || !session) return;
      setCurrentUser(session.user);
      setCloudUserId(session.userId);
      const cloudProf = await loadCloudProfile(session.userId);
      if (!active) return;
      if (cloudProf) {
        const normalized = normalizeProfile(cloudProf);
        setProfile(normalized);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Sync profile changes to Supabase Cloud (debounced)
  useEffect(() => {
    if (!cloudUserId || !currentUser) return;
    const timer = window.setTimeout(() => {
      void saveCloudProfile(cloudUserId, currentUser.username, profile);
    }, 500);
    return () => window.clearTimeout(timer);
  }, [profile, cloudUserId, currentUser]);

  useEffect(() => {
    if (!currentUser) return;

    const engine = new GameEngine((snapshot) => setHud(snapshot));
    engine.setAvailableInventory(profileRef.current.inventory);
    engineRef.current = engine;
    engine.emitHud();

    let animId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      engine.update(dt);

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        renderGame(ctx, engine, {
          tile: hoverTileRef.current,
          placingUnitId: placingOwnedRef.current?.configId ?? null,
        });
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [currentUser]);

  useEffect(() => {
    if (
      (hud.status === 'victory' || hud.status === 'defeat') &&
      !rewardGrantedRef.current &&
      engineRef.current
    ) {
      rewardGrantedRef.current = true;
      const engine = engineRef.current;
      const wavesCleared =
        hud.status === 'victory' ? hud.wave : Math.max(0, hud.wave - 1);
      setProfile((prev) => {
        const res = grantMatchRewards(
          prev,
          hud.status === 'victory',
          wavesCleared,
          hud.mode,
          engine.totalKills,
          engine.totalUpgrades,
          hud.mapId
        );
        setLastMatchReward({ gems: res.gemsEarned, tokens: res.tokensEarned });
        return res.profile;
      });
    }
  }, [hud.status, hud.wave, hud.mode, hud.mapId]);

  useEffect(() => {
    if (!hud.autoRetry || (hud.status !== 'victory' && hud.status !== 'defeat')) return;
    const timer = window.setTimeout(() => {
      setPlacingUid(null);
      rewardGrantedRef.current = false;
      setLastMatchReward(null);
      engineRef.current?.reset();
      if (engineRef.current?.autoQuickPlace) {
        engineRef.current.applyQuickPlace(profileRef.current.inventory);
      }
      engineRef.current?.startNextWave();
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [hud.autoRetry, hud.status]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showLobby) {
        if (e.key === 'Escape') setShowLobby(false);
        return;
      }
      if (e.code === 'Escape' || e.key === 'Escape') {
        setPlacingUid(null);
        engineRef.current?.clearSelection();
      } else if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        engineRef.current?.startNextWave();
      } else if (e.code === 'KeyQ') {
        engineRef.current?.triggerUnitSkill();
      } else {
        const digitMatch = /^(?:Digit|Numpad)([1-6])$/.exec(e.code);
        const slot = digitMatch
          ? Number(digitMatch[1])
          : ['1', '2', '3', '4', '5', '6'].includes(e.key)
            ? Number(e.key)
            : 0;
        if (slot >= 1 && slot <= 6) {
          const unit = equippedUnits[slot - 1];
          if (unit) {
            setPlacingUid((prev) => (prev === unit.uid ? null : unit.uid));
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [equippedUnits, showLobby]);

  const getTileFromPointer = (e: React.MouseEvent<HTMLCanvasElement>): Vec2 | null => {
    const canvas = canvasRef.current;
    const engine = engineRef.current;
    if (!canvas || !engine) return null;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    const col = Math.floor(x / engine.map.tileSize);
    const row = Math.floor(y / engine.map.tileSize);
    if (col < 0 || col >= engine.map.cols || row < 0 || row >= engine.map.rows) {
      return null;
    }
    return { x: col, y: row };
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current;
    const tile = getTileFromPointer(e);
    if (!engine || !tile) return;

    if (placingOwned) {
      const placed = engine.placeUnit(placingOwned, tile.x, tile.y);
      if (placed && !e.shiftKey) {
        setPlacingUid(null);
      }
      return;
    }

    engine.selectUnitAt(tile.x, tile.y);
  };

  const handleCanvasContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    setPlacingUid(null);
    engineRef.current?.clearSelection();
  };

  const handleResetMatch = () => {
    setPlacingUid(null);
    rewardGrantedRef.current = false;
    setLastMatchReward(null);
    engineRef.current?.reset();
  };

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
    setPlacingUid(null);
    rewardGrantedRef.current = false;
    setLastMatchReward(null);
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

  const selectedCfg = hud.selectedUnit ? UNIT_MAP[hud.selectedUnit.configId] : null;
  const selectedStats =
    hud.selectedUnit && selectedCfg
      ? getUnitStatsAtLevel(
          selectedCfg,
          hud.selectedUnit.level,
          hud.selectedUnit.trait,
          hud.selectedUnit.shiny,
          hud.selectedUnit.buffedDamagePct,
          hud.selectedUnit.stars,
          hud.selectedUnit.evolved,
          hud.selectedUnit.trait2
        )
      : null;

  return (
    <div
      style={{
        height: '100vh',
        display: 'flex',
        flexDirection: 'column',
        padding: '6px 8px',
        gap: '6px',
      }}
    >
      {/* Top HUD (2 fixed rows — responsive for desktop & mobile) */}
      <header
        className="pixel-box"
        style={{
          display: 'flex',
          flexDirection: 'column',
          padding: '6px 10px',
          gap: '5px',
          flexShrink: 0,
        }}
      >
        {/* Row 1: Title, Account, Resources, System Buttons */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            minHeight: '26px',
            overflowX: 'auto',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', whiteSpace: 'nowrap', flexShrink: 0 }}>
            <span style={{ fontWeight: 900, color: 'var(--accent)', fontSize: '13px' }}>
              ANIME PIXEL DEFENSE
            </span>
            <span
              style={{
                fontSize: '10px',
                padding: '2px 5px',
                background: currentUser.role === 'admin' ? '#ffce60' : '#2d2742',
                color: currentUser.role === 'admin' ? '#0a0810' : '#7df9ff',
                fontWeight: 800,
                border: '1px solid #0a0810',
              }}
            >
              {currentUser.username}
              {currentUser.role === 'admin' ? ' [ADMIN]' : ''}
            </span>
            <div style={{ display: 'flex', gap: '8px', fontSize: '11px', fontWeight: 700 }}>
              <span style={{ color: '#e8424e' }}>
                HP:{hud.baseHp}/{hud.maxBaseHp}
              </span>
              <span style={{ color: '#ffce60' }}>
                GOLD:{formatCompactNumber(hud.gold)}G
              </span>
              <span style={{ color: '#4aa3ff' }}>
                W:{hud.wave}
                {hud.totalWaves ? `/${hud.totalWaves}` : '(INF)'}
              </span>
              <span style={{ color: '#7df9ff' }}>
                GEMS:{formatCompactNumber(profile.gems)}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0, whiteSpace: 'nowrap' }}>
            {currentUser.role === 'admin' && (
              <button
                className="pixel-btn"
                style={{ background: '#ffce60', color: '#0a0810', textShadow: 'none', fontSize: '10px', padding: '4px 6px' }}
                onClick={() => setShowAdmin(true)}
              >
                ADMIN
              </button>
            )}
            <button
              className="pixel-btn"
              style={{ background: '#468cff', fontSize: '10px', padding: '4px 6px' }}
              onClick={() => {
                setLobbyTab('guide');
                setShowLobby(true);
              }}
            >
              ? GUIDE
            </button>
            <button
              className="pixel-btn"
              style={{ background: muted ? '#574e75' : '#3a3452', fontSize: '10px', padding: '4px 6px' }}
              onClick={() => {
                sfx.muted = !muted;
                setMuted(!muted);
              }}
            >
              {muted ? 'SFX:OFF' : 'SFX:ON'}
            </button>
            <button
              className="pixel-btn"
              style={{ background: '#574e75', fontSize: '10px', padding: '4px 6px' }}
              onClick={handleResetMatch}
            >
              RESET
            </button>
            <button
              className="pixel-btn"
              style={{ background: '#e8424e', fontSize: '10px', padding: '4px 6px' }}
              onClick={handleLogout}
            >
              LOGOUT
            </button>
          </div>
        </div>

        {/* Row 2: Map, Mode, Lobby & Wave Controls */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '6px',
            minHeight: '28px',
            overflowX: 'auto',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexShrink: 0, whiteSpace: 'nowrap' }}>
            <select
              value={hud.mapId}
              disabled={hud.wave > 0}
              onChange={(e) => engineRef.current?.setMap(e.target.value)}
              style={{
                background: 'var(--panel-light)',
                color: '#fff',
                border: '2px solid #0a0810',
                padding: '4px 6px',
                fontFamily: 'inherit',
                fontWeight: 700,
                fontSize: '10px',
                opacity: hud.wave > 0 ? 0.55 : 1,
                cursor: hud.wave > 0 ? 'not-allowed' : 'pointer',
              }}
            >
              {MAPS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.difficultyMult}x)
                </option>
              ))}
            </select>
            <button
              className="pixel-btn"
              disabled={hud.wave > 0}
              style={{
                background:
                  hud.mode === 'challenge'
                    ? '#b470ff'
                    : hud.mode === 'tower'
                      ? '#e8424e'
                      : hud.mode === 'infinite'
                        ? '#e67e22'
                        : '#468cff',
                fontSize: '10px',
                minWidth: '108px',
                padding: '4px 6px',
              }}
              onClick={() => {
                const nextMode =
                  hud.mode === 'story'
                    ? 'infinite'
                    : hud.mode === 'infinite'
                      ? 'tower'
                      : hud.mode === 'tower'
                        ? 'challenge'
                        : 'story';
                engineRef.current?.setMode(nextMode);
              }}
            >
              MODE:{' '}
              {hud.mode === 'tower'
                ? 'BOSS RUSH'
                : hud.mode === 'challenge'
                  ? 'CHALLENGE'
                  : hud.mode.toUpperCase()}
            </button>
            <button
              className="pixel-btn"
              style={{ background: '#9b59b6', fontSize: '10px', padding: '4px 8px', whiteSpace: 'nowrap' }}
              onClick={() => {
                setLobbyTab('gacha');
                setShowLobby(true);
              }}
            >
              LOBBY & GACHA
              {claimCounts.total > 0 && (
                <span
                  style={{
                    marginLeft: '5px',
                    background: '#e8424e',
                    color: '#fff',
                    border: '1px solid #0a0810',
                    padding: '0 4px',
                    fontSize: '9px',
                    fontWeight: 900,
                  }}
                >
                  {claimCounts.total}
                </span>
              )}
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0, whiteSpace: 'nowrap' }}>
            <button
              className="pixel-btn"
              style={{ background: '#38aa54', minWidth: '112px', fontSize: '10px', padding: '4px 6px' }}
              disabled={hud.waveActive || hud.status === 'victory' || hud.status === 'defeat'}
              onClick={() => engineRef.current?.startNextWave()}
            >
              {hud.wave === 0
                ? 'START WAVE 1'
                : hud.waveActive
                  ? `WAVE ${hud.wave} (${hud.enemiesRemaining})`
                  : `NEXT WAVE ${hud.wave + 1}`}
            </button>
            <button
              className="pixel-btn"
              style={{
                minWidth: '38px',
                fontSize: '10px',
                padding: '4px 5px',
                background:
                  hud.speedMultiplier === 10
                    ? '#ffce60'
                    : hud.speedMultiplier === 5
                      ? '#e8424e'
                      : hud.speedMultiplier === 3
                        ? '#9b59b6'
                        : hud.speedMultiplier === 2
                          ? '#e67e22'
                          : '#468cff',
                color: hud.speedMultiplier === 10 ? '#0a0810' : '#fff',
                textShadow: hud.speedMultiplier === 10 ? 'none' : undefined,
              }}
              onClick={() => engineRef.current?.toggleSpeed()}
            >
              {hud.speedMultiplier}x
            </button>
            <button
              className="pixel-btn"
              style={{ background: hud.autoWave ? '#9b59b6' : '#3a3452', fontSize: '10px', padding: '4px 6px' }}
              onClick={() => engineRef.current?.toggleAutoWave()}
            >
              AUTO
            </button>
            <button
              className="pixel-btn"
              style={{ background: hud.autoSkip ? '#e67e22' : '#3a3452', fontSize: '10px', padding: '4px 6px' }}
              onClick={() => engineRef.current?.toggleAutoSkip()}
              title="เริ่ม Wave ถัดไปทันทีเมื่อศัตรูเกิดครบ"
            >
              SKIP:{hud.autoSkip ? 'ON' : 'OFF'}
            </button>
            <button
              className="pixel-btn"
              style={{ background: hud.autoRetry ? '#38aa54' : '#3a3452', fontSize: '10px', padding: '4px 6px' }}
              onClick={() => engineRef.current?.toggleAutoRetry()}
              title="เล่นใหม่อัตโนมัติเมื่อจบด่าน"
            >
              RETRY:{hud.autoRetry ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Arena + Inspector */}
      <div style={{ flex: 1, display: 'flex', gap: '10px', minHeight: 0 }}>
        <div
          className="pixel-box"
          style={{
            flex: 1,
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#161320',
            overflow: 'hidden',
          }}
        >
          <canvas
            ref={canvasRef}
            width={800}
            height={520}
            onMouseMove={(e) => {
              hoverTileRef.current = getTileFromPointer(e);
            }}
            onMouseLeave={() => {
              hoverTileRef.current = null;
            }}
            onClick={handleCanvasClick}
            onContextMenu={handleCanvasContextMenu}
            style={{
              maxWidth: '100%',
              maxHeight: '100%',
              aspectRatio: '800 / 520',
              imageRendering: 'pixelated',
              cursor: placingOwned ? 'crosshair' : 'pointer',
            }}
          />

          {(hud.status === 'victory' || hud.status === 'defeat') && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: 'rgba(10, 8, 16, 0.85)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '12px',
                padding: '16px',
              }}
            >
              <h2
                style={{
                  margin: 0,
                  fontSize: '34px',
                  color: hud.status === 'victory' ? '#ffce60' : '#e8424e',
                  textShadow: '3px 3px 0 #000',
                }}
              >
                {hud.status === 'victory' ? 'VICTORY!' : 'DEFEAT!'}
              </h2>
              <div style={{ fontSize: '13px', color: '#d0cae8' }}>
                Wave: <strong>{hud.wave}</strong> • Total Damage:{' '}
                <strong style={{ color: '#ffce60' }}>{formatCompactNumber(hud.totalDamageDealt)}</strong>
                {lastMatchReward && (
                  <span style={{ marginLeft: '12px', color: '#7df9ff' }}>
                    +{formatCompactNumber(lastMatchReward.gems)} Gems
                    {lastMatchReward.tokens > 0 && ` • +${lastMatchReward.tokens} Trait Token`}
                  </span>
                )}
              </div>

              {hud.unitBreakdown.length > 0 && (
                <div
                  className="pixel-box"
                  style={{
                    padding: '10px 14px',
                    minWidth: '280px',
                    fontSize: '12px',
                    display: 'grid',
                    gap: '4px',
                  }}
                >
                  <strong style={{ color: '#ffce60', marginBottom: '2px' }}>MATCH STATS</strong>
                  {hud.unitBreakdown.slice(0, 5).map((u, idx) => (
                    <div key={idx} style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>
                        {u.shiny ? '✦ ' : ''}
                        {u.name}
                      </span>
                      <span style={{ color: '#d0cae8' }}>
                        {formatCompactNumber(u.damage)} DMG ({u.kills} K)
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  className="pixel-btn"
                  style={{ background: '#9b59b6', fontSize: '14px', padding: '10px 16px' }}
                  onClick={() => setShowLobby(true)}
                >
                  LOBBY & GACHA
                </button>
                <button
                  className="pixel-btn"
                  style={{ background: '#38aa54', fontSize: '14px', padding: '10px 18px' }}
                  onClick={handleResetMatch}
                >
                  PLAY AGAIN
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Unit Inspector Sidebar */}
        <aside
          className="pixel-box"
          style={{
            width: 'clamp(205px, 27vw, 270px)',
            flexShrink: 0,
            padding: '10px',
            display: 'flex',
            flexDirection: 'column',
            gap: '7px',
            overflowY: 'auto',
          }}
        >
          {hud.selectedUnit && selectedCfg && selectedStats ? (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <img
                    src={getUnitSpriteUrl(hud.selectedUnit.configId, hud.selectedUnit.shiny, hud.selectedUnit.evolved)}
                    alt={selectedCfg.name}
                    style={{ width: '36px', height: '36px', objectFit: 'contain', imageRendering: 'pixelated' }}
                  />
                  <strong style={{ fontSize: '16px', color: selectedCfg.color }}>
                    {hud.selectedUnit.shiny ? '✦ ' : ''}
                    {selectedCfg.name}
                  </strong>
                </div>
                <span
                  style={{
                    fontSize: '11px',
                    padding: '2px 6px',
                    background: ELEMENT_COLORS[selectedCfg.element],
                    color: '#0a0810',
                    fontWeight: 800,
                  }}
                >
                  {selectedCfg.element.toUpperCase()}
                </span>
              </div>
              <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
                {hud.selectedUnit.evolved && selectedCfg.evolve
                  ? selectedCfg.evolve.title
                  : selectedCfg.title}{' '}
                • LV.{hud.selectedUnit.level}
                {hud.selectedUnit.stars > 0 && ` • ${'★'.repeat(hud.selectedUnit.stars)}`}
                {hud.selectedUnit.evolved && (
                  <span style={{ color: '#c77dff', fontWeight: 800 }}> • EVOLVED</span>
                )}
              </div>

              {hud.selectedUnit.evolved && selectedCfg.evolve && (
                <div style={{ fontSize: '11px', color: '#c77dff', fontWeight: 700 }}>
                  ⚡ Passive: {selectedCfg.evolve.passiveDesc}
                </div>
              )}

              {hud.selectedUnit.trait !== 'none' && (
                <div
                  style={{
                    fontSize: '11px',
                    color: TRAIT_MAP[hud.selectedUnit.trait].color,
                    fontWeight: 700,
                  }}
                >
                  Trait: {TRAIT_MAP[hud.selectedUnit.trait].name} (
                  {TRAIT_MAP[hud.selectedUnit.trait].description})
                  {hud.selectedUnit.trait2 && hud.selectedUnit.trait2 !== 'none' && (
                    <div style={{ color: TRAIT_MAP[hud.selectedUnit.trait2].color }}>
                      ✦ 2nd: {TRAIT_MAP[hud.selectedUnit.trait2].name} (
                      {TRAIT_MAP[hud.selectedUnit.trait2].description})
                    </div>
                  )}
                </div>
              )}

              <div
                style={{
                  background: 'var(--panel-light)',
                  padding: '8px',
                  fontSize: '12px',
                  display: 'grid',
                  gap: '4px',
                }}
              >
                {selectedCfg.role === 'Farm' ? (
                  <div>GOLD / WAVE: +{selectedStats.farmGoldPerWave}G</div>
                ) : selectedCfg.role === 'Support' ? (
                  <>
                    <div>BUFF DMG: +{selectedStats.buffDamagePct}%</div>
                    <div>RANGE: {selectedStats.range}px</div>
                  </>
                ) : (
                  <>
                    <div>SHAPE: {selectedCfg.attackShape.toUpperCase()}</div>
                    <div>
                      DMG: {formatCompactNumber(selectedStats.damage)}
                      {hud.selectedUnit.buffedDamagePct > 0 && (
                        <span style={{ color: '#fff3a1' }}>
                          {' '}
                          (+{hud.selectedUnit.buffedDamagePct}%)
                        </span>
                      )}
                    </div>
                    <div>RANGE: {selectedStats.range}px</div>
                    <div>CD: {selectedStats.cooldown}s</div>
                    <div>
                      TOTAL: {formatCompactNumber(hud.selectedUnit.damageDealt)} DMG ({hud.selectedUnit.kills} K)
                    </div>
                  </>
                )}
              </div>

              {selectedCfg.role === 'DPS' && (
                <button
                  className="pixel-btn"
                  style={{ background: '#468cff' }}
                  onClick={() => engineRef.current?.cycleSelectedTargetMode()}
                >
                  TARGET: {hud.selectedUnit.targetMode.toUpperCase()}
                </button>
              )}

              {selectedCfg.skill && (
                <button
                  className="pixel-btn"
                  title={selectedCfg.skill.description}
                  disabled={
                    hud.selectedUnit.skillCooldownTimer > 0 ||
                    hud.selectedUnit.stunTimer > 0 ||
                    hud.status === 'victory' ||
                    hud.status === 'defeat'
                  }
                  style={{
                    background:
                      hud.selectedUnit.skillCooldownTimer <= 0 ? selectedCfg.color : '#262038',
                    color: '#fff',
                    fontSize: '11px',
                  }}
                  onClick={() => engineRef.current?.triggerUnitSkill(hud.selectedUnit?.instanceId)}
                >
                  [Q] {selectedCfg.skill.name.toUpperCase()}
                  {hud.selectedUnit.skillCooldownTimer > 0
                    ? ` (${hud.selectedUnit.skillCooldownTimer.toFixed(1)}s)`
                    : ' (READY)'}
                </button>
              )}

              <button
                className="pixel-btn"
                style={{ background: '#ffce60', color: '#0a0810', textShadow: 'none' }}
                disabled={selectedStats.nextCost === null || hud.gold < selectedStats.nextCost}
                onClick={() => engineRef.current?.upgradeSelectedUnit()}
              >
                {selectedStats.nextCost === null
                  ? 'MAX LEVEL'
                  : `UPGRADE (${formatCompactNumber(selectedStats.nextCost)}G)`}
              </button>

              <button
                className="pixel-btn"
                style={{
                  background: hud.selectedUnit.autoUpgrade ? '#38aa54' : '#3a3452',
                }}
                onClick={() => engineRef.current?.toggleSelectedAutoUpgrade()}
              >
                AUTO UPGRADE: {hud.selectedUnit.autoUpgrade ? 'ON' : 'OFF'}
              </button>

              <button
                className="pixel-btn"
                style={{ background: '#e8424e', marginTop: 'auto' }}
                onClick={() => engineRef.current?.sellSelectedUnit()}
              >
                SELL (+{formatCompactNumber(Math.floor(hud.selectedUnit.totalSpent * 0.6))}G)
              </button>
            </>
          ) : (
              <div style={{ fontSize: '12px', color: 'var(--muted)', lineHeight: 1.55 }}>
                <strong style={{ color: 'var(--text)', display: 'block', marginBottom: '4px' }}>
                  LIVE DPS METER
                </strong>
                <div>
                  Team DPS:{' '}
                  <strong style={{ color: '#ffce60' }}>
                    {formatCompactNumber(hud.totalDamageDealt / Math.max(1, hud.matchElapsed))}
                  </strong>
                  /s
                </div>
                {hud.unitBreakdown.length > 0 && (
                  <div
                    style={{
                      background: 'var(--panel-light)',
                      padding: '6px 8px',
                      marginTop: '6px',
                      display: 'grid',
                      gap: '3px',
                      fontSize: '11px',
                    }}
                  >
                    {hud.unitBreakdown.slice(0, 4).map((u, idx) => (
                      <div key={idx} style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>
                          {u.shiny ? '✦ ' : ''}
                          {u.name}
                        </span>
                        <span style={{ color: '#7df9ff' }}>
                          {formatCompactNumber(u.damage / Math.max(1, hud.matchElapsed))}/s
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div style={{ display: 'flex', gap: '6px', marginTop: '10px' }}>
                  <button
                    className="pixel-btn"
                    style={{ flex: 1, fontSize: '10px', padding: '5px 6px', background: '#38aa54' }}
                    onClick={() => engineRef.current?.setAllAutoUpgrade(true)}
                  >
                    AUTO UPG ALL
                  </button>
                  <button
                    className="pixel-btn"
                    style={{ flex: 1, fontSize: '10px', padding: '5px 6px', background: '#e8424e' }}
                    onClick={() => engineRef.current?.sellAllUnits()}
                  >
                    SELL ALL
                  </button>
                </div>

                {/* QuickPlace AFK Controls */}
                <div style={{ display: 'flex', gap: '6px', marginTop: '6px' }}>
                  <button
                    className="pixel-btn"
                    style={{ flex: 1, fontSize: '10px', padding: '5px 6px', background: '#468cff' }}
                    onClick={() => engineRef.current?.saveCurrentLayout()}
                    title="บันทึกตำแหน่งยูนิตปัจจุบันในแมพนี้"
                  >
                    SAVE POS
                  </button>
                  <button
                    className="pixel-btn"
                    style={{ flex: 1, fontSize: '10px', padding: '5px 6px', background: '#9b59b6' }}
                    disabled={hud.savedLayoutCount === 0}
                    onClick={() => engineRef.current?.applyQuickPlace(profile.inventory)}
                    title="วางยูนิตตามตำแหน่งที่บันทึกไว้"
                  >
                    PLACE ({hud.savedLayoutCount})
                  </button>
                </div>
                <button
                  className="pixel-btn"
                  style={{
                    width: '100%',
                    marginTop: '6px',
                    fontSize: '10px',
                    padding: '5px 6px',
                    background: hud.autoQuickPlace ? '#38aa54' : '#3a3452',
                  }}
                  onClick={() => engineRef.current?.toggleAutoQuickPlace()}
                  title="วางยูนิตตามตำแหน่งที่เซฟไว้อัตโนมัติเมื่อเงินพอหรือ Retry"
                >
                  AUTO QUICKPLACE: {hud.autoQuickPlace ? 'ON' : 'OFF'}
                </button>

                <div style={{ marginTop: '10px', fontSize: '11px' }}>
                  โหมด: <strong style={{ color: '#ffce60' }}>{hud.mode === 'tower' ? 'BOSS RUSH' : hud.mode.toUpperCase()}</strong> • Inf: <strong>W{profile.bestInfiniteWave}</strong> • Rush: <strong>W{profile.bestTowerWave}</strong>
                </div>
              </div>
          )}
        </aside>
      </div>

      {/* Bottom Unit Loadout + Active Skills Bar */}
      <footer
        className="pixel-box"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          padding: '6px 10px',
          height: '66px',
          flexShrink: 0,
          overflow: 'hidden',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', overflowX: 'auto', flex: 1, minWidth: 0 }}>
          {equippedUnits.map((owned, idx) => {
            const cfg = UNIT_MAP[owned.configId];
            if (!cfg) return null;
            const isSelected = placingUid === owned.uid;
            const canAfford = hud.gold >= cfg.cost;
            const trait = TRAIT_MAP[owned.trait];
            const isSovereign = owned.trait === 'sovereign' || owned.trait2 === 'sovereign';
            const limit = isSovereign ? 1 : cfg.maxPlace;
            const placed = hud.placedCounts[owned.configId] ?? 0;
            const atLimit = placed >= limit;
            return (
              <button
                key={owned.uid}
                className="pixel-btn"
                onClick={() => setPlacingUid(isSelected ? null : owned.uid)}
                style={{
                  width: '158px',
                  flexShrink: 0,
                  padding: '5px 7px',
                  textAlign: 'left',
                  background: isSelected ? '#3b3358' : 'var(--panel-light)',
                  borderColor: isSelected ? '#ffce60' : '#0a0810',
                  opacity: canAfford && !atLimit ? 1 : 0.6,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <img
                    src={getUnitSpriteUrl(owned.configId, owned.shiny, Boolean(owned.evolved))}
                    alt={cfg.name}
                    style={{ width: '30px', height: '30px', objectFit: 'contain', imageRendering: 'pixelated', flexShrink: 0 }}
                  />
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                      <span style={{ color: cfg.color }}>
                        [{idx + 1}] {owned.shiny ? '✦ ' : ''}
                        {owned.evolved ? '⚡' : ''}
                        {cfg.name}
                      </span>
                      <span style={{ color: '#ffce60' }}>{cfg.cost}G</span>
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--muted)', marginTop: '3px' }}>
                      <span style={{ color: atLimit ? '#e8424e' : 'var(--muted)' }}>
                        {placed}/{limit}
                      </span>{' '}
                      • {cfg.role}
                      {owned.stars > 0 && ` ★${owned.stars}`}
                      {owned.trait !== 'none' && (
                        <span style={{ color: trait.color }}> • {trait.name}</span>
                      )}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Buffs + Auto Skill */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: '6px',
            flexShrink: 0,
          }}
        >
          {hud.timeStopTimer > 0 && (
            <span style={{ fontSize: '10px', color: '#7df9ff', fontWeight: 800, whiteSpace: 'nowrap' }}>
              ⏱{hud.timeStopTimer}s
            </span>
          )}
          {hud.overdriveTimer > 0 && (
            <span style={{ fontSize: '10px', color: '#ffce60', fontWeight: 800, whiteSpace: 'nowrap' }}>
              ⚡{hud.overdriveTimer}s
            </span>
          )}
          <button
            className="pixel-btn"
            style={{
              background: hud.autoSkill ? '#38aa54' : '#3a3452',
              fontSize: '10px',
              padding: '7px 10px',
              whiteSpace: 'nowrap',
            }}
            onClick={() => engineRef.current?.toggleAutoSkill()}
          >
            AUTO SKILL: {hud.autoSkill ? 'ON' : 'OFF'}
          </button>
        </div>
      </footer>

      {showLobby && (
        <LobbyModal
          profile={profile}
          canEditLoadout={hud.wave === 0}
          initialTab={lobbyTab}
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
          onRecordPvp={(won, gemsReward, ratingDelta) => {
            setProfile((prev) => recordPvpMatch(prev, won, gemsReward, ratingDelta));
          }}
          onClaimBpTier={(tier) => {
            const next = claimBattlePassTier(profileRef.current, tier);
            if (next) setProfile(next);
          }}
          onClaimAllBp={() => {
            const next = claimAllBattlePassTiers(profileRef.current);
            if (next) setProfile(next);
          }}
          onRedeemCode={(code) => {
            const res = redeemPromoCode(profile, code);
            if (res.ok) setProfile(res.profile);
            return { message: res.message, ok: res.ok };
          }}
        />
      )}

      {showAdmin && currentUser.role === 'admin' && (
        <AdminModal
          currentUsername={currentUser.username}
          onProfileUpdated={(next) => setProfile(next)}
          onAddMatchGold={(amount) => engineRef.current?.adminAddGold(amount)}
          onHealBase={() => engineRef.current?.adminHealBase()}
          onClearWave={() => engineRef.current?.adminClearWave()}
          onClose={() => setShowAdmin(false)}
        />
      )}
    </div>
  );
}
