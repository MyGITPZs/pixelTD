import { ELEMENT_COLORS } from '../../config/elements';
import { ENEMY_MAP } from '../../config/enemies';
import { getEnemySpriteUrl, getUnitSpriteUrl } from '../../config/sprites';
import { RARITY_COLORS, UNIT_CONFIGS } from '../../config/units';
import { INDEX_REWARDS } from '../../store/playerStore';
import { PlayerProfile } from '../../types/game';
import { RARITY_ORDER } from './types';

interface IndexTabProps {
  profile: PlayerProfile;
  onClaimIndexReward: (rewardId: string) => void;
}

export function IndexTab({ profile, onClaimIndexReward }: IndexTabProps) {
  return (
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
  );
}
