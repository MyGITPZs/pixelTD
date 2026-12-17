# Anime Pixel Defense (Idle RPG)

เกมแนว Idle RPG สไตล์พิกเซลที่ทีมฮีโร่ 4 ตัวจะออกผจญภัย ต่อสู้ และฟาร์มทรัพยากรให้อัตโนมัติ รองรับทั้งโหมด Local และซิงก์เซฟออนไลน์ผ่าน Supabase Cloud พร้อมdeploy ขึ้น GitHub Pages อัตโนมัติ

## ฟีเจอร์หลัก
- **Idle Battle & 5 แมพเปลี่ยนอัตโนมัติทุก 10 Stage**: Pixel Valley → Magma Core → Frostbite Pass → Shadow Citadel → Celestial Ruins
- **Boss 30 วินาที & Boss Rush**: หากตีบอสไม่ทันระบบจะสลับไปฟาร์มมอนปกติในด่านนั้นให้อัตโนมัติ พร้อมปุ่มกดท้าทายบอสใหม่
- **Gacha, Team & Fuse, Lock & Shiny Transfer**:
  - ค้นหา/กรองตัวละครตามระดับ (Secret / Mythic / Epic / Rare), ธาตุ, Shiny และ Locked
  - ล็อกตัวละคร (`🔒`) กันขาย/กันย่อย และย้ายสถานะ Shiny (`✦ SHINY`) จากตัวซ้ำได้
  - รวมตัวซ้ำ (`FUSE +★`) ถึง ★5 เพื่อปลดล็อกร่าง Evolve
- **Traits, Battle Pass 100 เลเวล & Shop**: สุ่ม Trait เพิ่มพลัง, Exclusive Units ที่ Lv.50 และ Lv.100 (Free / Premium Shiny), และปลดล็อกความเร็ว 3x ใน Shop
- **Daily Boss, Endless Dungeon & Guild**: ฟาร์ม `Trait Tokens` และเพชรเพิ่มได้ทุกวัน พร้อมโบนัสกิลด์ถาวร
- **PvP 1v1 & Global Cloud Leaderboard**: จัดอันดับผู้เล่นออนไลน์ผ่าน Supabase

## รันโปรเจกต์ในเครื่อง
```bash
npm install
npm run dev
```

## Build สำหรับ Production
```bash
npx tsc --noEmit
npm run build
```
