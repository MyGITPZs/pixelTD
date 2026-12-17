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
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(10, 8, 16, 0.85)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 62,
        padding: '16px',
      }}
    >
      <div
        className="pixel-box"
        style={{
          width: 'min(480px, 100%)',
          maxHeight: '85vh',
          padding: '14px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
          background: '#1a1529',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong style={{ fontSize: '15px', color: '#ffce60' }}>📬 กล่องจดหมาย & ของชดเชย</strong>
          <button className="pixel-btn" style={{ background: '#e8424e', padding: '4px 10px' }} onClick={onClose}>
            CLOSE
          </button>
        </div>

        {feedback && (
          <div
            style={{
              background: '#1d3326',
              border: '2px solid #38aa54',
              padding: '7px 10px',
              fontSize: '12px',
              color: '#58d68d',
              fontWeight: 700,
              borderRadius: '6px',
            }}
          >
            {feedback}
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', overflowY: 'auto' }}>
          {MAIL_ITEMS.map((mail) => {
            const claimed = claimedSet.has(mail.id);
            return (
              <div
                key={mail.id}
                style={{
                  background: claimed ? '#161320' : '#251e38',
                  border: `2px solid ${claimed ? '#3a3452' : '#ffce60'}`,
                  borderRadius: '8px',
                  padding: '10px 12px',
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
                <div style={{ fontSize: '11px', color: '#d0cae8', lineHeight: 1.45 }}>{mail.body}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginTop: '2px' }}>
                  <div style={{ fontSize: '11px', color: '#7df9ff', fontWeight: 700 }}>
                    +{mail.gems} 💎 • +{mail.tokens} T{mail.relicDrop ? ' • +1 Relic Box 🛡️' : ''}
                  </div>
                  <button
                    className="pixel-btn"
                    disabled={claimed}
                    style={{
                      background: claimed ? '#3a3452' : '#38aa54',
                      padding: '4px 12px',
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
