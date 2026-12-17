import { useEffect, useState } from 'react';
import { sfx } from '../../audio/sfx';
import { ELEMENT_COLORS, getElementMultiplier } from '../../config/elements';
import { getUnitStatsAtLevel, UNIT_CONFIGS, UNIT_MAP } from '../../config/units';
import { CloudLeaderboardRow, fetchGlobalLeaderboard } from '../../store/cloudStore';
import { ElementType, OwnedUnit, PlayerProfile } from '../../types/game';

interface PvpTabProps {
  profile: PlayerProfile;
  onStartPvpBattle: (rivalName: string, rivalPower: number, enemyElement: ElementType) => void;
}

export function PvpTab({ profile, onStartPvpBattle }: PvpTabProps) {
  const [globalLeaderboard, setGlobalLeaderboard] = useState<CloudLeaderboardRow[]>([]);

  useEffect(() => {
    void fetchGlobalLeaderboard().then(setGlobalLeaderboard);
  }, []);

  const handleFindAndFight = () => {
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
    const picked = rivalPool[Math.floor(Math.random() * rivalPool.length)];
    const rivalName = picked?.name ?? 'Shadow Rival';
    const rivalPower = Math.max(180, Math.round(yourPower * (0.78 + Math.random() * 0.42)));

    sfx.playPlace();
    onStartPvpBattle(rivalName, rivalPower, enemyElement);
  };

  return (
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
            PVP ARENA 1V1 (สู้จริงบนสนาม)
          </div>
          <div style={{ fontSize: '12px', color: '#d0cae8', marginTop: '3px' }}>
            Rating: <strong style={{ color: '#7df9ff' }}>{profile.pvpRating}</strong> • Wins:{' '}
            <strong style={{ color: '#58d68d' }}>{profile.pvpWins}</strong> • WinStreak:{' '}
            <strong style={{ color: '#ffce60' }}>
              {profile.winStreak} (+{Math.min(50, profile.winStreak * 5)}% Gems)
            </strong>
          </div>
        </div>
        <button
          className="pixel-btn"
          style={{ background: '#38aa54', padding: '10px 16px', fontSize: '13px' }}
          onClick={handleFindAndFight}
        >
          ⚔️ สู้ 1V1 บนสนามจริง
        </button>
      </div>

      <div
        style={{
          background: '#161320',
          border: '2px solid #3a3452',
          padding: '10px 12px',
          fontSize: '11px',
          color: '#d0cae8',
        }}
      >
        กดค้นหาคู่ต่อสู้เพื่อเข้าสู่สนามประลองจริง (30 วินาที) • ชนะรับ <strong style={{ color: '#7df9ff' }}>+45💎</strong> &amp; +25 Rating • แพ้รับ +15💎 &amp; -12 Rating
      </div>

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

      <div style={{ fontSize: '10px', color: ELEMENT_COLORS.Fire }}>
        *ชนะ/แพ้จะคำนวณจากพลังทีม ธาตุแพ้ทาง และสกิลจริงระหว่างต่อสู้บน Canvas
      </div>
    </div>
  );
}
