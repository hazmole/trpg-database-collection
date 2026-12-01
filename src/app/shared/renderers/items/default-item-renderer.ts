import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { DataItem, DataRenderer, displayValue, titleKeyOf } from '../data-renderer';

/** 預設渲染器：標題＋全欄位 key/value 清單 */
@Component({
  selector: 'app-data-item-default',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="item item-default">
      <h3 class="item-title">{{ title() }}</h3>
      <dl class="item-fields">
        @for (entry of fields(); track entry[0]) {
          <div class="field">
            <dt>{{ entry[0] }}</dt>
            <dd>{{ show(entry[1]) }}</dd>
          </div>
        }
      </dl>
    </article>
  `,
})
export class DefaultItemRenderer implements DataRenderer {
  readonly item = input.required<DataItem>();

  readonly titleKey = computed(() => titleKeyOf(this.item()));
  readonly title = computed(() => displayValue(this.item()[this.titleKey()]));
  readonly fields = computed(() =>
    Object.entries(this.item()).filter(([k]) => k !== this.titleKey()),
  );
  readonly show = displayValue;
}