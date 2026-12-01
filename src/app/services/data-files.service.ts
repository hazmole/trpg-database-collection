import { Injectable } from '@angular/core';
import { DataItem } from '../shared/renderers/data-renderer';

/** 把 resource 拋出的錯誤轉成顯示文字（null＝無錯誤） */
export function describeDataError(err: unknown): string | null {
  if (err == null) return null;
  return err instanceof Error && err.message ? err.message : String(err);
}

/**
 * 讀取 collection 資料 JSON（url 相對 <base href>，如 collections/amadeus/dat/items.json）。
 * 讀檔屬於呼叫端頁面層：客製化頁面在自己的 resource() loader 裡呼叫本服務，
 * loading／error 狀態可直接顯示或轉傳給 app-data-viewer。
 * 快取冪等——同一 url 只實際請求一次；失敗（含導覽取消）不自快取移除，下次可重試。
 */
@Injectable({ providedIn: 'root' })
export class DataFilesService {
  private readonly cache = new Map<string, Promise<DataItem[]>>();

  /** 讀單檔：JSON 物件陣列原樣回傳，單一個物件包成一筆 */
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

  /** 讀多檔並依序合併成一筆清單 */
  loadAll(urls: readonly string[], signal?: AbortSignal): Promise<DataItem[]> {
    return Promise.all(urls.map((url) => this.load(url, signal))).then((parts) => parts.flat());
  }
}