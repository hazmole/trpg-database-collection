import { ChangeDetectionStrategy, Component, computed, inject, input, resource } from '@angular/core';
import { ParamMap, Router } from '@angular/router';
import { DataFilesService, describeDataError } from '../../../../app/services/data-files.service';
import { DataSearch, DataViewer } from '../../../../app/shared/data-viewer/data-viewer';
import { SelectTab, SelectTabItem } from '../../../../app/shared/select-tab/select-tab';

/** type → 分頁 key：神器能力依適用裝備（武器／防具／裝飾／共通）；未見 type 回落第一個分頁（共通） */
const TYPE_TAB_KEYS: Record<string, string> = {
  'legacyFeat-weapon': 'feat-weapon',
  'legacyFeat-protector': 'feat-protector',
  'legacyFeat-accessory': 'feat-accessory',
  'legacyFeat-common': 'feat-common',
};

/**
 * Kamigakari 神器能力頁：骨架自行呈現並自行讀檔（dat/items-legacy-feat.json），
 * 清單呈現交 app-data-viewer（渲染器 kamigakari_item，legacyFeat＝僅效果列）。
 * 依 type 切分頁：神器能力四類（共通／武器／防具／裝飾）；當前分頁以 URL query 參數 `t` 記錄，
 * 無參數或參數找不到對應分頁時回到第一個分頁（共通）。
 * 神器能力僅有效果、無價格／效果值，不提供排序；搜尋比對名稱／效果。
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DataViewer, SelectTab],
  selector: 'app-custom-kamigakari-item-legacy-feats',
  styleUrl: './item-legacy-feats.scss',
  templateUrl: './item-legacy-feats.html',
})
export class KamigakariItemLegacyFeatsPage {
  readonly name = input.required<string>();

  /** 全域路由 query 參數（CollectionPage 轉傳；t 欄位決定當前分頁） */
  readonly queryMap = input<ParamMap | null>(null);

  private readonly router = inject(Router);

  /** 資料檔（相對 collections/{name}/；多檔依序合併） */
  private readonly srcFiles = ['dat/items-legacy-feat.json'];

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

  /** 分頁清單：固定神器能力四類（共通／武器／防具／裝飾），不隨資料有無增減 */
  protected readonly tabs: SelectTabItem[] = [
    { key: 'feat-common', label: '共通' },
    { key: 'feat-weapon', label: '武器' },
    { key: 'feat-protector', label: '防具' },
    { key: 'feat-accessory', label: '裝飾' },
  ];

  /** 當前分頁：query 參數 t 對應之 key；無參數或找不到對應分頁 → 第一個（共通） */
  protected readonly activeTab = computed(() => {
    const t = this.queryMap()?.get('t');
    const tabs = this.tabs;
    return t != null && tabs.some((tab) => tab.key === t) ? t : (tabs[0]?.key ?? '');
  });

  /** type 決定分頁（未見 type 回落共通） */
  private typeTab(item: Record<string, unknown>): string {
    const type = item['type'] == null ? '' : String(item['type']);
    return TYPE_TAB_KEYS[type] ?? this.tabs[0]!.key;
  }

  /** 僅顯示當前分頁的項目（搜尋／排序由 data-viewer 在此清單上作用） */
  protected readonly visibleItems = computed(() =>
    (this.files.value() ?? []).filter((item) => this.typeTab(item) === this.activeTab()),
  );

  /** 選擇分頁 → 更新 URL 參數 t={tab}（合併保留其他參數；瀏覽器前進／后退同步） */
  protected selectTab(key: string): void {
    if (key === this.activeTab()) return;
    void this.router.navigate([], { queryParams: { t: key }, queryParamsHandling: 'merge' });
  }

  /** 資料頁設定直接以參數傳入（常駐元件屬性，維持固定參考避免重算）；神器能力僅效果、無價格／效果值，不提供排序 */
  protected readonly searchCfg: DataSearch = {
    placeholder: '搜尋神器能力…',
    fields: [
      { key: 'name', label: '名稱' },
      { key: 'effect', label: '效果' },
    ],
  };
}