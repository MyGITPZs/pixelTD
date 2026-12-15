import { useEffect, useMemo, useRef, useState } from 'react';
import { sfx } from '../audio/sfx';
import { getUnitSpriteUrl } from '../config/sprites';
import { DOUBLE_TRAIT_CHANCE, getTraitRates, TRAIT_CONFIGS, TRAIT_MAP } from '../config/traits';
import { RARITY_COLORS, UNIT_MAP } from '../config/units';
import { InstantRerollResult, MAX_INSTANT_ROLLS } from '../store/playerStore';
import { OwnedUnit, TraitId } from '../types/game';

interface TraitRerollPanelProps {
  units: OwnedUnit[];
  loadoutIds: string[];
  traitTokens: number;
  initialSelectedUid: string | null;
  onRerollTrait: (uid: string) => OwnedUnit | null;
  onInstantRerollTrait: (
    uid: string,
    maxRolls: number,
    stopCheck?: (unit: OwnedUnit) => boolean
  ) => InstantRerollResult | null;
}

export function TraitRerollPanel({
  units,
  loadoutIds,
  traitTokens,
  initialSelectedUid,
  onRerollTrait,
  onInstantRerollTrait,
}: TraitRerollPanelProps) {
  const [selectedUid, setSelectedUid] = useState<string>(
    () => initialSelectedUid ?? units[0]?.uid ?? ''
  );

  const [targetTraits1, setTargetTraits1] = useState<TraitId[]>(['monarch', 'sovereign']);
  const [requireDouble, setRequireDouble] = useState(false);
  const [targetTraits2, setTargetTraits2] = useState<TraitId[]>([]);

  const [isAutoRolling, setIsAutoRolling] = useState(false);
  const [rollCount, setRollCount] = useState(0);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [showRates, setShowRates] = useState(false);

  const [instantRolls, setInstantRolls] = useState(10);
  const [stopInstantOnTarget, setStopInstantOnTarget] = useState(true);
  const [instantHistory, setInstantHistory] = useState<InstantRerollResult | null>(null);
  const [pendingAction, setPendingAction] = useState<'manual' | 'auto' | 'instant' | null>(null);

  const traitRates = useMemo(() => getTraitRates(), []);
  const rollableTraits = useMemo(() => TRAIT_CONFIGS.filter((t) => t.id !== 'none'), []);

  useEffect(() => {
    if (initialSelectedUid && units.some((u) => u.uid === initialSelectedUid)) {
      setSelectedUid(initialSelectedUid);
      setIsAutoRolling(false);
    }
  }, [initialSelectedUid, units]);

  const selectedUnit = useMemo(
    () => units.find((u) => u.uid === selectedUid) ?? units[0] ?? null,
    [units, selectedUid]
  );

  const checkMatchesTarget = (u: OwnedUnit): boolean => {
    const t1Ok = targetTraits1.length === 0 || targetTraits1.includes(u.trait);
    if (!t1Ok) return false;
    if (!requireDouble) return true;
    if (!u.trait2 || u.trait2 === 'none') return false;
    return targetTraits2.length === 0 || targetTraits2.includes(u.trait2);
  };

  const rollCountRef = useRef(0);
  rollCountRef.current = rollCount;

  useEffect(() => {
    if (!isAutoRolling || !selectedUnit) return;

    const timer = window.setInterval(() => {
      const rolled = onRerollTrait(selectedUnit.uid);

      if (!rolled) {
        setIsAutoRolling(false);
        setStatusMsg(`หยุดอัตโนมัติ: Trait Token หมด (สุ่มไป ${rollCountRef.current} ครั้ง)`);
        return;
      }

      const nextCount = rollCountRef.current + 1;
      setRollCount(nextCount);

      if (checkMatchesTarget(rolled)) {
        setIsAutoRolling(false);
        sfx.playSummon(true);
        setStatusMsg(`สำเร็จ! เจอ Trait เป้าหมายใน ${nextCount} ครั้ง`);
      }
    }, 90);

    return () => window.clearInterval(timer);
  });

  const getProtectionReason = (u: OwnedUnit): string | null => {
    const hasTarget = targetTraits1.length > 0 || requireDouble;
    if (hasTarget && checkMatchesTarget(u)) {
      return `ตัวนี้มี Trait ตรงตามเงื่อนไขที่เลือกไว้ด้านล่าง (${TRAIT_MAP[u.trait].name}${u.trait2 ? ` + ${TRAIT_MAP[u.trait2].name}` : ''}) แล้ว!`;
    }
    return null;
  };

  const executeManualRoll = () => {
    if (!selectedUnit || isAutoRolling) return;
    const rolled = onRerollTrait(selectedUnit.uid);
    if (!rolled) {
      setStatusMsg('Trait Token ไม่พอ');
      return;
    }
    setRollCount((c) => c + 1);
    setStatusMsg(null);
    sfx.playUpgrade();
  };

  const executeInstantRoll = () => {
    if (!selectedUnit || isAutoRolling || traitTokens < 1) return;
    const count = Math.max(1, Math.min(instantRolls, traitTokens, MAX_INSTANT_ROLLS));
    const hasTarget = targetTraits1.length > 0 || requireDouble;
    const res = onInstantRerollTrait(
      selectedUnit.uid,
      count,
      stopInstantOnTarget && hasTarget ? checkMatchesTarget : undefined
    );
    if (!res) {
      setStatusMsg('Trait Token ไม่พอ');
      return;
    }
    setInstantHistory(res);
    setRollCount(res.rollsUsed);
    if (res.stoppedEarly) {
      sfx.playSummon(true);
      setStatusMsg(`Instant Reroll สำเร็จ! เจอเป้าหมายใน ${res.rollsUsed} ครั้ง (ใช้ ${res.rollsUsed} Tokens)`);
    } else {
      sfx.playUpgrade();
      setStatusMsg(`Instant Reroll เสร็จสิ้น: ใช้ไป ${res.rollsUsed} Tokens`);
    }
  };

  const executeAutoStart = () => {
    setRollCount(0);
    setStatusMsg('กำลังสุ่มอัตโนมัติ...');
    setIsAutoRolling(true);
  };

  const requestRollAction = (action: 'manual' | 'auto' | 'instant') => {
    if (!selectedUnit || isAutoRolling) return;
    if (getProtectionReason(selectedUnit)) {
      setPendingAction(action);
      return;
    }
    if (action === 'manual') executeManualRoll();
    else if (action === 'instant') executeInstantRoll();
    else executeAutoStart();
  };

  const confirmPendingAction = () => {
    const act = pendingAction;
    setPendingAction(null);
    if (act === 'manual') executeManualRoll();
    else if (act === 'instant') executeInstantRoll();
    else if (act === 'auto') executeAutoStart();
  };

  const toggleTargetTrait1 = (id: TraitId) => {
    if (isAutoRolling) return;
    setTargetTraits1((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]
    );
  };

  const toggleTargetTrait2 = (id: TraitId) => {
    if (isAutoRolling) return;
    setTargetTraits2((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]
    );
  };

  const canAutoStart =
    Boolean(selectedUnit) &&
    traitTokens >= 1 &&
    (targetTraits1.length > 0 || requireDouble);

  if (!selectedUnit) {
    return <div style={{ color: 'var(--muted)', fontSize: '13px' }}>ไม่มียูนิตในคลัง</div>;
  }

  const cfg = UNIT_MAP[selectedUnit.configId];
  const t1 = TRAIT_MAP[selectedUnit.trait];
  const t2 = selectedUnit.trait2 ? TRAIT_MAP[selectedUnit.trait2] : TRAIT_MAP.none;

  return (
    <div style={{ display: 'flex', gap: '12px', minHeight: 0, flex: 1, overflow: 'hidden' }}>
      {/* Left: Unit Selector */}
      <div
        style={{
          width: '250px',
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
          overflowY: 'auto',
          paddingRight: '4px',
          flexShrink: 0,
        }}
      >
        <div style={{ fontSize: '11px', color: 'var(--muted)', fontWeight: 700 }}>
          เลือกยูนิตที่จะสุ่ม ({units.length})
        </div>
        {units.map((u) => {
          const uCfg = UNIT_MAP[u.configId];
          if (!uCfg) return null;
          const isSel = u.uid === selectedUnit.uid;
          const isEq = loadoutIds.includes(u.uid);
          const ut1 = TRAIT_MAP[u.trait];
          const ut2 = u.trait2 && u.trait2 !== 'none' ? TRAIT_MAP[u.trait2] : null;
          return (
            <button
              key={u.uid}
              className="pixel-btn"
              disabled={isAutoRolling}
              onClick={() => {
                setSelectedUid(u.uid);
                setRollCount(0);
                setStatusMsg(null);
                setInstantHistory(null);
                setPendingAction(null);
              }}
              style={{
                textAlign: 'left',
                padding: '7px 9px',
                background: isSel ? '#362d54' : 'var(--panel-light)',
                borderColor: isSel ? '#ffce60' : '#0a0810',
                display: 'flex',
                flexDirection: 'column',
                gap: '3px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                <strong style={{ color: uCfg.color }}>
                  {u.shiny ? '✦ ' : ''}
                  {uCfg.name}
                  {u.stars > 0 ? ` ★${u.stars}` : ''}
                </strong>
                {isEq && (
                  <span style={{ fontSize: '10px', color: '#58d68d' }}>EQ</span>
                )}
              </div>
              <div style={{ fontSize: '10px', color: 'var(--muted)' }}>
                <span style={{ color: ut1.color }}>{ut1.name}</span>
                {ut2 && <span style={{ color: ut2.color }}> + {ut2.name}</span>}
              </div>
            </button>
          );
        })}
      </div>

      {/* Right: Reroll Station & Auto Reroll */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
          overflowY: 'auto',
          paddingRight: '4px',
        }}
      >
        {/* Selected Unit Header */}
        <div
          style={{
            background: '#161320',
            border: `2px solid ${cfg ? RARITY_COLORS[cfg.rarity] : '#0a0810'}`,
            padding: '10px 12px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <img
              src={getUnitSpriteUrl(selectedUnit.configId, selectedUnit.shiny, Boolean(selectedUnit.evolved))}
              alt={cfg?.name ?? selectedUnit.configId}
              style={{ width: '34px', height: '34px', objectFit: 'contain', imageRendering: 'pixelated' }}
            />
            <div>
              <strong style={{ fontSize: '16px', color: cfg?.color ?? '#fff' }}>
                {selectedUnit.shiny ? '✦ ' : ''}
                {selectedUnit.evolved ? '⚡' : ''}
                {cfg?.name ?? selectedUnit.configId}
              </strong>{' '}
              <span style={{ fontSize: '12px', color: 'var(--muted)' }}>
                [{cfg?.rarity}] • โอกาสติด 2 Traits: {Math.round(DOUBLE_TRAIT_CHANCE * 100)}%
              </span>
            </div>
          </div>
          <button
            className="pixel-btn"
            style={{ padding: '4px 8px', fontSize: '11px', background: '#574e75' }}
            onClick={() => setShowRates((v) => !v)}
          >
            {showRates ? 'ซ่อนเรท %' : 'ดูเรท %'}
          </button>
        </div>

        {showRates && (
          <div
            style={{
              background: '#161320',
              border: '2px solid #0a0810',
              padding: '8px',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))',
              gap: '5px',
              fontSize: '11px',
            }}
          >
            {traitRates.map((tr) => (
              <div
                key={tr.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  background: 'var(--panel-light)',
                  padding: '3px 6px',
                  borderLeft: `3px solid ${tr.color}`,
                }}
              >
                <span style={{ color: tr.color, fontWeight: 700 }}>{tr.name}</span>
                <span style={{ color: '#ffce60' }}>{tr.chancePct}%</span>
              </div>
            ))}
          </div>
        )}

        {/* Current Traits */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          {/* Trait 1 (Top) */}
          <div
            style={{
              background: 'var(--panel-light)',
              border: `2px solid ${t1.color}`,
              padding: '10px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
            }}
          >
            <span style={{ fontSize: '11px', color: 'var(--muted)', fontWeight: 700 }}>
              TRAIT 1 (บน)
            </span>
            <div style={{ fontSize: '16px', fontWeight: 900, color: t1.color }}>
              {t1.name}
            </div>
            <div style={{ fontSize: '11px', color: '#d0cae8' }}>{t1.description}</div>
          </div>

          {/* Trait 2 (Bottom) */}
          <div
            style={{
              background: 'var(--panel-light)',
              border: `2px solid ${t2.id !== 'none' ? t2.color : '#0a0810'}`,
              padding: '10px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
            }}
          >
            <span style={{ fontSize: '11px', color: 'var(--muted)', fontWeight: 700 }}>
              TRAIT 2 (ล่าง)
            </span>
            <div style={{ fontSize: '16px', fontWeight: 900, color: t2.color }}>
              {t2.id === 'none' ? '— (ว่าง)' : t2.name}
            </div>
            <div style={{ fontSize: '11px', color: '#d0cae8' }}>
              {t2.id === 'none' ? 'มีโอกาสติดอัตโนมัติ 8% เมื่อสุ่ม Trait' : t2.description}
            </div>
          </div>
        </div>

        {/* Manual Roll + Auto Roll Buttons */}
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            className="pixel-btn"
            style={{ background: '#9b59b6', padding: '9px 16px', fontSize: '13px', minWidth: '155px' }}
            disabled={traitTokens < 1 || isAutoRolling}
            onClick={() => requestRollAction('manual')}
          >
            REROLL x1 (1 TOKEN)
          </button>

          <button
            className="pixel-btn"
            style={{
              background: isAutoRolling ? '#e8424e' : '#38aa54',
              padding: '9px 16px',
              fontSize: '13px',
              minWidth: '145px',
            }}
            disabled={!isAutoRolling && !canAutoStart}
            onClick={() => {
              if (isAutoRolling) {
                setIsAutoRolling(false);
                setStatusMsg(`หยุดสุ่มอัตโนมัติ (สุ่มไป ${rollCount} ครั้ง)`);
              } else {
                requestRollAction('auto');
              }
            }}
          >
            {isAutoRolling ? `STOP AUTO (${rollCount})` : 'AUTO REROLL'}
          </button>

          {rollCount > 0 && (
            <span style={{ fontSize: '12px', color: '#7df9ff', fontWeight: 700 }}>
              สุ่มไปแล้ว: {rollCount} ครั้ง
            </span>
          )}
        </div>

        {/* Confirmation Banner when unit already has desired/Mythic trait */}
        {pendingAction && (
          <div
            style={{
              background: '#381822',
              border: '2px solid #e8424e',
              padding: '10px 12px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '10px',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ fontSize: '12px', color: '#ffce60', fontWeight: 700 }}>
              ⚠ {getProtectionReason(selectedUnit)} ต้องการสุ่มทับจริงหรือไม่?
            </div>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                className="pixel-btn"
                style={{ background: '#e8424e', padding: '5px 12px', fontSize: '11px' }}
                onClick={confirmPendingAction}
              >
                ยืนยันสุ่มต่อ
              </button>
              <button
                className="pixel-btn"
                style={{ background: '#574e75', padding: '5px 12px', fontSize: '11px' }}
                onClick={() => setPendingAction(null)}
              >
                ยกเลิก
              </button>
            </div>
          </div>
        )}

        {/* Instant Reroll Bar */}
        <div
          style={{
            background: '#161320',
            border: '2px solid #0a0810',
            padding: '8px 10px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <strong style={{ fontSize: '12px', color: '#7df9ff' }}>INSTANT REROLL:</strong>
            {[5, 10, 25, 50, 100].map((n) => (
              <button
                key={n}
                className="pixel-btn"
                disabled={isAutoRolling}
                onClick={() => setInstantRolls(n)}
                style={{
                  padding: '3px 7px',
                  fontSize: '11px',
                  background: instantRolls === n ? '#468cff' : 'var(--panel-light)',
                }}
              >
                {n}
              </button>
            ))}
            <button
              className="pixel-btn"
              disabled={isAutoRolling || traitTokens < 1}
              onClick={() => setInstantRolls(Math.max(1, Math.min(traitTokens, MAX_INSTANT_ROLLS)))}
              style={{
                padding: '3px 7px',
                fontSize: '11px',
                background:
                  instantRolls === Math.min(traitTokens, MAX_INSTANT_ROLLS) && traitTokens > 0
                    ? '#468cff'
                    : 'var(--panel-light)',
              }}
            >
              MAX ({Math.min(traitTokens, MAX_INSTANT_ROLLS)})
            </button>
            <input
              type="number"
              min={1}
              max={MAX_INSTANT_ROLLS}
              value={instantRolls}
              disabled={isAutoRolling}
              onChange={(e) =>
                setInstantRolls(Math.max(1, Math.min(MAX_INSTANT_ROLLS, Number(e.target.value) || 1)))
              }
              style={{
                width: '64px',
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
              disabled={traitTokens < 1 || isAutoRolling || instantRolls < 1}
              onClick={() => requestRollAction('instant')}
              style={{
                background: '#ffce60',
                color: '#0a0810',
                textShadow: 'none',
                padding: '5px 12px',
                fontSize: '12px',
                marginLeft: 'auto',
              }}
            >
              INSTANT ({Math.min(instantRolls, traitTokens, MAX_INSTANT_ROLLS)} TOKEN)
            </button>
          </div>
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '11px',
              color: 'var(--muted)',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={stopInstantOnTarget}
              disabled={isAutoRolling}
              onChange={(e) => setStopInstantOnTarget(e.target.checked)}
            />
            <span>หยุดทันทีเมื่อเจอเป้าหมาย Auto Reroll ด้านล่าง (ประหยัด Token)</span>
          </label>
        </div>

        {/* Instant Reroll History Summary */}
        {instantHistory && (
          <div
            style={{
              background: 'var(--panel-light)',
              border: '2px solid #7df9ff',
              padding: '10px 12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              fontSize: '12px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
              <strong style={{ color: '#7df9ff' }}>
                ประวัติการสุ่ม INSTANT REROLL
                {instantHistory.stoppedEarly && (
                  <span style={{ color: '#58d68d', marginLeft: '8px' }}>(เจอเป้าหมาย!)</span>
                )}
              </strong>
              <span style={{ color: '#ffce60', fontWeight: 700 }}>
                ใช้ไป: {instantHistory.rollsUsed} Tokens • ติด Trait ล่าง: {instantHistory.doubleCount} ครั้ง
              </span>
            </div>

            <div>
              <div style={{ fontSize: '11px', color: 'var(--muted)', marginBottom: '4px' }}>
                Trait 1 (บน) ที่ได้:
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {(Object.entries(instantHistory.trait1Counts) as [TraitId, number][])
                  .sort((a, b) => b[1] - a[1])
                  .map(([id, cnt]) => {
                    const tr = TRAIT_MAP[id];
                    return (
                      <span
                        key={id}
                        style={{
                          background: '#161320',
                          border: `1px solid ${tr.color}`,
                          padding: '2px 7px',
                          fontSize: '11px',
                          color: tr.color,
                          fontWeight: 700,
                        }}
                      >
                        {tr.name} x{cnt}
                      </span>
                    );
                  })}
              </div>
            </div>

            {instantHistory.doubleCount > 0 && (
              <div>
                <div style={{ fontSize: '11px', color: 'var(--muted)', marginBottom: '4px' }}>
                  Trait 2 (ล่าง) ที่ติดมา:
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {(Object.entries(instantHistory.trait2Counts) as [TraitId, number][])
                    .sort((a, b) => b[1] - a[1])
                    .map(([id, cnt]) => {
                      const tr = TRAIT_MAP[id];
                      return (
                        <span
                          key={id}
                          style={{
                            background: '#161320',
                            border: `1px solid ${tr.color}`,
                            padding: '2px 7px',
                            fontSize: '11px',
                            color: tr.color,
                            fontWeight: 700,
                          }}
                        >
                          {tr.name} x{cnt}
                        </span>
                      );
                    })}
                </div>
              </div>
            )}
          </div>
        )}

        {statusMsg && (
          <div
            style={{
              background: '#161320',
              border: '2px solid #ffce60',
              padding: '6px 10px',
              fontSize: '12px',
              color: '#ffce60',
              fontWeight: 700,
            }}
          >
            {statusMsg}
          </div>
        )}

        {/* Auto Reroll Stop Conditions */}
        <div
          style={{
            background: '#161320',
            border: '2px solid #0a0810',
            padding: '10px 12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: '12px', color: '#ffce60' }}>
              เงื่อนไข AUTO REROLL: เลือก TRAIT บน (Trait 1) ที่ต้องการ
            </strong>
            {targetTraits1.length > 0 && (
              <button
                className="pixel-btn"
                disabled={isAutoRolling}
                style={{ padding: '2px 7px', fontSize: '10px', background: '#574e75' }}
                onClick={() => setTargetTraits1([])}
              >
                CLEAR
              </button>
            )}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
            {rollableTraits.map((tr) => {
              const active = targetTraits1.includes(tr.id);
              return (
                <button
                  key={tr.id}
                  className="pixel-btn"
                  disabled={isAutoRolling}
                  onClick={() => toggleTargetTrait1(tr.id)}
                  style={{
                    padding: '3px 8px',
                    fontSize: '11px',
                    background: active ? '#362d54' : 'var(--panel-light)',
                    borderColor: active ? tr.color : '#0a0810',
                    color: active ? tr.color : 'var(--muted)',
                  }}
                >
                  {active ? '✓ ' : ''}
                  {tr.name}
                </button>
              );
            })}
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
              marginTop: '4px',
              paddingTop: '8px',
              borderTop: '1px solid #2d2742',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '12px',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={requireDouble}
                  disabled={isAutoRolling}
                  onChange={(e) => setRequireDouble(e.target.checked)}
                />
                <span>
                  ต้องติด Trait ล่าง (Double Trait) ด้วย{' '}
                  <span style={{ color: 'var(--muted)', fontSize: '11px' }}>
                    ({targetTraits2.length === 0 ? 'อะไรก็ได้ Any' : `เลือกไว้ ${targetTraits2.length}`})
                  </span>
                </span>
              </label>
              {requireDouble && targetTraits2.length > 0 && (
                <button
                  className="pixel-btn"
                  disabled={isAutoRolling}
                  style={{ padding: '2px 7px', fontSize: '10px', background: '#574e75' }}
                  onClick={() => setTargetTraits2([])}
                >
                  CLEAR (ANY)
                </button>
              )}
            </div>

            {requireDouble && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                {rollableTraits.map((tr) => {
                  const active = targetTraits2.includes(tr.id);
                  return (
                    <button
                      key={tr.id}
                      className="pixel-btn"
                      disabled={isAutoRolling}
                      onClick={() => toggleTargetTrait2(tr.id)}
                      style={{
                        padding: '3px 8px',
                        fontSize: '11px',
                        background: active ? '#362d54' : 'var(--panel-light)',
                        borderColor: active ? tr.color : '#0a0810',
                        color: active ? tr.color : 'var(--muted)',
                      }}
                    >
                      {active ? '✓ ' : ''}
                      {tr.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
