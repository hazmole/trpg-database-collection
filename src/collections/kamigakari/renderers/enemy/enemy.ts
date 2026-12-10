import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { DataItem, DataRenderer } from '../../../../app/shared/renderers/data-renderer';

/** 種類代碼→顯示文字（sample enemy.js getCategoryText）；未見代碼回傳空字串 */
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

/** 智能代碼→顯示文字（sample getIntelligentText）；未見代碼回傳空字串 */
const IQ_TEXT: Record<string, string> = {
  low: '低下',
  nrm: '普通',
  hgh: '高',
  cun: '狡猾',
};

/** 感官代碼→顯示文字（sample getSenseText）；未見代碼回傳空字串 */
const SENSE_TEXT: Record<string, string> = {
  nrm: '普通',
  hea: '熱',
  mgc: '魔力',
  fld: '領域',
};

/** 反應代碼→顯示文字（sample getReactionText）；未見代碼回傳空字串 */
const REACT_TEXT: Record<string, string> = {
  hos: '敵對',
  neu: '中立',
  frn: '友好',
  any: '各種',
};

/** 移動代碼→顯示文字（sample getMovementText）；未見代碼回傳空字串 */
const MOVEMENT_TEXT: Record<string, string> = {
  w: '步行',
  s: '游泳',
  f: '飛行',
};

/** 弱點屬性代碼→顯示文字（sample getElementText）；未見代碼回傳空字串 */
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

/** 行動（sample actions 陣列的一筆）：名稱／標籤列／效果列 */
interface EnemyAction {
  name: string;
  tags: string[];
  effects: string[];
}

/** 素材（sample treasures 陣列的一筆）：掉落範圍＋內容文字 */
interface EnemyTreasure {
  range: string;
  content: string;
}

/** 狀態欄（卡面上半的 BlockCell 數值欄）：欄名 class／主值／副值 */
interface EnemyStateCell {
  label: string;
  main: string;
  sub: string | null;
}

