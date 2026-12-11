import { ChangeDetectionStrategy, Component, computed, inject, input, resource } from '@angular/core';
import { ParamMap } from '@angular/router';
import { DataFilesService, describeDataError } from '../../../../app/services/data-files.service';
import { DataSearch, DataSort, DataViewer } from '../../../../app/shared/data-viewer/data-viewer';
import { kamigakariTalentEffectText } from '../../renderers/talent/talent';

function talentCategoryGroup(type: string): string {
  if (type.startsWith('AS-')) return '稱號天賦';
  if (type.startsWith('ancestry-') || type === 'common-ancestry') return '種族天賦';
  return '共通天賦';
}

export function talentTypeOrder(type: string): number {
  if (type === 'common-normal') return 0;
  if (type.startsWith('common-advanced')) return 1;
  if (type === 'common-ancestry') return 2;
  if (type.startsWith('ancestry-')) return 3;
  if (type.startsWith('AS-')) return 4;
  return 5;
}
function talentRangeGroup(range: string): string {
  if (range.startsWith('移動')) return '移動N格';
  if (range.endsWith('格')) return 'N格';
  return range;
}
function talentTargetGroup(target: string): string {
  if (target.includes('格')) return 'N格';
  if (target.endsWith('體')) return 'N體';
  return target;
}

export function talentCostGroups(cost: unknown): string[] {
  const tokens = (Array.isArray(cost) ? cost : cost == null || cost === '' ? [] : [cost])
    .map((v) => String(v ?? '').trim())
    .filter((v) => v !== '');
  if (tokens.length === 0) return [];
  if (tokens.includes('無')) return ['無'];

  const groups = new Set<string>();
  for (const token of tokens) {
    if (token === '奇' || token === '偶' || token === '連號' || token === '對數') groups.add(token);
  }
  if (tokens.length >= 3) groups.add('三骰以上');
  else if (tokens.length === 2) groups.add('二骰');
  else if (tokens.some((t) => t === '連號' || t === '對數' || t === '對骰')) groups.add('二骰');
  else groups.add('一骰');

  return [...groups];
}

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

  /** 顯示清單：附加分組欄位（category／rangeG／targetG／costG，各見對應
   *  talent*Group 函式）供進階搜尋篩選；typeOrder（類別自訂秩，見
   *  talentTypeOrder）供排序；effectText（效果單欄文字：陣列拼接、內嵌格式化
   *  標籤剔除，見 kamigakariTalentEffectText）供關鍵字搜尋 */
  protected readonly items = computed(() =>
    (this.files.value() ?? []).map((item) => ({
      ...item,
      category: talentCategoryGroup(String(item['type'] ?? '')),
      rangeG: talentRangeGroup(String(item['range'] ?? '')),
      targetG: talentTargetGroup(String(item['target'] ?? '')),
      costG: talentCostGroups(item['cost']),
      typeO: talentTypeOrder(String(item['type'] ?? '')),
      effectText: kamigakariTalentEffectText(item['effect']),
    })),
  );
  protected readonly errorText = computed(() => describeDataError(this.files.error()));

  /** 資料頁設定直接以參數傳入（常駐元件屬性，維持固定參考避免重算）。
   *  進階搜尋：空格切詞且須全部命中（keywordMatch 'and'）；`type:common` 等
   *  欄位指定語法（scoped）只搜該欄位，名稱／效果／類別均可指定（效果欄為
   *  effectText：effect 陣列拼接並剔除內嵌格式化標籤，見 kamigakariTalentEffectText）。
   *  篩選項「分類」：以頁面附加的 category 欄位篩選（type 代碼三大分組，
   *  見 talentCategoryGroup）；「時機」：phase 為陣列欄位（一個天賦可有多個
   *  時機），任一時機命中選值即命中；常駐／特殊為戰鬥外時機，其餘依行動輪
   *  順序排列；「代價」：costG 為陣列欄位——無／奇／偶／連號／對數各 token
   *  成組，另依代價數加骰數組（單代價＝一骰、連號／對數或雙代價＝二骰、
   *  三代價以上＝三骰以上），見 talentCostGroups */
  protected readonly searchCfg: DataSearch = {
    placeholder: '搜尋天賦…',
    fields: [
      { key: 'name', label: '名稱' },
      { key: 'effectText', label: '效果' },
      { key: 'type', label: '類別' },
    ],
    keywordMatch: 'and',
    scoped: true,
    advanced: {
      items: [
        {
          kind: 'selection',
          key: 'category',
          label: '分類',
          options: ['共通天賦', '種族天賦', '稱號天賦'],
          multiple: true,
        },
        {
          kind: 'selection',
          key: 'phase',
          label: '時機',
          options: ['開始', '結束', '準備', '攻擊', '防禦', '特殊', '常駐'],
          multiple: true,
        },
        {
          kind: 'selection',
          key: 'rangeG',
          label: '距離',
          options: ['使用者', '接近狀態', '戰鬥地帶', '道具', 'N格', '移動N格', '其他'],
          multiple: true,
        },
        {
          kind: 'selection',
          key: 'targetG',
          label: '目標',
          options: ['使用者', 'N體', 'N格', '範圍', '戰鬥地帶', '其他'],
          multiple: true,
        },
        {
          kind: 'selection',
          key: 'costG',
          label: '代價',
          options: ['無', '奇', '偶', '連號', '對數', '一骰', '二骰', '三骰以上'],
          multiple: true,
        }
      ],
    },
  };
  protected readonly sortCfg: DataSort = {
    fields: [
      { key: 'typeO', label: '類別' },
      { key: 'name', label: '名稱' },
      { key: 'phase', label: '時機' },
    ],
    default: { key: 'typeO', order: 'asc' },
  };
}