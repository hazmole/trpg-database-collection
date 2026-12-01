import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** select-tab 項目：key＝呼叫端認得的值（如 URL 參數 t 的 type 代碼），label＝顯示文字 */
export interface SelectTabItem {
  key: string;
  label: string;
}

/**
 * 分頁標籤選單（共用套件，純呈現）：
 * `<app-select-tab [tabs]="tabs()" [active]="activeTab()" (activeChange)="selectTab($event)" />`
 * 只負責呈現與通知；狀態事實源屬呼叫端（如 URL query 參數 t），
 * 點擊分頁後 emit activeChange(key)，呼叫端決定如何記錄並回填 active。
 * 空 label 以全形空白顯示（保留按鈕可點擊）。
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-select-tab',
  styleUrl: './select-tab.scss',
  template: `
    <nav class="select-tab" [attr.aria-label]="ariaLabel()">
      @for (tab of tabs(); track tab.key) {
        <button
          type="button"
          [class.active]="tab.key === active()"
          [attr.aria-current]="tab.key === active() ? 'page' : null"
          (click)="activeChange.emit(tab.key)"
        >
          {{ tab.label || '\u3000' }}
        </button>
      }
    </nav>
  `,
})
export class SelectTab {
  /** 分頁項目 */
  readonly tabs = input.required<SelectTabItem[]>();
  /** 目前選中的 key（由呼叫端回填；不屬於 tabs 的值視為未選中） */
  readonly active = input<string>('');
  /** nav 的 aria-label（分頁群組用途說明） */
  readonly ariaLabel = input('');
  /** 點擊分頁後 emit 其 key（點目前分頁亦會 emit，去重與否由呼叫端決定） */
  readonly activeChange = output<string>();
}