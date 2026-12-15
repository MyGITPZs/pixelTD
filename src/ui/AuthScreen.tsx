import { useState } from 'react';
import { AuthAccount } from '../store/authStore';
import { cloudSignIn, cloudSignUp } from '../store/cloudStore';
import { createStarterProfile } from '../store/playerStore';

interface AuthScreenProps {
  onSuccess: (user: AuthAccount, cloudUserId?: string) => void;
}

export function AuthScreen({ onSuccess }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setLoading(true);
    try {
      const res =
        mode === 'login'
          ? await cloudSignIn(username, password)
          : await cloudSignUp(username, password, createStarterProfile());

      if (!res.ok || !res.user) {
        setError(res.error ?? 'เกิดข้อผิดพลาด');
        return;
      }
      onSuccess(res.user, 'userId' in res ? res.userId : undefined);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        height: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        background: 'radial-gradient(circle at top, #281f42 0%, #12101a 70%)',
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="pixel-box"
        style={{
          width: 'min(420px, 100%)',
          padding: '22px',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
        }}
      >
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '20px', fontWeight: 900, color: 'var(--accent)' }}>
            ANIME PIXEL DEFENSE
          </div>
          <div style={{ fontSize: '12px', color: 'var(--muted)', marginTop: '4px' }}>
            {mode === 'login' ? 'เข้าสู่ระบบ Cloud (เล่นข้ามเครื่องได้)' : 'สมัครบัญชีใหม่ (รหัสผ่านอย่างน้อย 6 ตัว)'}
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            type="button"
            className="pixel-btn"
            style={{
              flex: 1,
              background: mode === 'login' ? '#468cff' : '#3a3452',
            }}
            onClick={() => {
              setMode('login');
              setError(null);
            }}
          >
            LOGIN
          </button>
          <button
            type="button"
            className="pixel-btn"
            style={{
              flex: 1,
              background: mode === 'register' ? '#38aa54' : '#3a3452',
            }}
            onClick={() => {
              setMode('register');
              setError(null);
            }}
          >
            REGISTER
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label style={{ fontSize: '12px', color: 'var(--muted)' }}>USERNAME</label>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="เช่น player1"
            autoFocus
            style={{
              background: '#161320',
              color: '#fff',
              border: '2px solid #0a0810',
              padding: '8px 10px',
              fontFamily: 'inherit',
            }}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label style={{ fontSize: '12px', color: 'var(--muted)' }}>PASSWORD</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="รหัสผ่าน..."
            style={{
              background: '#161320',
              color: '#fff',
              border: '2px solid #0a0810',
              padding: '8px 10px',
              fontFamily: 'inherit',
            }}
          />
        </div>

        {error && (
          <div style={{ fontSize: '12px', color: '#e8424e', fontWeight: 700 }}>{error}</div>
        )}

        <button
          type="submit"
          className="pixel-btn"
          disabled={loading}
          style={{
            background: '#ffce60',
            color: '#0a0810',
            textShadow: 'none',
            padding: '10px',
            fontSize: '14px',
          }}
        >
          {loading
            ? 'กำลังเชื่อมต่อ Cloud...'
            : mode === 'login'
              ? 'LOGIN & PLAY'
              : 'CREATE ACCOUNT'}
        </button>
      </form>
    </div>
  );
}
