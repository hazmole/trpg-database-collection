import { Injectable } from '@angular/core';
import { DataItem } from '../shared/renderers/data-renderer';

export function describeDataError(err: unknown): string | null {
  if (err == null) return null;
  return err instanceof Error && err.message ? err.message : String(err);
}

/** Loads and caches collection JSON data files by URL. */
@Injectable({ providedIn: 'root' })
export class DataFilesService {
  private readonly cache = new Map<string, Promise<DataItem[]>>();

  load(url: string, signal?: AbortSignal): Promise<DataItem[]> {
    const cached = this.cache.get(url);
    if (cached) return cached;
    const pending = fetch(url, { signal })
      .then((res) => {
        if (!res.ok) throw new Error(`找不到資料檔：${url}`);
        return res.json() as Promise<unknown>;
      })
      .then((data) => (Array.isArray(data) ? (data as DataItem[]) : [data as DataItem]));
    this.cache.set(url, pending);
    pending.catch(() => this.cache.delete(url));
    return pending;
  }

  loadAll(urls: readonly string[], signal?: AbortSignal): Promise<DataItem[]> {
    return Promise.all(urls.map((url) => this.load(url, signal))).then((parts) => parts.flat());
  }
}
