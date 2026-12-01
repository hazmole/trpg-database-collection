import { ChangeDetectionStrategy, Component, computed, inject, input, resource } from '@angular/core';
import { ParamMap } from '@angular/router';
import { DataFilesService, describeDataError } from '../../../../app/services/data-files.service';
import { DataSearch, DataSort, DataViewer } from '../../../../app/shared/data-viewer/data-viewer';

/** Amadeus 道具一覽頁：骨架自行呈現並自行讀檔，清單呈現交 app-data-viewer */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DataViewer],
  selector: 'app-custom-amadeus-items',
  styleUrl: './items.scss',
  templateUrl: './items.html',
})
export class AmadeusItemsPage {
  readonly name = input.required<string>();

  /** 與 CollectionPage 的契約：全域 query 參數一律轉傳，即使未使用亦須宣告 */
  readonly queryMap = input<ParamMap | null>(null);

  /** 資料檔（相對 collections/{name}/；多檔依序合併） */
  private readonly srcFiles = ['dat/items.json'];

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
    placeholder: '搜尋道具名稱或描述…',
    fields: [
      { key: 'name', label: '名稱' },
      { key: 'desc', label: '描述' },
    ],
  };
  protected readonly sortCfg: DataSort = {
    fields: [
      { key: 'name', label: '名稱' },
      { key: 'price', label: '價格' },
    ],
    default: { key: 'price', order: 'asc' },
  };
}
