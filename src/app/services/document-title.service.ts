import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';

/** 站內預設標題（與 src/index.html 的靜態 <title> 一致；無 collection 語境的頁面使用） */
export const SITE_TITLE = 'TRPG 資料庫合集';

/**
 * 瀏覽器分頁標題的集中管理（Title 格式只定義在此）：
 * - collection 頁面：「{collection 顯示名} - {頁面名}」（setCollection）；
 *   collection 首頁與無對應導覽節點的頁面只顯示 collection 名。
 * - 無 collection 語境的全站頁面（總目錄、404 兜底）：站名，或「{描述} - {站名}」（setSite）。
 *
 * collection 顯示名取自 collections/index.json 的 title；尚未載入完成時由呼叫端
 * 以路由 slug 退化填入，載入完成後各頁面的 reactive 依賴會自動更新為顯示名。
 */
@Injectable({ providedIn: 'root' })
export class DocumentTitleService {
  private readonly title = inject(Title);

  /** collection 頁面：collection＝顯示名（空／未載入時呼叫端以 slug 退化）、page＝導覽節點標題（可省略） */
  setCollection(collection: string | undefined, page?: string): void {
    const base = collection?.trim() || SITE_TITLE;
    const name = page?.trim();
    this.title.setTitle(name ? `${base} - ${name}` : base);
  }

  /** 無 collection 語境的全站頁面；page 為可選描述（如「找不到頁面」） */
  setSite(page?: string): void {
    const name = page?.trim();
    this.title.setTitle(name ? `${name} - ${SITE_TITLE}` : SITE_TITLE);
  }
}