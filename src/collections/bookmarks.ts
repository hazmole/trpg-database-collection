import type { CollectionBookmarkConfig } from '../app/shared/bookmarks/bookmark.types';
import { KAMIGAKARI_BOOKMARKS } from './kamigakari/bookmarks';

/** Per-collection bookmark configurations; collections omitted or `enabled: false` disable bookmarks. */
export const BOOKMARK_CONFIGS: Record<string, CollectionBookmarkConfig> = {
  kamigakari: KAMIGAKARI_BOOKMARKS,
};

export function resolveBookmarkConfig(collectionName?: string): CollectionBookmarkConfig | undefined {
  if (!collectionName) return undefined;
  const cfg = BOOKMARK_CONFIGS[collectionName];
  return cfg && cfg.enabled !== false && cfg.categories.length > 0 ? cfg : undefined;
}
