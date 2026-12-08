import { ChangeDetectionStrategy, Component, computed, inject, input, resource, signal } from '@angular/core';
import { ParamMap, Router } from '@angular/router';
import { DataFilesService, describeDataError } from '../../../../app/services/data-files.service';
import { DataSearch, DataSort, DataViewer } from '../../../../app/shared/data-viewer/data-viewer';
import { SelectTab, SelectTabItem } from '../../../../app/shared/select-tab/select-tab';
import { kamigakariItemEquipText } from '../../renderers/kamigakari-item';

/** 神成神器檔只取武器類列（與人造神器以篩選切換並陳） */
const LEGACY_WEAPON_TYPES = new Set([
  'legacy-劍',
  'legacy-槍',
  'legacy-斧',
  'legacy-錘',
  'legacy-射擊',
  'legacy-魔法',
]);

/** type 末段（武器類型）→ 分頁 key；未見末段回落第一個分頁 */
const WEAPON_TAB_KEYS: Record<string, string> = {
  劍: 'sword',
  槍: 'spear',
  斧: 'axe',
  錘: 'hammer',
  射擊: 'shoot',
  魔法: 'magic',
};

/** type 首段為 legacy＝神成神器（其餘＝人造神器） */
const isLegacy = (item: Record<string, unknown>) =>
  String(item['type'] ?? '').startsWith('legacy-');

/** require 陣列→單欄文字（僅供排序／搜尋；渲染器仍讀原始 require 逐列呈現） */
function requireText(value: unknown): string {
  if (!Array.isArray(value)) return '';
  return value.map((r) => String(r ?? '')).join('、');
}

/**
 * Kamigakari 武器頁：骨架自行呈現並自行讀檔（dat/items-weapon.json），
 * 清單呈現交 app-data-viewer（渲染器 kamigakari_item，weapon 走限制／持握／命中發動／傷害／行動值／價格＋屬性標籤與效果分支）。
 * 依 type 末段分頁劍／槍／斧／錘／射擊／魔法（人造與神成同歸一頁）；當前分頁以 URL query 參數 `t` 記錄，
 * 無參數或參數找不到對應分頁時回到第一個分頁（劍）。
 * 另讀 dat/items-legacy.json，只取 type＝legacy-劍／槍／斧／錘／射擊／魔法 的列（神成神器類武器）一併顯示；
 * 提供「人造神器／神成神器」複選篩選（legacy- 分類＝神成神器，其餘＝人造神器）：
 * 點擊已選選項會取消選取，全部取消（什麼都不選）視同全選、顯示目前分頁的所有項目。
 * 提供排序（價格／限制）與搜尋（名稱／限制／持握／效果）：預設價格由低至高，作用於目前分頁＋篩選結果。
 * require 原始值為陣列、equip 原始值為英文代碼，頁面補中文 requireText／equipText 欄供排序與搜尋比對（渲染器不受影響）。
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DataViewer, SelectTab],
  selector: 'app-custom-kamigakari-item-weapons',
  styleUrl: './item-weapons.scss',
  templateUrl: './item-weapons.html',
})
export class KamigakariItemWeaponsPage {
  readonly name = input.required<string>();

  /** 全域路由 query 參數（CollectionPage 轉傳；t 欄位決定當前分頁） */
  readonly queryMap = input<ParamMap | null>(null);

  private readonly router = inject(Router);

  /** 資料檔（相對 collections/{name}/；多檔依序合併） */
  private readonly srcFiles = ['dat/items-weapon.json', 'dat/items-legacy.json'];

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

  /** 分頁清單：固定劍／槍／斧／錘／射擊／魔法六頁，不隨資料有無增減 */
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

  /** 神成神器檔只取武器類列，其餘 legacy-*（防具／裝飾）不屬本頁 */
  protected readonly items = computed(() =>
    (this.files.value() ?? []).filter(
      (item) => !isLegacy(item) || LEGACY_WEAPON_TYPES.has(String(item['type'])),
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

  /** 項目＋限制／持握單欄文字＋神器種類欄（僅供排序／搜尋／篩選；卡片呈現由 renderer 讀原始欄位） */
  protected readonly viewItems = computed(() =>
    this.items().map((item) => ({
      ...item,
      requireText: requireText(item['require']),
      equipText: kamigakariItemEquipText(item['equip']),
      artifactKind: isLegacy(item) ? '神成神器' : '人造神器',
    })),
  );

  /** type 末段決定分頁（weapon-劍 與 legacy-劍 同歸一頁；未見末段回落劍） */
  private typeTab(item: Record<string, unknown>): string {
    const type = String(item['type'] ?? '');
    const suffix = type.slice(type.lastIndexOf('-') + 1);
    return WEAPON_TAB_KEYS[suffix] ?? this.tabs[0]!.key;
  }

  /** 顯示清單＝目前分頁∩神器篩選（未選任何種類＝全選；搜尋／排序由 data-viewer 在此清單上作用） */
  protected readonly visibleItems = computed(() => {
    const tab = this.activeTab();
    const selected = this.selectedKinds();
    return this.viewItems().filter((item) => {
      if (this.typeTab(item) !== tab) return false;
      return (
        selected.size === 0 || selected.has(item['artifactKind'] as '人造神器' | '神成神器')
      );
    });
  });

  /** 選擇分頁 → 更新 URL 參數 t={tab}（合併保留其他參數；瀏覽器前進／后退同步） */
  protected selectTab(key: string): void {
    if (key === this.activeTab()) return;
    void this.router.navigate([], { queryParams: { t: key }, queryParamsHandling: 'merge' });
  }

  /** 資料頁設定直接以參數傳入（常駐元件屬性，維持固定參考避免重算） */
  protected readonly searchCfg: DataSearch = {
    placeholder: '搜尋武器…',
    fields: [
      { key: 'name', label: '名稱' },
      { key: 'requireText', label: '限制' },
      { key: 'equipText', label: '持握' },
      { key: 'effect', label: '效果' },
    ],
  };
  protected readonly sortCfg: DataSort = {
    fields: [
      { key: 'cost', label: '價格' },
      { key: 'requireText', label: '限制' },
    ],
    default: { key: 'cost', order: 'asc' },
  };
}