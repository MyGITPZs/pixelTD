import { BATTLE_PASS_TIERS, getPlayerLevel, PREMIUM_BP_COST_GEMS } from '../../config/battlepass';
import { getUnitSpriteUrl } from '../../config/sprites';
import { UNIT_MAP } from '../../config/units';
import { PlayerProfile } from '../../types/game';

interface BattlePassTabProps {
  profile: PlayerProfile;
  onBuyPremiumBp: () => void;
  onClaimBpTier: (tier: number, isPremium?: boolean) => void;
  onClaimAllBp: () => void;
}

export function BattlePassTab({
  profile,
  onBuyPremiumBp,
  onClaimBpTier,
  onClaimAllBp,
}: BattlePassTabProps) {
  return (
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
  );
}
