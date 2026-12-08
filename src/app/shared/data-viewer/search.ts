import type { DataItem } from '../renderers/data-renderer';
import type { BuilderFilterState, DataSearch, DataSearchFilter } from './data-viewer';

/**
 * 進階搜尋核心（純函式、無 DOM 依賴）：搜尋詞解析與資料過濾。
 * data-viewer.ts 以它實現搜尋框與進階搜尋設定視窗（range／selection 篩選項），
 * 命中標示（highlight.ts）重用解析後的詞值。
 * 進階參數全部可選——keywordMatch／scoped／exact／caseSensitive／advanced 皆省略時，
 * 行為與舊版「單一關鍵字不分大小寫部分比對」完全相同。
 */

/** 單一搜尋詞：value＝關鍵字；field＝欄位指定時欲搜尋的資料欄位名（已解析為 fields[].key），一般詞無 field */
export interface SearchTerm {
  field?: string;
  value: string;
}

/**
 * 把搜尋輸入解析成詞清單（空白輸入回空陣列）。
 * - cfg 未設 keywordMatch 且未開 scoped：整個 trim 後的輸入視為一個詞（舊行為）。
 * - 否則以空白切詞；scoped 啟用時，`欄位:值` 形式的詞解析為對應欄位
 *   （欄位＝fields[].key 或 label、不分大小寫；冒號後不能有空格），只搜該欄位；
 *   前綴不是任何欄位或值為空時，整詞視同一般詞（搜全部欄位）。
 */
export function parseSearchTerms(query: string, cfg?: DataSearch): SearchTerm[] {
  const q = query.trim();
  if (!q) return [];
  if (cfg?.keywordMatch == null && cfg?.scoped !== true) return [{ value: q }];

  const fields = cfg?.fields ?? [];
  return q.split(/\s+/).map((token): SearchTerm => {
    if (cfg?.scoped === true) {
      const colon = token.indexOf(':');
      if (colon > 0) {
        const prefix = token.slice(0, colon).toLowerCase();
        const value = token.slice(colon + 1);
        const field = fields.find(
          (f) => f.key.toLowerCase() === prefix || f.label?.toLowerCase() === prefix,
        );
        if (field && value !== '') return { field: field.key, value };
      }
    }
    return { value: token };
  });
}

/** 單一欄位值是否命中詞：物件／null／undefined 值跳過；exact＝完全相同，否則部分比對；大小寫跟隨 caseSensitive */
function termHitsValue(rawValue: unknown, term: SearchTerm, cfg?: DataSearch): boolean {
  if (rawValue == null || typeof rawValue === 'object') return false;
  const sensitive = cfg?.caseSensitive === true;
  const text = sensitive ? String(rawValue) : String(rawValue).toLowerCase();
  const value = sensitive ? term.value : term.value.toLowerCase();
  return cfg?.exact === true ? text === value : text.includes(value);
}

/**
 * 以詞清單過濾資料（詞清單為空＝全部返回）。一詞命中＝其標的欄位值至少一項命中
 * （欄位指定詞只搜該欄位；一般詞搜 cfg.fields，省略則全部欄位）；
 * 多詞以 cfg.keywordMatch 組合：'and'＝全部都要命中（預設），'or'＝任一命中即可。
 */
export function filterByTerms(list: DataItem[], terms: SearchTerm[], cfg?: DataSearch): DataItem[] {
  if (terms.length === 0) return list;
  const keys = cfg?.fields?.length ? cfg.fields.map((f) => f.key) : null;
  const mode = cfg?.keywordMatch ?? 'and';
  return list.filter((item) => {
    const termHits = (term: SearchTerm): boolean => {
      const values =
        term.field != null
          ? [item[term.field]]
          : keys
            ? keys.map((k) => item[k])
            : Object.values(item);
      return values.some((v) => termHitsValue(v, term, cfg));
    };
    return mode === 'or' ? terms.some(termHits) : terms.every(termHits);
  });
}

/** 篩選項狀態是否作用中：range＝from 或 to 有值；selection＝有選值（狀態未設定＝不作用） */
export function isFilterActive(state: BuilderFilterState | undefined): state is BuilderFilterState {
  if (!state) return false;
  return 'from' in state ? state.from != null || state.to != null : state.selected.length > 0;
}

/**
 * 單筆資料是否命中一個篩選項：
 * - range：欄位值須為有限數字且落在 [from, to]（含端點；null 端＝該側開放）；非數字值視同不命中。
 * - selection：欄位值轉字串後與任一選值完全相同（null／undefined 不命中）；
 *   欄位值為陣列時任一元素命中即命中（如天賦的時機 phase）。
 */
function filterHits(item: DataItem, filter: DataSearchFilter, state: BuilderFilterState): boolean {
  const raw = item[filter.key];
  if ('from' in state) {
    if (typeof raw !== 'number' || !Number.isFinite(raw)) return false;
    return (state.from == null || raw >= state.from) && (state.to == null || raw <= state.to);
  }
  if (raw == null) return false;
  if (Array.isArray(raw)) return raw.some((v) => v != null && state.selected.includes(String(v)));
  return state.selected.includes(String(raw));
}

/**
 * 以進階搜尋篩選項過濾資料：items 為空或無作用中項目時原樣返回。
 * 多個作用中項目以 logic 組合：'and'＝全部都要命中（預設），'or'＝任一命中即可。
 * values 以篩選項 key 取狀態（缺漏＝未設定＝不作用）；與關鍵字過濾並用時兩層為 AND 關係。
 */
export function filterByBuilder(
  list: DataItem[],
  items: readonly DataSearchFilter[],
  values: Readonly<Record<string, BuilderFilterState>>,
  logic: 'and' | 'or' = 'and',
): DataItem[] {
  const active = items.flatMap((filter) => {
    const state = values[filter.key];
    return isFilterActive(state) ? [{ filter, state }] : [];
  });
  if (active.length === 0) return list;
  return list.filter((item) =>
    logic === 'or'
      ? active.some(({ filter, state }) => filterHits(item, filter, state))
      : active.every(({ filter, state }) => filterHits(item, filter, state)),
  );
}