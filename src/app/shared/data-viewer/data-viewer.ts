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
import { ActivatedRoute } from '@angular/router';
import { DataItem, DataRenderer } from '../renderers/data-renderer';
import { resolveRenderer } from '../renderers/registry';
import { applySearchHighlight } from './highlight';
import {
  filterByBuilder,
  filterByTerms,
  isFilterActive,
  parseSearchTerms,
} from './search';

/** 單頁最多顯示的筆數：過濾＋排序後的清單超過一頁時，清單底部出現分頁控制列 */
const PAGE_SIZE = 50;

/** 搜尋／排序的欄位設定 */
export interface DataField {
  key: string;
  label?: string;
}

/** 搜尋參數（省略則不顯示搜尋框） */
export interface DataSearch {
  /** 搜尋框提示文字 */
  placeholder?: string;
  /** 不分大小寫部分比對這些欄位（值一律轉字串）；省略則比對全部欄位 */
  fields?: DataField[];
  /**
   * 進階：多關鍵字組合。省略時整個 trim 後的輸入視為一個關鍵字（字面部分比對，
   * 即舊行為）；設定後以空白切詞：'and'＝每個關鍵字都要命中（可跨欄位湊齊），
   * 'or'＝任一關鍵字命中即可（僅開 scoped 而未設時，組合預設 'and'）
   */
  keywordMatch?: 'and' | 'or';
  /**
   * 進階：啟用 `欄位:關鍵字` 指定欄位語法（欄位＝fields[].key 或 label，不分大小寫；
   * 冒號後不能有空格）。指定詞只搜該欄位，一般詞搜全部欄位；前綴不是任何欄位或
   * 值為空時整詞視同一般詞。啟用後輸入恆以空白切詞（解析規則見 search.ts）
   */
  scoped?: boolean;
  /** 進階：精確比對——欄位值須與關鍵字完全相同（大小寫規則跟隨 caseSensitive）；預設 false（部分比對） */
  exact?: boolean;
  /** 進階：大小寫敏感比對；預設 false（不分大小寫） */
  caseSensitive?: boolean;
  /**
   * 進階：篩選項設定視窗——設定後工具列左側出現「進階搜尋」按鈕，點擊開啟設定
   * 視窗（range 區間／selection 列舉篩選項，項目間 AND／OR 可切換），作用中的
   * 條件以摘要顯示於搜尋欄下方；過濾核心在 search.ts 的 filterByBuilder
   */
  advanced?: DataSearchAdvanced;
}

/**
 * 進階搜尋篩選項：
 * - range：數值區間過濾——資料值須為數字且落在 [from, to]（含端點；輸入留白＝
 *   該側開放），非數字值視同不命中；min／max／step 轉傳給輸入框（可選）。
 * - selection：列舉選值——欄位值轉字串後與選值完全相同才命中（欄位值為陣列時
 *   任一元素命中即命中）；multiple: true＝多選（選值之間為 OR），預設單選；
 *   選值以「項目邏輯」同款方框按鈕呈現（選取時塗深）。
 */
export type DataSearchFilter =
  | {
      kind: 'range';
      /** 資料欄位鍵（同一設定內 items 之間須唯一） */
      key: string;
      /** 顯示名稱（省略以 key 代之） */
      label?: string;
      /** 輸入框限制（可選） */
      min?: number;
      max?: number;
      step?: number;
    }
  | {
      kind: 'selection';
      key: string;
      label?: string;
      /** 可選值 */
      options: string[];
      /** true＝多選；預設單選（選值按鈕呈現、選取塗深） */
      multiple?: boolean;
    };

/** 進階搜尋設定（search.advanced）：設定後工具列左側出現「進階搜尋」按鈕 */
export interface DataSearchAdvanced {
  /** 篩選項（key 在同一設定內須唯一） */
  items: DataSearchFilter[];
  /** 項目之間的組合邏輯預設值：'and'＝全部都要命中（預設），'or'＝任一命中即可；視窗內可切換 */
  logic?: 'and' | 'or';
}

