import { useState } from 'react';
import { sfx } from '../audio/sfx';
import { PlayerProfile } from '../types/game';

interface SettingsModalProps {
  volume: number;
  muted: boolean;
  reducedEffects: boolean;
  profile: PlayerProfile;
  isCloudUser: boolean;
  onChangeVolume: (next: number) => void;
  onToggleMute: () => void;
  onToggleReducedEffects: () => void;
  onImportProfile: (next: PlayerProfile) => void;
  onClose: () => void;
}

export function SettingsModal({
  volume,
  muted,
  reducedEffects,
  profile,
  isCloudUser,
  onChangeVolume,
  onToggleMute,
  onToggleReducedEffects,
  onImportProfile,
  onClose,
}: SettingsModalProps) {
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleExport = () => {
    try {
      const json = JSON.stringify(profile, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pixeldef-save-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setFeedback('ดาวน์โหลดไฟล์สำรองเซฟเรียบร้อยแล้ว');
    } catch {
      setFeedback('ส่งออกเซฟไม่สำเร็จ');
    }
  };

  const handleImport = async (file: File | null) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as PlayerProfile;
      if (!parsed || typeof parsed.gems !== 'number' || !Array.isArray(parsed.inventory)) {
        setFeedback('ไฟล์เซฟไม่ถูกต้อง');
        return;
      }
      onImportProfile(parsed);
      setFeedback('นำเข้าเซฟสำเร็จแล้ว!');
    } catch {
      setFeedback('อ่านไฟล์ JSON ไม่สำเร็จ');
    }
  };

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
          width: 'min(420px, 100%)',
          padding: '14px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          background: '#1a1529',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong style={{ fontSize: '15px', color: '#ffce60' }}>⚙️ ตั้งค่าเกม & PWA</strong>
          <button className="pixel-btn" style={{ background: '#e8424e', padding: '4px 10px' }} onClick={onClose}>
            CLOSE
          </button>
        </div>

        {/* Volume */}
        <div style={{ background: '#251e38', border: '2px solid #0a0810', padding: '10px', borderRadius: '8px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <span style={{ fontSize: '12px', fontWeight: 700, color: '#fff' }}>
              🔊 ระดับเสียงเอฟเฟกต์: {muted ? 'ปิดเสียง' : `${Math.round(volume * 100)}%`}
            </span>
            <button
              className="pixel-btn"
              onClick={onToggleMute}
              style={{
                padding: '3px 8px',
                fontSize: '10px',
                background: muted ? '#e8424e' : '#38aa54',
              }}
            >
              {muted ? '🔇 Muted' : '🔊 ON'}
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
          style={{
            background: '#251e38',
            border: '2px solid #0a0810',
            padding: '10px',
            borderRadius: '8px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <div>
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#7df9ff' }}>
              ⚡ โหมดลดเอฟเฟกต์ (ประหยัดแบต/ลื่นขึ้น)
            </div>
            <div style={{ fontSize: '10px', color: 'var(--muted)', marginTop: '2px' }}>
              ลดฝุ่นใต้เท้า วงระเบิด และตัวเลขดาเมจซ้อน (เหมาะกับมือถือที่เปิด 3x)
            </div>
          </div>
          <button
            className="pixel-btn"
            onClick={onToggleReducedEffects}
            style={{
              background: reducedEffects ? '#58d68d' : '#3a3452',
              color: reducedEffects ? '#0a0810' : '#fff',
              textShadow: reducedEffects ? 'none' : undefined,
              padding: '5px 10px',
              fontSize: '11px',
              flexShrink: 0,
            }}
          >
            {reducedEffects ? 'ON' : 'OFF'}
          </button>
        </div>

        {/* Save Backup */}
        <div style={{ background: '#251e38', border: '2px solid #0a0810', padding: '10px', borderRadius: '8px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ fontSize: '12px', fontWeight: 700, color: '#ffce60' }}>
            💾 สำรอง / ย้ายเซฟ ({isCloudUser ? 'Cloud + Local' : 'Local เท่านั้น'})
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              className="pixel-btn"
              onClick={handleExport}
              style={{ flex: 1, background: '#468cff', padding: '6px', fontSize: '11px' }}
            >
              ⬇️ Export JSON
            </button>
            <label
              className="pixel-btn"
              style={{
                flex: 1,
                background: '#9b59b6',
                padding: '6px',
                fontSize: '11px',
                textAlign: 'center',
                cursor: 'pointer',
              }}
            >
              ⬆️ Import JSON
              <input
                type="file"
                accept="application/json,.json"
                style={{ display: 'none' }}
                onChange={(e) => void handleImport(e.target.files?.[0] ?? null)}
              />
            </label>
          </div>
          {feedback && (
            <div style={{ fontSize: '11px', color: '#58d68d', fontWeight: 700 }}>{feedback}</div>
          )}
        </div>

        {/* PWA Hint & Update */}
        <div style={{ fontSize: '10px', color: 'var(--muted)', lineHeight: 1.5, background: '#161224', padding: '8px 10px', borderRadius: '6px', border: '1px solid #3a3452', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div>
            📱 <strong style={{ color: '#fff' }}>ติดตั้งลงหน้าจอมือถือ (PWA):</strong><br />
            • iOS Safari: กดปุ่มแชร์ (Share) → <em>Add to Home Screen</em><br />
            • Android Chrome: กดเมนู ⋮ → <em>Install app / Add to Home screen</em>
          </div>
          <button
            className="pixel-btn"
            style={{ background: '#3a3452', padding: '6px 10px', fontSize: '11px', width: '100%' }}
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
        </div>
      </div>
    </div>
  );
}
