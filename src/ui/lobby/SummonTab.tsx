import { useState } from 'react';
import { sfx } from '../../audio/sfx';
import { ELEMENT_COLORS } from '../../config/elements';
import { getUnitSpriteUrl } from '../../config/sprites';
import { RARITY_COLORS, UNIT_MAP } from '../../config/units';
import { BannerType, getSummonCost, PITY_THRESHOLD, SummonCount } from '../../store/playerStore';
import { OwnedUnit, PlayerProfile, Rarity } from '../../types/game';

interface SummonTabProps {
  profile: PlayerProfile;
  onSummon: (
    count: SummonCount,
    banner: BannerType,
    autoSellRarities: Rarity[]
  ) => { results: OwnedUnit[]; autoSoldCount: number; autoSoldGems: number } | null;
}

export function SummonTab({ profile, onSummon }: SummonTabProps) {
  const [banner, setBanner] = useState<BannerType>('standard');
  const [lastResults, setLastResults] = useState<OwnedUnit[]>([]);
  const [autoSellRare, setAutoSellRare] = useState(false);
  const [autoSellEpic, setAutoSellEpic] = useState(false);
  const [autoSellMsg, setAutoSellMsg] = useState<string | null>(null);

  const handlePull = (count: SummonCount) => {
    const autoSell: Rarity[] = [];
    if (autoSellRare) autoSell.push('Rare');
    if (autoSellEpic) autoSell.push('Epic');
    const res = onSummon(count, banner, autoSell);
    if (res) {
      setLastResults(res.results);
      setAutoSellMsg(
        res.autoSoldCount > 0
          ? `Auto-Sell ขาย ${res.autoSoldCount} ตัวอัตโนมัติ (+${res.autoSoldGems} Gems)`
          : null
      );
      const hasHigh = res.results.some((u) => {
        const r = UNIT_MAP[u.configId]?.rarity;
        return r === 'Mythic' || r === 'Secret';
      });
      sfx.playSummon(hasHigh);
    }
  };

  return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', overflowY: 'auto' }}>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                className="pixel-btn"
                style={{ background: banner === 'standard' ? '#468cff' : '#3a3452', flex: 1 }}
                onClick={() => setBanner('standard')}
              >
                STANDARD BANNER (50💎)
              </button>
              <button
                className="pixel-btn"
                style={{
                  background: banner === 'featured' ? '#ff3b8b' : '#3a3452',
                  flex: 1,
                }}
                onClick={() => setBanner('featured')}
              >
                FEATURED: SATORU SECRET + MYTHIC UP! (60💎)
              </button>
            </div>

            <div
              style={{
                background:
                  banner === 'featured'
                    ? 'linear-gradient(135deg, #421938 0%, #1d243b 100%)'
                    : 'linear-gradient(135deg, #2b1d42 0%, #1d243b 100%)',
                border: `2px solid ${banner === 'featured' ? '#ff3b8b' : '#0a0810'}`,
                padding: '16px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '12px',
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: '18px',
                    fontWeight: 900,
                    color: banner === 'featured' ? '#ff3b8b' : '#ffce60',
                  }}
                >
                  {banner === 'featured'
                    ? 'FEATURED BANNER: LIMITLESS & DRAGON'
                    : 'STANDARD ANIME BANNER'}
                </div>
                <div style={{ fontSize: '12px', color: '#d0cae8', marginTop: '4px' }}>
                  {banner === 'featured'
                    ? 'Rates: Secret 0.8% (Satoru) • Mythic 5.2% (Natsu/Raiden UP!) • Epic 28% • Rare 66%'
                    : 'Rates: Secret 0.3% • Mythic 4% • Epic 26% • Rare 69.7% • Shiny 6%'}
                </div>
                <div style={{ fontSize: '12px', color: '#7df9ff', marginTop: '4px' }}>
                  Pity (Mythic/Secret): {profile.pityCount} / {PITY_THRESHOLD}
                  {profile.boosts.luckyPulls > 0 && (
                    <span style={{ color: '#ffce60', marginLeft: '10px' }}>
                      ★ Lucky x2 ({profile.boosts.luckyPulls})
                    </span>
                  )}
                  {profile.boosts.shinyPulls > 0 && (
                    <span style={{ color: '#58d68d', marginLeft: '10px' }}>
                      ✦ Shiny x2 ({profile.boosts.shinyPulls})
                    </span>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'flex-end' }}>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                  {([1, 10, 50, 100] as SummonCount[]).map((cnt) => {
                    const cost = getSummonCost(cnt, banner);
                    const bg =
                      cnt === 100
                        ? '#ff3b8b'
                        : cnt === 50
                          ? '#c77dff'
                          : cnt === 10
                            ? '#ffce60'
                            : '#468cff';
                    const darkText = cnt === 10 || cnt === 50;
                    return (
                      <button
                        key={cnt}
                        className="pixel-btn"
                        style={{
                          background: bg,
                          color: darkText ? '#0a0810' : '#fff',
                          textShadow: darkText ? 'none' : undefined,
                          fontSize: '12px',
                          padding: '6px 10px',
                        }}
                        disabled={profile.gems < cost}
                        onClick={() => handlePull(cnt)}
                      >
                        x{cnt} ({cost}💎)
                      </button>
                    );
                  })}
                </div>
                <div style={{ display: 'flex', gap: '12px', fontSize: '11px', color: '#d0cae8' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={autoSellRare}
                      onChange={(e) => setAutoSellRare(e.target.checked)}
                    />
                    Auto-Sell Rare (ไม่ขาย Shiny)
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={autoSellEpic}
                      onChange={(e) => setAutoSellEpic(e.target.checked)}
                    />
                    Auto-Sell Epic
                  </label>
                </div>
              </div>
            </div>

            {autoSellMsg && (
              <div
                style={{
                  background: '#1d3326',
                  border: '2px solid #38aa54',
                  padding: '6px 10px',
                  fontSize: '12px',
                  color: '#58d68d',
                  fontWeight: 700,
                }}
              >
                {autoSellMsg}
              </div>
            )}

            {lastResults.length > 0 && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
                  <span style={{ fontSize: '13px', fontWeight: 700, color: '#ffce60' }}>
                    SUMMON RESULTS ({lastResults.length}):
                  </span>
                  {lastResults.length > 10 && (
                    <div style={{ display: 'flex', gap: '8px', fontSize: '11px', fontWeight: 700 }}>
                      {(['Secret', 'Mythic', 'Epic', 'Rare'] as Rarity[]).map((r) => {
                        const c = lastResults.filter((u) => UNIT_MAP[u.configId]?.rarity === r).length;
                        return c > 0 ? (
                          <span key={r} style={{ color: RARITY_COLORS[r] }}>
                            {r}: {c}
                          </span>
                        ) : null;
                      })}
                      {lastResults.some((u) => u.shiny) && (
                        <span style={{ color: '#7df9ff' }}>
                          ✦ Shiny: {lastResults.filter((u) => u.shiny).length}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(225px, 1fr))',
                    gap: '8px',
                  }}
                >
                  {lastResults.map((item) => {
                    const cfg = UNIT_MAP[item.configId];
                    if (!cfg) return null;
                    return (
                      <div
                        key={item.uid}
                        style={{
                          background: 'var(--panel-light)',
                          border: `2px solid ${RARITY_COLORS[cfg.rarity]}`,
                          padding: '8px',
                          fontSize: '12px',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <img
                            src={getUnitSpriteUrl(item.configId, item.shiny, false)}
                            alt={cfg.name}
                            style={{ width: '32px', height: '32px', objectFit: 'contain', imageRendering: 'pixelated' }}
                          />
                          <div style={{ flex: 1 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                              <strong style={{ color: cfg.color }}>{cfg.name}</strong>
                              <span style={{ color: RARITY_COLORS[cfg.rarity], fontWeight: 800 }}>
                                {cfg.rarity}
                              </span>
                            </div>
                            <div style={{ fontSize: '11px', color: 'var(--muted)', marginTop: '3px' }}>
                              {cfg.role} •{' '}
                              <span style={{ color: ELEMENT_COLORS[cfg.element] }}>{cfg.element}</span>
                            </div>
                          </div>
                        </div>
                        {item.shiny && (
                          <div style={{ color: '#7df9ff', fontWeight: 800, marginTop: '3px' }}>
                            ★ SHINY (+15%)
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
  );
}
