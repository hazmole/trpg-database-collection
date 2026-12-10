import { ChangeDetectionStrategy, Component, computed, inject, input, resource } from '@angular/core';
import { ParamMap } from '@angular/router';
import { DataFilesService, describeDataError } from '../../../../app/services/data-files.service';
import { DataSearch, DataViewer } from '../../../../app/shared/data-viewer/data-viewer';

/**
 * 感官單欄文字：sense 陣列數值以／相連（0→不需要），與渲染器顯示一致。
 * 搜尋核心（search.ts termHitsValue）跳過陣列值，故陣列感官須以拼接後的
 * 單欄文字參與關鍵字搜尋（渲染器仍讀原始 sense，不受影響）。
 */
function senseText(value: unknown): string {
  if (!Array.isArray(value)) return '';
  return value
    .map((entry) => (Number(entry) === 0 ? '不需要' : String(entry ?? '')))
    .join('／');
}

/**
 * 其他影響單欄文字：fallout.A／B 以空白拼接（缺欄或非物件為空字串）。
 * 搜尋核心跳過物件值，故須以拼接後的單欄文字參與關鍵字搜尋。
 */
function falloutText(value: unknown): string {
  if (!value || typeof value !== 'object') return '';
  const fallout = value as Record<string, unknown>;
  return [fallout['A'], fallout['B']]
    .map((entry) => (entry == null ? '' : String(entry)))
    .filter((entry) => entry !== '')
    .join(' ');
}

/**
 * Kamigakari 法則障礙頁：讀取 dat/anomalies.json，逐張以 kamigakari_anomaly
 * 渲染器呈現（見 renderers/anomaly/）。無進階搜尋、無排序；僅保留關鍵字
 * 搜尋（名稱／感官／限制／解除／對象／特殊傷害／懲罰／其他影響／說明，
 * 空格切詞且須全部命中，`欄位:關鍵字` 語法只搜該欄位）。骨架自行呈現並
 * 自行讀檔，清單呈現交 app-data-viewer。
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DataViewer],
  selector: 'app-custom-kamigakari-anomalies',
  styleUrl: './anomalies.scss',
  templateUrl: './anomalies.html',
})
export class KamigakariAnomaliesPage {
  readonly name = input.required<string>();

  /** 全域路由 query 參數（CollectionPage 轉傳；本頁未使用，依契約仍須宣告） */
  readonly queryMap = input<ParamMap | null>(null);

  /** 資料檔（相對 collections/{name}/；多檔依序合併） */
  private readonly srcFiles = ['dat/anomalies.json'];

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

  /** 顯示清單：附加 senseText／falloutText（感官／其他影響單欄文字，見上方兩
   *  function）供關鍵字搜尋；computed 維持固定參考，避免每次變更偵測新建陣列 */
  protected readonly items = computed(() =>
    (this.files.value() ?? []).map((item) => ({
      ...item,
      senseText: senseText(item['sense']),
      falloutText: falloutText(item['fallout']),
    })),
  );
  protected readonly errorText = computed(() => describeDataError(this.files.error()));

  /** 資料頁設定直接以參數傳入（常駐元件屬性，維持固定參考避免重算）。
   *  僅關鍵字搜尋：空格切詞且須全部命中（keywordMatch 'and'）；`name:xxx`
   *  等欄位指定語法（scoped）只搜該欄位。無 advanced（不顯示進階搜尋）、
   *  無 sort（不顯示排序列）。 */
  protected readonly searchCfg: DataSearch = {
    placeholder: '搜尋法則障礙…',
    fields: [
      { key: 'name', label: '名稱' },
      { key: 'senseText', label: '感官' },
      { key: 'requirement', label: '限制' },
      { key: 'dispel', label: '解除' },
      { key: 'target', label: '對象' },
      { key: 'specialDmg', label: '特殊傷害' },
      { key: 'penalty', label: '懲罰' },
      { key: 'falloutText', label: '其他影響' },
      { key: 'desc', label: '說明' },
    ],
    keywordMatch: 'and',
    scoped: true,
  };
}