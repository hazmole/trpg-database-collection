import { InputSignal, Type } from '@angular/core';
import { AmadeusItemsPage } from './amadeus/pages/_index';
import { KamigakariCommonTalentsPage, KamigakariAncestriesPage, KamigakariFacetsPage, KamigakariFacadesPage, KamigakariItemAccessoriesPage, KamigakariItemConsumablesPage, KamigakariItemHunterSetPage, KamigakariItemProtectorsPage, KamigakariItemSacramentsPage, KamigakariItemWeaponUpgradesPage, KamigakariItemWeaponsPage, KamigakariTalentsPage, KamigakariItemLegacyFeatsPage } from './kamigakari/pages/_index';
import { ShinobigamiFaqPage } from './shinobigami/pages/_index';

/** 客製化頁面元件需滿足的結構介面（必具 name 輸入＝collection slug） */
export interface CustomPage {
  name: InputSignal<string>;
}

/**
 * 客製化頁面元件註冊表：config.json 導覽節點的 component 欄位值 → 元件。
 * 元件分散在各 collection 的 pages/<頁名>/（比照 component 結構：同名 .ts/.html/.scss），
 * 經各 collection 的 pages/_index.ts barrel 匯出後，在這裡註冊名稱。
 * （angular.json 已把 collections 下的 *.ts 與 pages/** 自 assets 排除，原始碼不隨資產發布。）
 */
export const CUSTOM_COMPONENTS: Record<string, Type<CustomPage>> = {
  'amadeus-items': AmadeusItemsPage,
  'shinobigami-faq': ShinobigamiFaqPage,
  'kamigakari-common-talents': KamigakariCommonTalentsPage,
  'kamigakari-ancestries': KamigakariAncestriesPage,
  'kamigakari-facets': KamigakariFacetsPage,
  'kamigakari-facades': KamigakariFacadesPage,
  'kamigakari-item-accessories': KamigakariItemAccessoriesPage,
  'kamigakari-item-consumables': KamigakariItemConsumablesPage,
  'kamigakari-item-hunter-set': KamigakariItemHunterSetPage,
  'kamigakari-item-protectors': KamigakariItemProtectorsPage,
  'kamigakari-item-sacraments': KamigakariItemSacramentsPage,
  'kamigakari-item-weapon-upgrades': KamigakariItemWeaponUpgradesPage,
  'kamigakari-item-weapons': KamigakariItemWeaponsPage,
  'kamigakari-item-legacy-feats': KamigakariItemLegacyFeatsPage,
  'kamigakari-talents': KamigakariTalentsPage,
};

/** 解析客製化頁面元件（未註冊回傳 undefined，由 collection-page 顯示佔位） */
export function resolveCustomComponent(name?: string): Type<CustomPage> | undefined {
  return name ? CUSTOM_COMPONENTS[name] : undefined;
}