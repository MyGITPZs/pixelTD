import { getPlayerLevel } from '../config/battlepass';
import { supabase } from '../lib/supabase';
import { PlayerProfile } from '../types/game';
import { AuthAccount } from './authStore';

export interface CloudLeaderboardRow {
  username: string;
  player_level: number;
  best_infinite_wave: number;
  best_tower_wave: number;
  pvp_rating: number;
}

const USERNAME_DOMAIN = 'pixeldef.app';

export function usernameToEmail(username: string): string {
  return `${username.trim().toLowerCase()}@${USERNAME_DOMAIN}`;
}

export async function cloudSignUp(
  rawUsername: string,
  password: string,
  starterProfile: PlayerProfile
): Promise<{ ok: boolean; user?: AuthAccount; userId?: string; error?: string }> {
  const username = rawUsername.trim().toLowerCase();
  if (username.length < 3) {
    return { ok: false, error: 'ชื่อผู้ใช้ต้องมีอย่างน้อย 3 ตัวอักษร' };
  }
  if (!/^[a-z0-9_]+$/.test(username)) {
    return { ok: false, error: 'ชื่อผู้ใช้ใช้ได้เฉพาะ a-z, 0-9 และ _' };
  }
  if (password.length < 6) {
    return { ok: false, error: 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร (สำหรับระบบ Cloud)' };
  }

  const email = usernameToEmail(username);
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { username },
    },
  });

  if (error) {
    if (error.message.toLowerCase().includes('already')) {
      return { ok: false, error: 'ชื่อผู้ใช้นี้มีอยู่แล้ว' };
    }
    return { ok: false, error: error.message };
  }

  if (!data.user) {
    return { ok: false, error: 'สมัครบัญชีไม่สำเร็จ' };
  }

  // Create initial cloud profile & leaderboard row if session is active
  if (data.session) {
    await saveCloudProfile(data.user.id, username, starterProfile);
  }

  return {
    ok: true,
    userId: data.user.id,
    user: {
      username,
      password: '',
      role: 'player',
      createdAt: data.user.created_at,
    },
  };
}

export async function cloudSignIn(
  rawUsername: string,
  password: string
): Promise<{ ok: boolean; user?: AuthAccount; userId?: string; error?: string }> {
  const username = rawUsername.trim().toLowerCase();
  if (!username || !password) {
    return { ok: false, error: 'กรุณากรอกชื่อผู้ใช้และรหัสผ่าน' };
  }

  const email = usernameToEmail(username);
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error || !data.user) {
    return { ok: false, error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' };
  }

  const { data: row } = await supabase
    .from('player_profiles')
    .select('role')
    .eq('id', data.user.id)
    .maybeSingle();

  const role = row?.role === 'admin' ? 'admin' : 'player';

  return {
    ok: true,
    userId: data.user.id,
    user: {
      username,
      password: '',
      role,
      createdAt: data.user.created_at,
    },
  };
}

export async function cloudGetSessionUser(): Promise<{
  user: AuthAccount;
  userId: string;
} | null> {
  const { data } = await supabase.auth.getSession();
  const session = data.session;
  if (!session?.user) return null;

  const email = session.user.email ?? '';
  const username =
    (session.user.user_metadata?.username as string | undefined) ??
    email.split('@')[0] ??
    'player';

  const { data: row } = await supabase
    .from('player_profiles')
    .select('role')
    .eq('id', session.user.id)
    .maybeSingle();

  return {
    userId: session.user.id,
    user: {
      username,
      password: '',
      role: row?.role === 'admin' ? 'admin' : 'player',
      createdAt: session.user.created_at,
    },
  };
}

export async function cloudSignOut() {
  await supabase.auth.signOut();
}

export async function loadCloudProfile(userId: string): Promise<PlayerProfile | null> {
  const { data, error } = await supabase
    .from('player_profiles')
    .select('profile_data')
    .eq('id', userId)
    .maybeSingle();

  if (error || !data?.profile_data) return null;
  return data.profile_data as PlayerProfile;
}

