import { useEffect, useState } from 'react';
import { sfx } from '../../audio/sfx';
import { getDailyBossReward, getEndlessReward } from '../../config/rewards';
import { getUnitStatsAtLevel, UNIT_MAP } from '../../config/units';
import {
  CloudGuildMemberRow,
  CloudGuildRow,
  contributeCloudGuildXp,
  createCloudGuild,
  fetchGuildLeaderboard,
  fetchMyCloudGuild,
  joinCloudGuild,
  leaveCloudGuild,
} from '../../store/cloudStore';
import { DAILY_BOSS_MAX_ATTEMPTS, GUILD_SHOP_ITEMS } from '../../store/playerStore';
import { OwnedUnit, PlayerProfile } from '../../types/game';

interface EventsTabProps {
  profile: PlayerProfile;
  cloudUserId?: string | null;
  username?: string;
  onStartDailyBoss: () => void;
  onStartEndlessFloor: (floor: number) => void;
  onCreateOrRenameGuild: (name: string, guildId?: string) => void;
  onGuildCheckIn: () => void;
  onBuyGuildShopItem: (
    itemId: 'guild_relic_box' | 'guild_tokens_5' | 'guild_tokens_15',
    guildLevel: number
  ) => { label: string } | null;
}

export function EventsTab({
  profile,
  cloudUserId,
  username,
  onStartDailyBoss,
  onStartEndlessFloor,
  onCreateOrRenameGuild,
  onGuildCheckIn,
  onBuyGuildShopItem,
}: EventsTabProps) {
  const [guildNameInput, setGuildNameInput] = useState('');
  const [eventLog, setEventLog] = useState<string | null>(null);
  const [endlessFloorInput, setEndlessFloorInput] = useState<number>(() =>
    Math.max(1, (profile.bestInfiniteWave ?? 0) + 1)
  );
  const [cloudGuilds, setCloudGuilds] = useState<CloudGuildRow[]>([]);
  const [myCloudGuild, setMyCloudGuild] = useState<{
    guild: CloudGuildRow;
    members: CloudGuildMemberRow[];
  } | null>(null);
  const [loadingGuild, setLoadingGuild] = useState(false);

  const refreshCloudGuilds = async () => {
    setLoadingGuild(true);
    try {
      const list = await fetchGuildLeaderboard();
      setCloudGuilds(list);
      if (cloudUserId) {
        const mine = await fetchMyCloudGuild(cloudUserId);
        setMyCloudGuild(mine);
        if (mine) {
          onCreateOrRenameGuild(mine.guild.name, mine.guild.id);
        }
      }
    } finally {
      setLoadingGuild(false);
    }
  };

  useEffect(() => {
    void refreshCloudGuilds();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloudUserId]);

  const today = new Date().toISOString().slice(0, 10);
  const dailyBoss = profile.dailyBoss ?? { date: today, attemptsUsed: 0, bestDamage: 0 };
  const attemptsUsed = dailyBoss.date === today ? dailyBoss.attemptsUsed : 0;
  const attemptsLeft = Math.max(0, DAILY_BOSS_MAX_ATTEMPTS - attemptsUsed);
  const guild = profile.guild ?? { name: '', level: 1, xp: 0, lastCheckInDate: '' };
  const guildCheckedIn = guild.lastCheckInDate === today;

  const equipped = profile.loadoutIds
    .map((id) => profile.inventory.find((u) => u.uid === id))
    .filter((u): u is OwnedUnit => Boolean(u));
  const teamPower = equipped.reduce((sum, u) => {
    const cfg = UNIT_MAP[u.configId];
    if (!cfg) return sum;
    const st = getUnitStatsAtLevel(cfg, 4, u.trait, u.shiny, 0, u.stars, Boolean(u.evolved), u.trait2);
    const dps = cfg.role === 'DPS' ? st.damage / Math.max(0.25, st.cooldown) : 65;
    return sum + Math.round(dps);
  }, 0);

  const bestFloor = profile.bestInfiniteWave ?? 0;
  const currentFloor = Math.max(1, endlessFloorInput);
  const reqPower = Math.round(280 * Math.pow(1.22, currentFloor - 1));
  const endlessReward = getEndlessReward(currentFloor);
  const displayGuildLevel = myCloudGuild?.guild.level ?? guild.level;
  const displayGuildXp = myCloudGuild?.guild.xp ?? guild.xp;
  const displayGuildName = myCloudGuild?.guild.name ?? guild.name;
  const guildNextXp = displayGuildLevel * 120;
  const guildGemBonusPct = displayGuildName ? Math.min(50, Math.max(0, displayGuildLevel - 1) * 5) : 0;

  const bossTiers = [
    { label: 'Tier 1', dmg: 1000, desc: '< 8,000' },
    { label: 'Tier 2', dmg: 8000, desc: '8,000+' },
    { label: 'Tier 3', dmg: 20000, desc: '20,000+' },
    { label: 'Tier 4', dmg: 50000, desc: '50,000+' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', overflowY: 'auto' }}>
      {eventLog && (
        <div
          style={{
            background: '#1d3326',
            border: '2px solid #38aa54',
            padding: '8px 12px',
            fontSize: '12px',
            color: '#58d68d',
            fontWeight: 700,
          }}
        >
          {eventLog}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '10px' }}>
        {/* Daily Boss Real Canvas Raid */}
        <div
          style={{
            background: 'linear-gradient(135deg, #3f1826 0%, #191628 100%)',
            border: '2px solid #ff5d47',
            padding: '12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: '15px', color: '#ffce60' }}>🐉 DAILY BOSS RAID</strong>
            <span style={{ fontSize: '11px', color: attemptsLeft > 0 ? '#58d68d' : '#e8424e', fontWeight: 800 }}>
              รอบวันนี้: {attemptsLeft}/{DAILY_BOSS_MAX_ATTEMPTS}
            </span>
          </div>
          <div style={{ fontSize: '11px', color: '#d0cae8', lineHeight: 1.5 }}>
            สู้จริงบนสนาม <strong>25 วินาที</strong> ยิ่งทำดาเมจเยอะยิ่งได้ Gems + Tokens + <strong>โอกาสดรอป Relic!</strong><br />
            ดาเมจสูงสุดวันนี้: <strong style={{ color: '#ffce60' }}>{(dailyBoss.date === today ? dailyBoss.bestDamage : 0).toLocaleString()}</strong>
          </div>

          {/* Daily Boss Tier Reward Table */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '4px', fontSize: '9px' }}>
            {bossTiers.map((t) => {
              const r = getDailyBossReward(t.dmg);
              const bestToday = dailyBoss.date === today ? dailyBoss.bestDamage : 0;
              const reached = bestToday >= t.dmg;
              return (
                <div
                  key={t.label}
                  style={{
                    background: reached ? 'rgba(88,214,141,0.16)' : '#161320',
                    border: `1px solid ${reached ? '#58d68d' : '#4a2b35'}`,
                    padding: '4px',
                    textAlign: 'center',
                    borderRadius: '4px',
                  }}
                >
                  <div style={{ fontWeight: 800, color: reached ? '#58d68d' : '#ffce60' }}>{t.label}</div>
                  <div style={{ color: 'var(--muted)' }}>{t.desc}</div>
                  <div style={{ color: '#7df9ff', fontWeight: 700 }}>{r.gems}💎</div>
                  <div style={{ color: '#c77dff' }}>{r.tokens}T</div>
                </div>
              );
            })}
          </div>

          <button
            className="pixel-btn"
            disabled={attemptsLeft <= 0 || equipped.length === 0}
            style={{ background: attemptsLeft > 0 ? '#e8424e' : '#3a3452', padding: '8px', fontSize: '12px' }}
            onClick={() => {
              sfx.playPlace();
              onStartDailyBoss();
            }}
          >
            {attemptsLeft > 0 ? '⚔️ เข้าสู้บอสบนสนามจริง' : 'ครบโควต้าวันนี้แล้ว'}
          </button>
        </div>

        {/* Endless Dungeon Real Canvas Fight */}
        <div
          style={{
            background: 'linear-gradient(135deg, #1b2242 0%, #191628 100%)',
            border: '2px solid #7df9ff',
            padding: '12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: '15px', color: '#7df9ff' }}>🗼 ENDLESS DUNGEON</strong>
            <span style={{ fontSize: '11px', color: '#ffce60', fontWeight: 800 }}>
              สูงสุด: ชั้น {bestFloor}
            </span>
          </div>
          <div style={{ fontSize: '11px', color: '#d0cae8', lineHeight: 1.5 }}>
            พลังทีม ~<strong>{teamPower.toLocaleString()}</strong> • แนะนำชั้น {currentFloor}: ~{reqPower.toLocaleString()} PWR<br />
            เคลียร์ได้: +{endlessReward.gems}💎 +{endlessReward.tokens}T + <strong>{endlessReward.guaranteedDrop ? 'การันตี Relic!' : `ลุ้น Relic ${Math.round(endlessReward.dropChance * 100)}%`}</strong>
            {guildGemBonusPct > 0 && (
              <span style={{ color: '#58d68d', display: 'block', marginTop: '2px' }}>
                🛡️ โบนัสกิลด์ Lv.{displayGuildLevel}: Gems +{guildGemBonusPct}%
              </span>
            )}
          </div>
          <div style={{ display: 'flex', gap: '6px', marginTop: 'auto' }}>
            <input
              type="number"
              min={1}
              max={bestFloor + 1}
              value={currentFloor}
              onChange={(e) =>
                setEndlessFloorInput(Math.max(1, Math.min(bestFloor + 1, Number(e.target.value) || 1)))
              }
              style={{
                width: '72px',
                background: '#161320',
                color: '#fff',
                border: '2px solid #0a0810',
                padding: '4px 6px',
                fontSize: '12px',
                fontFamily: 'inherit',
              }}
            />
            <button
              className="pixel-btn"
              disabled={equipped.length === 0}
              style={{ flex: 1, background: '#468cff', padding: '8px', fontSize: '12px' }}
              onClick={() => {
                sfx.playPlace();
                onStartEndlessFloor(currentFloor);
              }}
            >
              ⚔️ ลุยชั้น {currentFloor} บนสนามจริง
            </button>
          </div>
        </div>
      </div>

      {/* Online Guild (Supabase + Local fallback) */}
      <div
        style={{
          background: 'linear-gradient(135deg, #2b2140 0%, #161320 100%)',
          border: '2px solid #ffce60',
          padding: '12px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <div>
            <strong style={{ fontSize: '15px', color: '#ffce60' }}>
              🛡️ GUILD: {displayGuildName || 'ยังไม่ได้เข้าร่วมกิลด์'}{' '}
              <span style={{ fontSize: '10px', color: myCloudGuild ? '#58d68d' : '#a69ec4' }}>
                ({myCloudGuild ? 'ONLINE' : cloudUserId ? 'CLOUD READY' : 'LOCAL'})
              </span>
            </strong>
            <div style={{ fontSize: '11px', color: '#d0cae8', marginTop: '2px' }}>
              Level <strong style={{ color: '#58d68d' }}>{displayGuildLevel}</strong> • XP: {displayGuildXp}/{guildNextXp}
              {myCloudGuild && ` • สมาชิก ${myCloudGuild.guild.member_count} คน`}
              <span style={{ marginLeft: '6px', color: '#7df9ff', fontWeight: 700 }}>
                • โบนัส: +{guildGemBonusPct}% Gems (Daily Boss & Endless)
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            <button
              className="pixel-btn"
              disabled={guildCheckedIn || !displayGuildName}
              style={{
                background: !displayGuildName || guildCheckedIn ? '#3a3452' : '#38aa54',
                padding: '6px 10px',
                fontSize: '11px',
              }}
              onClick={async () => {
                onGuildCheckIn();
                if (myCloudGuild?.guild.id) {
                  await contributeCloudGuildXp(myCloudGuild.guild.id, 40);
                  await refreshCloudGuilds();
                }
                sfx.playUpgrade();
                setEventLog(`🛡️ เช็กอินกิลด์ "${displayGuildName}" สำเร็จ! (+40 Guild XP & โบนัสเพชร/Tokens)`);
              }}
            >
              {!displayGuildName ? 'เข้าร่วม/สร้างกิลด์ก่อน' : guildCheckedIn ? 'เช็กอินวันนี้แล้ว ✓' : '📅 เช็กอินรายวัน'}
            </button>
            {myCloudGuild && cloudUserId && (
              <button
                className="pixel-btn"
                style={{ background: '#574e75', padding: '6px 10px', fontSize: '11px' }}
                onClick={async () => {
                  await leaveCloudGuild(cloudUserId, myCloudGuild.guild.id);
                  setMyCloudGuild(null);
                  setEventLog(`ออกจากกิลด์ "${myCloudGuild.guild.name}" แล้ว`);
                  await refreshCloudGuilds();
                }}
              >
                ออกกิลด์
              </button>
            )}
          </div>
        </div>

        {/* Guild Shop */}
        <div style={{ background: '#1b152b', border: '1px solid #483a6e', padding: '8px', borderRadius: '6px' }}>
          <div style={{ fontSize: '11px', fontWeight: 800, color: '#ffce60', marginBottom: '6px' }}>
            🏪 ร้านค้ากิลด์ (Guild Shop)
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '6px' }}>
            {GUILD_SHOP_ITEMS.map((item) => {
              const locked = displayGuildLevel < item.minGuildLevel;
              const canBuy = !locked && profile.gems >= item.costGems && Boolean(displayGuildName);
              return (
                <div
                  key={item.id}
                  style={{
                    background: '#161320',
                    border: `1px solid ${canBuy ? '#58d68d' : '#3a3452'}`,
                    padding: '8px',
                    borderRadius: '6px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                    opacity: locked || !displayGuildName ? 0.65 : 1,
                  }}
                >
                  <div style={{ fontSize: '11px', fontWeight: 800, color: '#fff' }}>{item.name}</div>
                  <div style={{ fontSize: '10px', color: 'var(--muted)', flex: 1 }}>{item.description}</div>
                  <button
                    className="pixel-btn"
                    disabled={!canBuy}
                    style={{
                      background: canBuy ? '#38aa54' : '#3a3452',
                      padding: '4px 8px',
                      fontSize: '10px',
                      marginTop: '2px',
                    }}
                    onClick={() => {
                      const res = onBuyGuildShopItem(item.id, displayGuildLevel);
                      if (res) {
                        sfx.playUpgrade();
                        setEventLog(`🏪 ซื้อสำเร็จ: ${res.label}`);
                      }
                    }}
                  >
                    {!displayGuildName
                      ? 'ต้องมีกิลด์ก่อน'
                      : locked
                        ? `ปลดล็อก Lv.${item.minGuildLevel}`
                        : `ซื้อ (${item.costGems}💎)`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Create Guild Form */}
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <input
            value={guildNameInput}
            onChange={(e) => setGuildNameInput(e.target.value)}
            placeholder={cloudUserId ? 'ชื่อกิลด์ออนไลน์ใหม่...' : 'ตั้งชื่อกิลด์ของคุณ...'}
            maxLength={24}
            style={{
              flex: '1 1 180px',
              background: '#161320',
              color: '#fff',
              border: '2px solid #0a0810',
              padding: '6px 10px',
              fontSize: '12px',
              fontFamily: 'inherit',
            }}
          />
          <button
            className="pixel-btn"
            disabled={!guildNameInput.trim()}
            style={{ background: '#9b59b6', padding: '6px 12px', fontSize: '11px' }}
            onClick={async () => {
              const name = guildNameInput.trim();
              if (cloudUserId && username) {
                const res = await createCloudGuild(cloudUserId, username, name);
                if (res.ok && res.guild) {
                  onCreateOrRenameGuild(res.guild.name, res.guild.id);
                  setEventLog(`🛡️ สร้างกิลด์ออนไลน์ "${res.guild.name}" สำเร็จ!`);
                  setGuildNameInput('');
                  await refreshCloudGuilds();
                  return;
                }
                setEventLog(`⚠️ สร้างกิลด์ออนไลน์ไม่สำเร็จ: ${res.error ?? 'ใช้โหมด Local แทน'}`);
              }
              onCreateOrRenameGuild(name);
              setGuildNameInput('');
            }}
          >
            {cloudUserId ? 'สร้างกิลด์ออนไลน์' : displayGuildName ? 'เปลี่ยนชื่อกิลด์' : 'สร้างกิลด์'}
          </button>
          <button
            className="pixel-btn"
            style={{ background: '#262038', padding: '6px 10px', fontSize: '11px' }}
            onClick={() => void refreshCloudGuilds()}
          >
            {loadingGuild ? '...' : '🔄 รีเฟรช'}
          </button>
        </div>

        {/* Members of my cloud guild */}
        {myCloudGuild && myCloudGuild.members.length > 0 && (
          <div style={{ background: '#161320', border: '1px solid #3a3452', padding: '8px', borderRadius: '6px' }}>
            <div style={{ fontSize: '11px', fontWeight: 800, color: '#7df9ff', marginBottom: '4px' }}>
              สมาชิกกิลด์ ({myCloudGuild.members.length})
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', fontSize: '10px' }}>
              {myCloudGuild.members.map((m) => (
                <span
                  key={m.user_id}
                  style={{
                    background: '#241d38',
                    border: '1px solid #483a6e',
                    padding: '2px 7px',
                    borderRadius: '6px',
                  }}
                >
                  {m.role === 'leader' ? '👑 ' : ''}{m.username} ({m.contribution} XP)
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Global Guild Leaderboard */}
        <div style={{ background: '#161320', border: '1px solid #3a3452', padding: '8px', borderRadius: '6px' }}>
          <div style={{ fontSize: '11px', fontWeight: 800, color: '#ffce60', marginBottom: '5px' }}>
            🏆 อันดับกิลด์ออนไลน์ (Supabase)
          </div>
          {cloudGuilds.length === 0 ? (
            <div style={{ fontSize: '10px', color: 'var(--muted)' }}>
              ยังไม่มีกิลด์ออนไลน์ (รัน <code>supabase/migrations/002_guilds.sql</code> แล้วสร้างกิลด์แรกได้เลย)
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '4px' }}>
              {cloudGuilds.map((g, idx) => {
                const isMine = myCloudGuild?.guild.id === g.id;
                return (
                  <div
                    key={g.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontSize: '11px',
                      background: isMine ? '#2b2242' : '#1d182b',
                      padding: '5px 8px',
                      border: `1px solid ${isMine ? '#ffce60' : '#2e2645'}`,
                      gap: '8px',
                    }}
                  >
                    <span>
                      <strong style={{ color: idx === 0 ? '#ffce60' : '#7df9ff' }}>#{idx + 1} {g.name}</strong>{' '}
                      <span style={{ color: 'var(--muted)', fontSize: '10px' }}>
                        Lv.{g.level} • {g.xp} XP • {g.member_count} คน
                      </span>
                    </span>
                    {cloudUserId && username && !isMine && (
                      <button
                        className="pixel-btn"
                        style={{ padding: '2px 8px', fontSize: '10px', background: '#38aa54' }}
                        onClick={async () => {
                          const res = await joinCloudGuild(cloudUserId, username, g.id);
                          if (res.ok) {
                            sfx.playUpgrade();
                            onCreateOrRenameGuild(g.name, g.id);
                            setEventLog(`🛡️ เข้าร่วมกิลด์ "${g.name}" สำเร็จ!`);
                            await refreshCloudGuilds();
                          } else {
                            setEventLog(`⚠️ เข้าร่วมกิลด์ไม่สำเร็จ: ${res.error}`);
                          }
                        }}
                      >
                        เข้าร่วม
                      </button>
                    )}
                    {isMine && <span style={{ color: '#58d68d', fontSize: '10px', fontWeight: 800 }}>กิลด์ของคุณ</span>}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
