import { useMemo, useState } from 'react';
import { sfx } from '../../audio/sfx';
import {
  computeRelicBonuses,
  RELIC_RARITY_COLORS,
  RELIC_RARITY_ORDER,
  RELIC_SALVAGE_GEMS,
  RELIC_SALVAGE_TOKENS,
  RELIC_SLOTS,
} from '../../config/relics';
import { OwnedRelic, PlayerProfile, RelicSlot } from '../../types/game';

interface RelicsTabProps {
  profile: PlayerProfile;
  onEquipRelic: (uid: string) => void;
  onUnequipRelic: (slot: RelicSlot) => void;
  onSalvageRelic: (uid: string) => { gemsEarned: number; tokensEarned: number } | null;
}

function formatRelicStats(r: OwnedRelic): string[] {
  const parts: string[] = [];
  if (r.atkPct > 0) parts.push(`ATK +${r.atkPct}%`);
  if (r.hpPct > 0) parts.push(`HP +${r.hpPct}%`);
  if (r.spdPct > 0) parts.push(`SPD +${r.spdPct}%`);
  if (r.critPct > 0) parts.push(`CRIT +${r.critPct}%`);
  if (r.goldPct > 0) parts.push(`Gold +${r.goldPct}%`);
  return parts;
}

export function RelicsTab({
  profile,
  onEquipRelic,
  onUnequipRelic,
  onSalvageRelic,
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
        return RELIC_RARITY_ORDER[a.rarity] - RELIC_RARITY_ORDER[b.rarity];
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
          <span style={{ fontSize: '11px', color: 'var(--muted)' }}>
            ดรอปจาก <strong>Daily Boss</strong> และ <strong>Endless Dungeon</strong>
          </span>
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
                    {item.name} [{item.rarity}]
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
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(225px, 1fr))', gap: '8px' }}>
          {filtered.map((item) => {
            const isEquipped = equippedUids.has(item.uid);
            const slotMeta = RELIC_SLOTS.find((s) => s.id === item.slot);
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
                    {slotMeta?.icon} {item.name}
                  </strong>
                  <span style={{ color: RELIC_RARITY_COLORS[item.rarity], fontWeight: 800, fontSize: '10px' }}>
                    {item.rarity}
                  </span>
                </div>
                <div style={{ color: '#d0cae8' }}>{formatRelicStats(item).join(' • ')}</div>
                <div style={{ display: 'flex', gap: '5px', marginTop: '3px' }}>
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
                  {!isEquipped && (
                    <button
                      className="pixel-btn"
                      style={{ padding: '4px 7px', fontSize: '10px', background: '#e8424e' }}
                      onClick={() => {
                        const res = onSalvageRelic(item.uid);
                        if (res) {
                          sfx.playPlace();
                          setFeedback(`ย่อย ${item.name} ได้ +${res.gemsEarned}💎 +${res.tokensEarned}T`);
                        }
                      }}
                    >
                      ย่อย (+{RELIC_SALVAGE_GEMS[item.rarity]}💎 +{RELIC_SALVAGE_TOKENS[item.rarity]}T)
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
