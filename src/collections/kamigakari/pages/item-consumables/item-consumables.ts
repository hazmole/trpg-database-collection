import { ChangeDetectionStrategy, Component, computed, inject, input, resource } from '@angular/core';
import { ParamMap } from '@angular/router';
import { DataFilesService, describeDataError } from '../../../../app/services/data-files.service';
import { DataSearch, DataSort, DataViewer } from '../../../../app/shared/data-viewer/data-viewer';
import { kamigakariItemUsageText } from '../../renderers/kamigakari-item';

/**
 * Kamigakari 消耗品頁：骨架自行呈現並自行讀檔（dat/items-consumable.json），
 * 清單呈現交 app-data-viewer（渲染器 kamigakari_item）。
 * 提供排序（價格／用途）與搜尋（名稱／用途／效果）：預設價格由低至高。
 * usage 原始值為英文代碼陣列，頁面補一欄中文 usageText 供排序與搜尋比對
 * （渲染器仍讀原始 usage，不受影響）。
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DataViewer],
  selector: 'app-custom-kamigakari-item-consumables',
  styleUrl: './item-consumables.scss',
  templateUrl: './item-consumables.html',
})
export class KamigakariItemConsumablesPage {
  readonly name = input.required<string>();

  /** 全域路由 query 參數（CollectionPage 轉傳；本頁未使用，依合約宣告） */
  readonly queryMap = input<ParamMap | null>(null);

  /** 資料檔（相對 collections/{name}/；多檔依序合併） */
  private readonly srcFiles = ['dat/items-consumable.json'];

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

  /** 項目＋用途中文欄（usageText：僅供排序／搜尋；卡片呈現由 renderer 讀原始欄位） */
  protected readonly viewItems = computed(() =>
    this.items().map((item) => ({ ...item, usageText: kamigakariItemUsageText(item['usage']) })),
  );

  /** 資料頁設定直接以參數傳入（常駐元件屬性，維持固定參考避免重算） */
  protected readonly searchCfg: DataSearch = {
    placeholder: '搜尋消耗品…',
    fields: [
      { key: 'name', label: '名稱' },
      { key: 'usageText', label: '用途' },
      { key: 'effect', label: '效果' },
    ],
  };
  protected readonly sortCfg: DataSort = {
    fields: [
      { key: 'cost', label: '價格' },
      { key: 'usageText', label: '用途' },
    ],
    default: { key: 'cost', order: 'asc' },
  };
}