/** 篩選項的執行期狀態：range＝from／to（null＝該側開放）；selection＝選值（空陣列＝不作用） */
export type BuilderFilterState =
  | { from: number | null; to: number | null }
  | { selected: string[] };

/** 排序參數（省略則不顯示排序列） */
export interface DataSort {
  /** 可選擇的排序欄位 */
  fields?: DataField[];
  /** 預設排序欄位與方向（省略則第一欄、asc） */
  default?: { key?: string; order?: 'asc' | 'desc' };
  /** true＝隱藏排序元件（下拉與升降按鈕不顯示，工具列也不再預留位置），
   *  但仍依 default 進行排序；此時 fields 可省略 */
  hidden?: boolean;
}

/**
 * 排序值數值化：數字原樣、布林 true→1／false→0，其餘回傳 null（改走字串比較）。
 * 讓 isLimit 之類的布爾欄位（true＝限定／false 或未設定＝非限定）依數值遞增排列。
 */
function sortNumber(value: unknown): number | null {
  if (typeof value === 'number') return value;
  if (typeof value === 'boolean') return value ? 1 : 0;
  return null;
}

/**
 * 資料頁共用套件（供 src/collections/{name}/pages/ 的客製化頁面元件呼叫）：
 * `<app-data-viewer [src]="items()" [loading]="files.isLoading()" [error]="errorText()"
 *                   [search]="…" [sort]="…" renderer="…" />`
 * 接收 JSON 物件陣列呈現：依 search／sort 參數提供關鍵字搜尋與欄位排序，
 * 逐筆以 renderer 指定的渲染器元件渲染。
 * 搜尋時渲染文字中命中關鍵字的部分以 <mark class="search-hit"> 黃底標示（樣式見 styles.scss），
 * 關鍵字或清單變動時標記冪等重建，清空關鍵字即還原純文字。進階搜尋（多關鍵字 and／or、
 * 欄位指定、精確比對、大小寫敏感）為 DataSearch 的可選參數，解析與過濾核心在 search.ts。
 * search.advanced 再設定「進階搜尋」按鈕與設定視窗（range／selection 篩選項、項目間
 * AND／OR 組合），作用中條件摘要顯示於搜尋欄下方；過濾核心為 search.ts 的 filterByBuilder。
 * 清單內建分頁：單頁最多 50 筆（PAGE_SIZE），超過一頁時底部出現「上一頁／下一頁」
 * 控制列；搜尋、篩選或資料變動時回到第 1 頁。
 *
 * 讀取資料檔屬於呼叫端（客製化頁面以 DataFilesService＋resource() 讀檔後傳入），
 * 本元件只依 loading／error 參數呈現對應狀態。
 * 頁面標題／描述屬頁面層，由客製化元件在自己的模板中呈現，本套件不含。
 *
 * 注意：src／search／sort 傳陣列或物件時請維持固定參考（元件屬性或 computed），
 * 每次變更偵測都新建參考會造成無謂的重算。
 */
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

  /** 項目清單容器（搜尋命中標記的作用範圍）；字串查詢傳回 ElementRef 包裝 */
  private readonly itemsRef = viewChild<ElementRef<HTMLElement>>('items');

  /**
   * 路由（optional 注入：無 router 的場景——如獨立測試——為 null，URL `search=` 預填自動跳過）。
   * 本元件非路由元件，注入的是最接近的上層路由（CollectionPage 的 `:name/**`），其
   * queryParamMap 即當前 URL 的 query 參數。
   */
  private readonly route = inject(ActivatedRoute, { optional: true });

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
      list = [...list].sort((a, b) => {
        const x = a[key];
        const y = b[key];
        const xn = sortNumber(x);
        const yn = sortNumber(y);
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
