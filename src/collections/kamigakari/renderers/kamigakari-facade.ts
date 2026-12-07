import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { DataItem, DataRenderer } from '../../../app/shared/renderers/data-renderer';

/** 起始道具列（规整后）：label 存在时整列为纯说明（sample getItemDOM 分支顺序：effect→label→name） */
interface FacadeItemRow {
  name: string;
  effect: string;
  label: string;
}

/**
 * 《神話創世》表職業（facade）renderer（註冊名 `kamigakari_facade`）。
 * 逐項移植 sample/facades.js（facadeParser）：
 * - TitleCell＝getName：icon 前綴＋表職業名（icon 缺空時加 IndentSpace 縮排佔位）；
 * - content-group＝描述（description desc）→ 特徵標題／內容 → 「起始道具」→ items 逐列 content；
 * - 特徵標題：feat 為物件且有 name 時用之，否則《特徵》（本資料 feat 為字串，故恆為後者）；
 *   特徵內容：物件取 effect（缺欄回退原字串），字串原樣；
 * - 起始道具三分支：有 effect＝「名稱：effect」、有 label＝純說明、否則只有名稱。
 * 缺欄一律以空字串處理，不顯示 null／undefined。
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-data-item-kamigakari-facade',
  styleUrl: './kamigakari-facade.scss',
  templateUrl: './kamigakari-facade.html',
})
export class KamigakariFacadeRenderer implements DataRenderer {
  readonly item = input.required<DataItem>();

  /** 表職業名（缺欄為空字串） */
  protected readonly name = computed(() => this.str('name'));

  /** icon 前綴（□／△等；缺空時標題走 IndentSpace 縮排） */
  protected readonly prefixIcon = computed(() => this.str('icon'));

  /** 背景描述（desc；缺欄時模板隱藏該區塊） */
  protected readonly descText = computed(() => this.str('desc'));

  /** 特徵標題（sample getFeatTitle）：feat 為物件且有 name 用之，否則《特徵》 */
  protected readonly featTitle = computed(() => {
    const rec = this.featRecord();
    const name = rec?.['name'];
    return name == null || name === '' ? '特徵' : String(name);
  });

  /** 特徵內容（sample getFeatContent）：物件取 effect（缺欄回退整串），字串原樣 */
  protected readonly featText = computed(() => {
    const feat = this.item()['feat'];
    if (feat == null) return '';
    const rec = this.featRecord();
    if (rec == null) return String(feat);
    return rec['effect'] == null ? '' : String(rec['effect']);
  });

  /** 起始道具清單（items 陣列逐筆規整；非物件項視名稱字串處理） */
  protected readonly startItems = computed<FacadeItemRow[]>(() => {
    const items = this.item()['items'];
    if (!Array.isArray(items)) return [];
    return items.map((entry) => {
      const rec: Record<string, unknown> =
        entry && typeof entry === 'object' ? (entry as Record<string, unknown>) : { name: entry };
      return {
        name: rec['name'] == null ? '' : String(rec['name']),
        effect: rec['effect'] == null ? '' : String(rec['effect']),
        label: rec['label'] == null ? '' : String(rec['label']),
      };
    });
  });

  private str(key: string): string {
    const value = this.item()[key];
    return value == null ? '' : String(value);
  }

  /** feat 的物件形態（字串／缺欄／陣列回傳 null） */
  private featRecord(): Record<string, unknown> | null {
    const feat = this.item()['feat'];
    return feat && typeof feat === 'object' && !Array.isArray(feat)
      ? (feat as Record<string, unknown>)
      : null;
  }
}
