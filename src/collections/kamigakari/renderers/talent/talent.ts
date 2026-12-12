import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  computed,
  input,
  linkedSignal,
} from '@angular/core';
import { DataItem, DataRenderer } from '../../../../app/shared/renderers/data-renderer';

/**
 * 天賦類別顯示文字（sample/talent-renderer.js 之 getCategoryText）：
 * type 代碼轉中文標籤，如 common-advanced5 → 高等-5等、innate → 潛在特性。
 * 渲染器 tag 與頁面分頁標籤共用此對應表。
 */
export function kamigakariTalentCategoryLabel(type: string): string {
  const parts = type.split('-');
  switch (parts[0]) {
    case 'boss':
      parts[0] = 'BOSS';
      break;
    case 'innate':
      parts[0] = '潛在特性';
      break;
    case 'ancestry':
      parts[0] = '種族';
      break;
    case 'AS':
      parts[0] = '稱號';
      break;
    case 'common':
      switch (parts[1]) {
        case 'ancestry':
          parts[0] = '共通種族';
          parts.length = 1;
          break;
        case 'normal':
          parts[0] = '共通';
          parts.length = 1;
          break;
        case 'advanced5':
          parts[0] = '高等';
          parts[1] = '5等';
          break;
        case 'advanced10':
          parts[0] = '高等';
          parts[1] = '10等';
          break;
        case 'advanced15':
          parts[0] = '高等';
          parts[1] = '15等';
          break;
        case 'advanced20':
          parts[0] = '高等';
          parts[1] = '20等';
          break;
      }
      break;
  }
  return parts.join('-');
}

/**
 * 渲染器支援的內行格式化標籤（Angular 預設 [innerHTML] sanitizer 亦保留這些標籤）：
 * desc tooltip（CSS content: attr() 無法算繪標記）與關鍵字搜尋衍文字為純文字情境，
 * 須先剔除，否則會顯示原始標記。僅比對這組固定標籤，不致誤傷資料中的
 * 「<」「>」比較文字。
 */
const INLINE_FORMAT_TAG_RE = /<\/?(?:b|strong|i|em|u|br)\s*\/?>/gi;

/**
 * 效果單欄文字（供關鍵字搜尋，talents／common-talents／boss-talents 三頁共用）：
 * effect 陣列以空白拼接、字串原樣（缺欄為空字串），並剔除內行格式化標籤。
 * 搜尋核心（search.ts termHitsValue）跳過陣列值且以原始字串部分比對，陣列效果
 * 須拼接為單欄文字方能參與搜尋，內嵌 <b> 標籤則會干擾跨標籤邊界的詞命中。
 * 渲染器仍讀原始 effect 以 HTML 算繪，不受影響。
 */
export function kamigakariTalentEffectText(value: unknown): string {
  const list = Array.isArray(value) ? value : value == null || value === '' ? [] : [value];
  return list
    .map((entry) => String(entry ?? ''))
    .filter((entry) => entry !== '')
    .map((entry) => entry.replace(INLINE_FORMAT_TAG_RE, ''))
    .join(' ');
}

