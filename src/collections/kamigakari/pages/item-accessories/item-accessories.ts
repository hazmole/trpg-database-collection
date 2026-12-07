import { ChangeDetectionStrategy, Component, computed, inject, input, resource, signal } from '@angular/core';
import { ParamMap } from '@angular/router';
import { DataFilesService, describeDataError } from '../../../../app/services/data-files.service';
import { DataSearch, DataSort, DataViewer } from '../../../../app/shared/data-viewer/data-viewer';
import { kamigakariItemEquipText } from '../../renderers/kamigakari-item';

/** 神成神器檔只取裝飾類列（與人造神器以篩選切換並陳） */
const LEGACY_DECORATION_TYPE = 'legacy-裝飾';

/** type 首段為 legacy＝神成神器（其餘＝人造神器） */
const isLegacy = (item: Record<string, unknown>) =>
  String(item['type'] ?? '').startsWith('legacy-');

/**
 * Kamigakari 裝飾品頁：骨架自行呈現並自行讀檔（dat/items-accessory.json），
 * 清單呈現交 app-data-viewer（渲染器 kamigakari_item，accessory 走部位／價格＋效果分支）。
 * 另讀 dat/items-legacy.json，只取 type＝legacy-裝飾 的列（神成神器類神器）一併顯示；
 * 提供「人造神器／神成神器」複選篩選（legacy- 分類＝神成神器，其餘＝人造神器）：
 * 點擊已選選項會取消選取，全部取消（什麼都不選）視同全選、顯示所有項目。
 * 提供排序（價格／部位）與搜尋（名稱／部位／效果）：預設價格由低至高，作用於目前篩選結果。
 * equip 原始值為英文部位代碼（陣列或單字串），頁面補一欄中文 equipText 供排序與搜尋比對
 * （渲染器仍讀原始 equip，不受影響）。
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DataViewer],
  selector: 'app-custom-kamigakari-item-accessories',
  styleUrl: './item-accessories.scss',
  templateUrl: './item-accessories.html',
})
export class KamigakariItemAccessoriesPage {
  readonly name = input.required<string>();

  /** 全域路由 query 參數（CollectionPage 轉傳；本頁未使用，依合約宣告） */
  readonly queryMap = input<ParamMap | null>(null);

  /** 資料檔（相對 collections/{name}/；多檔依序合併） */
  private readonly srcFiles = ['dat/items-accessory.json', 'dat/items-legacy.json'];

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

  /** 神成神器檔只取 legacy-裝飾 列，其餘 legacy-*（武器／防具）不屬本頁 */
  protected readonly items = computed(() =>
    (this.files.value() ?? []).filter(
      (item) => !isLegacy(item) || item['type'] === LEGACY_DECORATION_TYPE,
    ),
  );

  /** 人造神器／神成神器複選篩選（空集合＝什麼都不選，視同全選顯示全部） */
  protected readonly selectedKinds = signal<ReadonlySet<'人造神器' | '神成神器'>>(new Set());

  /** 點擊選項切換選取：已選則取消、未選則加入（可同時選兩項＝全選） */
  protected toggleKind(kind: '人造神器' | '神成神器'): void {
    this.selectedKinds.update((selected) => {
      const next = new Set(selected);
      if (next.has(kind)) {
        next.delete(kind);
      } else {
        next.add(kind);
      }
      return next;
    });
  }

  /** 項目＋部位中文欄＋神器種類欄（僅供排序／搜尋／篩選；卡片呈現由 renderer 讀原始欄位） */
  protected readonly viewItems = computed(() =>
    this.items().map((item) => ({
      ...item,
      equipText: kamigakariItemEquipText(item['equip']),
      artifactKind: isLegacy(item) ? '神成神器' : '人造神器',
    })),
  );

  /** 顯示清單＝目前篩選結果（未選任何種類＝全選；搜尋／排序由 data-viewer 在此清單上作用） */
  protected readonly visibleItems = computed(() => {
    const selected = this.selectedKinds();
    return selected.size === 0
      ? this.viewItems()
      : this.viewItems().filter(
          (item) => selected.has(item['artifactKind'] as '人造神器' | '神成神器'),
        );
  });

  /** 資料頁設定直接以參數傳入（常駐元件屬性，維持固定參考避免重算） */
  protected readonly searchCfg: DataSearch = {
    placeholder: '搜尋裝飾品…',
    fields: [
      { key: 'name', label: '名稱' },
      { key: 'equipText', label: '部位' },
      { key: 'effect', label: '效果' },
    ],
  };
  protected readonly sortCfg: DataSort = {
    fields: [
      { key: 'cost', label: '價格' },
      { key: 'equipText', label: '部位' },
    ],
    default: { key: 'cost', order: 'asc' },
  };
}