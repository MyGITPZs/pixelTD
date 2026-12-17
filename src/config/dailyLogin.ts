export interface DailyLoginReward {
  day: number;
  label: string;
  gems: number;
  tokens: number;
  relicDrop?: boolean;
}

export const DAILY_LOGIN_REWARDS: DailyLoginReward[] = [
  { day: 1, label: 'วันที่ 1', gems: 80, tokens: 1 },
  { day: 2, label: 'วันที่ 2', gems: 120, tokens: 2 },
  { day: 3, label: 'วันที่ 3', gems: 150, tokens: 3 },
  { day: 4, label: 'วันที่ 4', gems: 200, tokens: 3 },
  { day: 5, label: 'วันที่ 5', gems: 250, tokens: 5 },
  { day: 6, label: 'วันที่ 6', gems: 320, tokens: 6 },
  { day: 7, label: 'วันที่ 7', gems: 500, tokens: 10, relicDrop: true },
];

export function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getYesterdayKey(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export function getDailyLoginStatus(state?: { lastClaimDate: string; streak: number }) {
  const today = getTodayKey();
  const yesterday = getYesterdayKey();
  const claimedToday = state?.lastClaimDate === today;
  const currentStreak = state?.streak ?? 0;

  let nextDay: number;
  if (claimedToday) {
    nextDay = Math.max(1, Math.min(7, currentStreak));
  } else if (state?.lastClaimDate === yesterday) {
    nextDay = (currentStreak % 7) + 1;
  } else {
    nextDay = 1;
  }

  return {
    today,
    claimedToday,
    currentStreak,
    nextDay,
    canClaim: !claimedToday,
  };
}
