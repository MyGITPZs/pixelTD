import { useState } from 'react';
import { ACHIEVEMENTS, DAILY_MISSIONS } from '../../store/playerStore';
import { PlayerProfile } from '../../types/game';

interface MissionsTabProps {
  profile: PlayerProfile;
  onClaimMission: (missionId: string) => void;
  onClaimAchievement: (achievementId: string) => void;
  onRedeemCode: (code: string) => { message: string; ok: boolean };
}

export function MissionsTab({
  profile,
  onClaimMission,
  onClaimAchievement,
  onRedeemCode,
}: MissionsTabProps) {
  const [codeInput, setCodeInput] = useState('');
  const [codeFeedback, setCodeFeedback] = useState<{ message: string; ok: boolean } | null>(null);

  return (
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
  );
}