export async function saveCloudProfile(
  userId: string,
  username: string,
  profile: PlayerProfile
): Promise<boolean> {
  const lvl = getPlayerLevel(profile.xp).level;
  const now = new Date().toISOString();
  let ok = true;

  const { data: existing, error: selErr } = await supabase
    .from('player_profiles')
    .select('id')
    .eq('id', userId)
    .maybeSingle();

  if (selErr) {
    console.error('Cloud profile lookup failed:', selErr.message);
    return false;
  }

  if (existing) {
    const { error } = await supabase
      .from('player_profiles')
      .update({
        username,
        profile_data: profile,
        updated_at: now,
      })
      .eq('id', userId);
    if (error) {
      console.error('Cloud profile update failed:', error.message);
      ok = false;
    }
  } else {
    const { error } = await supabase.from('player_profiles').insert({
      id: userId,
      username,
      role: 'player',
      profile_data: profile,
      updated_at: now,
    });
    if (error) {
      console.error('Cloud profile insert failed:', error.message);
      ok = false;
    }
  }

  const { error: lbErr } = await supabase.from('leaderboard_entries').upsert(
    {
      user_id: userId,
      username,
      player_level: lvl,
      best_infinite_wave: profile.bestInfiniteWave,
      best_tower_wave: profile.bestTowerWave,
      pvp_rating: profile.pvpRating,
      updated_at: now,
    },
    { onConflict: 'user_id' }
  );
  if (lbErr) {
    console.warn('Leaderboard upsert warning:', lbErr.message);
  }
  return ok;
}

export async function fetchGlobalLeaderboard(): Promise<CloudLeaderboardRow[]> {
  const { data, error } = await supabase
    .from('leaderboard_entries')
    .select('username, player_level, best_infinite_wave, best_tower_wave, pvp_rating')
    .order('best_infinite_wave', { ascending: false })
    .order('pvp_rating', { ascending: false })
    .limit(20);

  if (error || !data) return [];
  return data as CloudLeaderboardRow[];
}


export interface CloudPlayerRow {
  id: string;
  username: string;
  role: 'player' | 'admin';
  profile_data: PlayerProfile;
}

export async function fetchAllCloudProfiles(): Promise<CloudPlayerRow[]> {
  const { data, error } = await supabase
    .from('player_profiles')
    .select('id, username, role, profile_data')
    .order('username', { ascending: true });

  if (error || !data) return [];
  return data as CloudPlayerRow[];
}

export async function adminUpdateCloudProfile(
  targetUserId: string,
  targetUsername: string,
  nextProfile: PlayerProfile
): Promise<{ ok: boolean; error?: string }> {
  const now = new Date().toISOString();
  const { error } = await supabase
    .from('player_profiles')
    .update({
      profile_data: nextProfile,
      updated_at: now,
    })
    .eq('id', targetUserId);

  if (error) {
    console.error('Admin cloud update failed:', error.message);
    return { ok: false, error: error.message };
  }

  const lvl = getPlayerLevel(nextProfile.xp).level;
  await supabase.from('leaderboard_entries').upsert(
    {
      user_id: targetUserId,
      username: targetUsername,
      player_level: lvl,
      best_infinite_wave: nextProfile.bestInfiniteWave,
      best_tower_wave: nextProfile.bestTowerWave,
      pvp_rating: nextProfile.pvpRating,
      updated_at: now,
    },
    { onConflict: 'user_id' }
  );
  return { ok: true };
}


// ── Online Guilds (Supabase) ──────────────────────────────────────────────────

export interface CloudGuildRow {
  id: string;
  name: string;
  leader_id: string;
  level: number;
  xp: number;
  member_count: number;
}

export interface CloudGuildMemberRow {
  guild_id: string;
  user_id: string;
  username: string;
  role: string;
  contribution: number;
}

