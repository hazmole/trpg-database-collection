import { Injectable, signal } from '@angular/core';
import type { DataPageConfig } from '../pages/data-page/data-page';

export interface CollectionMeta {
  name: string;
  title: string;
  originalTitle: string;
  accent: string;
  description?: string;
  cover?: string;
  ogImage?: string;
  /** True skips the collection password gate. */
  nopass?: boolean;
}

export interface CollectionNavItem {
  title: string;
  url?: string;
  src?: string;
  component?: string;
  data?: string | DataPageConfig;
  members?: CollectionNavItem[];
  [key: string]: unknown;
}

export type CollectionConfig = CollectionNavItem[] | { navbar?: unknown[] };

/** Recursively normalizes config nodes (supports legacy `member` alias for `members`). */
export function normalizeNavItems(raw: readonly unknown[]): CollectionNavItem[] {
  return raw.map((entry) => {
    const item = entry as Record<string, unknown>;
    const membersRaw = Array.isArray(item['members'])
      ? (item['members'] as unknown[])
      : Array.isArray(item['member'])
        ? (item['member'] as unknown[])
        : undefined;
    return {
      ...item,
      title: String(item['title'] ?? ''),
      url: typeof item['url'] === 'string' ? (item['url'] as string) : undefined,
      src: typeof item['src'] === 'string' ? (item['src'] as string) : undefined,
      members: membersRaw ? normalizeNavItems(membersRaw) : undefined,
    };
  });
}

export function findNavItem(
  items: CollectionNavItem[],
  url: string,
): CollectionNavItem | undefined {
  for (const item of items) {
    if (item.url === url) return item;
    if (item.members) {
      const found = findNavItem(item.members, url);
      if (found) return found;
    }
  }
  return undefined;
}

export function isDocUrl(url: string): boolean {
  return /^docs?(\/|$)/.test(url);
}

/** 判斷是否為外部連結（http:// 或 https:// 開頭） */
export function isExternalUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

interface ConfigState {
  items: CollectionNavItem[];
  error: string | null;
}

/** Loads and caches `collections/index.json` and per-collection `config.json`. */
@Injectable({ providedIn: 'root' })
export class CollectionsService {
  readonly collections = signal<CollectionMeta[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  private readonly indexUrl = 'collections/index.json';
  private loadPromise: Promise<void> | null = null;

  private readonly configStates = signal<Record<string, ConfigState | undefined>>({});
  private readonly configPromises = new Map<string, Promise<CollectionNavItem[]>>();

  /** 冪等：重複呼叫只會實際請求一次 */
  load(): Promise<void> {
    this.loadPromise ??= fetch(this.indexUrl)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`載入 collections 索引失敗：HTTP ${res.status}`);
        }
        return res.json() as Promise<CollectionMeta[]>;
      })
      .then((list) => this.collections.set(list))
      .catch((err: unknown) =>
        this.error.set(err instanceof Error ? err.message : String(err)),
      )
      .finally(() => this.loading.set(false));
    return this.loadPromise;
  }

  findBySlug(slug: string | undefined): CollectionMeta | undefined {
    if (!slug) return undefined;
    return this.collections().find((c) => c.name === slug);
  }

  /** 載入指定 collection 的 config.json（冪等快取） */
  loadConfig(name: string): Promise<CollectionNavItem[]> {
    let pending = this.configPromises.get(name);
    if (!pending) {
      pending = fetch(`collections/${name}/config.json`)
        .then((res) => {
          if (!res.ok) {
            throw new Error(`載入 ${name}/config.json 失敗：HTTP ${res.status}`);
          }
          return res.json() as Promise<CollectionConfig>;
        })
        .then((cfg) => {
          const raw = Array.isArray(cfg) ? cfg : (cfg?.navbar ?? []);
          const items = normalizeNavItems(raw);
          this.configStates.update((m) => ({ ...m, [name]: { items, error: null } }));
          return items;
        })
        .catch((err: unknown) => {
          const msg = err instanceof Error ? err.message : String(err);
          this.configStates.update((m) => ({ ...m, [name]: { items: [], error: msg } }));
          return [] as CollectionNavItem[];
        });
      this.configPromises.set(name, pending);
    }
    return pending;
  }

  /** null 代表尚未載入完成 */
  configItems(name: string): CollectionNavItem[] | null {
    return this.configStates()[name]?.items ?? null;
  }

  configError(name: string): string | null {
    return this.configStates()[name]?.error ?? null;
  }
}
