import { ChangeDetectionStrategy, Component, computed, inject, input, resource } from '@angular/core';
import { ParamMap } from '@angular/router';
import { DataFilesService, describeDataError } from '../../../../app/services/data-files.service';
import { DataSearch, DataSort, DataViewer } from '../../../../app/shared/data-viewer/data-viewer';

/** 套裝內某個清單欄（sacrament／consumable）的 name／effect 攤平成一列文字 */
function huntersetItemsText(value: unknown): string {
  if (!Array.isArray(value)) return '';
  return value
    .map((entry) => {
      const rec = entry && typeof entry === 'object' ? (entry as Record<string, unknown>) : {};
      const name = rec['name'] == null ? '' : String(rec['name']);
      const effect = rec['effect'] == null ? '' : String(rec['effect']);
      return effect ? `${name}：${effect}` : name;
    })
    .join('；');
}

/**
 * Kamigakari 探索者套裝頁：骨架自行呈現並自行讀檔（dat/items-hunter-set.json），
 * 清單呈現交 app-data-viewer（渲染器 kamigakari_item，hunterset 走常備品＋消耗品清單分支）。
 * 套裝資料無價格／用途欄（僅 type／name／sacrament／consumable），故排序提供套裝名稱／內容；
 * 搜尋比對套裝名稱與套裝內容——頁面把兩清單的名稱／效果攤平補一欄中文 itemsText
 * （渲染器仍讀原始 sacrament／consumable，不受影響）。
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

  /** 項目＋內容攤平欄（itemsText：僅供排序／搜尋；卡片呈現由 renderer 讀原始清單欄） */
  protected readonly viewItems = computed(() =>
    this.items().map((item) => ({
      ...item,
      itemsText: [
        huntersetItemsText(item['sacrament']),
        huntersetItemsText(item['consumable']),
      ]
        .filter(Boolean)
        .join('；'),
    })),
  );

  /** 資料頁設定直接以參數傳入（常駐元件屬性，維持固定參考避免重算） */
  protected readonly searchCfg: DataSearch = {
    placeholder: '搜尋探索者套裝…',
    fields: [
      { key: 'name', label: '名稱' },
      { key: 'itemsText', label: '內容' },
    ],
  };
  protected readonly sortCfg: DataSort = {
    fields: [
      { key: 'name', label: '套裝名稱' },
      { key: 'itemsText', label: '內容' },
    ],
    default: { key: 'name', order: 'asc' },
  };
}