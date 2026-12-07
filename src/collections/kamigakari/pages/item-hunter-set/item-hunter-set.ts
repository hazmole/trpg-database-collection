import { ChangeDetectionStrategy, Component, computed, inject, input, resource } from '@angular/core';
import { ParamMap } from '@angular/router';
import { DataFilesService, describeDataError } from '../../../../app/services/data-files.service';
import { DataViewer } from '../../../../app/shared/data-viewer/data-viewer';

/**
 * Kamigakari 探索者套裝頁：骨架自行呈現並自行讀檔（dat/items-hunter-set.json），
 * 清單呈現交 app-data-viewer（渲染器 kamigakari_item，hunterset 走常備品＋消耗品清單分支）。
 * 套裝僅數筆且無價格／用途欄，不提供搜尋／排序工具列（data-viewer 未傳 search／sort）。
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DataViewer],
  selector: 'app-custom-kamigakari-item-hunter-set',
  styleUrl: './item-hunter-set.scss',
  templateUrl: './item-hunter-set.html',
})
export class KamigakariItemHunterSetPage {
  readonly name = input.required<string>();

  /** 全域路由 query 參數（CollectionPage 轉傳；本頁未使用，依合約宣告） */
  readonly queryMap = input<ParamMap | null>(null);

  /** 資料檔（相對 collections/{name}/；多檔依序合併） */
  private readonly srcFiles = ['dat/items-hunter-set.json'];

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
}