import { PREMIUM_BP_COST_GEMS } from '../../config/battlepass';
import { BOOST_ITEMS, UNLOCK_3X_GEMS } from '../../store/playerStore';
import { ActiveBoosts, PlayerProfile } from '../../types/game';

interface ShopTabProps {
  profile: PlayerProfile;
  onBuyBoost: (boostId: keyof ActiveBoosts) => void;
  onUnlockSpeed3x: () => void;
  onBuyPremiumBp: () => void;
  onBuyShopTokens: (amount: number, costGems: number) => void;
  onBuyBpXp: (xpAmount: number, costGems: number) => void;
}

export function ShopTab({
  profile,
  onBuyBoost,
  onUnlockSpeed3x,
  onBuyPremiumBp,
  onBuyShopTokens,
  onBuyBpXp,
}: ShopTabProps) {
  return (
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
  );
}
