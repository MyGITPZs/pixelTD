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

function buildUnitsSummary(profile: PlayerProfile) {
  return profile.inventory.map((u) => ({
    unit: u.configId,
    stars: u.stars,
    shiny: u.shiny,
    evolved: Boolean(u.evolved),
    trait: u.trait,
    trait2: u.trait2 ?? null,
  }));
}

export async function saveCloudProfile(
  userId: string,
  username: string,
  profile: PlayerProfile
): Promise<void> {
  const lvl = getPlayerLevel(profile.xp).level;
  const now = new Date().toISOString();
  const unitsSummary = buildUnitsSummary(profile);

  const { data: existing } = await supabase
    .from('player_profiles')
    .select('id')
    .eq('id', userId)
    .maybeSingle();

  if (existing) {
    const { error } = await supabase
      .from('player_profiles')
      .update({
        username,
        gems: profile.gems,
        trait_tokens: profile.traitTokens,
        units_summary: unitsSummary,
        profile_data: profile,
        updated_at: now,
      })
      .eq('id', userId);
    if (error) console.error('Cloud profile update failed:', error.message);
  } else {
    const { error } = await supabase.from('player_profiles').insert({
      id: userId,
      username,
      role: 'player',
      gems: profile.gems,
      trait_tokens: profile.traitTokens,
      units_summary: unitsSummary,
      profile_data: profile,
      updated_at: now,
    });
    if (error) console.error('Cloud profile insert failed:', error.message);
  }

  await supabase.from('leaderboard_entries').upsert(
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
      gems: nextProfile.gems,
      trait_tokens: nextProfile.traitTokens,
      units_summary: buildUnitsSummary(nextProfile),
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
