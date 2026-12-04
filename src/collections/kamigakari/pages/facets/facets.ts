import { ChangeDetectionStrategy, Component, computed, inject, input, resource } from '@angular/core';
import { ParamMap, Router } from '@angular/router';
import { DataFilesService, describeDataError } from '../../../../app/services/data-files.service';
import { DataSort, DataViewer } from '../../../../app/shared/data-viewer/data-viewer';
import { DataItem } from '../../../../app/shared/renderers/data-renderer';
import { SelectTab, SelectTabItem } from '../../../../app/shared/select-tab/select-tab';

/** dat/facets.json 列（欄位寬容：缺檔缺欄位不致崩潰） */
interface Facet {
  name?: string | null;
  alias?: (string | null)[] | null;
  category?: string | null;
  states?: Record<string, number | null | undefined> | null;
  desc?: (string | null)[] | null;
  effect?: (string | null)[] | null;
  typeA?: (string | null)[] | null;
  typeB?: (string | null)[] | null;
}

/** 稱號資料的呈現模型（模板直接消費，免再做索引存取） */
interface FacetDetail {
  name: string;
  /** 別名陣列已以 " / " 串接；無別名＝空字串 */
  alias: string;
  category: string;
  /** 依 stateCols 順序的能力值格；null＝該項資料缺失 */
  stateCells: (number | null)[];
  /** 稱號效果段落（已剔除空白行） */
  effects: string[];
  /** 背景描述段落（已剔除空白行） */
  lore: string[];
  /** 當前類型（A/B）說明段落（已剔除空白行） */
  typeNotes: string[];
}

