import { ChangeDetectionStrategy, Component, computed, inject, input, resource } from '@angular/core';
import { ParamMap, Router } from '@angular/router';
import { DataFilesService, describeDataError } from '../../../../app/services/data-files.service';
import { DataSearch, DataSort, DataViewer } from '../../../../app/shared/data-viewer/data-viewer';
import { SelectTab, SelectTabItem } from '../../../../app/shared/select-tab/select-tab';

/** 神成神器檔只取鎧／盾類列（與人造神器以子分頁切換並陳） */
const LEGACY_PROTECTOR_TYPES = new Set(['legacy-鎧', 'legacy-盾']);

/** type 首段為 legacy＝神成神器（其餘＝人造神器） */
const isLegacy = (item: Record<string, unknown>) =>
  String(item['type'] ?? '').startsWith('legacy-');

/** require 陣列→單欄文字（僅供排序／搜尋；渲染器仍讀原始 require 逐列呈現） */
function requireText(value: unknown): string {
  if (!Array.isArray(value)) return '';
  return value.map((r) => String(r ?? '')).join('、');
}

const NO_PRICE = Number.POSITIVE_INFINITY;

function sortCostOf(item: Record<string, unknown>): number {
  const cost = item['cost'];
  if (typeof cost === 'number') return cost;
  if (typeof cost === 'string') {
    const text = cost.trim();
    if (text === '') return Number.NEGATIVE_INFINITY;
    const parsed = Number(text);
    if (Number.isFinite(parsed)) return parsed;
    return NO_PRICE;
  }
  return Number.NEGATIVE_INFINITY;
}

