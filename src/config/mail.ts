export interface MailItemDef {
  id: string;
  title: string;
  date: string;
  body: string;
  gems: number;
  tokens: number;
  relicDrop?: boolean;
}

export const MAIL_ITEMS: MailItemDef[] = [
  {
    id: 'mail_welcome_v2',
    title: '🎁 ของขวัญต้อนรับอัปเดต Arena & Guild 2.0',
    date: '2026-12-17',
    body: 'ขอบคุณที่ร่วมเล่น Anime Pixel Defense! รับของขวัญฉลองอัปเดตระบบ PvP 4v4, Relic Upgrade และ Guild Shop ไปลุยกันได้เลย',
    gems: 500,
    tokens: 10,
    relicDrop: true,
  },
  {
    id: 'mail_comp_endless_fix',
    title: '🔧 จดหมายชดเชยแก้ไขบั๊ก Endless Dungeon',
    date: '2026-12-16',
    body: 'ขออภัยในปัญหาที่มอนสเตอร์ไม่ออกในโหมด Endless Dungeon ก่อนหน้านี้ ทีมงานแก้ไขเรียบร้อยแล้ว พร้อมส่งของชดเชยให้ครับ',
    gems: 300,
    tokens: 6,
  },
  {
    id: 'mail_pwa_bonus',
    title: '📱 รางวัลแนะนำการติดตั้งแอป (PWA)',
    date: '2026-12-15',
    body: 'เพิ่มเกมลงหน้าจอมือถือผ่านเมนู Settings เพื่อเล่นได้ลื่นไหลและอัปเดตแคชเวอร์ชันล่าสุดได้ทันที',
    gems: 150,
    tokens: 3,
  },
];

export function getUnreadMailCount(claimedIds?: string[]): number {
  const claimed = new Set(claimedIds ?? []);
  return MAIL_ITEMS.filter((m) => !claimed.has(m.id)).length;
}
