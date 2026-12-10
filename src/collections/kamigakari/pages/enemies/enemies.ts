import { ChangeDetectionStrategy, Component, computed, inject, input, resource } from '@angular/core';
import { ParamMap } from '@angular/router';
import { DataFilesService, describeDataError } from '../../../../app/services/data-files.service';
import { DataSearch, DataSort, DataViewer } from '../../../../app/shared/data-viewer/data-viewer';

/** 種類代碼→中文標籤（與 kamigakari_enemy 渲染器的 CATEGORY_TEXT 同值；進階搜尋篩選用） */
const CATEGORY_TEXT: Record<string, string> = {
  humanoid: '人型',
  beast: '魔獸',
  insect: '怪蟲',
  plant: '植物',
  machine: '機械',
  undead: '不死',
  eudemon: '幻獸',
  demon: '混沌',
};

/** 智能代碼→中文標籤（與渲染器的 IQ_TEXT 同值） */
const IQ_TEXT: Record<string, string> = {
  low: '低下',
  nrm: '普通',
  hgh: '高',
  cun: '狡猾',
};

/** 反應代碼→中文標籤（與渲染器的 REACT_TEXT 同值） */
const REACT_TEXT: Record<string, string> = {
  hos: '敵對',
  neu: '中立',
  frn: '友好',
  any: '各種',
};

/** 移動代碼→中文標籤（與渲染器的 MOVEMENT_TEXT 同值） */
const MOVEMENT_TEXT: Record<string, string> = {
  w: '步行',
  s: '游泳',
  f: '飛行',
};

/** 弱點屬性代碼→中文標籤（與渲染器的 ELEMENT_TEXT 同值） */
const ELEMENT_TEXT: Record<string, string> = {
  fir: '火炎',
  cld: '寒氣',
  ele: '電擊',
  mag: '磁力',
  wnd: '風壓',
  fls: '閃光',
  poi: '魔毒',
  ill: '幻覺',
};

/**
 * 種類排序自訂秩：人型→魔獸→怪蟲→植物→機械→不死→幻獸→混沌
 * （與 CATEGORY_TEXT 鍵同序；未見代碼排所有已知種類之後）。
 */
const CATEGORY_ORDER = ['humanoid', 'beast', 'insect', 'plant', 'machine', 'undead', 'eudemon', 'demon'];

function categoryOrder(value: unknown): number {
  const index = CATEGORY_ORDER.indexOf(String(value ?? ''));
  return index === -1 ? CATEGORY_ORDER.length : index;
}

/** 代碼清單→中文標籤清單（單字串視成一項；陣列逐項轉；未知代碼保留原值） */
function codeLabels(value: unknown, texts: Record<string, string>): string[] {
  if (value == null) return [];
  const list = Array.isArray(value) ? value : [value];
  return list.map((entry) => {
    const code = String(entry ?? '');
    return texts[code] ?? code;
  });
}

/** 出典欄（source）轉字串（缺欄為空字串） */
function sourceText(value: unknown): string {
  return value == null ? '' : String(value);
}

/** 任意值→字串（陣列以、相連；供搜尋欄比對） */
function joinText(value: unknown): string {
  if (value == null) return '';
  const list = Array.isArray(value) ? value : [value];
  return list.map((entry) => String(entry ?? '')).join('、');
}

/**
 * actions 陣列→單欄文字（行動名稱／標籤／效果全部相連；僅供關鍵字搜尋比對，
 * 渲染器仍讀原始 actions 逐筆呈現）。
 */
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

/** info 欄位字串（缺欄為空字串） */
function infoText(item: Record<string, unknown>, key: string): string {
  const info = item['info'];
  const rec = info && typeof info === 'object' ? (info as Record<string, unknown>) : {};
  const value = rec[key];
  return value == null ? '' : String(value);
}

/** states 數值欄數值化（缺欄／非數值回傳 null；排序用） */
function stateNumber(item: Record<string, unknown>, key: string): number | null {
  const states = item['states'];
  const rec = states && typeof states === 'object' ? (states as Record<string, unknown>) : {};
  const num = Number(rec[key]);
  return Number.isFinite(num) ? num : null;
}

/** level 數值化（缺欄／非數值視同 0；預排序的第二鍵用） */
function levelOf(item: unknown): number {
  const rec = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
  const num = Number(rec['level']);
  return Number.isFinite(num) ? num : 0;
}

/**
 * Kamigakari 敵人搜尋器頁（GM 資料）：讀 dat/enemies.json，清單呈現交
 * app-data-viewer（渲染器 kamigakari_enemy）。不分頁，以搜尋＋排序＋進階搜尋瀏覽。
 * 提供派生欄位供篩選與搜尋：category（種類中文）、iq／react（智能／反應中文）、
 * movements／weaknesses（移動／弱點中文陣列，任一選值命中即命中）、groupText
 * （isGroup→xｎ／單體）、aliasText／actionsText（別名／行動單欄文字）、
 * categoryO（種類排序自訂秩，見 CATEGORY_ORDER）、sortFame／sortHp（知名度／
 * 生命力排序鍵，states／info 巢狀欄提為頂層）。
 * 進階搜尋：種類／出典／智能／反應／移動／弱點／群體（皆多選 selection）＋等級／
 * 生命力（range 區間）；關鍵字空格切詞且須全部命中，`欄位:關鍵字` 語法（scoped）
 * 只搜該欄位。
 * 排序：類型（自訂秩：人型→魔獸→怪蟲→植物→機械→不死→幻獸→混沌）／等級／
 * 知名度／生命力，預設類型自訂秩由低至高。資料預排序（類型自訂秩→等級）
 * 搭配 DataViewer 的穩定排序達成第二優先順位：排序 key 為類型時同類型內
 * 依等級；排序 key 為其他欄位時同值內依類型（再依等級）。
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DataViewer],
  selector: 'app-custom-kamigakari-enemies',
  styleUrl: './enemies.scss',
  templateUrl: './enemies.html',
})
export class KamigakariEnemiesPage {
  readonly name = input.required<string>();

  /** 全域路由 query 參數（CollectionPage 轉傳；本頁不分頁未使用，依契約仍須宣告） */
  readonly queryMap = input<ParamMap | null>(null);

  /** 資料檔（相對 collections/{name}/） */
  private readonly srcFiles = ['dat/enemies.json'];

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

  /** 顯示清單：附加派生欄位（各見上方函式與註解）供進階搜尋篩選、關鍵字搜尋與排序。
   *  預排序（類型自訂秩→等級）：DataViewer 的單鍵排序為穩定排序（同值保持來源順序），
   *  故同分時自然以此順序當第二優先順位——排序 key 為類型時第二優先為等級；
   *  排序 key 為其他欄位（等級／知名度／生命力）時第二優先為類型（再為等級）。 */
  protected readonly items = computed(() =>
    (this.files.value() ?? [])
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
  protected readonly errorText = computed(() => describeDataError(this.files.error()));

  /** 資料頁設定直接以參數傳入（常駐元件屬性，維持固定參考避免重算）。
   *  進階搜尋：種類／出典／智能／反應／移動／弱點／群體（皆多選，欄位值為
   *  陣列時任一元素命中即命中）、等級／生命力（數值區間）；
   *  項目間預設 AND（全部條件都要命中），視窗內可切換 OR。 */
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