import { useState } from 'react';
import { sfx } from '../audio/sfx';
import { MAIL_ITEMS } from '../config/mail';
import { PlayerProfile } from '../types/game';

interface MailModalProps {
  profile: PlayerProfile;
  onClaimMail: (mailId: string) => { gems: number; tokens: number; relicName?: string } | null;
  onClose: () => void;
}

export function MailModal({ profile, onClaimMail, onClose }: MailModalProps) {
  const [feedback, setFeedback] = useState<string | null>(null);
  const claimedSet = new Set(profile.claimedMailIds ?? []);

  return (
    <div className="modal-backdrop" style={{ zIndex: 62 }}>
      <div className="pixel-box modal-card-sm" style={{ background: '#1a1529', overflow: 'hidden' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
          <strong style={{ fontSize: '15px', color: '#ffce60' }}>📬 กล่องจดหมาย & ของชดเชย</strong>
          <button className="pixel-btn" style={{ background: '#e8424e', padding: '5px 12px', fontSize: '11px' }} onClick={onClose}>
            ปิด
          </button>
        </div>

        {feedback && (
          <div
            style={{
              background: '#1d3326',
              border: '1px solid #38aa54',
              padding: '8px 10px',
              fontSize: '12px',
              color: '#58d68d',
              fontWeight: 700,
              borderRadius: '10px',
              flexShrink: 0,
            }}
          >
            {feedback}
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', overflowY: 'auto', paddingRight: '2px' }}>
          {MAIL_ITEMS.map((mail) => {
            const claimed = claimedSet.has(mail.id);
            return (
              <div
                key={mail.id}
                className="surface-card"
                style={{
                  background: claimed ? 'rgba(22, 19, 32, 0.85)' : 'var(--panel-light)',
                  borderColor: claimed ? 'rgba(255,255,255,0.06)' : 'rgba(255, 206, 96, 0.5)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  opacity: claimed ? 0.72 : 1,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <div style={{ fontWeight: 700, fontSize: '13px', color: claimed ? '#a69ec4' : '#ffce60' }}>
                    {mail.title}
                  </div>
                  <span style={{ fontSize: '10px', color: 'var(--muted)', flexShrink: 0 }}>{mail.date}</span>
                </div>
                <div style={{ fontSize: '12px', color: '#d0cae8', lineHeight: 1.5 }}>{mail.body}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginTop: '2px', flexWrap: 'wrap' }}>
                  <div style={{ fontSize: '11px', color: '#7df9ff', fontWeight: 700 }}>
                    +{mail.gems} 💎 • +{mail.tokens} T{mail.relicDrop ? ' • +1 Relic 🛡️' : ''}
                  </div>
                  <button
                    className="pixel-btn"
                    disabled={claimed}
                    style={{
                      background: claimed ? '#3a3452' : '#38aa54',
                      padding: '5px 12px',
                      fontSize: '11px',
                    }}
                    onClick={() => {
                      const res = onClaimMail(mail.id);
                      if (res) {
                        sfx.playUpgrade();
                        setFeedback(
                          `รับรางวัลจาก "${mail.title}" แล้ว (+${res.gems} Gems, +${res.tokens} T${
                            res.relicName ? `, 🛡️ ${res.relicName}` : ''
                          })`
                        );
                      }
                    }}
                  >
                    {claimed ? 'รับแล้ว ✓' : 'รับรางวัล'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
