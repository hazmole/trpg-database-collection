import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ParamMap } from '@angular/router';
import { DataSearch, DataSort, DataViewer } from '../../../../app/shared/data-viewer/data-viewer';
import { useCollectionFiles } from '../../../../app/shared/utils/collection-page-helpers';
import {
  CATEGORY_TEXT,
  ELEMENT_TEXT,
  IQ_TEXT,
  MOVEMENT_TEXT,
  REACT_TEXT,
} from '../../utils/kamigakari-dicts';

/** Custom sort order for enemy categories; unknown categories sort last. */
const CATEGORY_ORDER = ['humanoid', 'beast', 'insect', 'plant', 'machine', 'undead', 'eudemon', 'demon'];

function categoryOrder(value: unknown): number {
  const index = CATEGORY_ORDER.indexOf(String(value ?? ''));
  return index === -1 ? CATEGORY_ORDER.length : index;
}

function codeLabels(value: unknown, texts: Record<string, string>): string[] {
  if (value == null) return [];
  const list = Array.isArray(value) ? value : [value];
  return list.map((entry) => {
    const code = String(entry ?? '');
    return texts[code] ?? code;
  });
}

function sourceText(value: unknown): string {
  return value == null ? '' : String(value);
}

function joinText(value: unknown): string {
  if (value == null) return '';
  const list = Array.isArray(value) ? value : [value];
  return list.map((entry) => String(entry ?? '')).join('、');
}

/** Flattens enemy actions (name, tags, effect) into a single searchable string. */
function actionsText(value: unknown): string {
  if (!Array.isArray(value)) return '';
  return value
    .flatMap((entry) => {
      const rec = entry && typeof entry === 'object' ? (entry as Record<string, unknown>) : null;
      if (!rec) return [];
      return [rec['name'], rec['tags'], rec['effect']].map((v) => joinText(v));
    })
    .filter((text) => text !== '')
    .join('、');
}

function infoText(item: Record<string, unknown>, key: string): string {
  const info = item['info'];
  const rec = info && typeof info === 'object' ? (info as Record<string, unknown>) : {};
  const value = rec[key];
  return value == null ? '' : String(value);
}

function stateNumber(item: Record<string, unknown>, key: string): number | null {
  const states = item['states'];
  const rec = states && typeof states === 'object' ? (states as Record<string, unknown>) : {};
  const num = Number(rec[key]);
  return Number.isFinite(num) ? num : null;
}

function levelOf(item: unknown): number {
  const rec = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
  const num = Number(rec['level']);
  return Number.isFinite(num) ? num : 0;
}

/** Kamigakari enemy searcher page with advanced multi-criteria filtering and secondary level sorting. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DataViewer],
  selector: 'app-custom-kamigakari-enemies',
  templateUrl: './enemies.html',
})
export class KamigakariEnemiesPage {
  readonly name = input.required<string>();

  /** 全域路由 query 參數（CollectionPage 轉傳；本頁不分頁未使用，依契約仍須宣告） */
  readonly queryMap = input<ParamMap | null>(null);

  private readonly fileState = useCollectionFiles(this.name, ['dat/enemies.json']);
  protected readonly files = this.fileState.resource;

  /** Pre-sorted by category rank then level so DataViewer's stable sort preserves secondary order. */
  protected readonly items = computed(() =>
    this.fileState
      .items()
      .map((item) => {
        const rec = item as Record<string, unknown>;
        const info = rec['info'] && typeof rec['info'] === 'object' ? (rec['info'] as Record<string, unknown>) : {};
        return {
          ...item,
          category: CATEGORY_TEXT[String(rec['type'] ?? '')] ?? String(rec['type'] ?? ''),
          categoryO: categoryOrder(rec['type']),
          source: sourceText(rec['source']),
          iq: IQ_TEXT[infoText(rec, 'iq')] ?? infoText(rec, 'iq'),
          react: REACT_TEXT[infoText(rec, 'react')] ?? infoText(rec, 'react'),
          movements: codeLabels(info['movement'], MOVEMENT_TEXT),
          weaknesses: codeLabels(info['weakness'], ELEMENT_TEXT),
          groupText: rec['isGroup'] === true ? 'xｎ' : '單體',
          aliasText: joinText(rec['alias']),
          actionsText: actionsText(rec['actions']),
          sortFame: Number.isFinite(Number(info['fame'])) ? Number(info['fame']) : null,
          sortHp: stateNumber(rec, 'hp'),
        };
      })
      .sort((a, b) => a.categoryO - b.categoryO || levelOf(a) - levelOf(b)),
  );
  protected readonly errorText = this.fileState.error;

  protected readonly searchCfg: DataSearch = {
    placeholder: '搜尋敵人…',
    fields: [
      { key: 'name', label: '名稱' },
      { key: 'aliasText', label: '別名' },
      { key: 'actionsText', label: '行動' },
      { key: 'desc', label: '說明' },
    ],
    keywordMatch: 'and',
    scoped: true,
    advanced: {
      items: [
        {
          kind: 'selection',
          key: 'category',
          label: '種類',
          options: ['人型', '魔獸', '怪蟲', '植物', '機械', '不死', '幻獸', '混沌'],
          multiple: true,
        },
        {
          kind: 'selection',
          key: 'source',
          label: '出典',
          options: ['basic', 'ex-原初', 'ex-機神', 'ex-熾火', 'ex-神魂'],
          multiple: true,
        },
        {
          kind: 'selection',
          key: 'iq',
          label: '智能',
          options: ['低下', '普通', '高', '狡猾'],
          multiple: true,
        },
        {
          kind: 'selection',
          key: 'react',
          label: '反應',
          options: ['敵對', '中立', '友好', '各種'],
          multiple: true,
        },
        {
          kind: 'selection',
          key: 'movements',
          label: '移動',
          options: ['步行', '游泳', '飛行'],
          multiple: true,
        },
        {
          kind: 'selection',
          key: 'weaknesses',
          label: '弱點',
          options: ['火炎', '寒氣', '電擊', '磁力', '風壓', '閃光', '魔毒', '幻覺'],
          multiple: true,
        },
        {
          kind: 'selection',
          key: 'groupText',
          label: '群體',
          options: ['xｎ', '單體'],
        },
        { kind: 'range', key: 'level', label: '等級', min: 1, max: 20 },
        { kind: 'range', key: 'sortHp', label: '生命力' },
      ],
    },
  };
  protected readonly sortCfg: DataSort = {
    fields: [
      { key: 'categoryO', label: '類型' },
      { key: 'level', label: '等級' },
      { key: 'sortFame', label: '知名度' },
      { key: 'sortHp', label: '生命力' },
    ],
    default: { key: 'categoryO', order: 'asc' },
  };
}