export async function fetchGuildLeaderboard(): Promise<CloudGuildRow[]> {
  const { data, error } = await supabase
    .from('guilds')
    .select('id, name, leader_id, level, xp, member_count')
    .order('level', { ascending: false })
    .order('xp', { ascending: false })
    .limit(20);
  if (error || !data) return [];
  return data as CloudGuildRow[];
}

export async function fetchMyCloudGuild(
  userId: string
): Promise<{ guild: CloudGuildRow; members: CloudGuildMemberRow[] } | null> {
  const { data: mem, error: memErr } = await supabase
    .from('guild_members')
    .select('guild_id')
    .eq('user_id', userId)
    .maybeSingle();
  if (memErr || !mem?.guild_id) return null;

  const { data: guild, error: gErr } = await supabase
    .from('guilds')
    .select('id, name, leader_id, level, xp, member_count')
    .eq('id', mem.guild_id)
    .maybeSingle();
  if (gErr || !guild) return null;

  const { data: members } = await supabase
    .from('guild_members')
    .select('guild_id, user_id, username, role, contribution')
    .eq('guild_id', mem.guild_id)
    .order('contribution', { ascending: false });

  return {
    guild: guild as CloudGuildRow,
    members: (members ?? []) as CloudGuildMemberRow[],
  };
}

export async function createCloudGuild(
  userId: string,
  username: string,
  rawName: string
): Promise<{ ok: boolean; guild?: CloudGuildRow; error?: string }> {
  const name = rawName.trim();
  if (name.length < 2) return { ok: false, error: 'ชื่อกิลด์ต้องมีอย่างน้อย 2 ตัวอักษร' };

  const { data: guild, error } = await supabase
    .from('guilds')
    .insert({ name, leader_id: userId, level: 1, xp: 0, member_count: 1 })
    .select('id, name, leader_id, level, xp, member_count')
    .single();
  if (error || !guild) {
    return {
      ok: false,
      error: error?.message.toLowerCase().includes('unique')
        ? 'ชื่อกิลด์นี้ถูกใช้แล้ว'
        : error?.message ?? 'สร้างกิลด์ไม่สำเร็จ (ตรวจสอบว่ารัน migration 002_guilds.sql แล้ว)',
    };
  }

  await supabase.from('guild_members').upsert(
    {
      guild_id: guild.id,
      user_id: userId,
      username,
      role: 'leader',
      contribution: 0,
    },
    { onConflict: 'user_id' }
  );

  return { ok: true, guild: guild as CloudGuildRow };
}

export async function joinCloudGuild(
  userId: string,
  username: string,
  guildId: string
): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase.from('guild_members').upsert(
    {
      guild_id: guildId,
      user_id: userId,
      username,
      role: 'member',
      contribution: 0,
    },
    { onConflict: 'user_id' }
  );
  if (error) return { ok: false, error: error.message };

  const { count } = await supabase
    .from('guild_members')
    .select('user_id', { count: 'exact', head: true })
    .eq('guild_id', guildId);
  if (typeof count === 'number') {
    await supabase.from('guilds').update({ member_count: Math.max(1, count) }).eq('id', guildId);
  }
  return { ok: true };
}

export async function leaveCloudGuild(userId: string, guildId: string): Promise<void> {
  await supabase.from('guild_members').delete().eq('user_id', userId).eq('guild_id', guildId);
  const { count } = await supabase
    .from('guild_members')
    .select('user_id', { count: 'exact', head: true })
    .eq('guild_id', guildId);
  if (typeof count === 'number') {
    await supabase.from('guilds').update({ member_count: Math.max(0, count) }).eq('id', guildId);
  }
}

export async function contributeCloudGuildXp(guildId: string, xpGain: number): Promise<void> {
  const { error } = await supabase.rpc('contribute_guild_xp', {
    p_guild_id: guildId,
    p_xp: Math.max(1, Math.min(500, Math.round(xpGain))),
  });
  if (error) {
    console.warn('contribute_guild_xp RPC failed:', error.message);
  }
}
