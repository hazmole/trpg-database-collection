import { Injectable, signal } from '@angular/core';

/** 單一 collections 的靜態登錄資料（對應 src/collections/index.json） */
export interface CollectionMeta {
  name: string;  /** slug，同時是路由參數與資料目錄名稱，例如 amadeus */
  
  title: string;
  originalTitle: string;
  
  accent: string; /** 主題色（hex） */

  /** true = 免密碼驗證（預設 false：密碼與 slug 相同，見 collectionAuthGuard） */
  nopass?: boolean;
}

/**
 * config.json 的導覽節點：
 * - member：可展開／收合的群組（可無限嵌套）
 * - url：實際頁面，點擊後路由至 #/{name}/{url}
 */
export interface CollectionNavItem {
  title: string;
  url?: string;
  /** doc 頁的 Markdown 來源檔，相對 collections/{name}/（例：doc/basic/ch1.md） */
  src?: string;
  /** 客製化頁面元件名稱（註冊於 src/collections/_index.ts 的 CUSTOM_COMPONENTS） */
  component?: string;
  members?: CollectionNavItem[];

  [key: string]: unknown;
}

/** src/collections/{name}/config.json：頂層直接是導覽列陣列（亦允許 { navbar: [...] } 包裹） */
export type CollectionConfig = CollectionNavItem[] | { navbar?: unknown[] };

/** 正規化 config 節點：member → members 別名相容、遞迴處理巢狀成員 */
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

/** 遞迴尋找 url 對應的導覽節點 */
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

/** url 為 doc／docs 開頭（doc、doc/x、docs、docs/x…）→ 以 Markdown 渲染的文件頁 */
export function isDocUrl(url: string): boolean {
  return /^docs?(\/|$)/.test(url);
}

interface ConfigState {
  items: CollectionNavItem[];
  error: string | null;
}

/**
 * 讀取 src/collections 靜態資料：
 * - index.json：全站 collections 清單
 * - {name}/config.json：各 collection 的導覽設定（每檔快取、只請求一次）
 * URL 相對于 <base href> 解析，開發伺服器與 GitHub Pages 正式站皆適用。
 */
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
