import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { DataItem, DataRenderer } from '../../../../app/shared/renderers/data-renderer';

/**
 * 《神話創世》NPC 卡 renderer（註冊名 `kamigakari_npc`）。
 * 逐項移植 sample/npc-card.js（npcParser）：
 * - TitleCell：name（getName 原樣顯示）；
 * - InfoCell：職業 occupation／種族 ancestry／年齡 ages／性別 gender
 *   四個 entry（欄名以 <b> 呈現，值原樣顯示）；
 * - BodyCell：portrait 立繪 img.portrait（src＝kamigakari/ 前綴＋image 欄位值，
 *   相對於網站根解析；缺欄時不顯示 img）＋quote 語錄＋description 說明
 *   （desc 陣列逐項一段 <p>、單一字串一段；缺欄不顯示區塊）。
 * 缺欄一律以空字串處理，不顯示 null／undefined。
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-data-item-kamigakari-npc-card',
  styleUrl: './npc-card.scss',
  templateUrl: './npc-card.html',
})
export class KamigakariNpcCardRenderer implements DataRenderer {
  readonly item = input.required<DataItem>();

  /** NPC 名（sample getName；原樣顯示） */
  protected readonly nameText = computed(() => this.str('name'));

  /** 職業（itemData.occupation） */
  protected readonly occupationText = computed(() => this.str('occupation'));

  /** 種族（itemData.ancestry） */
  protected readonly ancestryText = computed(() => this.str('ancestry'));

  /** 年齡（itemData.ages） */
  protected readonly agesText = computed(() => this.str('ages'));

  /** 性別（itemData.gender） */
  protected readonly genderText = computed(() => this.str('gender'));

  /** 立繪（itemData.image；有值時加 kamigakari/ 前綴——資源位於 public/kamigakari/，
   *  部署時以網站根服務，故 src 相對於根解析；缺欄為空字串、不顯示 img） */
  protected readonly imageSrc = computed(() => {
    const image = this.str('image');
    return image === '' ? '' : `kamigakari/${image}`;
  });

  /** 語錄（itemData.quote） */
  protected readonly quoteText = computed(() => this.str('quote'));

  /** 說明（itemData.desc）：陣列逐項一段、單一字串一段（略過空白項）；缺欄為空清單 */
  protected readonly descLines = computed(() => {
    const value = this.item()['desc'];
    if (value == null || value === '') return [];
    const list = Array.isArray(value) ? value : [value];
    return list.map((entry) => String(entry ?? '')).filter((entry) => entry !== '');
  });

  /** item 頂層欄位字串（缺欄為空字串） */
  private str(key: string): string {
    const value = this.item()[key];
    return value == null ? '' : String(value);
  }
}