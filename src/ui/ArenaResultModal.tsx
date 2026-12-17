import { RELIC_RARITY_COLORS, RELIC_SLOTS } from '../config/relics';
import { OwnedRelic } from '../types/game';
import { formatCompactNumber } from '../utils/format';

export interface ArenaResultSummary {
  mode: 'daily_boss' | 'endless' | 'pvp';
  won: boolean;
  damageDealt: number;
  floor?: number;
  rivalName?: string;
  gemsEarned: number;
  tokensEarned: number;
  ratingDelta?: number;
  droppedRelic?: OwnedRelic | null;
}

interface ArenaResultModalProps {
  summary: ArenaResultSummary;
  onNextAction?: () => void;
  nextActionLabel?: string;
  onClose: () => void;
}

export function ArenaResultModal({
  summary,
  onNextAction,
  nextActionLabel,
  onClose,
}: ArenaResultModalProps) {
  const title =
    summary.mode === 'daily_boss'
      ? '🐉 จบ Daily Boss Raid!'
      : summary.mode === 'endless'
        ? summary.won
          ? `🗼 เคลียร์ชั้น ${summary.floor ?? 1} สำเร็จ!`
          : `💀 พ่ายแพ้ที่ชั้น ${summary.floor ?? 1}`
        : summary.won
          ? `🏆 ชนะ ${summary.rivalName ?? 'คู่แข่ง'}!`
          : `💀 แพ้ ${summary.rivalName ?? 'คู่แข่ง'}`;

  const borderColor = summary.won ? '#ffce60' : '#e8424e';
  const relic = summary.droppedRelic;
  const relicSlotIcon = relic ? RELIC_SLOTS.find((s) => s.id === relic.slot)?.icon ?? '💎' : '';

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(6, 5, 12, 0.82)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        zIndex: 60,
      }}
    >
      <div
        className="pixel-box"
        style={{
          width: 'min(360px, 100%)',
          background: 'linear-gradient(180deg, #251d3a 0%, #161320 100%)',
          border: `3px solid ${borderColor}`,
          borderRadius: '12px',
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: '18px', fontWeight: 900, color: borderColor }}>{title}</div>

        <div
          style={{
            background: '#120f1c',
            border: '2px solid #2e2645',
            borderRadius: '8px',
            padding: '10px',
            display: 'grid',
            gap: '6px',
            fontSize: '12px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--muted)' }}>ดาเมจรวมที่ทำได้</span>
            <strong style={{ color: '#ffce60' }}>{formatCompactNumber(summary.damageDealt)}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--muted)' }}>เพชรที่ได้รับ</span>
            <strong style={{ color: '#ff5d8f' }}>+{formatCompactNumber(summary.gemsEarned)} 💎</strong>
          </div>
          {summary.tokensEarned > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--muted)' }}>Trait Tokens</span>
              <strong style={{ color: '#7df9ff' }}>+{summary.tokensEarned} 🎟️</strong>
            </div>
          )}
          {typeof summary.ratingDelta === 'number' && (
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--muted)' }}>PvP Rating</span>
              <strong style={{ color: summary.ratingDelta >= 0 ? '#58d68d' : '#ff5d47' }}>
                {summary.ratingDelta >= 0 ? `+${summary.ratingDelta}` : summary.ratingDelta} RP
              </strong>
            </div>
          )}
        </div>

        {relic && (
          <div
            style={{
              background: '#1b162a',
              border: `2px solid ${RELIC_RARITY_COLORS[relic.rarity]}`,
              borderRadius: '8px',
              padding: '8px 10px',
              fontSize: '11px',
            }}
          >
            <div style={{ color: '#ffce60', fontWeight: 800, marginBottom: '2px' }}>🎁 ดรอป Relic ใหม่!</div>
            <div style={{ color: RELIC_RARITY_COLORS[relic.rarity], fontWeight: 800, fontSize: '13px' }}>
              {relicSlotIcon} {relic.name} [{relic.rarity}]
            </div>
          </div>
        )}

        <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
          {onNextAction && nextActionLabel && (
            <button
              className="pixel-btn"
              style={{ flex: 1, background: '#38aa54', padding: '9px 10px', fontSize: '12px', borderRadius: '8px' }}
              onClick={onNextAction}
            >
              {nextActionLabel}
            </button>
          )}
          <button
            className="pixel-btn"
            style={{
              flex: onNextAction ? 0.75 : 1,
              background: '#468cff',
              padding: '9px 10px',
              fontSize: '12px',
              borderRadius: '8px',
            }}
            onClick={onClose}
          >
            กลับด่านเนื้อเรื่อง
          </button>
        </div>
      </div>
    </div>
  );
}
