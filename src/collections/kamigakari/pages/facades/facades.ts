import { ChangeDetectionStrategy, Component, computed, inject, input, resource } from '@angular/core';
import { ParamMap, Router } from '@angular/router';
import { DataFilesService, describeDataError } from '../../../../app/services/data-files.service';
import { DataSearch, DataViewer } from '../../../../app/shared/data-viewer/data-viewer';
import { DataItem } from '../../../../app/shared/renderers/data-renderer';
import { SelectTab } from '../../../../app/shared/select-tab/select-tab';

/**
 * Kamigakari 表職業頁：骨架自行呈現並自行讀檔（dat/facades.json），
 * 清單呈現交 app-data-viewer（渲染器 kamigakari_facade）。
 * 依 type 分頁（表職業1–7＝各［種族］可選用之表職業群）：當前分頁以 URL
 * query 參數 `t`（type 代碼）記錄；無參數或參數找不到對應分頁時回到第一個分頁。
 * 清單維持資料原始順序（不另設排序）。
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DataViewer, SelectTab],
  selector: 'app-custom-kamigakari-facades',
  styleUrl: './facades.scss',
  templateUrl: './facades.html',
})
export class KamigakariFacadesPage {
  readonly name = input.required<string>();

  /** 全域路由 query 參數（CollectionPage 轉傳；t 欄位決定當前分頁） */
  readonly queryMap = input<ParamMap | null>(null);

  private readonly router = inject(Router);

  /** 資料檔（相對 collections/{name}/；多檔依序合併） */
  private readonly srcFiles = ['dat/facades.json'];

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

  /** 分頁清單：固定七類（type 代碼 → 對應種族），不隨資料有無增減；
   *  對應依据見 dat/ancestries.json「須從［表職業N］中挑選［表職業］」 */
  protected readonly tabs = [
    { key: '1', label: '① 一般' },
    { key: '2', label: '② 神靈．幸御魂' },
    { key: '3', label: '③ 英魂' },
    { key: '4', label: '④ 稀人' },
    { key: '5', label: '⑤ 幸御魂' },
    { key: '6', label: '⑥ 仿生機械' },
    { key: '7', label: '⑦ 人造生命' },
  ];

  /** 當前分頁：query 參數 t 對應之 type；無參數或找不到對應分頁 → 第一個 */
  protected readonly activeTab = computed(() => {
    const t = this.queryMap()?.get('t');
    const tabs = this.tabs;
    return t != null && tabs.some((tab) => tab.key === t) ? t : (tabs[0]?.key ?? '');
  });

  /** 僅顯示當前分頁 type 的表職業 */
  protected readonly visibleItems = computed(() =>
    this.items().filter((item) => this.typeOf(item) === this.activeTab()),
  );

  /** 選擇分頁 → 更新 URL 參數 t={tab}（合併保留其他參數；浏览器前进／后退同步） */
  protected selectTab(key: string): void {
    if (key === this.activeTab()) return;
    void this.router.navigate([], { queryParams: { t: key }, queryParamsHandling: 'merge' });
  }

  private typeOf(item: DataItem): string {
    return item['type'] == null ? '' : String(item['type']);
  }

  /** 資料頁設定直接以參數傳入（常駐元件屬性，維持固定參考避免重算） */
  protected readonly searchCfg: DataSearch = {
    placeholder: '搜尋表職業…',
    fields: [
      { key: 'name', label: '名稱' },
      { key: 'feat', label: '特徵' },
      { key: 'desc', label: '描述' },
    ],
  };
}
