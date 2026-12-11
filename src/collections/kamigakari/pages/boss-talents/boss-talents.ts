import { ChangeDetectionStrategy, Component, computed, inject, input, resource } from '@angular/core';
import { ParamMap } from '@angular/router';
import { DataFilesService, describeDataError } from '../../../../app/services/data-files.service';
import { DataSearch, DataViewer } from '../../../../app/shared/data-viewer/data-viewer';
import { kamigakariTalentEffectText } from '../../renderers/talent/talent';

/**
 * Kamigakari BOSS 天賦頁：讀取 dat/talents-boss.json，逐張以 kamigakari_talent
 * 渲染器呈現（type=boss → tag「BOSS」，見 kamigakariTalentCategoryLabel）。
 * 無進階搜尋、無排序；僅保留關鍵字搜尋（名稱／效果，空格切詞且須全部命中，
 * `欄位:關鍵字` 語法只搜該欄位）。骨架自行呈現並自行讀檔，清單呈現交
 * app-data-viewer。
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DataViewer],
  selector: 'app-custom-kamigakari-boss-talents',
  styleUrl: './boss-talents.scss',
  templateUrl: './boss-talents.html',
})
export class KamigakariBossTalentsPage {
  readonly name = input.required<string>();

  /** 全域路由 query 參數（CollectionPage 轉傳；本頁未使用，依契約仍須宣告） */
  readonly queryMap = input<ParamMap | null>(null);

  /** 資料檔（相對 collections/{name}/；多檔依序合併） */
  private readonly srcFiles = ['dat/talents-boss.json'];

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

  /** 顯示清單：附加 effectText（效果單欄文字：陣列拼接、內嵌格式化標籤剔除，
   *  見 kamigakariTalentEffectText）供關鍵字搜尋；computed 維持固定參考，
   *  避免每次變更偵測新建陣列 */
  protected readonly items = computed(() =>
    (this.files.value() ?? []).map((item) => ({
      ...item,
      effectText: kamigakariTalentEffectText(item['effect']),
    })),
  );
  protected readonly errorText = computed(() => describeDataError(this.files.error()));

  /** 資料頁設定直接以參數傳入（常駐元件屬性，維持固定參考避免重算）。
   *  僅關鍵字搜尋：空格切詞且須全部命中（keywordMatch 'and'）；`name:xxx`
   *  等欄位指定語法（scoped）只搜該欄位。無 advanced（不顯示進階搜尋）、
   *  無 sort（不顯示排序列）。 */
  protected readonly searchCfg: DataSearch = {
    placeholder: '搜尋 BOSS 天賦…',
    fields: [
      { key: 'name', label: '名稱' },
      { key: 'effectText', label: '效果' },
    ],
    keywordMatch: 'and',
    scoped: true,
  };
}