import {
  ApplicationRef,
  ChangeDetectionStrategy,
  Component,
  ComponentRef,
  DestroyRef,
  ElementRef,
  EnvironmentInjector,
  afterRenderEffect,
  createComponent,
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
import { DataItem, DataRenderer } from '../renderers/data-renderer';
import { resolveRenderer } from '../renderers/registry';

/** HTML 文字跳脫（& 先處理）：讓字面標籤以文字節點形式保留，而非被解析為元素 */
function escapeHtmlText(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * 將 md 中各 <doc-item> 區塊的內文整體 HTML 跳脫後再交给 marked：
 * 內文是 JSON（欄位可內嵌 <b> 等內行格式化標籤），未跳脫時 docHtml 經 [innerHTML]
 * 寫入會被瀏覽器把標籤解析為真實 DOM 元素，mountDocItem 讀回 textContent 時標籤
 * 字元遺失（JSON 仍合法但格式化標記已消失），渲染器收到的資料便無标签可用。
 * 跳脫後內文為純文字節點，textContent 讀回與 md 原始碼一致，標籤由渲染器
 * （如 talent 的 [innerHTML]）算繪為實際格式化。
 */
function escapeDocItemBodies(markdown: string): string {
  return markdown.replace(
    /<doc-item\b([^>]*)>([\s\S]*?)<\/doc-item>/g,
    (_match, attrs: string, body: string) => `<doc-item${attrs}>${escapeHtmlText(body)}</doc-item>`,
  );
}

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
 *
 * md 內可寫 `<doc-item>` 自訂標籤嵌入資料卡（以 renderer 註冊表的渲染器元件產生）：
 * `<doc-item renderer="kamigakari_item">{"type": "upgrade-劍", "name": "破邪之刃", …}</doc-item>`
 * - `renderer`：`DATA_RENDERERS` 註冊名稱（省略時 `default`）；
 * - 標籤內文為單一項目的 JSON 物件（資料直接填寫於 md，不另讀資料檔；內文不可含空行）；
 *   欄位可內嵌內行格式化標籤（<b>/<strong>/<i>/<em>/<u>/<br>），內文於渲染前整體
 *   HTML 跳脫（見 escapeDocItemBodies），標籤以字面文字傳給渲染器、由其算繪為格式化。
 * 文件渲染完成後佔位標籤被替換為渲染器元件；內文不是有效 JSON 物件時就地顯示錯誤提示。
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
  private readonly environmentInjector = inject(EnvironmentInjector);
  private readonly appRef = inject(ApplicationRef);
  private readonly destroyRef = inject(DestroyRef);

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

  /** <doc-item> 已掛載的渲染器元件（換檔／元件摧毀時一併脫離並摧毀） */
  private mountedItems: ComponentRef<DataRenderer>[] = [];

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
            const doc = this.markdown.render(escapeDocItemBodies(md));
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

    // <doc-item> 嵌入資料卡：文件渲染完成後掃描正文佔位標籤，逐個換成渲染器元件。
    // 掛載是同步 DOM 操作，effect 重跑不會重複掛載（舊佔位已被替換掉）。
    afterRenderEffect(() => {
      if (!this.docHtml()) return;
      this.mountDocItems();
    });

    this.destroyRef.onDestroy(() => this.destroyMountedItems());
  }

  private resetDoc(): void {
    this.destroyMountedItems(); // 換檔：已掛載的 <doc-item> 渲染器元件一併摧毀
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

  // ── <doc-item> 嵌入資料卡（md 內自訂標籤 → renderer 註冊表的渲染器元件） ──

  /** 掃描正文中的 <doc-item> 佔位標籤，逐個掛載（換檔後重渲染時新佔位才會被掃到） */
  private mountDocItems(): void {
    const body = this.docBodyEl()?.nativeElement;
    body?.querySelectorAll('doc-item').forEach((el) => this.mountDocItem(el));
  }

  /** 掛載單一 <doc-item>：解析內文 JSON（單筆項目資料直接填寫於 md）→ 渲染器元件產卡替換佔位 */
  private mountDocItem(placeholder: Element): void {
    const rendererType = resolveRenderer(placeholder.getAttribute('renderer') ?? undefined);
    let item: DataItem;
    try {
      const parsed: unknown = JSON.parse(placeholder.textContent ?? '');
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error();
      item = parsed as DataItem;
    } catch {
      placeholder.replaceWith(
        this.docItemMessage('<doc-item> 的內容必須是單一項目的 JSON 物件。'),
      );
      return;
    }

    const ref = createComponent(rendererType, { environmentInjector: this.environmentInjector });
    ref.setInput('item', item);
    this.appRef.attachView(ref.hostView); // 掛入改變偵測（渲染器元件的互動狀態依賴此）
    ref.changeDetectorRef.detectChanges();
    this.mountedItems.push(ref);

    // 以 .doc-items 容器包住卡片替換佔位（間距樣式與 data-viewer 一致；同步替換，effect 重跑不重掛）
    const container = document.createElement('div');
    container.className = 'doc-items';
    container.appendChild(ref.location.nativeElement);
    placeholder.replaceWith(container);
  }

  /** <doc-item> 失敗提示（內文不是有效 JSON 物件） */
  private docItemMessage(text: string): HTMLElement {
    const p = document.createElement('p');
    p.className = 'doc-item-error';
    p.textContent = text;
    return p;
  }

  /** 脫離並摧毀所有已掛載的渲染器元件（換檔／元件摧毀時呼叫；冪等） */
  private destroyMountedItems(): void {
    for (const ref of this.mountedItems) {
      this.appRef.detachView(ref.hostView);
      ref.destroy();
    }
    this.mountedItems = [];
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