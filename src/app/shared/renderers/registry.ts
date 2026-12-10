import { Type } from '@angular/core';
import * as KamigakariRender from '../../../collections/kamigakari/renderers/_index';
import { DataRenderer } from './data-renderer';
import * as Render from './items/_index';

/**
 * 渲染器註冊表：DataViewer renderer 參數值 → 渲染器元件。
 * 共用渲染器放本目錄 items/（各自一個檔案）；
 * 特定 collection 專屬的渲染器放該 collection 自己的 src/collections/{name}/renderers/
 * （比照 component 結構：同名 .ts/.html/.scss，經 renderers/_index.ts barrel 匯出），
 * 兩者都在這裡註冊名稱。
 */
export const DATA_RENDERERS: Record<string, Type<DataRenderer>> = {
  default: Render.DefaultItemRenderer,
  kamigakari_talent: KamigakariRender.KamigakariTalentRenderer,
  kamigakari_facade: KamigakariRender.KamigakariFacadeRenderer,
  kamigakari_item: KamigakariRender.KamigakariItemRenderer,
  kamigakari_enemy: KamigakariRender.KamigakariEnemyRenderer,
  kamigakari_npc: KamigakariRender.KamigakariNpcCardRenderer,
  kamigakari_anomaly: KamigakariRender.KamigakariAnomalyRenderer,
};

/** 解析渲染器元件（未知名稱為 default 兜底） */
export function resolveRenderer(name?: string): Type<DataRenderer> {
  return DATA_RENDERERS[name ?? 'default'] ?? DATA_RENDERERS['default'];
}