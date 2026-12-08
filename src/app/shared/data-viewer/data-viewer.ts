import { NgComponentOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Type,
  afterRenderEffect,
  computed,
  input,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { DataItem, DataRenderer } from '../renderers/data-renderer';
import { resolveRenderer } from '../renderers/registry';
import { applySearchHighlight } from './highlight';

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
}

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
 * 關鍵字或清單變動時標記冪等重建，清空關鍵字即還原純文字。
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

  constructor() {
    // 渲染後重新標示搜尋命中：afterRenderEffect 依賴 query／viewItems，任一變動
    // （含排序、篩選、資料換檔）都在該趟渲染完成後執行，DOM 已是最新。
    // applySearchHighlight 先還原舊標記再標（冪等），重複呼叫無害；
    // 清單以 track item（物件引用）追蹤，排序／篩選時倖存的卡只移動、不重寫文字，
    // 標記不會被 Angular 的文字更新攪亂。error／renderer 一併作依賴：
    // 兩輸入變動會整體重建清單 DOM（錯誤狀態切換、換渲染器），標記需跟著重建。
    afterRenderEffect(() => {
      this.query();
      this.viewItems();
      this.error();
      this.renderer();
      applySearchHighlight(this.itemsRef()?.nativeElement, this.query());
    });
  }

  /**
   * 搜尋關鍵字／排序欄位／是否昇順。
   * 排序兩項為 linkedSignal：初始與 sort 設定改變時跟隨設定
   * （default.key／default.order，省略則第一欄、asc），手動選取後接管。
   */
  protected readonly query = signal('');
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

  /** 選定渲染器元件（執行期替換）；未指定或找不到時回落預設渲染器 */
  protected readonly rendererType = computed<Type<DataRenderer>>(() =>
    resolveRenderer(this.renderer()),
  );

  /** 搜尋（不分大小寫部分比對）＋排序後的顯示清單 */
  protected readonly viewItems = computed(() => {
    let list = this.src();

    const q = this.query().trim().toLowerCase();
    if (q) {
      const fields = this.search()?.fields;
      list = list.filter((item) => {
        const values = fields?.length
          ? fields.map((f) => item[f.key])
          : Object.values(item);
        return values.some(
          (v) => typeof v === 'object' ? false : String(v ?? '').toLowerCase().includes(q),
        );
      });
    }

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

  protected readonly onQuery = (event: Event): void =>
    this.query.set((event.target as HTMLInputElement).value);

  protected readonly onSort = (event: Event): void =>
    this.sortKey.set((event.target as HTMLSelectElement).value);
}
