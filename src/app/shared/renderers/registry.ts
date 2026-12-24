import { Type } from '@angular/core';
import * as KamigakariRender from '../../../collections/kamigakari/renderers/_index';
import * as MorkborgRender from '../../../collections/morkborg/renderers/_index';
import { DataRenderer } from './data-renderer';
import * as Render from './items/_index';

/** Registry mapping DataViewer renderer keys to renderer components. */
export const DATA_RENDERERS: Record<string, Type<DataRenderer>> = {
  default: Render.DefaultItemRenderer,
  kamigakari_talent: KamigakariRender.KamigakariTalentRenderer,
  kamigakari_facade: KamigakariRender.KamigakariFacadeRenderer,
  kamigakari_item: KamigakariRender.KamigakariItemRenderer,
  kamigakari_enemy: KamigakariRender.KamigakariEnemyRenderer,
  kamigakari_npc: KamigakariRender.KamigakariNpcCardRenderer,
  kamigakari_anomaly: KamigakariRender.KamigakariAnomalyRenderer,
  morkborg_item: MorkborgRender.MorkborgItemRenderer,
};

export function resolveRenderer(name?: string): Type<DataRenderer> {
  return DATA_RENDERERS[name ?? 'default'] ?? DATA_RENDERERS['default'];
}