/**
 * Kamigakari 防具頁：骨架自行呈現並自行讀檔（dat/items-protector.json），
 * 清單呈現交 app-data-viewer（渲染器 kamigakari_item，protector 走限制／持握／迴避／行動值／裝甲／結界／價格＋效果分支）。
 * 依 type 末段分頁鎧／盾（人造與神成同歸一頁）；當前分頁以 URL query 參數 `t` 記錄，
 * 無參數或參數找不到對應分頁時回到第一個分頁（鎧）。
 * 另讀 dat/items-legacy.json，只取 type＝legacy-鎧／legacy-盾 的列（神成神器類防具）一併顯示；
 * 提供「人造神器／神成神器」子分頁（legacy- 分類＝神成神器，其餘＝人造神器）：
 * 當前子分頁以 URL query 參數 `st` 記錄，無參數或參數找不到對應子分頁時回到人造神器，
 * 點擊已選子分頁不產生導航；只顯示當前子分頁種類的項目。
 * 提供排序（價格）與搜尋（名稱／限制／效果）：預設價格由低至高，作用於目前分頁＋子分頁結果。
 * require 原始值為陣列，頁面補一欄中文 requireText 供排序與搜尋比對（渲染器不受影響）。
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DataViewer, SelectTab],
  selector: 'app-custom-kamigakari-item-protectors',
  styleUrl: './item-protectors.scss',
  templateUrl: './item-protectors.html',
})
export class KamigakariItemProtectorsPage {
  readonly name = input.required<string>();

  /** 全域路由 query 參數（CollectionPage 轉傳；t 欄位決定當前分頁、st 欄位決定當前子分頁） */
  readonly queryMap = input<ParamMap | null>(null);

  private readonly router = inject(Router);

  /** 資料檔（相對 collections/{name}/；多檔依序合併） */
  private readonly srcFiles = ['dat/items-protector.json', 'dat/items-legacy.json'];

  private readonly dataFiles = inject(DataFilesService);

  /** 讀檔在呼叫端：resource 管理 loading／error，資料陣列直接傳給檢視元件 */
  protected readonly files = resource({
    params: () => ({ name: this.name(), srcFiles: this.srcFiles }),
    loader: ({ params, abortSignal }) =>
      this.dataFiles.loadAll(
        params.srcFiles.map((file) => `collections/${params.name}/${file}`),
        abortSignal,
      ),
  });

  protected readonly errorText = computed(() => describeDataError(this.files.error()));

  /** 分頁清單：固定鎧／盾兩頁，不隨資料有無增減 */
  protected readonly tabs: SelectTabItem[] = [
    { key: 'armor', label: '鎧' },
    { key: 'shield', label: '盾' },
  ];

  /** 當前分頁：query 參數 t 對應之 key；無參數或找不到對應分頁 → 第一個（鎧） */
  protected readonly activeTab = computed(() => {
    const t = this.queryMap()?.get('t');
    const tabs = this.tabs;
    return t != null && tabs.some((tab) => tab.key === t) ? t : (tabs[0]?.key ?? '');
  });

  /** 神成神器檔只取鎧／盾列，其餘 legacy-*（武器／裝飾）不屬本頁 */
  protected readonly items = computed(() =>
    (this.files.value() ?? []).filter(
      (item) => !isLegacy(item) || LEGACY_PROTECTOR_TYPES.has(String(item['type'])),
    ),
  );

  /** 神器種類子分頁：固定人造神器／神成神器兩頁 */
  protected readonly kindTabs: SelectTabItem[] = [
    { key: 'normal', label: '人造神器' },
    { key: 'legacy', label: '神成神器' },
  ];

  /** 當前神器種類子分頁：query 參數 st ＝神成神器時為神成，其餘（含缺漏／非法值）一律人造 */
  protected readonly activeKind = computed<'normal' | 'legacy'>(() =>
    this.queryMap()?.get('st') === 'legacy' ? 'legacy' : 'normal',
  );

  /** 選擇子分頁 → 更新 URL 參數 st={kind}（合併保留 t 等其他參數；點已選子分頁不導航） */
  protected selectKind(kind: string): void {
    if (kind !== 'normal' && kind !== 'legacy') return;
    if (kind === this.activeKind()) return;
    void this.router.navigate([], { queryParams: { st: kind }, queryParamsHandling: 'merge' });
  }

  /** 項目＋限制單欄文字＋神器種類欄（僅供排序／搜尋／篩選；卡片呈現由 renderer 讀原始欄位） */
  protected readonly viewItems = computed(() =>
    this.items().map((item) => ({
      ...item,
      requireText: requireText(item['require']),
      artifactKind: isLegacy(item) ? 'legacy' : 'normal',
      sortCost: sortCostOf(item),
    })),
  );

  /** type 末段決定鎧／盾分頁（protector-鎧 與 legacy-鎧 同歸一頁） */
  private typeTab(item: Record<string, unknown>): string {
    const type = String(item['type'] ?? '');
    return type.slice(type.lastIndexOf('-') + 1) === '盾' ? 'shield' : 'armor';
  }

  /** 顯示清單＝目前分頁∩目前神器子分頁（搜尋／排序由 data-viewer 在此清單上作用） */
  protected readonly visibleItems = computed(() => {
    const tab = this.activeTab();
    const kind = this.activeKind();
    return this.viewItems().filter(
      (item) => this.typeTab(item) === tab && item['artifactKind'] === kind,
    );
  });

  /** 選擇分頁 → 更新 URL 參數 t={tab}（合併保留其他參數；瀏覽器前進／后退同步） */
  protected selectTab(key: string): void {
    if (key === this.activeTab()) return;
    void this.router.navigate([], { queryParams: { t: key }, queryParamsHandling: 'merge' });
  }

  /** 資料頁設定直接以參數傳入（常駐元件屬性，維持固定參考避免重算） */
  protected readonly searchCfg: DataSearch = {
    placeholder: '搜尋防具…',
    fields: [
      { key: 'name', label: '名稱' },
      { key: 'requireText', label: '限制' },
      { key: 'effect', label: '效果' },
    ],
  };
  protected readonly sortCfg: DataSort = {
    fields: [
      { key: 'evd', label: '迴避' },
      { key: 'spd', label: '行動值' },
      { key: 'phyArmor', label: '裝甲' },
      { key: 'mgcArmor', label: '結界' },
      { key: 'sortCost', label: '價格' },
    ],
    default: { key: 'sortCost', order: 'asc' },
  };
}