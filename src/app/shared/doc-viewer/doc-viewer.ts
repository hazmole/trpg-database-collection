import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  effect,
  HostListener,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { ParamMap, Router } from '@angular/router';
import { SafeHtml } from '@angular/platform-browser';
import { MarkdownService, TocEntry } from '../../services/markdown.service';

/**
 * 文件檢視元件：讀取 collections/{name}/{src} 的 Markdown 並渲染，
 * 右側顯示 TOC（≤1024px 收合為「☰ 大綱」按鈕展開）。
 *
 * src 未設定或檔案找不到 → 顯示「找不到檔案」；
 * src／name 輸入變化時自動重新載入（同一頁面換 url 時實例會被重用）。
 *
 * 當前定位的標題以 URL query 參數 `h`（標題錨點 id）記錄：點擊 TOC 項目在
 * `scrollIntoView` 卷動的同時更新 `h`（刻意不用 `#anchor`，避免干擾 hash 路由）；
 * 帶 `h` 參數進入頁面（深連結／前進／后退）時，文件渲染完成後直接跳轉到對應標題，
 * 參數找不到對應標題時不卷動。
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
          <div class="doc-body" #docBody [innerHTML]="html" (click)="onDocBodyClick($event)"></div>
        } @else {
          <p class="state">{{ docLoading() ? '載入文件中⋯' : '載入資料中⋯' }}</p>
        }
      </div>
    </div>

    @if (lightbox(); as lb) {
      <!-- Lightbox：點擊覆蓋層任意處（含圖片與關閉鈕，事件冒泡到容器）即關閉；Esc 亦可 -->
      <div
        class="lightbox"
        role="dialog"
        aria-modal="true"
        [attr.aria-label]="lb.alt || '圖片大圖'"
        (click)="closeLightbox()"
      >
        <img class="lightbox-img" [src]="lb.src" [alt]="lb.alt" />
        <button type="button" class="lightbox-close" aria-label="關閉大圖">✕</button>
        @if (lb.alt) {
          <p class="lightbox-caption">{{ lb.alt }}</p>
        }
      </div>
    }
  `,
})
export class DocViewer {
  /** collection slug（資料目錄名稱） */
  readonly name = input.required<string>();
  /** Markdown 檔路徑（相對 collections/{name}/），來自 config.json 的 src 欄位 */
  readonly src = input<string | undefined>();
  /** 是否顯示右側 TOC（home 頁等單一文件可關閉） */
  readonly showToc = input(true);
  /** 全域路由 query 參數（CollectionPage 轉傳；`h` 欄位記錄當前定位的標題錨點） */
  readonly queryMap = input<ParamMap | null>(null);

  private readonly markdown = inject(MarkdownService);
  private readonly router = inject(Router);

  protected readonly docLoading = signal(false);
  protected readonly docHtml = signal<SafeHtml | null>(null);
  protected readonly docToc = signal<TocEntry[]>([]);
  protected readonly docError = signal<string | null>(null);
  /** 窄螢幕（≤1024px）的 TOC 抽屜 */
  protected readonly tocOpen = signal(false);
  /** md 內 <img> 點擊放大：src 為瀏覽器解析後的絕對位址（public/ 根目錄圖片直接可用） */
  protected readonly lightbox = signal<{ src: string; alt: string } | null>(null);

  private readonly docBodyEl = viewChild<ElementRef<HTMLElement>>('docBody');

  /** 已定位過的標題錨點：點擊 TOC 後導航更新 URL 會再觸發渲染 effect，以此避免跳第二次 */
  private appliedAnchor: string | null = null;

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

    // 深連結／前進／后退：文件渲染完成後跳轉到 URL `h` 參數指向的標題。
    // innerHTML 在樣板繫結時才寫入 DOM，故用 afterRenderEffect 確保渲染完成後才查詢標題；
    // 點擊 TOC 已定位過的錨點（appliedAnchor）跳過，避免導航回聲取消 smooth 卷動。
    afterRenderEffect(() => {
      if (!this.docToc().length) return; // 文件未就緒（載入中／換檔重置）不自動定位
      const anchor = this.queryMap()?.get('h');
      if (!anchor || anchor === this.appliedAnchor) return;
      this.appliedAnchor = anchor;
      this.scrollIntoHeading(anchor, false); // 深連結直接定位（不帶卷動動畫）
    });
  }

  private resetDoc(): void {
    this.docLoading.set(false);
    this.docHtml.set(null);
    this.docToc.set([]);
    this.docError.set(null);
    this.lightbox.set(null);
    this.appliedAnchor = null; // 換檔後重新允許 URL 錨點定位
  }

  /** TOC 點擊：卷軸到對應標題＋更新 URL 參數 h={id}（不用 #anchor，避免干擾 hash 路由；
   *  merge 保留 t／st 等其他參數；點當前錨點不重複導航，但仍卷動） */
  protected readonly scrollToHeading = (id: string): void => {
    this.scrollIntoHeading(id, true);
    this.appliedAnchor = id; // 已由點擊定位，渲染 effect 跳過跳轉
    if (this.tocOpen()) this.tocOpen.set(false); // 窄螢幕選單收起
    if (this.queryMap()?.get('h') === id) return;
    void this.router.navigate([], { queryParams: { h: id }, queryParamsHandling: 'merge' });
  };

  /** 卷軸到指定 id 的標題（不導航；深連結定位共用。找不到標題時不動作） */
  private scrollIntoHeading(id: string, smooth: boolean): void {
    const headings = this.docBodyEl()?.nativeElement.querySelectorAll('h1,h2,h3,h4,h5,h6');
    const target = headings && Array.from(headings).find((h) => h.id === id);
    target?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
  }

  /** 事件轉發：markdown（含 md 內原始 <img> HTML）渲染後點擊圖片 → lightbox 放大；
   *  圖片包在 <a href> 內時以連結行為為主，不觸發放大 */
  protected onDocBodyClick(event: MouseEvent): void {
    const img = (event.target as Element | null)?.closest('img');
    if (!img || img.closest('a[href]')) return;
    const src = (img as HTMLImageElement).src; // 已依 base href 解析為絕對 URL
    if (!src) return;
    event.preventDefault();
    this.lightbox.set({ src, alt: (img as HTMLImageElement).alt || '' });
  }

  protected closeLightbox(): void {
    this.lightbox.set(null);
  }

  @HostListener('window:keydown.escape')
  protected onEscape(): void {
    this.closeLightbox();
  }
}