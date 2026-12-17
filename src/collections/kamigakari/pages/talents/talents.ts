import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ParamMap } from '@angular/router';
import { DataSearch, DataSort, DataViewer } from '../../../../app/shared/data-viewer/data-viewer';
import { useCollectionFiles } from '../../../../app/shared/utils/collection-page-helpers';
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

/** Kamigakari all-talents search page combining facet, ancestry, and common talents. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DataViewer],
  selector: 'app-custom-kamigakari-talents',
  templateUrl: './talents.html',
})
export class KamigakariTalentsPage {
  readonly name = input.required<string>();

  /** 全域路由 query 參數（CollectionPage 轉傳；本頁不分頁未使用，依契約仍須宣告） */
  readonly queryMap = input<ParamMap | null>(null);

  private readonly fileState = useCollectionFiles(this.name, [
    'dat/talents-facet.json',
    'dat/talents-ancestry.json',
    'dat/talents-common.json',
  ]);
  protected readonly files = this.fileState.resource;

  /** Precomputes grouped filter keys, custom type sort rank, and stripped effect text. */
  protected readonly items = computed(() =>
    this.fileState.items().map((item) => ({
      ...item,
      category: talentCategoryGroup(String(item['type'] ?? '')),
      rangeG: talentRangeGroup(String(item['range'] ?? '')),
      targetG: talentTargetGroup(String(item['target'] ?? '')),
      costG: talentCostGroups(item['cost']),
      typeO: talentTypeOrder(String(item['type'] ?? '')),
      effectText: kamigakariTalentEffectText(item['effect']),
    })),
  );
  protected readonly errorText = this.fileState.error;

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