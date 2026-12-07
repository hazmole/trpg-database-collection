import { Injectable, inject } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { marked } from 'marked';

export interface TocEntry {
  id: string;
  text: string;
  level: number;
}

export interface RenderedDoc {
  html: SafeHtml;
  toc: TocEntry[];
}

/** 標題文字 → 錨點 id：保留各語系文字與數字，其餘符號剔除、空白轉連字號 */
export function slugHeading(text: string): string {
  const slug = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]+/gu, '')
    .replace(/\s+/g, '-')
    .replace(/^-+/, '');
  return slug || 'section';
}

/**
 * Markdown 文件渲染（marked，GFM）：
 * - 逐級為 h1–h6 補上唯一 id（同级重複自動加 -2、-3 後綴）
 * - 同步產出 h1–h3 的 TOC 清單
 * - 回傳 SafeHtml：md 檔皆為本站自行編寫之靜態內容（信任來源），
 *   跳過 Angular innerHTML 自動消毒，避免 id 等屬性被過濾。
 */
@Injectable({ providedIn: 'root' })
export class MarkdownService {
  private readonly sanitizer = inject(DomSanitizer);

  render(markdown: string): RenderedDoc {
    const parsed = marked.parse(markdown, { async: false, gfm: true }) as string;
    const dom = new DOMParser().parseFromString(parsed, 'text/html');
    const toc: TocEntry[] = [];
    const used = new Map<string, number>();

    dom.body.querySelectorAll('h1,h2,h3,h4,h5,h6').forEach((heading) => {
      const level = Number(heading.tagName.slice(1));
      const text = (heading.textContent ?? '').trim();
      const base = slugHeading(text);
      const count = used.get(base) ?? 0;
      used.set(base, count + 1);
      const id = count ? `${base}-${count + 1}` : base;
      heading.id = id;
      if (level <= 3) toc.push({ id, text: text || id, level });
    });

    /* <table-label> 自訂標籤（寫在表格前一行）→ 轉為該表的 <caption> 原生標題
      （取代裸標籤：隨表格一起置中、語意與無障礙正確）。marked 會把裸標籤
      包進 <p>，故比對塊以「單獨包著標籤的段落」為準；相鄰非表格時保留
      原標籤，由 doc-viewer 樣式退為獨立置中標題。 */
    dom.body.querySelectorAll('table-label').forEach((label) => {
      const para =
        label.parentElement?.tagName === 'P' &&
        label.parentElement.children.length === 1 &&
        label.parentElement.textContent?.trim() === label.textContent?.trim()
          ? label.parentElement
          : null;
      const table = (para ?? label).nextElementSibling;
      if (!table || table.tagName !== 'TABLE') return;
      const caption = dom.createElement('caption');
      caption.className = 'table-label';
      caption.innerHTML = label.innerHTML;
      table.insertBefore(caption, table.firstChild);
      (para ?? label).remove(); // 含標籤的整段一併移除
    });

    return { html: this.sanitizer.bypassSecurityTrustHtml(dom.body.innerHTML), toc };
  }
}
