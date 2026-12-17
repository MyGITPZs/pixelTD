export function GuideTab() {
  return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', overflowY: 'auto', fontSize: '12px', lineHeight: 1.55 }}>
            <div style={{ background: 'var(--panel-light)', border: '2px solid #0a0810', padding: '10px 12px' }}>
              <strong style={{ color: '#ffce60' }}>1. ระบบต่อสู้ Idle & การเปลี่ยนแมพ</strong>
              <div style={{ color: '#d0cae8', marginTop: '4px' }}>
                • ทีมฮีโร่สูงสุด <strong>4 ตัว</strong> จะวิ่งลุยและโจมตีอัตโนมัติ พร้อมฟาร์มทองและเพชรแม้ปิดเกม (AFK)<br />
                • ทุกๆ <strong>10 Stage</strong> แมพจะเปลี่ยนธีมและศัตรูใหม่โดยอัตโนมัติ (Pixel Valley → Magma Core → Frostbite Pass → Shadow Citadel → Celestial Ruins)<br />
                • ความเร็วมี <strong>1x / 2x / 3x</strong> โดยความเร็ว <strong>3x</strong> ปลดล็อกถาวรได้ใน <strong>SHOP (10,000 💎)</strong>
              </div>
            </div>

            <div style={{ background: 'var(--panel-light)', border: '2px solid #0a0810', padding: '10px 12px' }}>
              <strong style={{ color: '#ff7043' }}>2. บอส 30 วินาที, Boss Rush & ระบบธาตุ</strong>
              <div style={{ color: '#d0cae8', marginTop: '4px' }}>
                • บอสประจำ Stage มีเวลาสู้ <strong>30 วินาที</strong> หากไม่ทันระบบจะสลับไปฟาร์มมอนปกติในด่านนั้นให้อัตโนมัติ กดปุ่ม <strong>ท้าทายบอสอีกครั้ง</strong> ได้เมื่ออัปเกรดพร้อม<br />
                • <strong>Boss Rush:</strong> สู้บอสต่อเนื่องเพื่อฟาร์มเพชร (+15💎/ตัว) และทอง x3<br />
                • <strong>ธาตุแพ้ทาง (1.25x / 0.85x):</strong> <span style={{ color: '#ff5d47' }}>Fire</span> &gt; <span style={{ color: '#58d68d' }}>Wind</span> &gt; <span style={{ color: '#ffd147' }}>Thunder</span> &gt; <span style={{ color: '#4aa3ff' }}>Water</span> &gt; <span style={{ color: '#ff5d47' }}>Fire</span> • <span style={{ color: '#fff3a1' }}>Light</span> ↔ <span style={{ color: '#b470ff' }}>Dark</span>
              </div>
            </div>

            <div style={{ background: 'var(--panel-light)', border: '2px solid #0a0810', padding: '10px 12px' }}>
              <strong style={{ color: '#7df9ff' }}>3. อัปเกรดทีม, Passive/Skill, Traits & Evolve</strong>
              <div style={{ color: '#d0cae8', marginTop: '4px' }}>
                • อัปเกรดทอง: <strong>ATK / HP / SPD</strong> และ <strong>CRIT</strong> (+0.1% ต่อเลเวล ตันที่ <strong>100%</strong>) เช็กค่าพลังรวมได้ในแท็บ <strong>ทีม</strong><br />
                • ตัวละครแต่ละตัวมีสกิลและ Passive เฉพาะ (เช่น เผาไหม้, ช็อต, เลือดไหล, เพิ่มทอง, บัฟทีม)<br />
                • รวมตัวซ้ำถึง <strong>★5</strong> แล้วกด <strong>EVO</strong> เพื่อปลดล็อกร่าง 2 และสุ่ม <strong>Traits</strong> เพิ่มพลังให้เหมาะกับสาย Idle (Crit DMG, ATK SPD, Gold Drop)
              </div>
            </div>

            <div style={{ background: 'var(--panel-light)', border: '2px solid #0a0810', padding: '10px 12px' }}>
              <strong style={{ color: '#58d68d' }}>4. Battle Pass 100 เลเวล & Exclusive Units</strong>
              <div style={{ color: '#d0cae8', marginTop: '4px' }}>
                • เก็บ BP XP จากการผ่านด่านและเควสต์เพื่อไต่ถึง <strong>Lv.100</strong><br />
                • <strong>Lv.50 (Astral Valkyrie)</strong> และ <strong>Lv.100 (Chronos Overlord)</strong>: สายฟรีรับร่างปกติ • สาย <strong>Premium (250,000 💎)</strong> รับตัวเดียวกันในร่าง <strong>✦ Shiny (+15%)</strong> พร้อมรางวัลเพชรและ Token เพิ่มทุกขั้น!
              </div>
            </div>
          </div>
  );
}