/**
 * 《神話創世》天賦 renderer（註冊名 `kamigakari_talent`）。
 * 逐項移植 sample/talent-renderer.js（CustomParser.talent）：
 * - TitleCell：tag＝getCategoryText（type 代碼轉中文標籤）、
 *   title＝getName（書籤 ●/◎/※＋天賦名；名稱逾 8 字縮小為 0.9em）；
 * - 四個 BlockCell 欄：時機 phase.join('/')、距離 range、
 *   對象 getFmtTarget（全形括號拆行）、代價 cost.join('、')，
 *   欄名（時機／距離／對象／代價）由樣式 :before 產生；
 * - Field＝getEffect：effect 陣列逐項、字串依換行拆行，每行一列；
 *   每列以 [innerHTML] 算繪——資料可內嵌內行格式化標籤（<b>/<strong>/<i>/<em>/<u>/<br>，
 *   Angular 預設 sanitization 保留、其餘標記剔除），標籤不得跨換行（字串依換行拆列）；
 *   name 與 BlockCell 欄仍為純文字；
 * - desc 存在時：滑鼠移到項目上於右上角浮現 info-box 圖示按鈕，點擊開啟
 *   白底黑字的說明視窗（純文字算繪，資料內嵌的格式化標籤予以剔除）。
 * 缺欄一律以空字串處理，不顯示 null／undefined。
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-data-item-kamigakari-talent',
  styleUrl: './talent.scss',
  templateUrl: './talent.html',
})
export class KamigakariTalentRenderer implements DataRenderer {
  readonly item = input.required<DataItem>();

  /** 說明視窗開關狀態（item 切換時自動收起） */
  protected readonly descOpen = linkedSignal({
    source: () => this.item(),
    computation: () => false,
  });

  /** 天賦名（缺欄為空字串） */
  protected readonly name = computed(() => this.str('name'));

  /** 名稱逾 8 字 → 0.9em（sample titleModifyStyle 之 inline style） */
  protected readonly nameFontSize = computed(() =>
    this.name().length > 8 ? '0.9em' : null,
  );

  /** 書籤圖示（sample getName）：isLimit=1 → ●；isLimit=2 → ◎；isDefault → ※；否則空白佔位 */
  protected readonly prefixIcon = computed(() => {
    const item = this.item();
    // 採 sample 寬鬆比對（isLimit==1／==2）之等價寫法：數值化後比對；
    // false／缺欄數值化後為 0／NaN，恆不命中
    const limit = Number(item['isLimit']);
    if (limit === 1) return '●';
    if (limit === 2) return '◎';
    if (item['isDefault'] === true) return '※';
    return '';
  });

  /** 類別：type 代碼轉中文標籤（對應表見 kamigakariTalentCategoryLabel） */
  protected readonly categoryText = computed(() => kamigakariTalentCategoryLabel(this.str('type')));

  /** 發動條件：多項以 / 相隔（sample talent.phase.join('/')） */
  protected readonly phaseText = computed(() => this.strList('phase').join('/'));

  /** 距離（原樣显示） */
  protected readonly rangeText = computed(() => this.str('range'));

  /** 對象（sample getFmtTarget）：含全形括號時拆為本體＋（括號內容）兩列 */
  protected readonly target = computed(() => {
    const parts = this.str('target').split(/[（）]/);
    return { main: parts[0] ?? '', paren: parts.length > 1 ? parts[1] : null };
  });

  /** 代價：多項以、相隔（sample talent.cost.join('、')） */
  protected readonly costText = computed(() => this.strList('cost').join('、'));

  /** 效果（sample getEffect）：陣列逐項、字串依換行拆行，每行一列；
   *  模板以 [innerHTML] 逐列算繪（支援內嵌格式化標籤，見元件註解）。
   *  "" 空字串項（段間佔位）保留為空列，由樣式 .effect-line:empty 占一行高呈現空行效果 */
  protected readonly effectLines = computed(() => {
    const value = this.item()['effect'];
    if (value == null) return [];
    const list = Array.isArray(value) ? value : String(value).split('\n');
    return list.map((entry) => String(entry ?? ''));
  });

  /**
   * desc 說明文字：字串原樣；
   * 陣列逐條（含頁碼者標【頁碼】前綴）以換行拼接，於說明視窗中配合 pre-line 顯示。
   * 說明視窗以純文字算繪，資料內嵌的格式化標籤予以剔除。
   */
  protected readonly descTooltip = computed(() => {
    const desc = this.item()['desc'];
    if (desc == null) return '';
    let text: string;
    if (typeof desc === 'string') {
      text = desc;
    } else if (!Array.isArray(desc)) {
      text = String(desc);
    } else {
      text = desc
        .filter((entry) => entry != null && entry !== '')
        .map((entry) => {
          if (entry && typeof entry === 'object' && 'text' in entry) {
            const rec = entry as Record<string, unknown>;
            const page = Number(rec['page']) || 0;
            return page ? `【${page}】${String(rec['text'] ?? '')}` : String(rec['text'] ?? '');
          }
          return String(entry);
        })
        .join('\n');
    }
    return text.replace(INLINE_FORMAT_TAG_RE, '');
  });

  protected readonly openDesc = (): void => {
    if (this.descTooltip()) this.descOpen.set(true);
  };

  protected readonly closeDesc = (): void => {
    this.descOpen.set(false);
  };

  /** 點擊覆蓋層空白處關閉（視窗面板內的點擊不關閉） */
  protected readonly onDescOverlayClick = (event: MouseEvent): void => {
    if (event.target === event.currentTarget) this.closeDesc();
  };

  @HostListener('window:keydown.escape')
  protected onEscape(): void {
    if (this.descOpen()) this.closeDesc();
  }

  private str(key: string): string {
    const value = this.item()[key];
    return value == null ? '' : String(value);
  }

  /** 欄位 → 字串清單（單字串視成一項；陣列逐項轉字串並略過空白項） */
  private strList(key: string): string[] {
    const value = this.item()[key];
    if (value == null || value === '') return [];
    const list = Array.isArray(value) ? value : [String(value)];
    return list.map((entry) => String(entry ?? '')).filter((entry) => entry.trim() !== '');
  }
}