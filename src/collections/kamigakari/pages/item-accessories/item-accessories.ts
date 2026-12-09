import { ChangeDetectionStrategy, Component, computed, inject, input, resource } from '@angular/core';
import { ParamMap, Router } from '@angular/router';
import { DataFilesService, describeDataError } from '../../../../app/services/data-files.service';
import { DataSearch, DataSort, DataViewer } from '../../../../app/shared/data-viewer/data-viewer';
import { SelectTab, SelectTabItem } from '../../../../app/shared/select-tab/select-tab';
import { kamigakariItemEquipText } from '../../renderers/item/item';

/** 神成神器檔只取裝飾類列（與人造神器以子分頁切換並陳） */
const LEGACY_DECORATION_TYPE = 'legacy-裝飾';

/** type 首段為 legacy＝神成神器（其餘＝人造神器） */
const isLegacy = (item: Record<string, unknown>) =>
  String(item['type'] ?? '').startsWith('legacy-');

/**
 * Kamigakari 裝飾品頁：骨架自行呈現並自行讀檔（dat/items-accessory.json），
 * 清單呈現交 app-data-viewer（渲染器 kamigakari_item，accessory 走部位／價格＋效果分支）。
 * 另讀 dat/items-legacy.json，只取 type＝legacy-裝飾 的列（神成神器類神器）一併顯示；
 * 提供「人造神器／神成神器」子分頁（legacy- 分類＝神成神器，其餘＝人造神器）：
 * 當前子分頁以 URL query 參數 `st` 記錄，無參數或參數找不到對應子分頁時回到人造神器，
 * 點擊已選子分頁不產生導航；只顯示當前子分頁種類的項目。
 * 提供排序（價格／部位）與搜尋（名稱／部位／效果）：預設價格由低至高，作用於目前子分頁結果。
 * equip 原始值為英文部位代碼（陣列或單字串），頁面補一欄中文 equipText 供排序與搜尋比對
 * （渲染器仍讀原始 equip，不受影響）。
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DataViewer, SelectTab],
  selector: 'app-custom-kamigakari-item-accessories',
  styleUrl: './item-accessories.scss',
  templateUrl: './item-accessories.html',
})
export class KamigakariItemAccessoriesPage {
  readonly name = input.required<string>();

  /** 全域路由 query 參數（CollectionPage 轉傳；st 欄位決定當前子分頁） */
  readonly queryMap = input<ParamMap | null>(null);

  private readonly router = inject(Router);

  /** 資料檔（相對 collections/{name}/；多檔依序合併） */
  private readonly srcFiles = ['dat/items-accessory.json', 'dat/items-legacy.json'];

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

  /** 神成神器檔只取 legacy-裝飾 列，其餘 legacy-*（武器／防具）不屬本頁 */
  protected readonly items = computed(() =>
    (this.files.value() ?? []).filter(
      (item) => !isLegacy(item) || item['type'] === LEGACY_DECORATION_TYPE,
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

  /** 選擇子分頁 → 更新 URL 參數 st={kind}（合併保留其他參數；點已選子分頁不導航） */
  protected selectKind(kind: string): void {
    if (kind !== 'normal' && kind !== 'legacy') return;
    if (kind === this.activeKind()) return;
    void this.router.navigate([], { queryParams: { st: kind }, queryParamsHandling: 'merge' });
  }

  /** 項目＋部位中文欄＋神器種類欄（僅供排序／搜尋／篩選；卡片呈現由 renderer 讀原始欄位） */
  protected readonly viewItems = computed(() =>
    this.items().map((item) => ({
      ...item,
      equipText: kamigakariItemEquipText(item['equip']),
      artifactKind: isLegacy(item) ? 'legacy' : 'normal',
    })),
  );

  /** 顯示清單＝目前神器子分頁結果（搜尋／排序由 data-viewer 在此清單上作用） */
  protected readonly visibleItems = computed(() => {
    const kind = this.activeKind();
    return this.viewItems().filter((item) => item['artifactKind'] === kind);
  });

  /** 資料頁設定直接以參數傳入（常駐元件屬性，維持固定參考避免重算） */
  protected readonly searchCfg: DataSearch = {
    placeholder: '搜尋裝飾品…',
    fields: [
      { key: 'name', label: '名稱' },
      { key: 'equipText', label: '部位' },
      { key: 'effect', label: '效果' },
    ],
  };
  protected readonly sortCfg: DataSort = {
    fields: [
      { key: 'cost', label: '價格' },
      { key: 'equipText', label: '部位' },
    ],
    default: { key: 'cost', order: 'asc' },
  };
}