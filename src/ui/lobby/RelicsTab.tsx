import { useMemo, useState } from 'react';
import { sfx } from '../../audio/sfx';
import {
  computeRelicBonuses,
  getRelicEffectiveStats,
  getRelicUpgradeCost,
  MAX_RELIC_LEVEL,
  RELIC_RARITY_COLORS,
  RELIC_RARITY_ORDER,
  RELIC_SALVAGE_GEMS,
  RELIC_SALVAGE_TOKENS,
  RELIC_SLOTS,
} from '../../config/relics';
import { OwnedRelic, PlayerProfile, RelicRarity, RelicSlot } from '../../types/game';

interface RelicsTabProps {
  profile: PlayerProfile;
  onEquipRelic: (uid: string) => void;
  onUnequipRelic: (slot: RelicSlot) => void;
  onToggleLockRelic: (uid: string) => void;
  onUpgradeRelic: (uid: string) => { newLevel: number } | null;
  onAutoEquipRelics: () => void;
  onSalvageRelic: (uid: string) => { gemsEarned: number; tokensEarned: number } | null;
  onSalvageRelicsBulk: (maxRarity: RelicRarity) => { count: number; gemsEarned: number; tokensEarned: number } | null;
}

function formatRelicStats(r: OwnedRelic): string[] {
  const st = getRelicEffectiveStats(r);
  const parts: string[] = [];
  if (st.atkPct > 0) parts.push(`ATK +${st.atkPct}%`);
  if (st.hpPct > 0) parts.push(`HP +${st.hpPct}%`);
  if (st.spdPct > 0) parts.push(`SPD +${st.spdPct}%`);
  if (st.critPct > 0) parts.push(`CRIT +${st.critPct}%`);
  if (st.goldPct > 0) parts.push(`Gold +${st.goldPct}%`);
  return parts;
}

