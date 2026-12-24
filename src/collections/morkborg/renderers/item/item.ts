import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { DataItem, DataRenderer, displayValue } from '../../../../app/shared/renderers/data-renderer';

/**
 * 莫克柏格（MÖRK BORG）裝備物品與服務單行渲染器（註冊名 `morkborg_item`）。
 * 僅呈現 `name`、`price`、`notes`，每筆項目固定佔一行。
 */
@Component({
  selector: 'app-morkborg-item',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './item.scss',
  template: `
    <article class="mb-item-row" [class.no-price]="isScroll()">
      <span class="mb-item-name" [title]="name()">{{ name() }}</span>
      @if (!isScroll()) {
        <span class="mb-item-price" [title]="price()">{{ price() }}</span>
      }
      <span class="mb-item-notes" [title]="notes()">{{ notes() }}</span>
    </article>
  `,
})
export class MorkborgItemRenderer implements DataRenderer {
  readonly item = input.required<DataItem>();

  readonly name = computed(() => displayValue(this.item()['name']));
  readonly isScroll = computed(() =>
    displayValue(this.item()['category']).startsWith('法術卷軸'),
  );
  readonly price = computed(() => {
    const raw = displayValue(this.item()['price']).trim();
    if (!raw) return '-';
    if (raw === '0') return '毫無價值';
    return raw.replace(/s$/i, ' 銀幣');
  });
  readonly notes = computed(() => displayValue(this.item()['notes']));
}
