import { useState } from 'react';
import { sfx } from '../audio/sfx';

interface SettingsModalProps {
  volume: number;
  muted: boolean;
  reducedEffects: boolean;
  onChangeVolume: (next: number) => void;
  onToggleMute: () => void;
  onToggleReducedEffects: () => void;
  onClose: () => void;
}

export function SettingsModal({
  volume,
  muted,
  reducedEffects,
  onChangeVolume,
  onToggleMute,
  onToggleReducedEffects,
  onClose,
}: SettingsModalProps) {
  const [feedback, setFeedback] = useState<string | null>(null);

  return (
    <div className="modal-backdrop" style={{ zIndex: 60 }}>
      <div className="pixel-box modal-card-sm" style={{ background: '#1a1529' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
          <strong style={{ fontSize: '15px', color: '#ffce60' }}>⚙️ ตั้งค่าเกม & PWA</strong>
          <button className="pixel-btn" style={{ background: '#e8424e', padding: '5px 12px', fontSize: '11px' }} onClick={onClose}>
            ปิด
          </button>
        </div>

        {/* Volume */}
        <div className="surface-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', gap: '8px' }}>
            <span style={{ fontSize: '13px', fontWeight: 700, color: '#fff' }}>
              🔊 เสียงเอฟเฟกต์: {muted ? 'ปิดเสียง' : `${Math.round(volume * 100)}%`}
            </span>
            <button
              className="pixel-btn"
              onClick={onToggleMute}
              style={{
                padding: '4px 10px',
                fontSize: '11px',
                background: muted ? '#e8424e' : '#38aa54',
              }}
            >
              {muted ? '🔇 ปิด' : '🔊 เปิด'}
            </button>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={muted ? 0 : Math.round(volume * 100)}
            onChange={(e) => {
              const v = Number(e.target.value) / 100;
              onChangeVolume(v);
            }}
            onMouseUp={() => sfx.playPlace()}
            onTouchEnd={() => sfx.playPlace()}
            style={{ width: '100%', accentColor: '#ffce60' }}
          />
        </div>

        {/* Reduced Effects */}
        <div
          className="surface-card"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px',
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '13px', fontWeight: 700, color: '#7df9ff' }}>
              ⚡ โหมดลดเอฟเฟกต์
            </div>
            <div style={{ fontSize: '11px', color: 'var(--muted)', marginTop: '3px', lineHeight: 1.4 }}>
              ลดฝุ่นใต้เท้า วงระเบิด และตัวเลขซ้อน ช่วยประหยัดแบตและลื่นขึ้นเมื่อเปิด 3x
            </div>
          </div>
          <button
            className="pixel-btn"
            onClick={onToggleReducedEffects}
            style={{
              background: reducedEffects ? '#58d68d' : '#3a3452',
              color: reducedEffects ? '#0a0810' : '#fff',
              textShadow: reducedEffects ? 'none' : undefined,
              padding: '6px 12px',
              fontSize: '11px',
              flexShrink: 0,
            }}
          >
            {reducedEffects ? 'เปิด' : 'ปิด'}
          </button>
        </div>

        {/* PWA Hint & Update */}
        <div className="surface-card" style={{ fontSize: '11px', color: 'var(--muted)', lineHeight: 1.55, display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div>
            <strong style={{ color: '#fff', fontSize: '12px' }}>📱 ติดตั้งลงหน้าจอมือถือ (PWA)</strong><br />
            • iOS Safari: กดปุ่มแชร์ (Share) → <em>Add to Home Screen</em><br />
            • Android Chrome: กดเมนู ⋮ → <em>Install app / Add to Home screen</em>
          </div>
          <button
            className="pixel-btn"
            style={{ background: '#3a3452', padding: '8px 12px', fontSize: '12px', width: '100%' }}
            onClick={async () => {
              try {
                if ('serviceWorker' in navigator) {
                  const regs = await navigator.serviceWorker.getRegistrations();
                  for (const reg of regs) {
                    reg.waiting?.postMessage({ type: 'SKIP_WAITING' });
                    await reg.update().catch(() => undefined);
                    await reg.unregister().catch(() => undefined);
                  }
                }
                if ('caches' in window) {
                  const keys = await caches.keys();
                  await Promise.all(keys.map((k) => caches.delete(k)));
                }
                setFeedback('ล้างแคชเรียบร้อย! กำลังโหลดเวอร์ชันล่าสุด...');
                setTimeout(() => window.location.reload(), 450);
              } catch {
                window.location.reload();
              }
            }}
          >
            🔄 ล้างแคช / เช็กอัปเดตเกม (SW v2)
          </button>
          {feedback && (
            <div style={{ fontSize: '12px', color: '#58d68d', fontWeight: 700, textAlign: 'center' }}>{feedback}</div>
          )}
        </div>
      </div>
    </div>
  );
}
