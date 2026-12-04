import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

/** select-tab 項目：key＝呼叫端認得的值（如 URL 參數 t 的 type 代碼），label＝顯示文字 */
export interface SelectTabItem {
  key: string;
  label: string;
}

/**
 * 分頁標籤選單（共用套件）：
 * `<app-select-tab [tabs]="tabs()" [active]="activeTab()" (activeChange)="selectTab($event)" />`
 * 只負責呈現與通知；狀態事實源屬呼叫端（如 URL query 參數 t），
 * 點擊分頁後 emit activeChange(key)，呼叫端決定如何記錄並回填 active。
 * 空 label 以全形空白顯示（保留按鈕可點擊）。
 *
 * 分頁恆為單行：寬度不足時出現左右箭頭，點擊以平滑滾動檢視隱藏分頁；
 * 滾到某側底端時該側箭頭消失且不佔位，剩餘寬度還給分頁標籤（貼齊邊緣）。
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-select-tab',
  styleUrl: './select-tab.scss',
  template: `
    <div class="tab-bar">
      <button
        type="button"
        class="tab-arrow"
        [class.hidden]="!canLeft()"
        aria-label="向左滾動分頁"
        (click)="nudge(-1)"
      >&#8249;</button>
      <nav class="select-tab" #scroller [attr.aria-label]="ariaLabel()" (scroll)="sync()">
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
      <button
        type="button"
        class="tab-arrow"
        [class.hidden]="!canRight()"
        aria-label="向右滾動分頁"
        (click)="nudge(1)"
      >&#8250;</button>
    </div>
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

  private readonly scroller = viewChild<ElementRef<HTMLElement>>('scroller');
  /** 左右箭頭可用與否：內容超出容器且該側仍有未見分頁時才可用 */
  protected readonly canLeft = signal(false);
  protected readonly canRight = signal(false);

  constructor() {
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      this.sync();
      const el = this.scroller()?.nativeElement;
      if (!el || typeof ResizeObserver === 'undefined') return; // 無佈局測試環境跳過
      const observer = new ResizeObserver(() => this.sync());
      observer.observe(el);
      destroyRef.onDestroy(() => observer.disconnect());
    });

    // 分頁增減（如資料驅動的分頁晚到）或選中項改變：重測溢出，並把選中分頁捲入視線
    effect(() => {
      this.tabs();
      const el = this.scroller()?.nativeElement;
      if (!el) return;
      this.sync();
      this.scrollActiveIntoView(el);
    });
  }

  /** 依滾動位置與內容寬度更新兩側箭頭可用與否 */
  protected sync(): void {
    const el = this.scroller()?.nativeElement;
    if (!el) return;
    const overflowing = el.scrollWidth - el.clientWidth > 1;
    this.canLeft.set(overflowing && el.scrollLeft > 1);
    this.canRight.set(
      overflowing && el.scrollLeft + el.clientWidth < el.scrollWidth - 1,
    );
  }

  /** 點擊箭頭：朝該方向平滑滾動約一屏（無 scrollBy 環境退回直接位移） */
  protected nudge(dir: -1 | 1): void {
    const el = this.scroller()?.nativeElement;
    if (!el) return;
    const delta = dir * Math.max(el.clientWidth * 0.8, 80);
    if (typeof el.scrollBy === 'function') {
      el.scrollBy({ left: delta, behavior: 'smooth' });
    } else {
      el.scrollLeft += delta;
    }
  }

  /** 選中分頁移出可視區時（如带 t 參數直達）對齊到視野邊緣內 */
  private scrollActiveIntoView(scroller: HTMLElement): void {
    const index = this.tabs().findIndex((tab) => tab.key === this.active());
    if (index < 0) return;
    const button = scroller.querySelectorAll('button')[index];
    if (typeof button?.scrollIntoView === 'function') {
      button.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    }
  }
}