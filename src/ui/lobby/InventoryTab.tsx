import { useMemo, useState } from 'react';
import { sfx } from '../../audio/sfx';
import { ELEMENT_COLORS } from '../../config/elements';
import { getUnitSpriteUrl } from '../../config/sprites';
import { TRAIT_MAP } from '../../config/traits';
import { RARITY_COLORS, UNIT_MAP } from '../../config/units';
import { EVOLVE_COST_GEMS, getUnitSellGems, MAX_STARS } from '../../store/playerStore';
import { ElementType, OwnedUnit, PlayerProfile, Rarity } from '../../types/game';

interface InventoryTabProps {
  profile: PlayerProfile;
  sortedInventory: OwnedUnit[];
  canEditLoadout: boolean;
  onFuseDupe: (uid: string) => void;
  onEvolveUnit: (uid: string) => void;
  onToggleEquip: (uid: string) => void;
  onToggleLock: (uid: string) => void;
  onTransferShiny: (uid: string) => void;
  onSellUnits: (uids: string[]) => { gemsEarned: number; soldCount: number } | null;
  onSavePreset: (name: string) => void;
  onLoadPreset: (idx: number) => void;
  onDeletePreset: (idx: number) => void;
  onOpenTraits: (uid: string) => void;
}

export function InventoryTab({
  profile,
  sortedInventory,
  canEditLoadout,
  onFuseDupe,
  onEvolveUnit,
  onToggleEquip,
  onToggleLock,
  onTransferShiny,
  onSellUnits,
  onSavePreset,
  onLoadPreset,
  onDeletePreset,
  onOpenTraits,
}: InventoryTabProps) {
  const [selectedUids, setSelectedUids] = useState<string[]>([]);
  const [sellFeedback, setSellFeedback] = useState<string | null>(null);
  const [presetName, setPresetName] = useState('');
  const [invSearch, setInvSearch] = useState('');
  const [invRarity, setInvRarity] = useState<'ALL' | Rarity>('ALL');
  const [invElement, setInvElement] = useState<'ALL' | ElementType>('ALL');
  const [invShinyOnly, setInvShinyOnly] = useState(false);
  const [invLockedOnly, setInvLockedOnly] = useState(false);

  const selectedSellGems = useMemo(() => {
    const selSet = new Set(selectedUids);
    return profile.inventory
      .filter((u) => selSet.has(u.uid) && !profile.loadoutIds.includes(u.uid) && !u.locked)
      .reduce((sum, u) => sum + getUnitSellGems(u), 0);
  }, [profile.inventory, profile.loadoutIds, selectedUids]);

  const toggleSelectUid = (uid: string) => {
    const targetUnit = profile.inventory.find((u) => u.uid === uid);
    if (profile.loadoutIds.includes(uid) || targetUnit?.locked) return;
    setSellFeedback(null);
    setSelectedUids((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const selectByRarity = (rarity: Rarity) => {
    setSellFeedback(null);
    const matching = profile.inventory
      .filter(
        (u) =>
          !profile.loadoutIds.includes(u.uid) &&
          !u.locked &&
          UNIT_MAP[u.configId]?.rarity === rarity
      )
      .map((u) => u.uid);
    setSelectedUids((prev) => Array.from(new Set([...prev, ...matching])));
  };

  const handleSellSelected = () => {
    const res = onSellUnits(selectedUids);
    if (res) {
      setSelectedUids([]);
      setSellFeedback(`ขาย ${res.soldCount} ตัว ได้รับ +${res.gemsEarned} Gems!`);
    }
  };

  const setTraitTargetUid = (uid: string) => onOpenTraits(uid);
  const setTab = (_t: string) => {};

  return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', overflowY: 'auto' }}>
            <div style={{ fontSize: '12px', color: 'var(--muted)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
              <div>
                ทีมที่เลือก: <strong style={{ color: '#ffce60' }}>{profile.loadoutIds.length} / 4</strong>
                {' • '}ตัวที่ใส่ทีมจะอยู่บนสุด & เรียงตามระดับ (Secret → Mythic → Epic → Rare)
                {!canEditLoadout && (
                  <span style={{ color: '#e8424e', marginLeft: '10px' }}>
                    (กด Reset ด่านก่อนเพื่อเปลี่ยนทีม)
                  </span>
                )}
              </div>
            </div>

            {/* Team Presets Bar */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '6px',
                background: '#161320',
                padding: '8px 10px',
                border: '2px solid #0a0810',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '11px', color: '#ffce60', fontWeight: 700 }}>
                  TEAM PRESETS:
                </span>
                {profile.teamPresets.map((pr, idx) => (
                  <div key={pr.name + idx} style={{ display: 'flex', gap: '2px' }}>
                    <button
                      className="pixel-btn"
                      style={{ padding: '3px 8px', fontSize: '11px', background: '#468cff' }}
                      disabled={!canEditLoadout}
                      onClick={() => onLoadPreset(idx)}
                    >
                      {pr.name} ({pr.loadoutIds.length})
                    </button>
                    <button
                      className="pixel-btn"
                      style={{ padding: '3px 5px', fontSize: '10px', background: '#574e75' }}
                      onClick={() => onDeletePreset(idx)}
                    >
                      X
                    </button>
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  placeholder="ชื่อทีม..."
                  style={{
                    width: '100px',
                    background: 'var(--panel-light)',
                    color: '#fff',
                    border: '2px solid #0a0810',
                    padding: '3px 6px',
                    fontSize: '11px',
                    fontFamily: 'inherit',
                  }}
                />
                <button
                  className="pixel-btn"
                  style={{ padding: '3px 8px', fontSize: '11px', background: '#38aa54' }}
                  onClick={() => {
                    onSavePreset(presetName);
                    setPresetName('');
                  }}
                >
                  SAVE TEAM
                </button>
              </div>
            </div>

            {/* Multi-select & Sell Bar */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '6px',
                background: '#161320',
                padding: '8px 10px',
                border: '2px solid #0a0810',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '11px', color: 'var(--muted)', fontWeight: 700 }}>
                  เลือกขายตามระดับ:
                </span>
                {(['Rare', 'Epic', 'Mythic', 'Secret'] as Rarity[]).map((r) => (
                  <button
                    key={r}
                    className="pixel-btn"
                    style={{
                      padding: '3px 8px',
                      fontSize: '11px',
                      background: '#2d2742',
                      borderColor: RARITY_COLORS[r],
                      color: RARITY_COLORS[r],
                    }}
                    onClick={() => selectByRarity(r)}
                  >
                    + {r}
                  </button>
                ))}
                {selectedUids.length > 0 && (
                  <button
                    className="pixel-btn"
                    style={{ padding: '3px 8px', fontSize: '11px', background: '#574e75' }}
                    onClick={() => setSelectedUids([])}
                  >
                    CLEAR ({selectedUids.length})
                  </button>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {sellFeedback && (
                  <span style={{ fontSize: '11px', color: '#58d68d', fontWeight: 700 }}>
                    {sellFeedback}
                  </span>
                )}
                <button
                  className="pixel-btn"
                  style={{
                    padding: '4px 10px',
                    fontSize: '11px',
                    background: selectedUids.length > 0 ? '#e8424e' : '#3a3452',
                  }}
                  disabled={selectedUids.length === 0}
                  onClick={handleSellSelected}
                >
                  SELL SELECTED ({selectedUids.length}) +{selectedSellGems} GEMS
                </button>
              </div>
            </div>

            {/* Search & Filter Bar */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '6px',
                background: '#161320',
                padding: '7px 10px',
                border: '2px solid #0a0810',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', flex: 1, minWidth: '200px' }}>
                <input
                  value={invSearch}
                  onChange={(e) => setInvSearch(e.target.value)}
                  placeholder="🔍 ค้นหาชื่อตัวละคร..."
                  style={{
                    minWidth: '140px',
                    flex: '1 1 140px',
                    maxWidth: '210px',
                    background: 'var(--panel-light)',
                    color: '#fff',
                    border: '2px solid #0a0810',
                    padding: '3px 7px',
                    fontSize: '11px',
                    fontFamily: 'inherit',
                  }}
                />
                {(['ALL', 'Secret', 'Mythic', 'Epic', 'Rare'] as const).map((r) => (
                  <button
                    key={r}
                    className="pixel-btn"
                    onClick={() => setInvRarity(r)}
                    style={{
                      padding: '2px 7px',
                      fontSize: '10px',
                      background: invRarity === r ? (r === 'ALL' ? '#468cff' : '#2d2742') : '#1c172b',
                      borderColor: r === 'ALL' ? '#0a0810' : RARITY_COLORS[r],
                      color: r === 'ALL' ? '#fff' : RARITY_COLORS[r],
                    }}
                  >
                    {r}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <select
                  value={invElement}
                  onChange={(e) => setInvElement(e.target.value as 'ALL' | ElementType)}
                  style={{
                    background: 'var(--panel-light)',
                    color: '#fff',
                    border: '2px solid #0a0810',
                    padding: '3px 6px',
                    fontSize: '11px',
                    fontFamily: 'inherit',
                  }}
                >
                  <option value="ALL">ทุกธาตุ</option>
                  {(['Fire', 'Water', 'Wind', 'Thunder', 'Light', 'Dark'] as ElementType[]).map((el) => (
                    <option key={el} value={el}>{el}</option>
                  ))}
                </select>
                <button
                  className="pixel-btn"
                  onClick={() => setInvShinyOnly((v) => !v)}
                  style={{
                    padding: '2px 7px',
                    fontSize: '10px',
                    background: invShinyOnly ? '#7df9ff' : '#262038',
                    color: invShinyOnly ? '#0a0810' : '#fff',
                    textShadow: invShinyOnly ? 'none' : undefined,
                  }}
                >
                  ✦ Shiny
                </button>
                <button
                  className="pixel-btn"
                  onClick={() => setInvLockedOnly((v) => !v)}
                  style={{
                    padding: '2px 7px',
                    fontSize: '10px',
                    background: invLockedOnly ? '#ffce60' : '#262038',
                    color: invLockedOnly ? '#0a0810' : '#fff',
                    textShadow: invLockedOnly ? 'none' : undefined,
                  }}
                >
                  🔒 Locked
                </button>
                {(invSearch || invRarity !== 'ALL' || invElement !== 'ALL' || invShinyOnly || invLockedOnly) && (
                  <button
                    className="pixel-btn"
                    onClick={() => {
                      setInvSearch('');
                      setInvRarity('ALL');
                      setInvElement('ALL');
                      setInvShinyOnly(false);
                      setInvLockedOnly(false);
                    }}
                    style={{ padding: '2px 7px', fontSize: '10px', background: '#574e75' }}
                  >
                    ล้างตัวกรอง
                  </button>
                )}
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(225px, 1fr))',
                gap: '8px',
              }}
            >
              {sortedInventory
                .filter((unit) => {
                  const cfg = UNIT_MAP[unit.configId];
                  if (!cfg) return false;
                  if (invRarity !== 'ALL' && cfg.rarity !== invRarity) return false;
                  if (invElement !== 'ALL' && cfg.element !== invElement) return false;
                  if (invShinyOnly && !unit.shiny) return false;
                  if (invLockedOnly && !unit.locked) return false;
                  if (invSearch.trim()) {
                    const q = invSearch.trim().toLowerCase();
                    const traitName = TRAIT_MAP[unit.trait]?.name.toLowerCase() ?? '';
                    if (
                      !cfg.name.toLowerCase().includes(q) &&
                      !cfg.element.toLowerCase().includes(q) &&
                      !traitName.includes(q)
                    ) {
                      return false;
                    }
                  }
                  return true;
                })
                .map((unit) => {
                const cfg = UNIT_MAP[unit.configId];
                if (!cfg) return null;
                const trait = TRAIT_MAP[unit.trait];
                const equipped = profile.loadoutIds.includes(unit.uid);
                const isSelectedForSale = !equipped && !unit.locked && selectedUids.includes(unit.uid);
                const sellValue = getUnitSellGems(unit);
                const hasUnequippedDupe =
                  unit.stars < MAX_STARS &&
                  profile.inventory.some(
                    (other) =>
                      other.uid !== unit.uid &&
                      other.configId === unit.configId &&
                      !other.locked &&
                      !profile.loadoutIds.includes(other.uid)
                  );
                const hasShinyDonor =
                  !unit.shiny &&
                  profile.inventory.some(
                    (other) =>
                      other.uid !== unit.uid &&
                      other.configId === unit.configId &&
                      other.shiny &&
                      !other.locked &&
                      !profile.loadoutIds.includes(other.uid)
                  );

                return (
                  <div
                    key={unit.uid}
                    style={{
                      background: isSelectedForSale ? '#382230' : 'var(--panel-light)',
                      border: `2px solid ${
                        equipped ? '#ffce60' : isSelectedForSale ? '#e8424e' : '#0a0810'
                      }`,
                      padding: '10px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                      fontSize: '12px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <img
                          src={getUnitSpriteUrl(unit.configId, unit.shiny, Boolean(unit.evolved))}
                          alt={cfg.name}
                          style={{ width: '32px', height: '32px', objectFit: 'contain', imageRendering: 'pixelated' }}
                        />
                        <strong style={{ color: cfg.color, fontSize: '14px' }}>
                          {unit.shiny ? '✦ ' : ''}
                          {unit.evolved ? '⚡' : ''}
                          {cfg.name}{' '}
                          {unit.evolved && cfg.evolve && (
                            <span style={{ color: '#c77dff', fontSize: '10px' }}>
                              [{cfg.evolve.title}]
                            </span>
                          )}
                          {unit.stars > 0 && (
                            <span style={{ color: '#ffce60', fontSize: '11px' }}>
                              {'★'.repeat(unit.stars)}
                            </span>
                          )}
                        </strong>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                        <span style={{ color: RARITY_COLORS[cfg.rarity], fontWeight: 800 }}>
                          {cfg.rarity}
                        </span>
                        <button
                          className="pixel-btn"
                          onClick={() => {
                            if (!unit.locked) {
                              setSelectedUids((prev) => prev.filter((id) => id !== unit.uid));
                            }
                            onToggleLock(unit.uid);
                          }}
                          style={{
                            padding: '2px 5px',
                            fontSize: '10px',
                            background: unit.locked ? '#ffce60' : '#262038',
                            color: unit.locked ? '#0a0810' : '#fff',
                            textShadow: unit.locked ? 'none' : undefined,
                          }}
                          title={unit.locked ? 'ปลดล็อกตัวละคร' : 'ล็อกตัวละคร (ห้ามขาย/ห้ามย่อย)'}
                        >
                          {unit.locked ? '🔒' : '🔓'}
                        </button>
                        {!equipped && !unit.locked && (
                          <button
                            className="pixel-btn"
                            onClick={() => toggleSelectUid(unit.uid)}
                            style={{
                              padding: '2px 6px',
                              fontSize: '10px',
                              background: isSelectedForSale ? '#e8424e' : '#262038',
                            }}
                            title={`เลือกขาย (+${sellValue} Gems)`}
                          >
                            {isSelectedForSale ? '✓ SELL' : `+${sellValue}💎`}
                          </button>
                        )}
                      </div>
                    </div>

                    <div style={{ fontSize: '11px', color: 'var(--muted)' }}>
                      {cfg.role} ({cfg.attackShape}) • Cost {cfg.cost}G •{' '}
                      <span style={{ color: ELEMENT_COLORS[cfg.element] }}>{cfg.element}</span>
                    </div>

                    <div
                      style={{
                        background: '#161320',
                        padding: '4px 6px',
                        fontSize: '11px',
                        borderLeft: `3px solid ${trait.color}`,
                      }}
                    >
                      <div>
                        <span style={{ color: trait.color, fontWeight: 700 }}>
                          Trait: {trait.name}
                        </span>{' '}
                        — {trait.description}
                      </div>
                      {unit.trait2 && unit.trait2 !== 'none' && (
                        <div style={{ color: TRAIT_MAP[unit.trait2].color, fontWeight: 700, marginTop: '2px' }}>
                          ✦ 2nd Trait: {TRAIT_MAP[unit.trait2].name} ({TRAIT_MAP[unit.trait2].description})
                        </div>
                      )}
                    </div>

                    {cfg.evolve && (unit.evolved || unit.stars >= MAX_STARS) && (
                      <div style={{ fontSize: '10px', color: '#c77dff', fontWeight: 700 }}>
                        ⚡ {unit.evolved ? `Passive: ${cfg.evolve.passiveDesc}` : `Evolve (${cfg.evolve.title}): ${cfg.evolve.passiveDesc}`}
                      </div>
                    )}

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginTop: '4px' }}>
                      <button
                        className="pixel-btn"
                        style={{
                          flex: 1,
                          padding: '4px 6px',
                          fontSize: '11px',
                          background: equipped ? '#38aa54' : '#574e75',
                        }}
                        disabled={!canEditLoadout || (!equipped && profile.loadoutIds.length >= 4)}
                        onClick={() => {
                          setSelectedUids((prev) => prev.filter((id) => id !== unit.uid));
                          onToggleEquip(unit.uid);
                        }}
                      >
                        {equipped ? 'EQUIPPED' : 'EQUIP'}
                      </button>

                      <button
                        className="pixel-btn"
                        style={{
                          flex: 1,
                          padding: '4px 6px',
                          fontSize: '11px',
                          background: '#9b59b6',
                        }}
                        onClick={() => {
                          setTraitTargetUid(unit.uid);
                          setTab('traits');
                        }}
                      >
                        TRAIT
                      </button>

                      <button
                        className="pixel-btn"
                        style={{
                          flex: 1,
                          padding: '4px 6px',
                          fontSize: '11px',
                          background: '#e67e22',
                        }}
                        disabled={!hasUnequippedDupe}
                        onClick={() => onFuseDupe(unit.uid)}
                      >
                        FUSE +★
                      </button>

                      {hasShinyDonor && (
                        <button
                          className="pixel-btn"
                          style={{
                            flex: 1,
                            padding: '4px 6px',
                            fontSize: '11px',
                            background: '#7df9ff',
                            color: '#0a0810',
                            textShadow: 'none',
                          }}
                          onClick={() => {
                            sfx.playUpgrade();
                            onTransferShiny(unit.uid);
                          }}
                          title="ย้ายสถานะ Shiny จากตัวซ้ำที่ไม่ได้ล็อกมาใส่ตัวนี้"
                        >
                          ✦ SHINY
                        </button>
                      )}

                      {unit.stars >= MAX_STARS && (
                        <button
                          className="pixel-btn"
                          style={{
                            flex: 1,
                            padding: '4px 6px',
                            fontSize: '11px',
                            background: unit.evolved ? '#3a3452' : '#c77dff',
                            color: unit.evolved ? '#a69ec4' : '#0a0810',
                            textShadow: unit.evolved ? undefined : 'none',
                          }}
                          disabled={Boolean(unit.evolved) || profile.gems < EVOLVE_COST_GEMS}
                          onClick={() => onEvolveUnit(unit.uid)}
                        >
                          {unit.evolved ? 'EVOLVED' : `EVO (${EVOLVE_COST_GEMS}💎)`}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
  );
}
