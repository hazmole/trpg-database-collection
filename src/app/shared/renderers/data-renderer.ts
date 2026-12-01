import { InputSignal } from '@angular/core';

/** 資料項目：資料 JSON 檔陣列中的一個物件 */
export type DataItem = Record<string, unknown>;

/** 所有項目渲染器需滿足的結構介面（必具 item 輸入） */
export interface DataRenderer {
  item: InputSignal<DataItem>;
}

/** 標題優先取用的欄位鍵（RPG 資料常見命名） */
const TITLE_KEYS = ['name', 'title', 'q', 'question', '名稱', '標題', '問題'];

/** 決定項目的標題欄位：先試 TITLE_KEYS，否則第一個字串值欄位 */
export function titleKeyOf(item: DataItem): string {
  const hit = TITLE_KEYS.find((k) => typeof item[k] === 'string');
  if (hit) return hit;
  return Object.keys(item).find((k) => typeof item[k] === 'string') ?? Object.keys(item)[0] ?? '';
}

/** 欄位值的顯示字串：陣列以、串接，物件以 JSON 呈現，null 為空 */
export function displayValue(v: unknown): string {
  if (v === null || v === undefined) return '';
  if (Array.isArray(v)) return v.map(displayValue).join('、');
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}