/** info／states 的物件形態（缺欄或非物件回傳空物件） */
function recordOf(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

/** 數值化（缺欄／非數值回傳 NaN，呼叫端自行防護） */
function numberOf(value: unknown): number {
  const num = Number(value);
  return Number.isNaN(num) ? NaN : num;
}

/**
 * 《神話創世》敵怪 renderer（註冊名 `kamigakari_enemy`）。
 * 逐項移植 sample/enemy.js（CustomParser.enemy）：
 * - 展開按鈕＋TitleCell（name 逾 8 字縮為 0.9em）＋level 欄（getLvText：Lv.X 附推薦值 ceil(level/5)）；
 * - 種類欄（type 代碼轉中文標籤＋種類圖示）＋知名度／體型欄；
 * - 戰鬥狀態列：命中／迴避／發動／抵抗／看破（副值＝+7 的玩家檢定值）；
 * - 狀態列：行動值（副值＝ceil((speed+5)/3) 的移動值）／生命力／裝甲／結界；
 * - 展開細節（ToggleExpandContent）：Splitter → 其他情報兩列（智能／感官／對話／
 *   反應／移動、弱點）→「行動」TitleRow＋actions 逐筆 →「素材」TitleRow＋treasures
 *   逐筆 → desc 存在時「說明」TitleRow＋內文；
 * - sample 的 onclick 全域 ToggleUtils 改為元件內 signal 狀態。
 * 缺欄一律以空字串處理，不顯示 null／undefined。
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-data-item-kamigakari-enemy',
  styleUrl: './enemy.scss',
  templateUrl: './enemy.html',
})
export class KamigakariEnemyRenderer implements DataRenderer {
  readonly item = input.required<DataItem>();

  /** 細節是否展開（sample 以 onclick ToggleUtils.click 切換，這裡改元件內狀態） */
  protected readonly expanded = signal(false);

  // ── info／states ──

  private readonly info = computed(() => recordOf(this.item()['info']));
  private readonly states = computed(() => recordOf(this.item()['states']));

  /** 名稱（TitleCell 內文；逾 8 字由模板縮字） */
  protected readonly nameText = computed(() => this.str('name'));

  /** 知名度（info.fame） */
  protected readonly fameText = computed(() => this.infoStr('fame'));

  /** 體型（info.size） */
  protected readonly sizeText = computed(() => this.infoStr('size'));

  /** 種類（type 代碼，圖示與底色 class 用） */
  protected readonly type = computed(() => this.str('type'));

  /** 種類中文標籤（getCategoryText） */
  protected readonly categoryText = computed(() => CATEGORY_TEXT[this.type()] ?? '');

  /** 等級欄（getLvText）：Lv.X 附推薦值 ceil(level/5) */
  protected readonly levelText = computed(() => {
    const level = numberOf(this.item()['level']);
    if (Number.isNaN(level)) return '';
    return `Lv.${level} (${Math.ceil(level / 5)})`;
  });

  /** 戰鬥狀態欄：p_hit／p_evd／m_hit／m_evd／s_evd，副值＝值+7（玩家檢定值） */
  protected readonly battleStateCells = computed<EnemyStateCell[]>(() => {
    const cells: EnemyStateCell[] = [];
    for (const key of ['p_hit', 'p_evd', 'm_hit', 'm_evd', 's_evd']) {
      const value = numberOf(this.states()[key]);
      if (Number.isNaN(value)) continue;
      cells.push({ label: key, main: String(value), sub: `(${value + 7})` });
    }
    return cells;
  });

  /** 行動值欄：副值＝ceil((speed+5)/3)（移動值） */
  protected readonly speedCell = computed<EnemyStateCell | null>(() => {
    const value = numberOf(this.states()['speed']);
    if (Number.isNaN(value)) return null;
    return {
      label: 'speed',
      main: String(value),
      sub: `(${Math.ceil((value + 5) / 3)})`,
    };
  });

  /** 生命力欄 */
  protected readonly healthText = computed(() => this.stateText('hp'));

  /** 裝甲欄 */
  protected readonly phyArmorText = computed(() => this.stateText('p_armor'));

  /** 結界欄 */
  protected readonly mgcArmorText = computed(() => this.stateText('m_armor'));

  // ── 其他情報（展開細節上半） ──

  /** 智能（getIntelligentText） */
  protected readonly iqText = computed(() => IQ_TEXT[this.infoStr('iq')] ?? '');

  /** 感官（getSenseText） */
  protected readonly senseText = computed(() => SENSE_TEXT[this.infoStr('sense')] ?? '');

  /** 對話（getCommunicateText）：true→可能、false→不可 */
  protected readonly commText = computed(() => {
    const comm = this.info()['comm'];
    if (comm === true) return '可能';
    if (comm === false) return '不可';
    return '';
  });

  /** 反應（getReactionText） */
  protected readonly reactText = computed(() => REACT_TEXT[this.infoStr('react')] ?? '');

  /** 移動（getMovementsText）：代碼轉中文，多項以、相接 */
  protected readonly movementText = computed(() =>
    this.infoList('movement').map((m) => MOVEMENT_TEXT[m] ?? '').join('、'),
  );

  /** 弱點（getWeaknessText）：空清單→『無』；其餘逐項以［］包住相連 */
  protected readonly weaknessText = computed(() => {
    const weakness = this.infoList('weakness');
    if (weakness.length === 0) return '無';
    return weakness.map((n) => `［${ELEMENT_TEXT[n] ?? ''}］`).join('');
  });

  // ── 行動／素材（展開細節中段） ──

  /** 行動清單（actions 陣列逐筆規整；非物件項略過） */
  protected readonly actions = computed<EnemyAction[]>(() => {
    const actions = this.item()['actions'];
    if (!Array.isArray(actions)) return [];
    return actions.flatMap((entry) => {
      const rec = entry && typeof entry === 'object' ? (entry as Record<string, unknown>) : null;
      if (!rec) return [];
      return [
        {
          name: rec['name'] == null ? '' : String(rec['name']),
          tags: this.toStringList(rec['tags']),
          effects: this.toStringList(rec['effect']),
        },
      ];
    });
  });

  /** 素材清單（treasures 陣列逐筆規整；有 effect 且 value 時附效果／價格明細） */
  protected readonly treasures = computed<EnemyTreasure[]>(() => {
    const treasures = this.item()['treasures'];
    if (!Array.isArray(treasures)) return [];
    return treasures.flatMap((entry) => {
      const rec = entry && typeof entry === 'object' ? (entry as Record<string, unknown>) : null;
      if (!rec) return [];
      const name = rec['name'] == null ? '' : String(rec['name']);
      const effect = rec['effect'] == null ? '' : String(rec['effect']);
      const value = numberOf(rec['value']);
      let content = name;
      if (effect && !Number.isNaN(value)) {
        // sample 原式 `(entry.cost)? entry.cost: (entry.cost == 5? 3000: 500*value)G`：
        // 內層 cost==5 恆不成立（外層已判無值），等價取 500×效果值
        const cost = rec['cost'] ?? `${500 * value}G`;
        content += ` ／ ${effect}：${cost}（效果值 ${value}）`;
      }
      return [{ range: rec['range'] == null ? '' : String(rec['range']), content }];
    });
  });

  /** 說明（desc；缺欄時模板隱藏該區塊） */
  protected readonly descText = computed(() => this.str('desc'));

  protected toggleExpanded(): void {
    this.expanded.update((value) => !value);
  }

  // ── 內部工具 ──

  /** item 頂層欄位字串（缺欄為空字串） */
  private str(key: string): string {
    const value = this.item()[key];
    return value == null ? '' : String(value);
  }

  /** info 欄位字串（缺欄為空字串） */
  private infoStr(key: string): string {
    const value = this.info()[key];
    return value == null ? '' : String(value);
  }

  /** states 數值欄字串（缺欄為空字串） */
  private stateText(key: string): string {
    const value = this.states()[key];
    return value == null ? '' : String(value);
  }

  /** info 欄位→字串清單（單字串視成一項；陣列逐項轉字串） */
  private infoList(key: string): string[] {
    return this.toStringList(this.info()[key]);
  }

  /** 任意值→字串清單（null／缺欄為空陣列；單字串視成一項；陣列逐項轉字串） */
  private toStringList(value: unknown): string[] {
    if (value == null) return [];
    const list = Array.isArray(value) ? value : [value];
    return list.map((entry) => String(entry ?? ''));
  }
}