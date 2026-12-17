import type { PvpRivalUnit } from '../../engine/IdleEngine';
import { BannerType, InstantRerollResult, SummonCount } from '../../store/playerStore';
import {
  ActiveBoosts,
  ElementType,
  OwnedUnit,
  PlayerProfile,
  Rarity,
  RelicRarity,
  RelicSlot,
} from '../../types/game';

export const RARITY_ORDER: Record<Rarity, number> = {
  Secret: 0,
  Mythic: 1,
  Epic: 2,
  Rare: 3,
};

export type LobbyTab =
  | 'gacha'
  | 'inventory'
  | 'relics'
  | 'traits'
  | 'battlepass'
  | 'shop'
  | 'events'
  | 'pvp'
  | 'missions'
  | 'achievements'
  | 'index'
  | 'guide';

export interface LobbyModalProps {
  profile: PlayerProfile;
  canEditLoadout: boolean;
  initialTab?: LobbyTab;
  cloudUserId?: string | null;
  username?: string;
  onClose: () => void;
  onSummon: (
    count: SummonCount,
    banner: BannerType,
    autoSellRarities: Rarity[]
  ) => { results: OwnedUnit[]; autoSoldCount: number; autoSoldGems: number } | null;
  onRerollTrait: (uid: string) => OwnedUnit | null;
  onInstantRerollTrait: (
    uid: string,
    maxRolls: number,
    stopCheck?: (unit: OwnedUnit) => boolean
  ) => InstantRerollResult | null;
  onFuseDupe: (uid: string) => void;
  onEvolveUnit: (uid: string) => void;
  onToggleEquip: (uid: string) => void;
  onToggleLock: (uid: string) => void;
  onTransferShiny: (uid: string) => void;
  onSellUnits: (uids: string[]) => { gemsEarned: number; soldCount: number } | null;
  onEquipRelic: (uid: string) => void;
  onUnequipRelic: (slot: RelicSlot) => void;
  onToggleLockRelic: (uid: string) => void;
  onUpgradeRelic: (uid: string) => { newLevel: number } | null;
  onAutoEquipRelics: () => void;
  onSalvageRelic: (uid: string) => { gemsEarned: number; tokensEarned: number } | null;
  onSalvageRelicsBulk: (maxRarity: RelicRarity) => { count: number; gemsEarned: number; tokensEarned: number } | null;
  onClaimMission: (missionId: string) => void;
  onClaimAchievement: (achievementId: string) => void;
  onClaimIndexReward: (rewardId: string) => void;
  onSavePreset: (name: string) => void;
  onLoadPreset: (idx: number) => void;
  onDeletePreset: (idx: number) => void;
  onBuyBoost: (boostId: keyof ActiveBoosts) => void;
  onUnlockSpeed3x: () => void;
  onBuyPremiumBp: () => void;
  onBuyShopTokens: (amount: number, costGems: number) => void;
  onBuyBpXp: (xpAmount: number, costGems: number) => void;
  onStartDailyBoss: () => void;
  onStartEndlessFloor: (floor: number) => void;
  onStartPvpBattle: (
    rivalName: string,
    rivalPower: number,
    enemyElement: ElementType,
    rivalTeam?: PvpRivalUnit[]
  ) => void;
  onCreateOrRenameGuild: (name: string, guildId?: string) => void;
  onGuildCheckIn: () => void;
  onBuyGuildShopItem: (itemId: 'guild_relic_box' | 'guild_tokens_5' | 'guild_tokens_15', guildLevel: number) => { label: string } | null;
  onClaimDailyLogin: () => { day: number; gems: number; tokens: number; relicName?: string } | null;
  onClaimBpTier: (tier: number, isPremium?: boolean) => void;
  onClaimAllBp: () => void;
  onRedeemCode: (code: string) => { message: string; ok: boolean };
}