export function RelicsTab({
  profile,
  onEquipRelic,
  onUnequipRelic,
  onToggleLockRelic,
  onUpgradeRelic,
  onAutoEquipRelics,
  onSalvageRelic,
  onSalvageRelicsBulk,
}: RelicsTabProps) {
  const [slotFilter, setSlotFilter] = useState<'ALL' | RelicSlot>('ALL');
  const [feedback, setFeedback] = useState<string | null>(null);

  const relics = profile.relics ?? [];
  const equipped = profile.equippedRelics ?? {};
  const equippedUids = new Set(Object.values(equipped).filter(Boolean));
  const totals = useMemo(() => computeRelicBonuses(relics, equipped), [relics, equipped]);

  const filtered = useMemo(() => {
    return [...relics]
      .filter((r) => slotFilter === 'ALL' || r.slot === slotFilter)
      .sort((a, b) => {
        const aEq = equippedUids.has(a.uid) ? 0 : 1;
        const bEq = equippedUids.has(b.uid) ? 0 : 1;
        if (aEq !== bEq) return aEq - bEq;
        const rDiff = RELIC_RARITY_ORDER[a.rarity] - RELIC_RARITY_ORDER[b.rarity];
        if (rDiff !== 0) return rDiff;
        return (b.level ?? 1) - (a.level ?? 1);
      });
  }, [relics, slotFilter, equippedUids]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', overflowY: 'auto' }}>
      <div
        style={{
          background: 'linear-gradient(135deg, #2b1d42 0%, #161320 100%)',
          border: '2px solid #ffce60',
          padding: '10px 12px',
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
          <strong style={{ color: '#ffce60', fontSize: '14px' }}>🛡️ อุปกรณ์ & อาร์ติแฟกต์ (Team Relics)</strong>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            <button
              className="pixel-btn"
              disabled={relics.length === 0}
              style={{ padding: '4px 8px', fontSize: '10px', background: '#38aa54' }}
              onClick={() => {
                onAutoEquipRelics();
                sfx.playUpgrade();
                setFeedback('⚡ สวมใส่ Relic ที่แรงที่สุดให้ทุกช่องแล้ว');
              }}
            >
              ⚡ ใส่ของแรงสุด
            </button>
            <button
              className="pixel-btn"
              disabled={relics.length === 0}
              style={{ padding: '4px 8px', fontSize: '10px', background: '#6c5ce7' }}
              onClick={() => {
                const res = onSalvageRelicsBulk('Common');
                if (res) {
                  sfx.playPlace();
                  setFeedback(`ย่อย Common ${res.count} ชิ้น (+${res.gemsEarned}💎 +${res.tokensEarned}T)`);
                } else {
                  setFeedback('ไม่มี Common ที่ไม่ได้ใส่/ไม่ล็อกให้ย่อย');
                }
              }}
            >
              ย่อย Common
            </button>
            <button
              className="pixel-btn"
              disabled={relics.length === 0}
              style={{ padding: '4px 8px', fontSize: '10px', background: '#e8424e' }}
              onClick={() => {
                const res = onSalvageRelicsBulk('Rare');
                if (res) {
                  sfx.playPlace();
                  setFeedback(`ย่อย Rare↓ ${res.count} ชิ้น (+${res.gemsEarned}💎 +${res.tokensEarned}T)`);
                } else {
                  setFeedback('ไม่มี Rare↓ ที่ไม่ได้ใส่/ไม่ล็อกให้ย่อย');
                }
              }}
            >
              ย่อย Rare↓
            </button>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', fontSize: '11px', color: '#7df9ff', fontWeight: 700 }}>
          <span>ATK +{totals.atkPct}%</span>
          <span>HP +{totals.hpPct}%</span>
          <span>SPD +{totals.spdPct}%</span>
          <span>CRIT +{totals.critPct.toFixed(1)}%</span>
          <span>Gold +{totals.goldPct}%</span>
        </div>
      </div>

      {/* 3 Equipped Slots */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px' }}>
        {RELIC_SLOTS.map((slot) => {
          const item = relics.find((r) => r.uid === equipped[slot.id]);
          return (
            <div
              key={slot.id}
              style={{
                background: 'var(--panel-light)',
                border: `2px solid ${item ? RELIC_RARITY_COLORS[item.rarity] : '#3a3452'}`,
                padding: '10px',
                display: 'flex',
                flexDirection: 'column',
                gap: '5px',
                fontSize: '11px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ color: '#d0cae8' }}>
                  {slot.icon} {slot.label}
                </strong>
                {item && (
                  <button
                    className="pixel-btn"
                    style={{ padding: '2px 6px', fontSize: '10px', background: '#574e75' }}
                    onClick={() => {
                      onUnequipRelic(slot.id);
                      sfx.playPlace();
                    }}
                  >
                    ถอด
                  </button>
                )}
              </div>
              {item ? (
                <>
                  <div style={{ fontWeight: 800, color: RELIC_RARITY_COLORS[item.rarity], fontSize: '12px' }}>
                    {item.locked ? '🔒 ' : ''}{item.name} +{item.level ?? 1} [{item.rarity}]
                  </div>
                  <div style={{ color: '#58d68d' }}>{formatRelicStats(item).join(' • ')}</div>
                </>
              ) : (
                <div style={{ color: 'var(--muted)' }}>ยังไม่ได้สวมใส่</div>
              )}
            </div>
          );
        })}
      </div>

      {/* Filter Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
        <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
          {(['ALL', 'weapon', 'armor', 'artifact'] as const).map((s) => (
            <button
              key={s}
              className="pixel-btn"
              onClick={() => setSlotFilter(s)}
              style={{
                padding: '3px 9px',
                fontSize: '10px',
                background: slotFilter === s ? '#468cff' : '#262038',
              }}
            >
              {s === 'ALL' ? `ทั้งหมด (${relics.length})` : RELIC_SLOTS.find((x) => x.id === s)?.label}
            </button>
          ))}
        </div>
        {feedback && <span style={{ fontSize: '11px', color: '#58d68d', fontWeight: 700 }}>{feedback}</span>}
      </div>

      {/* Relic Inventory Grid */}
      {filtered.length === 0 ? (
        <div
          style={{
            background: '#161320',
            border: '2px solid #0a0810',
            padding: '18px',
            textAlign: 'center',
            fontSize: '12px',
            color: 'var(--muted)',
          }}
        >
          ยังไม่มี Relic ในช่องนี้ — ไปลุยโหมด <strong>RAID / GUILD</strong> (Daily Boss หรือ Endless Dungeon) เพื่อลุ้นดรอป!
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(235px, 1fr))', gap: '8px' }}>
          {filtered.map((item) => {
            const isEquipped = equippedUids.has(item.uid);
            const slotMeta = RELIC_SLOTS.find((s) => s.id === item.slot);
            const lv = item.level ?? 1;
            const isMaxLv = lv >= MAX_RELIC_LEVEL;
            const cost = getRelicUpgradeCost(item);
            const canUpgrade = !isMaxLv && profile.gems >= cost.gems && profile.traitTokens >= cost.tokens;
            const salvageGems = RELIC_SALVAGE_GEMS[item.rarity] + Math.max(0, lv - 1) * 20;
            const salvageTokens = RELIC_SALVAGE_TOKENS[item.rarity] + Math.floor(Math.max(0, lv - 1) / 2);

            return (
              <div
                key={item.uid}
                style={{
                  background: 'var(--panel-light)',
                  border: `2px solid ${isEquipped ? '#ffce60' : RELIC_RARITY_COLORS[item.rarity]}`,
                  padding: '9px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '5px',
                  fontSize: '11px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '4px' }}>
                  <strong style={{ color: RELIC_RARITY_COLORS[item.rarity] }}>
                    {slotMeta?.icon} {item.name} <span style={{ color: '#fff' }}>Lv.{lv}</span>
                  </strong>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <span style={{ color: RELIC_RARITY_COLORS[item.rarity], fontWeight: 800, fontSize: '10px' }}>
                      {item.rarity}
                    </span>
                    <button
                      className="pixel-btn"
                      title={item.locked ? 'ปลดล็อก' : 'ล็อกกันย่อย'}
                      style={{
                        padding: '1px 5px',
                        fontSize: '10px',
                        background: item.locked ? '#ffce60' : '#262038',
                        color: item.locked ? '#0a0810' : '#fff',
                        textShadow: item.locked ? 'none' : undefined,
                      }}
                      onClick={() => {
                        onToggleLockRelic(item.uid);
                        sfx.playPlace();
                      }}
                    >
                      {item.locked ? '🔒' : '🔓'}
                    </button>
                  </div>
                </div>
                <div style={{ color: '#d0cae8' }}>{formatRelicStats(item).join(' • ')}</div>
                <div style={{ display: 'flex', gap: '5px', marginTop: '3px', flexWrap: 'wrap' }}>
                  <button
                    className="pixel-btn"
                    style={{
                      flex: 1,
                      padding: '4px',
                      fontSize: '10px',
                      background: isEquipped ? '#38aa54' : '#468cff',
                    }}
                    disabled={isEquipped}
                    onClick={() => {
                      onEquipRelic(item.uid);
                      sfx.playUpgrade();
                    }}
                  >
                    {isEquipped ? 'สวมใส่อยู่' : 'สวมใส่'}
                  </button>
                  <button
                    className="pixel-btn"
                    disabled={!canUpgrade}
                    style={{
                      flex: 1,
                      padding: '4px',
                      fontSize: '10px',
                      background: isMaxLv ? '#3a3452' : canUpgrade ? '#9b59b6' : '#2a2240',
                    }}
                    onClick={() => {
                      const res = onUpgradeRelic(item.uid);
                      if (res) {
                        sfx.playUpgrade();
                        setFeedback(`⬆️ ตีบวก ${item.name} เป็น Lv.${res.newLevel} สำเร็จ!`);
                      }
                    }}
                  >
                    {isMaxLv ? 'MAX' : `⬆️ ${cost.gems}💎 ${cost.tokens}T`}
                  </button>
                </div>
                {!isEquipped && (
                  <button
                    className="pixel-btn"
                    disabled={Boolean(item.locked)}
                    style={{
                      padding: '3px 6px',
                      fontSize: '10px',
                      background: item.locked ? '#262038' : '#e8424e',
                      opacity: item.locked ? 0.5 : 1,
                    }}
                    onClick={() => {
                      const res = onSalvageRelic(item.uid);
                      if (res) {
                        sfx.playPlace();
                        setFeedback(`ย่อย ${item.name} ได้ +${res.gemsEarned}💎 +${res.tokensEarned}T`);
                      }
                    }}
                  >
                    {item.locked ? 'ล็อกอยู่ (ห้ามย่อย)' : `ย่อย (+${salvageGems}💎 +${salvageTokens}T)`}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
