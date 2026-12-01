import { ChangeDetectionStrategy, Component, computed, inject, input, resource } from '@angular/core';
import { ParamMap, Router } from '@angular/router';
import { DataFilesService, describeDataError } from '../../../../app/services/data-files.service';
import { DataSearch, DataSort, DataViewer } from '../../../../app/shared/data-viewer/data-viewer';
import { DataItem } from '../../../../app/shared/renderers/data-renderer';
import { SelectTab } from '../../../../app/shared/select-tab/select-tab';
import { kamigakariTalentCategoryLabel } from '../../renderers/_index';

/**
 * Kamigakari 共用天賦頁：骨架自行呈現並自行讀檔，清單呈現交 app-data-viewer。
 * 依 type 分頁：當前分頁以 URL query 參數 `t`（type 代碼）記錄；
 * 無參數或參數找不到對應分頁時回到第一個分頁。
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DataViewer, SelectTab],
  selector: 'app-custom-kamigakari-common-talents',
  styleUrl: './common-talents.scss',
  templateUrl: './common-talents.html',
})
export class KamigakariCommonTalentsPage {
  readonly name = input.required<string>();

  /** 全域路由 query 參數（CollectionPage 轉傳；t 欄位決定當前分頁） */
  readonly queryMap = input<ParamMap | null>(null);

  private readonly router = inject(Router);

  /** 資料檔（相對 collections/{name}/；多檔依序合併） */
  private readonly srcFiles = ['dat/talents-common.json'];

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

  protected readonly items = computed(() => this.files.value() ?? []);
  protected readonly errorText = computed(() => describeDataError(this.files.error()));

  /** 分頁清單：type 依資料中首現順序去重；標籤沿用渲染器同一套對應表 */
  protected readonly tabs = computed(() => {
    const tabs: { key: string; label: string }[] = [];
    const seen = new Set<string>();
    for (const item of this.items()) {
      const key = this.typeOf(item);
      if (seen.has(key)) continue;
      seen.add(key);
      tabs.push({ key, label: kamigakariTalentCategoryLabel(key) });
    }
    return tabs;
  });

  /** 當前分頁：query 參數 t 對應之 type；無參數或找不到對應分頁 → 第一個 */
  protected readonly activeTab = computed(() => {
    const t = this.queryMap()?.get('t');
    const tabs = this.tabs();
    return t != null && tabs.some((tab) => tab.key === t) ? t : (tabs[0]?.key ?? '');
  });

  /** 僅顯示當前分頁 type 的天賦 */
  protected readonly visibleItems = computed(() =>
    this.items().filter((item) => this.typeOf(item) === this.activeTab()),
  );

  /** 選擇分頁 → 更新 URL 參數 t={tab}（合併保留其他參數；瀏覽器前进／后退同步） */
  protected selectTab(key: string): void {
    if (key === this.activeTab()) return;
    void this.router.navigate([], { queryParams: { t: key }, queryParamsHandling: 'merge' });
  }

  private typeOf(item: DataItem): string {
    return item['type'] == null ? '' : String(item['type']);
  }

  /** 資料頁設定直接以參數傳入（常駐元件屬性，維持固定參考避免重算） */
  protected readonly searchCfg: DataSearch = {
    placeholder: '搜尋天賦…',
    fields: [
      { key: 'name', label: '名稱' },
      { key: 'effect', label: '效果' }
    ],
  };
  protected readonly sortCfg: DataSort = {
    fields: [
      { key: 'name', label: '名稱' },
      { key: 'phase', label: '時機' },
    ],
    default: { key: 'isLimit', order: 'desc' },
    hidden: true,
  };
}
