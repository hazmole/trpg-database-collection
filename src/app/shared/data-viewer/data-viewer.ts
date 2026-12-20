import { NgComponentOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  Type,
  afterRenderEffect,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { EMPTY } from 'rxjs';
import { BookmarkService } from '../../services/bookmark.service';
import { BookmarkCategoryConfig } from '../bookmarks/bookmark.types';
import { DataItem, DataRenderer } from '../renderers/data-renderer';
import { resolveRenderer } from '../renderers/registry';
import { applySearchHighlight } from './highlight';
import {
  filterByBuilder,
  filterByTerms,
  formatFieldValue,
  getFieldValue,
  isFilterActive,
  parseSearchTerms,
} from './search';

const PAGE_SIZE = 50;

export interface DataField {
  key: string;
  label?: string;
  valueMap?: Record<string, string>;
  join?: string;
  sortType?: 'price' | 'firstNumber';
  stripHtml?: boolean;
}

export interface DataSearch {
  placeholder?: string;
  fields?: DataField[];
  keywordMatch?: 'and' | 'or';
  /** Enables `field:keyword` scoped search syntax. */
  scoped?: boolean;
  exact?: boolean;
  caseSensitive?: boolean;
  advanced?: DataSearchAdvanced;
}

export type DataSearchFilter =
  | {
      kind: 'range';
      key: string;
      label?: string;
      min?: number;
      max?: number;
      step?: number;
    }
  | {
      kind: 'selection';
      key: string;
      label?: string;
      options: string[];
      multiple?: boolean;
    };

export interface DataSearchAdvanced {
  items: DataSearchFilter[];
  logic?: 'and' | 'or';
}

export type BuilderFilterState =
  | { from: number | null; to: number | null }
  | { selected: string[] };

export interface DataSort {
  fields?: DataField[];
  default?: { key?: string; order?: 'asc' | 'desc' };
  /** Hides sort controls while still applying `default` sorting. */
  hidden?: boolean;
}

/** Converts values to numeric sort keys; returns null to fall back to locale string comparison. */
function sortNumber(value: unknown, sortType?: DataField['sortType']): number | null {
  if (sortType === 'price') {
    if (typeof value === 'number') return value;
    if (typeof value === 'string') {
      const text = value.trim();
      if (text === '') return Number.NEGATIVE_INFINITY;
      const parsed = Number(text);
      return Number.isFinite(parsed) ? parsed : Number.POSITIVE_INFINITY;
    }
    return Number.NEGATIVE_INFINITY;
  }
  if (sortType === 'firstNumber') {
    const first = Array.isArray(value) ? value[0] : value;
    const num = Number(first);
    return Number.isFinite(num) ? num : 0;
  }
  if (typeof value === 'number') return value;
  if (typeof value === 'boolean') return value ? 1 : 0;
  return null;
}

/** Shared data list viewer supporting keyword search, advanced filter builder, sorting, highlighting, and pagination. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgComponentOutlet],
  selector: 'app-data-viewer',
  styleUrl: './data-viewer.scss',
  templateUrl: './data-viewer.html',
})
export class DataViewer {
  /** 資料陣列（JSON 物件陣列；讀檔由呼叫端執行，如 DataFilesService＋resource） */
  readonly src = input.required<DataItem[]>();
  /** 資料尚未載入完成（顯示「載入資料中⋯」） */
  readonly loading = input(false);
  /** 呼叫端轉傳的載入錯誤訊息（null／undefined＝無錯誤） */
  readonly error = input<string | null>(null);
  /** 項目渲染器名稱（DATA_RENDERERS 註冊鍵），未指定時使用預設渲染器 */
  readonly renderer = input<string>('default');
  /** 搜尋設定（省略則不顯示搜尋框） */
  readonly search = input<DataSearch>();
  /** 排序設定（省略則不顯示排序列） */
  readonly sort = input<DataSort>();
  /** Collection slug override (defaults to parent route `:name` param). */
  readonly collection = input<string>('');
  /** Enables hover bookmark toggle when the collection configures bookmarks. */
  readonly bookmarkable = input(true);

  private readonly bookmarks = inject(BookmarkService);

  /** 項目清單容器（搜尋命中標記的作用範圍）；字串查詢傳回 ElementRef 包裝 */
  private readonly itemsRef = viewChild<ElementRef<HTMLElement>>('items');

  /**
   * 路由（optional 注入：無 router 的場景——如獨立測試——為 null，URL `search=` 預填自動跳過）。
   * 本元件非路由元件，注入的是最接近的上層路由（CollectionPage 的 `:name/**`），其
   * queryParamMap 即當前 URL 的 query 參數。
   */
  private readonly route = inject(ActivatedRoute, { optional: true });
  private readonly parentParams = toSignal(this.route?.parent?.paramMap ?? EMPTY, {
    initialValue: convertToParamMap({}),
  });
  protected readonly activeCollection = computed(
    () => this.collection() || this.parentParams().get('name') || '',
  );

  /**
   * URL `search=` 參數的初值（讀一次路由 snapshot；''＝無參數或空值）。
   * 僅用於搜尋框預填，不隨後續路由變動（需求的「自動填入」為初始化時一次性）。
   */
  private readonly urlSearch = this.route?.snapshot.queryParamMap.get('search') ?? '';

  constructor() {
    // 渲染後重新標示搜尋命中：afterRenderEffect 依賴 query／pageItems／error／renderer
    // 與 highlightTerms（搜尋詞值），任一變動（含排序、篩選、換頁、資料換檔、
    // 搜尋設定變更）都在該趟渲染完成後執行，DOM 已是最新。
    // applySearchHighlight 先還原舊標記再標（冪等），重複呼叫無害；
    // 清單以 track item（物件引用）追蹤，排序／篩選時倖存的卡只移動、不重寫文字，
    // 標記不會被 Angular 的文字更新攪亂。error／renderer 變動會整體重建清單 DOM
    // （錯誤狀態切換、換渲染器），標記需跟著重建。
    afterRenderEffect(() => {
      this.query();
      this.pageItems();
      this.error();
      this.renderer();
      applySearchHighlight(
        this.itemsRef()?.nativeElement,
        this.highlightTerms(),
        this.search()?.caseSensitive === true,
      );
    });
  }

  /**
   * 搜尋關鍵字／排序欄位／是否昇順。
   * 排序兩項為 linkedSignal：初始與 sort 設定改變時跟隨設定
   * （default.key／default.order，省略則第一欄、asc），手動選取後接管。
   *
   * 搜尋關鍵字亦為 linkedSignal：搜尋設定存在（搜尋框顯示）且 URL 帶 `search=` 參數時，
   * 初值取該參數值（預填搜尋框並據以過濾、標示命中）；此後手動輸入接管。source 用
   * 「搜尋設定是否存在」的布林（穩定），故搜尋設定建成後不因參考變動而重觸，不覆寫
   * 使用者輸入；無搜尋設定（或無 URL 參數）時初值為 ''，不預填也不過濾。
   */
  protected readonly query = linkedSignal({
    source: () => this.search() != null,
    computation: (hasSearch) => (hasSearch && this.urlSearch !== '' ? this.urlSearch : ''),
  });
  protected readonly sortKey = linkedSignal(
    () => this.sort()?.default?.key ?? this.sort()?.fields?.[0]?.key ?? '',
  );
  protected readonly sortAsc = linkedSignal(
    () => (this.sort()?.default?.order ?? 'asc') === 'asc',
  );

  protected readonly sortFields = computed(() => this.sort()?.fields ?? []);

  /** 排序列是否顯示：sort 省略／hidden=true／無可選欄位時收起（排序仍照 default 執行） */
  protected readonly showSort = computed(
    () => !!this.sort() && !this.sort()!.hidden && this.sortFields().length > 0,
  );

  /** 進階搜尋設定（search.advanced）：設定後顯示「進階搜尋」按鈕與條件摘要列 */
  protected readonly advanced = computed(() => this.search()?.advanced);

  /** 設定視窗是否開啟 */
  protected readonly builderOpen = signal(false);

  /** 篩選項執行期狀態（key → 狀態）；缺漏或不作用＝不參與過濾 */
  protected readonly builderValues = signal<Record<string, BuilderFilterState>>({});

  /** 視窗內明確選擇的組合邏輯；undefined＝跟隨設定預設（advanced.logic，省略為 'and'），工作期內有效 */
  private readonly builderLogicChoice = signal<'and' | 'or' | undefined>(undefined);

  /** 項目之間的組合邏輯（生效值） */
  protected readonly builderLogic = computed<'and' | 'or'>(
    () => this.builderLogicChoice() ?? this.advanced()?.logic ?? 'and',
  );

  /** 作用中的篩選項（摘要列與「符合」計數用）：篩選項＋目前狀態 */
  protected readonly activeFilters = computed(() => {
    const adv = this.advanced();
    if (!adv) return [];
    const values = this.builderValues();
    return adv.items.flatMap((filter) => {
      const state = values[filter.key];
      return isFilterActive(state) ? [{ filter, state }] : [];
    });
  });

  /** 是否有任何過濾條件（關鍵字或進階篩選項）——決定「符合」計數與空清單文案 */
  protected readonly filtering = computed(
    () => this.query() !== '' || this.activeFilters().length > 0,
  );

  /** 選定渲染器元件（執行期替換）；未指定或找不到時回落預設渲染器 */
  protected readonly rendererType = computed<Type<DataRenderer>>(() =>
    resolveRenderer(this.renderer()),
  );

  /** 搜尋（詞解析與過濾規則見 search.ts）＋進階篩選項＋排序後的顯示清單 */
  protected readonly viewItems = computed(() => {
    let list = filterByTerms(this.src(), parseSearchTerms(this.query(), this.search()), this.search());
    // 進階篩選項：與關鍵字過濾為 AND 關係；項目之間的組合跟隨 builderLogic
    list = filterByBuilder(list, this.advanced()?.items ?? [], this.builderValues(), this.builderLogic());

    const key = this.sortKey();
    if (key) {
      const dir = this.sortAsc() ? 1 : -1;
      const fieldCfg = this.sortFields().find((f) => f.key === key);
      list = [...list].sort((a, b) => {
        const x = formatFieldValue(getFieldValue(a, key), fieldCfg);
        const y = formatFieldValue(getFieldValue(b, key), fieldCfg);
        const xn = sortNumber(x, fieldCfg?.sortType);
        const yn = sortNumber(y, fieldCfg?.sortType);
        if (xn !== null && yn !== null) return (xn - yn) * dir;
        // 布爾欄位摻未設定值（如天賦 isLimit 常缺寫）：缺值以 0（false）計
        if (typeof x === 'boolean' || typeof y === 'boolean') {
          return ((x === true ? 1 : 0) - (y === true ? 1 : 0)) * dir;
        }
        const xs = String(x ?? '');
        const ys = String(y ?? '');
        return xs.localeCompare(ys, 'zh-Hant') * dir;
      });
    }
    return list;
  });

  /** 當前頁（0-based）；搜尋詞、進階篩選項、項目邏輯或資料來源變動時回到第 1 頁 */
  protected readonly page = linkedSignal({
    source: () => [this.query(), this.src(), this.builderValues(), this.builderLogic()],
    computation: () => 0,
  });

  /** 總頁數（過濾＋排序後的清單；至少 1 頁） */
  protected readonly pageCount = computed(() =>
    Math.max(1, Math.ceil(this.viewItems().length / PAGE_SIZE)),
  );

  /** 顯示頁碼（clamp 至 [0, pageCount-1]：清單縮小時不停留在不存在的頁） */
  protected readonly safePage = computed(() => Math.min(this.page(), this.pageCount() - 1));

  /** 當前頁显示的項目（實際渲染的清單；每頁最多 PAGE_SIZE 筆） */
  protected readonly pageItems = computed(() => {
    const start = this.safePage() * PAGE_SIZE;
    return this.viewItems().slice(start, start + PAGE_SIZE);
  });

  /** 跳頁（delta：-1 上一頁、+1 下一頁；超出範圍時夾住） */
  protected readonly goPage = (delta: number): void =>
    this.page.update((p) => Math.min(Math.max(p + delta, 0), this.pageCount() - 1));

  protected bookmarkCategory(item: DataItem): BookmarkCategoryConfig | undefined {
    if (!this.bookmarkable()) return undefined;
    return this.bookmarks.resolveCategory(this.activeCollection(), this.renderer(), item);
  }

  protected isBookmarked(item: DataItem): boolean {
    const cat = this.bookmarkCategory(item);
    if (!cat) return false;
    return this.bookmarks.isBookmarked(
      this.activeCollection(),
      cat.key,
      this.bookmarks.itemId(cat, item),
    );
  }

  protected toggleBookmark(item: DataItem): void {
    const cat = this.bookmarkCategory(item);
    if (!cat) return;
    this.bookmarks.toggle(this.activeCollection(), cat, item);
  }

  /** 搜尋命中標示詞（欄位指定詞只取 value，不含欄位前綴）；afterRenderEffect 讀取 */
  protected readonly highlightTerms = computed(() =>
    parseSearchTerms(this.query(), this.search()).map((term) => term.value),
  );

  protected readonly onQuery = (event: Event): void =>
    this.query.set((event.target as HTMLInputElement).value);

  protected readonly onSort = (event: Event): void =>
    this.sortKey.set((event.target as HTMLSelectElement).value);

  // ── 進階搜尋設定視窗（search.advanced）──────────────────────────────

  protected readonly openBuilder = (): void => this.builderOpen.set(true);

  protected readonly closeBuilder = (): void => this.builderOpen.set(false);

  /** 視窗內切換項目組合邏輯（工作期內有效，重開視窗不重置） */
  protected readonly setBuilderLogic = (logic: 'and' | 'or'): void =>
    this.builderLogicChoice.set(logic);

  /** 清除全部篩選項條件（組合邏輯不受影響） */
  protected readonly clearBuilder = (): void => this.builderValues.set({});

  /** 點擊覆蓋層空白處關閉（視窗面板內的點擊不關閉） */
  protected readonly onOverlayClick = (event: MouseEvent): void => {
    if (event.target === event.currentTarget) this.closeBuilder();
  };

  @HostListener('window:keydown.escape')
  protected onEscape(): void {
    this.closeBuilder();
  }

  /** range 輸入框目前文字（未設定→空字串） */
  protected readonly rangeText = (filter: DataSearchFilter, bound: 'from' | 'to'): string => {
    const state = this.builderValues()[filter.key];
    return state && 'from' in state && state[bound] != null ? String(state[bound]) : '';
  };

  /** range 輸入：留白→該側開放（null）；非數字輸入視同開放 */
  protected readonly onRangeInput = (
    filter: DataSearchFilter,
    bound: 'from' | 'to',
    event: Event,
  ): void => {
    const text = (event.target as HTMLInputElement).value.trim();
    const num = text === '' ? null : Number(text);
    const value = num != null && Number.isFinite(num) ? num : null;
    this.builderValues.update((values) => {
      const prev = values[filter.key];
      const prevRange = prev && 'from' in prev ? prev : { from: null, to: null };
      const next =
        bound === 'from' ? { from: value, to: prevRange.to } : { from: prevRange.from, to: value };
      return { ...values, [filter.key]: next };
    });
  };

  /** selection 首個選值（''＝未選任何值，「全部」鈕呈選取） */
  protected readonly selectedText = (filter: DataSearchFilter): string => {
    const state = this.builderValues()[filter.key];
    return state && !('from' in state) && state.selected.length > 0 ? (state.selected[0] ?? '') : '';
  };

  /** 選值是否已選取（按鈕塗深 .on；單選／多選共用） */
  protected readonly isChecked = (filter: DataSearchFilter, option: string): boolean => {
    const state = this.builderValues()[filter.key];
    return !!state && !('from' in state) && state.selected.includes(option);
  };

  /** 選值按鈕點擊：multiple 切換該值選取與否（選值間 OR）；單選互斥設為該值 */
  protected readonly onOptionClick = (filter: DataSearchFilter, option: string): void => {
    this.builderValues.update((values) => {
      const prev = values[filter.key];
      const selected = prev && !('from' in prev) ? prev.selected : [];
      const next =
        filter.kind === 'selection' && filter.multiple === true
          ? selected.includes(option)
            ? selected.filter((v) => v !== option)
            : [...selected, option]
          : [option];
      return { ...values, [filter.key]: { selected: next } };
    });
  };

  /** 「全部」按鈕（单选）：清除該篩選項的選值狀態 */
  protected readonly clearSelection = (filter: DataSearchFilter): void =>
    this.builderValues.update((values) => ({ ...values, [filter.key]: { selected: [] } }));

  /** 單一作用中篩選項的可讀文字（摘要列 chip）：range 顯示區間、selection 顯示選值（、相連） */
  protected readonly describeFilter = (
    entry: { filter: DataSearchFilter; state: BuilderFilterState },
  ): string => {
    const { state } = entry;
    if ('from' in state) {
      const { from, to } = state;
      if (from != null && to != null) return `${from}–${to}`;
      if (from != null) return `≥ ${from}`;
      return to != null ? `≤ ${to}` : '';
    }
    return state.selected.join('、');
  };
}
