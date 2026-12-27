import { InputSignal, Type } from '@angular/core';
import type { DataPageConfig } from '../app/pages/data-page/data-page';
import { DocSearcherPage } from '../app/pages/doc-searcher/doc-searcher';
import {
  KamigakariAncestriesPage,
  KamigakariEnemiesPage,
  KamigakariFacetsPage,
  KamigakariTalentsPage,
} from './kamigakari/pages/_index';
import { KAMIGAKARI_DATA_PAGES } from './kamigakari/pages/data-pages';
import {
  MorkborgCharacterGeneratorPage,
  MorkborgClassesPage,
  MorkborgRandomTablesPage,
} from './morkborg/pages/_index';
import { MORKBORG_DATA_PAGES } from './morkborg/pages/data-pages';

export { BOOKMARK_CONFIGS, resolveBookmarkConfig } from './bookmarks';

export interface CustomPage {
  name: InputSignal<string>;
}

/** Registry mapping `config.json` `component` keys to custom page components. */
export const CUSTOM_COMPONENTS: Record<string, Type<CustomPage>> = {
  'doc-searcher': DocSearcherPage,
  'kamigakari-ancestries': KamigakariAncestriesPage,
  'kamigakari-facets': KamigakariFacetsPage,
  'kamigakari-talents': KamigakariTalentsPage,
  'kamigakari-enemies': KamigakariEnemiesPage,
  'morkborg-random-tables': MorkborgRandomTablesPage,
  'morkborg-classes': MorkborgClassesPage,
  'morkborg-character-generator': MorkborgCharacterGeneratorPage,
};

/** Registry mapping `config.json` `data` keys to declarative DataPage configurations. */
export const DATA_PAGES: Record<string, DataPageConfig> = {
  ...KAMIGAKARI_DATA_PAGES,
  ...MORKBORG_DATA_PAGES,
};

export function resolveCustomComponent(name?: string): Type<CustomPage> | undefined {
  return name ? CUSTOM_COMPONENTS[name] : undefined;
}

export function resolveDataPage(data?: string | DataPageConfig): DataPageConfig | undefined {
  if (!data) return undefined;
  return typeof data === 'string' ? DATA_PAGES[data] : data;
}
