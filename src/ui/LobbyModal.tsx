import { useEffect, useMemo, useState } from 'react';
import { getPlayerLevel } from '../config/battlepass';
import { UNIT_CONFIGS, UNIT_MAP } from '../config/units';
import { getClaimableCounts } from '../store/playerStore';
import { BattlePassTab } from './lobby/BattlePassTab';
import { EventsTab } from './lobby/EventsTab';
import { GuideTab } from './lobby/GuideTab';
import { IndexTab } from './lobby/IndexTab';
import { InventoryTab } from './lobby/InventoryTab';
import { MissionsTab } from './lobby/MissionsTab';
import { PvpTab } from './lobby/PvpTab';
import { RelicsTab } from './lobby/RelicsTab';
import { ShopTab } from './lobby/ShopTab';
import { SummonTab } from './lobby/SummonTab';
import { LobbyModalProps, LobbyTab, RARITY_ORDER } from './lobby/types';
import { TraitRerollPanel } from './TraitRerollPanel';

export type { LobbyTab };

export function LobbyModal({
  profile,
  canEditLoadout,
  initialTab = 'gacha',
  cloudUserId,
  username,
  onClose,
  onSummon,
  onRerollTrait,
  onInstantRerollTrait,
  onFuseDupe,
  onEvolveUnit,
  onToggleEquip,
  onToggleLock,
  onTransferShiny,
  onSellUnits,
  onEquipRelic,
  onUnequipRelic,
  onToggleLockRelic,
  onUpgradeRelic,
  onAutoEquipRelics,
  onSalvageRelic,
  onSalvageRelicsBulk,
  onClaimMission,
  onClaimAchievement,
  onClaimIndexReward,
  onSavePreset,
  onLoadPreset,
  onDeletePreset,
  onBuyBoost,
  onUnlockSpeed3x,
  onBuyPremiumBp,
  onBuyShopTokens,
  onBuyBpXp,
  onStartDailyBoss,
  onStartEndlessFloor,
  onStartPvpBattle,
  onCreateOrRenameGuild,
  onGuildCheckIn,
  onBuyGuildShopItem,
  onClaimDailyLogin,
  onClaimBpTier,
  onClaimAllBp,
  onRedeemCode,
}: LobbyModalProps) {
  const normalizeTab = (t: LobbyTab): LobbyTab => (t === 'achievements' ? 'missions' : t);
  const [tab, setTab] = useState<LobbyTab>(() => normalizeTab(initialTab));
  const [traitTargetUid, setTraitTargetUid] = useState<string | null>(null);

  useEffect(() => {
    setTab(normalizeTab(initialTab));
  }, [initialTab]);

  const claimCounts = useMemo(() => getClaimableCounts(profile), [profile]);

  const sortedInventory = useMemo(() => {
    const equippedSet = new Set(profile.loadoutIds);
    return [...profile.inventory].sort((a, b) => {
      const aEq = equippedSet.has(a.uid) ? 0 : 1;
      const bEq = equippedSet.has(b.uid) ? 0 : 1;
      if (aEq !== bEq) return aEq - bEq;

      const aCfg = UNIT_MAP[a.configId];
      const bCfg = UNIT_MAP[b.configId];
      const aRank = aCfg ? RARITY_ORDER[aCfg.rarity] : 99;
      const bRank = bCfg ? RARITY_ORDER[bCfg.rarity] : 99;
      if (aRank !== bRank) return aRank - bRank;

      if (a.shiny !== b.shiny) return a.shiny ? -1 : 1;
      if (a.stars !== b.stars) return b.stars - a.stars;
      return (aCfg?.name ?? '').localeCompare(bCfg?.name ?? '');
    });
  }, [profile.inventory, profile.loadoutIds]);

  const badge = (count: number) =>
    count > 0 ? (
      <span
        style={{
          marginLeft: '5px',
          background: '#e8424e',
          color: '#fff',
          padding: '0 4px',
          fontSize: '10px',
          border: '1px solid #0a0810',
        }}
      >
        {count}
      </span>
    ) : null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(10, 8, 16, 0.85)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 50,
        padding: '16px',
      }}
    >
      <div
        className="pixel-box"
        style={{
          width: 'min(1080px, 100%)',
          height: 'min(660px, 92vh)',
          display: 'flex',
          flexDirection: 'column',
          padding: '12px',
          gap: '10px',
          overflow: 'hidden',
        }}
      >
        {/* Header Navigation */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', gap: '5px', overflowX: 'auto', flex: 1, minWidth: 0, whiteSpace: 'nowrap' }}>
            <button className="pixel-btn" style={{ background: tab === 'gacha' ? '#9b59b6' : '#3a3452' }} onClick={() => setTab('gacha')}>
              SUMMON
            </button>
            <button className="pixel-btn" style={{ background: tab === 'inventory' ? '#468cff' : '#3a3452' }} onClick={() => setTab('inventory')}>
              TEAM ({profile.inventory.length})
            </button>
            <button
              className="pixel-btn"
              style={{
                background: tab === 'relics' ? '#ffce60' : '#3a3452',
                color: tab === 'relics' ? '#0a0810' : '#fff',
                textShadow: tab === 'relics' ? 'none' : undefined,
              }}
              onClick={() => setTab('relics')}
            >
              🛡️ RELICS ({(profile.relics ?? []).length})
            </button>
            <button
              className="pixel-btn"
              style={{
                background: tab === 'traits' ? '#c77dff' : '#3a3452',
                color: tab === 'traits' ? '#0a0810' : '#fff',
                textShadow: tab === 'traits' ? 'none' : undefined,
              }}
              onClick={() => setTab('traits')}
            >
              TRAITS
            </button>
            <button
              className="pixel-btn"
              style={{
                background: tab === 'battlepass' ? '#58d68d' : '#3a3452',
                color: tab === 'battlepass' ? '#0a0810' : '#fff',
                textShadow: tab === 'battlepass' ? 'none' : undefined,
              }}
              onClick={() => setTab('battlepass')}
            >
              PASS (LV.{getPlayerLevel(profile.xp).level})
              {badge(claimCounts.bpCount)}
            </button>
            <button
              className="pixel-btn"
              style={{
                background: tab === 'shop' ? '#ffce60' : '#3a3452',
                color: tab === 'shop' ? '#0a0810' : '#fff',
                textShadow: tab === 'shop' ? 'none' : undefined,
              }}
              onClick={() => setTab('shop')}
            >
              🛒 SHOP
            </button>
            <button className="pixel-btn" style={{ background: tab === 'events' ? '#ff7043' : '#3a3452' }} onClick={() => setTab('events')}>
              🏰 RAID / GUILD
            </button>
            <button className="pixel-btn" style={{ background: tab === 'pvp' ? '#e8424e' : '#3a3452' }} onClick={() => setTab('pvp')}>
              PVP ({profile.pvpRating})
            </button>
            <button className="pixel-btn" style={{ background: tab === 'missions' ? '#38aa54' : '#3a3452' }} onClick={() => setTab('missions')}>
              MISSIONS {badge(claimCounts.missionsTabCount)}
            </button>
            <button className="pixel-btn" style={{ background: tab === 'index' ? '#e67e22' : '#3a3452' }} onClick={() => setTab('index')}>
              INDEX ({profile.unlockedUnitIds.length}/{UNIT_CONFIGS.length}) {badge(claimCounts.indexCount)}
            </button>
            <button
              className="pixel-btn"
              style={{
                background: tab === 'guide' ? '#7df9ff' : '#3a3452',
                color: tab === 'guide' ? '#0a0810' : '#fff',
                textShadow: tab === 'guide' ? 'none' : undefined,
              }}
              onClick={() => setTab('guide')}
            >
              ? GUIDE
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '12px', flexShrink: 0 }}>
            <span style={{ color: '#7df9ff', fontWeight: 700 }}>💎 {profile.gems.toLocaleString()}</span>
            <span style={{ color: '#c77dff', fontWeight: 700 }}>T: {profile.traitTokens.toLocaleString()}</span>
            <button className="pixel-btn" style={{ background: '#e8424e' }} onClick={onClose}>
              CLOSE
            </button>
          </div>
        </div>

        {/* Tab Body */}
        {tab === 'gacha' && <SummonTab profile={profile} onSummon={onSummon} />}
        {tab === 'inventory' && (
          <InventoryTab
            profile={profile}
            sortedInventory={sortedInventory}
            canEditLoadout={canEditLoadout}
            onFuseDupe={onFuseDupe}
            onEvolveUnit={onEvolveUnit}
            onToggleEquip={onToggleEquip}
            onToggleLock={onToggleLock}
            onTransferShiny={onTransferShiny}
            onSellUnits={onSellUnits}
            onSavePreset={onSavePreset}
            onLoadPreset={onLoadPreset}
            onDeletePreset={onDeletePreset}
            onOpenTraits={(uid) => {
              setTraitTargetUid(uid);
              setTab('traits');
            }}
          />
        )}
        {tab === 'relics' && (
          <RelicsTab
            profile={profile}
            onEquipRelic={onEquipRelic}
            onUnequipRelic={onUnequipRelic}
            onToggleLockRelic={onToggleLockRelic}
            onUpgradeRelic={onUpgradeRelic}
            onAutoEquipRelics={onAutoEquipRelics}
            onSalvageRelic={onSalvageRelic}
            onSalvageRelicsBulk={onSalvageRelicsBulk}
          />
        )}
        {tab === 'traits' && (
          <TraitRerollPanel
            units={sortedInventory}
            loadoutIds={profile.loadoutIds}
            traitTokens={profile.traitTokens}
            initialSelectedUid={traitTargetUid}
            onRerollTrait={onRerollTrait}
            onInstantRerollTrait={onInstantRerollTrait}
          />
        )}
        {tab === 'battlepass' && (
          <BattlePassTab
            profile={profile}
            onBuyPremiumBp={onBuyPremiumBp}
            onClaimBpTier={onClaimBpTier}
            onClaimAllBp={onClaimAllBp}
          />
        )}
        {tab === 'shop' && (
          <ShopTab
            profile={profile}
            onBuyBoost={onBuyBoost}
            onUnlockSpeed3x={onUnlockSpeed3x}
            onBuyPremiumBp={onBuyPremiumBp}
            onBuyShopTokens={onBuyShopTokens}
            onBuyBpXp={onBuyBpXp}
          />
        )}
        {tab === 'events' && (
          <EventsTab
            profile={profile}
            cloudUserId={cloudUserId}
            username={username}
            onStartDailyBoss={onStartDailyBoss}
            onStartEndlessFloor={onStartEndlessFloor}
            onCreateOrRenameGuild={onCreateOrRenameGuild}
            onGuildCheckIn={onGuildCheckIn}
            onBuyGuildShopItem={onBuyGuildShopItem}
          />
        )}
        {tab === 'pvp' && <PvpTab profile={profile} onStartPvpBattle={onStartPvpBattle} />}
        {tab === 'missions' && (
          <MissionsTab
            profile={profile}
            onClaimDailyLogin={onClaimDailyLogin}
            onClaimMission={onClaimMission}
            onClaimAchievement={onClaimAchievement}
            onRedeemCode={onRedeemCode}
          />
        )}
        {tab === 'index' && <IndexTab profile={profile} onClaimIndexReward={onClaimIndexReward} />}
        {tab === 'guide' && <GuideTab />}
      </div>
    </div>
  );
}
