import { useState } from 'react';
import { TRAIT_CONFIGS } from '../config/traits';
import { RARITY_COLORS, UNIT_CONFIGS } from '../config/units';
import { getAccounts } from '../store/authStore';
import {
  adminGiveUnit,
  adminGrantResources,
  adminResetUser,
  loadProfile,
} from '../store/playerStore';
import { PlayerProfile, TraitId } from '../types/game';

interface AdminModalProps {
  currentUsername: string;
  onProfileUpdated: (profile: PlayerProfile) => void;
  onAddMatchGold: (amount: number) => void;
  onHealBase: () => void;
  onClearWave: () => void;
  onClose: () => void;
}

export function AdminModal({
  currentUsername,
  onProfileUpdated,
  onAddMatchGold,
  onHealBase,
  onClearWave,
  onClose,
}: AdminModalProps) {
  const [accounts] = useState(() => getAccounts());
  const [targetUser, setTargetUser] = useState(currentUsername);
  const [customGems, setCustomGems] = useState(1000);
  const [customTokens, setCustomTokens] = useState(20);
  const [unitId, setUnitId] = useState(UNIT_CONFIGS[UNIT_CONFIGS.length - 1].id);
  const [trait, setTrait] = useState<TraitId>('monarch');
  const [trait2, setTrait2] = useState<TraitId>('none');
  const [shiny, setShiny] = useState(true);
  const [stars, setStars] = useState(5);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const syncIfCurrent = (nextProfile: PlayerProfile) => {
    if (targetUser === currentUsername) {
      onProfileUpdated(nextProfile);
    }
    setRefreshTick((t) => t + 1);
  };

  const handleGrant = (gems: number, tokens: number) => {
    const next = adminGrantResources(targetUser, gems, tokens);
    syncIfCurrent(next);
    setStatusMsg(`เสก +${gems} Gems, +${tokens} Tokens ให้ ${targetUser} สำเร็จ`);
  };

  const handleSpawnUnit = () => {
    const next = adminGiveUnit(targetUser, unitId, shiny, stars, trait, trait2);
    syncIfCurrent(next);
    const t2Label = trait2 !== 'none' ? ` + ${trait2}` : '';
    setStatusMsg(
      `เสก ${unitId} (${shiny ? 'Shiny ' : ''}★${stars}, ${trait}${t2Label}) ให้ ${targetUser} สำเร็จ`
    );
  };

  const handleResetUser = (username: string) => {
    const next = adminResetUser(username);
    if (username === currentUsername) {
      onProfileUpdated(next);
    }
    setRefreshTick((t) => t + 1);
    setStatusMsg(`รีเซ็ตข้อมูลบัญชี ${username} เรียบร้อย`);
  };

  void refreshTick;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(10, 8, 16, 0.85)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 60,
        padding: '16px',
      }}
    >
      <div
        className="pixel-box"
        style={{
          width: 'min(820px, 100%)',
          maxHeight: '88vh',
          display: 'flex',
          flexDirection: 'column',
          padding: '16px',
          gap: '12px',
          overflowY: 'auto',
          borderColor: '#ffce60',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong style={{ fontSize: '18px', color: '#ffce60' }}>
            ADMIN CONTROL PANEL
          </strong>
          <button className="pixel-btn" style={{ background: '#e8424e' }} onClick={onClose}>
            CLOSE
          </button>
        </div>

        {statusMsg && (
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
            {statusMsg}
          </div>
        )}

        {/* Target Account & Resources */}
        <div
          style={{
            background: 'var(--panel-light)',
            border: '2px solid #0a0810',
            padding: '12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <strong style={{ fontSize: '13px', color: '#7df9ff' }}>TARGET ACCOUNT:</strong>
            <select
              value={targetUser}
              onChange={(e) => setTargetUser(e.target.value)}
              style={{
                background: '#161320',
                color: '#fff',
                border: '2px solid #0a0810',
                padding: '5px 8px',
                fontFamily: 'inherit',
                fontWeight: 700,
              }}
            >
              {accounts.map((a) => (
                <option key={a.username} value={a.username}>
                  {a.username} ({a.role.toUpperCase()})
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              className="pixel-btn"
              style={{ background: '#468cff', fontSize: '12px' }}
              onClick={() => handleGrant(1000, 0)}
            >
              +1,000 GEMS
            </button>
            <button
              className="pixel-btn"
              style={{ background: '#9b59b6', fontSize: '12px' }}
              onClick={() => handleGrant(10000, 20)}
            >
              +10,000 GEMS & +20 TOKENS
            </button>
            <button
              className="pixel-btn"
              style={{ background: '#e67e22', fontSize: '12px' }}
              onClick={() => handleGrant(0, 50)}
            >
              +50 TRAIT TOKENS
            </button>
          </div>

          {/* Custom Gems & Reroll Tokens */}
          <div
            style={{
              display: 'flex',
              gap: '8px',
              flexWrap: 'wrap',
              alignItems: 'center',
              paddingTop: '8px',
              borderTop: '1px solid #3a3452',
            }}
          >
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px' }}>
              <span style={{ color: '#7df9ff', fontWeight: 700 }}>GEMS:</span>
              <input
                type="number"
                min={0}
                value={customGems}
                onChange={(e) => setCustomGems(Math.max(0, Number(e.target.value) || 0))}
                style={{
                  width: '95px',
                  background: '#161320',
                  color: '#fff',
                  border: '2px solid #0a0810',
                  padding: '5px 8px',
                  fontFamily: 'inherit',
                }}
              />
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px' }}>
              <span style={{ color: '#c77dff', fontWeight: 700 }}>REROLL TOKENS:</span>
              <input
                type="number"
                min={0}
                value={customTokens}
                onChange={(e) => setCustomTokens(Math.max(0, Number(e.target.value) || 0))}
                style={{
                  width: '85px',
                  background: '#161320',
                  color: '#fff',
                  border: '2px solid #0a0810',
                  padding: '5px 8px',
                  fontFamily: 'inherit',
                }}
              />
            </label>
            <button
              className="pixel-btn"
              style={{ background: '#38aa54', fontSize: '12px' }}
              disabled={customGems <= 0 && customTokens <= 0}
              onClick={() => handleGrant(customGems, customTokens)}
            >
              เสกให้ {targetUser}
            </button>
          </div>
        </div>

        {/* Unit Spawner */}
        <div
          style={{
            background: 'var(--panel-light)',
            border: '2px solid #0a0810',
            padding: '12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <strong style={{ fontSize: '13px', color: '#ffce60' }}>SPAWN UNIT TO INVENTORY</strong>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            <select
              value={unitId}
              onChange={(e) => setUnitId(e.target.value)}
              style={{
                background: '#161320',
                color: '#fff',
                border: '2px solid #0a0810',
                padding: '6px 8px',
                fontFamily: 'inherit',
              }}
            >
              {UNIT_CONFIGS.map((u) => (
                <option key={u.id} value={u.id} style={{ color: RARITY_COLORS[u.rarity] }}>
                  [{u.rarity}] {u.name}
                </option>
              ))}
            </select>

            <select
              value={trait}
              onChange={(e) => setTrait(e.target.value as TraitId)}
              style={{
                background: '#161320',
                color: '#fff',
                border: '2px solid #0a0810',
                padding: '6px 8px',
                fontFamily: 'inherit',
              }}
            >
              {TRAIT_CONFIGS.map((t) => (
                <option key={t.id} value={t.id} style={{ color: t.color }}>
                  Trait 1: [{t.rarity}] {t.name} ({t.description})
                </option>
              ))}
            </select>

            <select
              value={trait2}
              onChange={(e) => setTrait2(e.target.value as TraitId)}
              style={{
                background: '#161320',
                color: '#fff',
                border: '2px solid #0a0810',
                padding: '6px 8px',
                fontFamily: 'inherit',
              }}
            >
              {TRAIT_CONFIGS.map((t) => (
                <option key={t.id} value={t.id} style={{ color: t.color }}>
                  Trait 2: {t.id === 'none' ? 'None (Single)' : `[${t.rarity}] ${t.name} (${t.description})`}
                </option>
              ))}
            </select>

            <select
              value={stars}
              onChange={(e) => setStars(Number(e.target.value))}
              style={{
                background: '#161320',
                color: '#fff',
                border: '2px solid #0a0810',
                padding: '6px 8px',
                fontFamily: 'inherit',
              }}
            >
              {[0, 1, 2, 3, 4, 5].map((s) => (
                <option key={s} value={s}>
                  {s} Stars
                </option>
              ))}
            </select>

            <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px' }}>
              <input
                type="checkbox"
                checked={shiny}
                onChange={(e) => setShiny(e.target.checked)}
              />
              Shiny
            </label>

            <button
              className="pixel-btn"
              style={{ background: '#38aa54', fontSize: '12px' }}
              onClick={handleSpawnUnit}
            >
              SPAWN UNIT
            </button>
          </div>
        </div>

        {/* In-Match Cheats */}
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
          <strong style={{ fontSize: '13px', color: '#58d68d' }}>IN-MATCH ADMIN TOOLS</strong>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              className="pixel-btn"
              style={{ background: '#ffce60', color: '#0a0810', textShadow: 'none', fontSize: '12px' }}
              onClick={() => {
                onAddMatchGold(2000);
                setStatusMsg('เพิ่ม +2,000 Gold ในด่านแล้ว');
              }}
            >
              +2,000 GOLD (MATCH)
            </button>
            <button
              className="pixel-btn"
              style={{ background: '#38aa54', fontSize: '12px' }}
              onClick={() => {
                onHealBase();
                setStatusMsg('ฟื้นฟูเลือดฐานทัพเต็ม 100% แล้ว');
              }}
            >
              HEAL BASE 100%
            </button>
            <button
              className="pixel-btn"
              style={{ background: '#e8424e', fontSize: '12px' }}
              onClick={() => {
                onClearWave();
                setStatusMsg('เคลียร์ศัตรูใน Wave ปัจจุบันแล้ว');
              }}
            >
              INSTANT CLEAR WAVE
            </button>
          </div>
        </div>

        {/* Accounts Overview */}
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
          <strong style={{ fontSize: '13px', color: '#d0cae8' }}>
            REGISTERED ACCOUNTS ({accounts.length})
          </strong>
          <div style={{ display: 'grid', gap: '6px' }}>
            {accounts.map((acc) => {
              const p = loadProfile(acc.username);
              return (
                <div
                  key={acc.username}
                  style={{
                    background: '#161320',
                    padding: '6px 10px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: '12px',
                    gap: '8px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <strong style={{ color: acc.role === 'admin' ? '#ffce60' : '#7df9ff' }}>
                      {acc.username}
                    </strong>{' '}
                    <span style={{ color: 'var(--muted)', fontSize: '11px' }}>
                      [{acc.role.toUpperCase()}] • {p.gems} Gems • {p.traitTokens} Tokens •{' '}
                      {p.inventory.length} Units • Best Inf: W{p.bestInfiniteWave}
                    </span>
                  </div>
                  <button
                    className="pixel-btn"
                    style={{ background: '#574e75', padding: '3px 8px', fontSize: '11px' }}
                    onClick={() => handleResetUser(acc.username)}
                  >
                    RESET SAVE
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
