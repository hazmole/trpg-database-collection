import { ChangeDetectionStrategy, Component, computed, inject, input, resource } from '@angular/core';
import { ParamMap, Router } from '@angular/router';
import { DataFilesService, describeDataError } from '../../../../app/services/data-files.service';
import { DataSearch, DataSort, DataViewer } from '../../../../app/shared/data-viewer/data-viewer';
import { SelectTab, SelectTabItem } from '../../../../app/shared/select-tab/select-tab';

/** type → 分頁 key：追加效果依武器形狀（鍵與武器頁相同）、神器能力依適用裝備；未見 type 回落第一個分頁 */
const TYPE_TAB_KEYS: Record<string, string> = {
  'upgrade-劍': 'sword',
  'upgrade-槍': 'spear',
  'upgrade-斧': 'axe',
  'upgrade-錘': 'hammer',
  'upgrade-射擊': 'shoot',
  'upgrade-魔法': 'magic',
  'legacyFeat-weapon': 'feat-weapon',
  'legacyFeat-protector': 'feat-protector',
  'legacyFeat-accessory': 'feat-accessory',
  'legacyFeat-common': 'feat-common',
};

/** 非賣品（cost '-'）的價格排序哨兵：視同最高價，價格排序時落在所有實際價格之後 */
const NO_PRICE = Number.POSITIVE_INFINITY;

/** 價格排序鍵：數字原樣；'-'（非賣品）與缺值一律取哨兵（排最後） */
function sortCostOf(item: Record<string, unknown>): number {
  const cost = item['cost'];
  if (typeof cost === 'number') return cost;
  if (typeof cost === 'string' && cost.trim() !== '') {
    const parsed = Number(cost);
    if (Number.isFinite(parsed)) return parsed;
  }
  return NO_PRICE;
}

/**
 * Kamigakari 追加效果＆神器能力頁：骨架自行呈現並自行讀檔
 * （dat/items-weapon-upgrade.json＋dat/items-legacy-feat.json），
 * 清單呈現交 app-data-viewer（渲染器 kamigakari_item：upgrade＝效果值＋價格＋效果、
 * legacyFeat＝僅效果）。
 * 依 type 切分頁：追加效果六形（劍／槍／斧／錘／射擊／魔法，key 與武器頁相同）＋
 * 神器能力四類（武器／防具／裝飾／共通）；當前分頁以 URL query 參數 `t` 記錄，
 * 無參數或參數找不到對應分頁時回到第一個分頁（劍）。
 * 預設照價格由低至高排序，'-'（非賣品）排最後；搜尋比對名稱／效果。
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DataViewer, SelectTab],
  selector: 'app-custom-kamigakari-item-weapon-upgrades',
  styleUrl: './item-weapon-upgrades.scss',
  templateUrl: './item-weapon-upgrades.html',
})
export class KamigakariItemWeaponUpgradesPage {
  readonly name = input.required<string>();

  /** 全域路由 query 參數（CollectionPage 轉傳；t 欄位決定當前分頁） */
  readonly queryMap = input<ParamMap | null>(null);

  private readonly router = inject(Router);

  /** 資料檔（相對 collections/{name}/；多檔依序合併） */
  private readonly srcFiles = ['dat/items-weapon-upgrade.json'];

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

  /** 分頁清單：固定追加效果六形＋神器能力四類共十頁，不隨資料有無增減 */
  protected readonly tabs: SelectTabItem[] = [
    { key: 'sword', label: '劍' },
    { key: 'spear', label: '槍' },
    { key: 'axe', label: '斧' },
    { key: 'hammer', label: '錘' },
    { key: 'shoot', label: '射擊' },
    { key: 'magic', label: '魔法' },
  ];

  /** 當前分頁：query 參數 t 對應之 key；無參數或找不到對應分頁 → 第一個（劍） */
  protected readonly activeTab = computed(() => {
    const t = this.queryMap()?.get('t');
    const tabs = this.tabs;
    return t != null && tabs.some((tab) => tab.key === t) ? t : (tabs[0]?.key ?? '');
  });

  /** type 決定分頁（未見 type 回落劍） */
  private typeTab(item: Record<string, unknown>): string {
    const type = item['type'] == null ? '' : String(item['type']);
    return TYPE_TAB_KEYS[type] ?? this.tabs[0]!.key;
  }

  /** 僅顯示當前分頁的項目，並附 sortCost 排序鍵（'-' 非賣品取哨兵→價格排序排最後） */
  protected readonly visibleItems = computed(() =>
    (this.files.value() ?? [])
      .filter((item) => this.typeTab(item) === this.activeTab())
      .map((item) => ({ ...item, sortCost: sortCostOf(item) })),
  );

  /** 選擇分頁 → 更新 URL 參數 t={tab}（合併保留其他參數；瀏覽器前進／后退同步） */
  protected selectTab(key: string): void {
    if (key === this.activeTab()) return;
    void this.router.navigate([], { queryParams: { t: key }, queryParamsHandling: 'merge' });
  }

  /** 資料頁設定直接以參數傳入（常駐元件屬性，維持固定參考避免重算） */
  protected readonly searchCfg: DataSearch = {
    placeholder: '搜尋追加效果…',
    fields: [
      { key: 'name', label: '名稱' },
      { key: 'effect', label: '效果' },
    ],
  };
  protected readonly sortCfg: DataSort = {
    fields: [
      { key: 'sortCost', label: '價格' },
      { key: 'value', label: '效果值' },
    ],
    default: { key: 'sortCost', order: 'asc' },
  };
}