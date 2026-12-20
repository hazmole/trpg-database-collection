import { Injectable, signal } from '@angular/core';
import { resolveBookmarkConfig } from '../../collections/bookmarks';
import { matchesDataFilter } from '../pages/data-page/data-page';
import {
  BookmarkCategoryConfig,
  BookmarkEntry,
  CollectionBookmarkConfig,
} from '../shared/bookmarks/bookmark.types';
import { getFieldValue } from '../shared/data-viewer/search';
import { DataItem } from '../shared/renderers/data-renderer';

const STORAGE_PREFIX = 'trpg-db-bookmarks:';

/** Manages per-collection personal bookmarks with signal reactivity and localStorage persistence. */
@Injectable({ providedIn: 'root' })
export class BookmarkService {
  private readonly store = signal<Record<string, BookmarkEntry[]>>({});

  getConfig(collectionName: string | undefined): CollectionBookmarkConfig | undefined {
    return resolveBookmarkConfig(collectionName);
  }

  isEnabled(collectionName: string | undefined): boolean {
    return this.getConfig(collectionName) != null;
  }

  entries(collectionName: string): BookmarkEntry[] {
    if (!collectionName) return [];
    const current = this.store();
    if (collectionName in current) return current[collectionName];
    return this.readStorage(collectionName);
  }

  count(collectionName: string): number {
    return this.entries(collectionName).length;
  }

  itemId(category: BookmarkCategoryConfig, item: DataItem): string {
    const fields = category.idFields?.length ? category.idFields : ['name'];
    return fields
      .map((f) => {
        const v = getFieldValue(item, f);
        return v == null ? '' : String(v).trim();
      })
      .join('::');
  }

  resolveCategory(
    collectionName: string | undefined,
    renderer: string,
    item: DataItem,
  ): BookmarkCategoryConfig | undefined {
    const cfg = this.getConfig(collectionName);
    if (!cfg) return undefined;
    return cfg.categories.find(
      (cat) => cat.renderer === renderer && matchesDataFilter(item, cat.filter),
    );
  }

  isBookmarked(collectionName: string, categoryKey: string, id: string): boolean {
    if (!collectionName || !id) return false;
    return this.entries(collectionName).some(
      (e) => e.categoryKey === categoryKey && e.id === id,
    );
  }

  add(collectionName: string, categoryKey: string, id: string): void {
    if (!collectionName || !id || this.isBookmarked(collectionName, categoryKey, id)) return;
    const next = [...this.entries(collectionName), { categoryKey, id }];
    this.save(collectionName, next);
  }

  remove(collectionName: string, categoryKey: string, id: string): void {
    if (!collectionName || !id) return;
    const next = this.entries(collectionName).filter(
      (e) => !(e.categoryKey === categoryKey && e.id === id),
    );
    this.save(collectionName, next);
  }

  reorderCategory(collectionName: string, categoryKey: string, fromId: string, toId: string): void {
    if (!collectionName || !fromId || !toId || fromId === toId) return;
    const all = this.entries(collectionName);
    const catItems = all.filter((e) => e.categoryKey === categoryKey);
    const fromIdx = catItems.findIndex((e) => e.id === fromId);
    const toIdx = catItems.findIndex((e) => e.id === toId);
    if (fromIdx === -1 || toIdx === -1) return;

    const reordered = [...catItems];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);

    let cursor = 0;
    const next = all.map((e) => (e.categoryKey === categoryKey ? reordered[cursor++] : e));
    this.save(collectionName, next);
  }

  toggle(collectionName: string, category: BookmarkCategoryConfig, item: DataItem): void {
    const id = this.itemId(category, item);
    if (!id) return;
    if (this.isBookmarked(collectionName, category.key, id)) {
      this.remove(collectionName, category.key, id);
    } else {
      this.add(collectionName, category.key, id);
    }
  }

  private save(collectionName: string, next: BookmarkEntry[]): void {
    this.store.update((m) => ({ ...m, [collectionName]: next }));
    try {
      localStorage.setItem(`${STORAGE_PREFIX}${collectionName}`, JSON.stringify(next));
    } catch {
      // Ignore storage quota or disabled storage errors.
    }
  }

  private readStorage(collectionName: string): BookmarkEntry[] {
    try {
      const raw = localStorage.getItem(`${STORAGE_PREFIX}${collectionName}`);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (e): e is BookmarkEntry =>
          !!e &&
          typeof e === 'object' &&
          typeof e.categoryKey === 'string' &&
          typeof e.id === 'string' &&
          e.id !== '',
      );
    } catch {
      return [];
    }
  }
}