/**
 * Kamigakari 稱號（facet）頁：以 dat/facets.json 為主項目，每個稱號一個分頁；
 * 當前分頁以 URL query 參數 `t`（稱號名）記錄，無參數或找不到時回第一分頁。
 * 詳情內另有「類型 A／B」子分頁（URL 參數 `s`，僅 `B` 視為 B 型，其餘含缺漏回 A；
 * 切換主分頁時重設回 A），顯示該類型說明，並列出 dat/talents-facet.json 中
 * type 為 `AS-{稱號名}-{A|B}` 的《稱號天賦》（清單交 app-data-viewer 渲染）。
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DataViewer, SelectTab],
  selector: 'app-custom-kamigakari-facets',
  styleUrl: './facets.scss',
  templateUrl: './facets.html',
})
export class KamigakariFacetsPage {
  readonly name = input.required<string>();

  /** 全域路由 query 參數（CollectionPage 轉傳；t＝稱號分頁、s＝類型 A/B） */
  readonly queryMap = input<ParamMap | null>(null);

  /** 基礎能力欄標籤（dat/facets.json states 的 9 個鍵） */
  protected readonly stateCols = [
    { key: 'phy_hit', label: '命中' },
    { key: 'phy_evd', label: '迴避' },
    { key: 'mgc_hit', label: '發動' },
    { key: 'mgc_evd', label: '抵抗' },
    { key: 'spc_evd', label: '看破' },
    { key: 'phy_dmg', label: '物D' },
    { key: 'mgc_dmg', label: '魔D' },
    { key: 'speed', label: '行動值' },
    { key: 'hp', label: '生命力' },
  ];

  /** 類型子分頁（固定參考，避免每次變更偵測重建） */
  protected readonly subTabs: SelectTabItem[] = [
    { key: 'A', label: '類型A' },
    { key: 'B', label: '類型B' },
  ];

  private readonly router = inject(Router);

  private readonly dataFiles = inject(DataFilesService);

  private loadFile(file: string) {
    return resource({
      params: () => ({ name: this.name(), file }),
      loader: ({ params, abortSignal }) =>
        this.dataFiles.load(`collections/${params.name}/${params.file}`, abortSignal),
    });
  }

  /** 主項目（稱號）與稱號天賦兩份資料各自讀取、各自管理 loading／error */
  protected readonly facets = this.loadFile('dat/facets.json');
  protected readonly talents = this.loadFile('dat/talents-facet.json');

  protected readonly facetsError = computed(() => describeDataError(this.facets.error()));
  protected readonly talentsLoading = computed(() => this.talents.isLoading());
  protected readonly talentsError = computed(() => describeDataError(this.talents.error()));
  /** 分頁清單：依資料出現的稱號逐一產生（稱號名同時是分頁 key 與標籤） */
  protected readonly tabs = computed<SelectTabItem[]>(() =>
    (this.facets.value() ?? [])
      .map((item) => this.nameOf(item))
      .filter((n) => n !== '')
      .map((n) => ({ key: n, label: n })),
  );

  /** 當前分頁：query 參數 t 對應之稱號名；無參數或找不到對應分頁 → 第一個 */
  protected readonly activeTab = computed(() => {
    const t = this.queryMap()?.get('t');
    const tabs = this.tabs();
    return t != null && tabs.some((tab) => tab.key === t) ? t : (tabs[0]?.key ?? '');
  });

  /** 當前類型子分頁：query 參數 s ＝ B 時為 B 型，其餘（含缺漏／非法值）一律 A */
  protected readonly activeSub = computed<'A' | 'B'>(() =>
    this.queryMap()?.get('s') === 'B' ? 'B' : 'A',
  );

  /** 當前稱號完整資料（資料未抵／查無 → null，模板據此隱藏詳情區塊） */
  protected readonly detail = computed<FacetDetail | null>(() => {
    const key = this.activeTab();
    const row = (this.facets.value() ?? []).find((item) => this.nameOf(item) === key);
    if (!row) return null;
    const f = row as unknown as Facet;
    return {
      name: key,
      alias: (f.alias ?? [])
        .map((s) => s?.toString().trim() ?? '')
        .filter((s) => s !== '')
        .join(' / '),
      category: f.category?.toString().trim() ?? '',
      stateCells: this.stateCols.map(({ key: colKey }) => {
        const raw = f.states?.[colKey];
        return typeof raw === 'number' && Number.isFinite(raw) ? raw : null;
      }),
      effects: this.lines(f.effect),
      lore: this.lines(f.desc),
      typeNotes: this.lines(this.activeSub() === 'B' ? f.typeB : f.typeA),
    };
  });

  /** 符合當前稱號與類型的天賦：type ＝ AS-{稱號名}-{A|B}（採後綴比對，前綴調整不致裂表） */
  protected readonly visibleTalents = computed(() => {
    const suffix = `-${this.activeTab()}-${this.activeSub()}`;
    return (this.talents.value() ?? []).filter((item) =>
      item['type'] == null ? false : String(item['type']).endsWith(suffix),
    );
  });

  /** 選擇主分頁 → 更新 URL 參數 t={稱號名} 並清除 s（換稱號時自類型 A 重新開始） */
  protected selectTab(key: string): void {
    if (key === this.activeTab()) return;
    void this.router.navigate([], {
      queryParams: { t: key, s: null },
      queryParamsHandling: 'merge',
    });
  }

  /** 選擇類型子分頁 → 更新 URL 參數 s=A|B（保留 t 等其他參數） */
  protected selectSub(key: string): void {
    if (key === this.activeSub()) return;
    void this.router.navigate([], { queryParams: { s: key }, queryParamsHandling: 'merge' });
  }

  /** 文字段落陣列清洗：非字串與空白行剔除 */
  private lines(src: (string | null)[] | null | undefined): string[] {
    return (src ?? []).filter((s): s is string => typeof s === 'string' && s.trim() !== '');
  }

  private nameOf(item: DataItem): string {
    return item['name'] == null ? '' : String(item['name']);
  }

  protected readonly sortCfg: DataSort = {
    fields: [
      { key: 'name', label: '名稱' },
      { key: 'phase', label: '時機' },
    ],
    default: { key: 'isLimit', order: 'desc' },
    hidden: true,
  };
}