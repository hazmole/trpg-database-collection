import { ChangeDetectionStrategy, Component, computed, inject, input, resource, signal } from '@angular/core';
import { ParamMap, Router } from '@angular/router';
import { DataFilesService, describeDataError } from '../../../../app/services/data-files.service';
import { DataSearch, DataSort, DataViewer } from '../../../../app/shared/data-viewer/data-viewer';
import { SelectTab, SelectTabItem } from '../../../../app/shared/select-tab/select-tab';
import { kamigakariItemEquipText } from '../../renderers/item/item';

/** 神成神器檔只取武器類列（與人造神器以子分頁切換並陳） */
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

/** type 首段為 upgrade＝武器追加效果（「追加效果」子分頁的資料來源，自原 weapon-upgrades 頁合并） */
const isUpgrade = (item: Record<string, unknown>) =>
  String(item['type'] ?? '').startsWith('upgrade-');

/** require 陣列→單欄文字（僅供排序／搜尋；渲染器仍讀原始 require 逐列呈現） */
function requireText(value: unknown): string {
  if (!Array.isArray(value)) return '';
  return value.map((r) => String(r ?? '')).join('、');
}

/** 非賣品（cost '-'）的價格排序哨兵：視同最高價，價格排序時落在所有實際價格之後 */
const NO_PRICE = Number.POSITIVE_INFINITY;

/**
 * 價格排序鍵：數字原樣；可解析字串轉數字；'-'（非賣品）取哨兵排最後；
 * 缺值／空值取 -∞ 排最前（與 data-viewer 對缺價格照空字串比較的原有行為一致）。
 */
function sortCostOf(item: Record<string, unknown>): number {
  const cost = item['cost'];
  if (typeof cost === 'number') return cost;
  if (typeof cost === 'string') {
    const text = cost.trim();
    if (text === '') return Number.NEGATIVE_INFINITY;
    const parsed = Number(text);
    if (Number.isFinite(parsed)) return parsed;
    return NO_PRICE;
  }
  return Number.NEGATIVE_INFINITY;
}

/**
 * Kamigakari 武器頁：骨架自行呈現並自行讀檔
 * （dat/items-weapon.json＋dat/items-legacy.json＋dat/items-weapon-upgrade.json），
 * 清單呈現交 app-data-viewer（渲染器 kamigakari_item：weapon 走限制／持握／命中發動／傷害／行動值／價格＋屬性標籤與效果分支、
 * legacy 走神成神器分支、upgrade 走效果值＋價格＋效果分支）。
 * 依 type 末段分頁劍／槍／斧／錘／射擊／魔法（人造、神成與追加效果皆依形狀同歸一頁）；
 * 當前分頁以 URL query 參數 `t` 記錄，無參數或參數找不到對應分頁時回到第一個分頁（劍）。
 * 另讀 dat/items-legacy.json，只取 type＝legacy-劍／槍／斧／錘／射擊／魔法 的列（神成神器類武器）一併顯示。
 * 提供「人造神器／神成神器／追加效果」三子分頁：預設選擇人造神器、必須選擇一項
 * （點擊已選子分頁不取消），點擊另一子分頁切換。人造／神成依 type 首段過濾（legacy-＝神成，其餘＝人造）；
 * 追加效果顯示 dat/items-weapon-upgrade.json 中當前形狀的列（自原 weapon-upgrades 頁合并而來）。
 * 提供排序（價格／效果值）與搜尋（名稱／限制／持握／效果）：價格預設由低至高、非賣品（'-'）排最後，作用於目前分頁＋子分頁結果。
 * require 原始值為陣列、equip 原始值為英文代碼，頁面補中文 requireText／equipText 欄供排序與搜尋比對（渲染器不受影響）；
 * 價格排序採 sortCost 排序鍵（數字原樣、'-' 取哨兵、缺值排最前）。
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
  private readonly srcFiles = [
    'dat/items-weapon.json',
    'dat/items-legacy.json',
    'dat/items-weapon-upgrade.json',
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

  /** 武器池：人造＋神成武器類列（排除追加效果與非武器類的 legacy-* 防具／裝飾） */
  protected readonly items = computed(() =>
    (this.files.value() ?? []).filter(
      (item) =>
        !isUpgrade(item) && (!isLegacy(item) || LEGACY_WEAPON_TYPES.has(String(item['type']))),
    ),
  );

  /** 追加效果池：type 為 upgrade-* 的列（原 weapon-upgrades 頁的資料） */
  protected readonly upgradeItems = computed(() =>
    (this.files.value() ?? []).filter((item) => isUpgrade(item)),
  );

  /** 子分頁清單：固定人造神器／神成神器／追加效果三頁 */
  protected readonly subTabs: SelectTabItem[] = [
    { key: '人造神器', label: '人造神器' },
    { key: '神成神器', label: '神成神器' },
    { key: '追加效果', label: '追加效果' },
  ];

  /** 當前子分頁：預設人造神器、必須選擇一項（無法取消選取），點擊另一項切換 */
  protected readonly activeSubTab = signal<'人造神器' | '神成神器' | '追加效果'>('人造神器');

  /** 點擊子分頁切換（點目前子分頁不成立即無效；僅接受三個固定 key） */
  protected selectSubTab(sub: string): void {
    if (sub === '人造神器' || sub === '神成神器' || sub === '追加效果') {
      this.activeSubTab.set(sub);
    }
  }

  /** 武器視圖項目：＋限制／持握單欄文字＋神器種類欄＋sortCost（僅供排序／搜尋／篩選；卡片呈現由 renderer 讀原始欄位） */
  protected readonly viewItems = computed(() =>
    this.items().map((item) => ({
      ...item,
      requireText: requireText(item['require']),
      equipText: kamigakariItemEquipText(item['equip']),
      sortCost: sortCostOf(item),
      artifactKind: isLegacy(item) ? '神成神器' : '人造神器',
    })),
  );

  /** 追加效果視圖項目：＋空限制／持握欄（與武器搜尋欄位對齊）＋sortCost；無神器種類欄（以 isUpgrade 過濾） */
  protected readonly upgradeViewItems = computed(() =>
    this.upgradeItems().map((item) => ({
      ...item,
      requireText: '',
      equipText: '',
      sortCost: sortCostOf(item),
    })),
  );

  /** type 末段決定分頁（weapon-劍 與 legacy-劍 同歸一頁；未見末段回落劍） */
  private typeTab(item: Record<string, unknown>): string {
    const type = String(item['type'] ?? '');
    const suffix = type.slice(type.lastIndexOf('-') + 1);
    return WEAPON_TAB_KEYS[suffix] ?? this.tabs[0]!.key;
  }

  /** 顯示清單＝目前分頁∩目前子分頁（搜尋／排序由 data-viewer 在此清單上作用）：
   *  追加效果子分頁顯示當前形狀的追加效果列；人造／神成依神器種類欄過濾 */
  protected readonly visibleItems = computed(() => {
    const tab = this.activeTab();
    const sub = this.activeSubTab();
    if (sub === '追加效果') {
      return this.upgradeViewItems().filter((item) => this.typeTab(item) === tab);
    }
    return this.viewItems().filter(
      (item) => this.typeTab(item) === tab && item['artifactKind'] === sub,
    );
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
      { key: 'sortCost', label: '價格' },
      { key: 'value', label: '效果值' },
    ],
    default: { key: 'sortCost', order: 'asc' },
  };
}