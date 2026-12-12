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
 * 《神話創世》法則障礙 renderer（註冊名 `kamigakari_anomaly`）。
 * 逐項移植 sample/anomaly.js（anomalyParser）：
 * - TitleCell（name 逾 8 字縮為 0.9em，sample titleModifyStyle）；
 * - 五個欄位卡（renderBlockCellDOM）：sense（getSenseText：0→不需要，
 *   以／相連）／rating／require（requirement）／dispel／target
 *   （dispel 與 target 於 sample 為固定 70px 寬，這裡以 w70 class 呈現）；
 * - 效果欄 .field（getEffectText）：特殊傷害／懲罰／其他影響Ａ／其他影響Ｂ
 *   （fallout.A／fallout.B），四列恆呈現（值缺時為空）；
 * - desc 存在時：滑鼠移到項目上於右上角浮現 info-box 圖示按鈕，點擊開啟
 *   白底黑字的說明視窗，缺時不渲染。
 * 缺欄一律以空字串處理，不顯示 null／undefined。
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-data-item-kamigakari-anomaly',
  styleUrl: './anomaly.scss',
  templateUrl: './anomaly.html',
})
export class KamigakariAnomalyRenderer implements DataRenderer {
  readonly item = input.required<DataItem>();

  /** 說明視窗開關狀態（item 切換時自動收起） */
  protected readonly descOpen = linkedSignal({
    source: () => this.item(),
    computation: () => false,
  });

  /** 名稱（TitleCell 內文；逾 8 字由模板縮字） */
  protected readonly nameText = computed(() => this.str('name'));

  /** 名稱是否逾 8 字（titleModifyStyle：font-size 0.9em） */
  protected readonly isLongName = computed(() => this.nameText().length > 8);

  /** 感官（getSenseText）：數值逐項轉字串、0→不需要，以／相連 */
  protected readonly senseText = computed(() => {
    const sense = this.item()['sense'];
    if (!Array.isArray(sense)) return '';
    return sense.map((value) => (Number(value) === 0 ? '不需要' : String(value ?? ''))).join('／');
  });

  /** 評級欄（rating） */
  protected readonly ratingText = computed(() => this.str('rating'));

  /** 限制欄（requirement；sample 欄位 class 為 require） */
  protected readonly requirementText = computed(() => this.str('requirement'));

  /** 解除欄（dispel） */
  protected readonly dispelText = computed(() => this.str('dispel'));

  /** 對象欄（target） */
  protected readonly targetText = computed(() => this.str('target'));

  /** 特殊傷害（specialDmg） */
  protected readonly specialDmgText = computed(() => this.str('specialDmg'));

  /** 懲罰（penalty） */
  protected readonly penaltyText = computed(() => this.str('penalty'));

  /** 其他影響Ａ（fallout.A） */
  protected readonly falloutAText = computed(() => this.falloutText('A'));

  /** 其他影響Ｂ（fallout.B） */
  protected readonly falloutBText = computed(() => this.falloutText('B'));

  /** 說明（desc；缺欄時模板隱藏 info-box） */
  protected readonly descTooltip = computed(() => this.str('desc'));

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

  // ── 內部工具 ──

  /** item 頂層欄位字串（缺欄為空字串） */
  private str(key: string): string {
    const value = this.item()[key];
    return value == null ? '' : String(value);
  }

  /** fallout 子欄字串（缺欄或非物件為空字串） */
  private falloutText(key: 'A' | 'B'): string {
    const fallout = this.item()['fallout'];
    if (!fallout || typeof fallout !== 'object') return '';
    const value = (fallout as Record<string, unknown>)[key];
    return value == null ? '' : String(value);
  }
}