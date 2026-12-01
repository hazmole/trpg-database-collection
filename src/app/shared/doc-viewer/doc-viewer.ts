import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { SafeHtml } from '@angular/platform-browser';
import { MarkdownService, TocEntry } from '../../services/markdown.service';

/**
 * 文件檢視元件：讀取 collections/{name}/{src} 的 Markdown 並渲染，
 * 右側顯示 TOC（≤1024px 收合為「☰ 大綱」按鈕展開）。
 *
 * src 未設定或檔案找不到 → 顯示「找不到檔案」；
 * src／name 輸入變化時自動重新載入（同一頁面換 url 時實例會被重用）。
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-doc-viewer',
  styleUrl: './doc-viewer.scss',
  template: `
    <div class="doc-layout" [class.toc-open]="tocOpen()" [class.no-toc]="!showToc()">
      @if (showToc()) {
        <button
          type="button"
          class="toc-toggle"
          [attr.aria-expanded]="tocOpen()"
          (click)="tocOpen.update((v) => !v)"
        >
          ☰ 大綱
        </button>

        <aside class="toc" aria-label="toc">
          @if (docToc().length) {
            <ul>
              @for (entry of docToc(); track entry.id) {
                <li [style.--level]="entry.level - 1">
                  <button type="button" (click)="scrollToHeading(entry.id)">{{ entry.text }}</button>
                </li>
              }
            </ul>
          }
        </aside>
      }

      <div class="doc-main">
        @if (docError(); as err) {
          <section class="doc-missing">
            <h1>找不到檔案</h1>
            <p>{{ err }}</p>
          </section>
        } @else if (docHtml(); as html) {
          <div class="doc-body" #docBody [innerHTML]="html"></div>
        } @else {
          <p class="state">{{ docLoading() ? '載入文件中⋯' : '載入資料中⋯' }}</p>
        }
      </div>
    </div>
  `,
})
export class DocViewer {
  /** collection slug（資料目錄名稱） */
  readonly name = input.required<string>();
  /** Markdown 檔路徑（相對 collections/{name}/），來自 config.json 的 src 欄位 */
  readonly src = input<string | undefined>();
  /** 是否顯示右側 TOC（home 頁等單一文件可關閉） */
  readonly showToc = input(true);

  private readonly markdown = inject(MarkdownService);

  protected readonly docLoading = signal(false);
  protected readonly docHtml = signal<SafeHtml | null>(null);
  protected readonly docToc = signal<TocEntry[]>([]);
  protected readonly docError = signal<string | null>(null);
  /** 窄螢幕（≤1024px）的 TOC 抽屜 */
  protected readonly tocOpen = signal(false);

  private readonly docBodyEl = viewChild<ElementRef<HTMLElement>>('docBody');

  constructor() {
    effect((onCleanup) => {
      const name = this.name();
      const src = this.src();
      this.resetDoc();

      if (!src) {
        this.docError.set('此頁面未在 config.json 設定 src，找不到對應的 Markdown 檔案。');
        return;
      }

      const fileUrl = `collections/${name}/${src}`;
      this.docLoading.set(true);
      const ctrl = new AbortController();
      let disposed = false;
      onCleanup(() => {
        disposed = true;
        ctrl.abort();
      });

      fetch(fileUrl, { signal: ctrl.signal })
        .then((res) => (res.ok ? res.text() : null))
        .then((md) => {
          if (disposed) return;
          if (md === null || !md.trim()) {
            this.docError.set(`找不到檔案：collections/${name}/${src}`);
          } else {
            const doc = this.markdown.render(md);
            this.docHtml.set(doc.html);
            this.docToc.set(doc.toc);
          }
          this.docLoading.set(false);
        })
        .catch(() => {
          if (disposed) return; // AbortError：換頁所致，直接忽略
          this.docError.set(`找不到檔案：collections/${name}/${src}`);
          this.docLoading.set(false);
        });
    });
  }

  private resetDoc(): void {
    this.docLoading.set(false);
    this.docHtml.set(null);
    this.docToc.set([]);
    this.docError.set(null);
  }

  /** TOC 點擊：卷軸到對應標題（不用 #anchor，避免干擾 hash 路由） */
  protected readonly scrollToHeading = (id: string): void => {
    const headings = this.docBodyEl()?.nativeElement.querySelectorAll('h1,h2,h3,h4,h5,h6');
    const target = headings && Array.from(headings).find((h) => h.id === id);
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (this.tocOpen()) this.tocOpen.set(false); // 窄螢幕選單收起
  };
}