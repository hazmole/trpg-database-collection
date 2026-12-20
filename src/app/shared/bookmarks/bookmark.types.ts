import type { DataFilterRule } from '../../pages/data-page/data-page';
import type { DataSearch } from '../data-viewer/data-viewer';

export interface BookmarkCategoryConfig {
  key: string;
  label: string;
  renderer: string;
  files: string[];
  filter?: DataFilterRule;
  /** Fields combined to form a stable item ID (defaults to `['name']`). */
  idFields?: string[];
  search?: DataSearch;
}

export interface CollectionBookmarkConfig {
  enabled?: boolean;
  categories: BookmarkCategoryConfig[];
}

export interface BookmarkEntry {
  categoryKey: string;
  id: string;
}
