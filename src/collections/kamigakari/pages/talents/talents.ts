import { ChangeDetectionStrategy, Component, computed, inject, input, resource } from '@angular/core';
import { ParamMap } from '@angular/router';
import { DataFilesService, describeDataError } from '../../../../app/services/data-files.service';
import { DataSearch, DataSort, DataViewer } from '../../../../app/shared/data-viewer/data-viewer';

/**
 * Kamigakari 全部天賦頁：彙整稱號天賦（talents-facet.json）、種族天賦
 * （talents-ancestry.json）與共通天賦含高等（talents-common.json）為同一清單——
 * 不分頁，以搜尋與排序瀏覽；每張卡片的類別由 kamigakari_talent 渲染器的
 * tag 標示。骨架自行呈現並自行讀檔，清單呈現交 app-data-viewer。
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DataViewer],
  selector: 'app-custom-kamigakari-talents',
  styleUrl: './talents.scss',
  templateUrl: './talents.html',
})
export class KamigakariTalentsPage {
  readonly name = input.required<string>();

  /** 全域路由 query 參數（CollectionPage 轉傳；本頁不分頁未使用，依契約仍須宣告） */
  readonly queryMap = input<ParamMap | null>(null);

  /** 資料檔（相對 collections/{name}/；多檔依序合併） */
  private readonly srcFiles = [
    'dat/talents-facet.json',
    'dat/talents-ancestry.json',
    'dat/talents-common.json',
  ];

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

  /** 資料頁設定直接以參數傳入（常駐元件屬性，維持固定參考避免重算） */
  protected readonly searchCfg: DataSearch = {
    placeholder: '搜尋天賦…',
    fields: [
      { key: 'name', label: '名稱' },
      { key: 'effect', label: '效果' },
      { key: 'type', label: '類別' },
    ],
  };
  protected readonly sortCfg: DataSort = {
    fields: [
      { key: 'type', label: '類別' },
      { key: 'name', label: '名稱' },
      { key: 'phase', label: '時機' },
    ],
    // 預設以類別排序：同類別（type 代碼前綴相同）的卡片相鄰成組
    default: { key: 'type', order: 'asc' },
  };
}