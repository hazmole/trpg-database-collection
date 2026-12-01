import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';

/**
 * 載入各 collection 的自定義樣式表（選填）：src/collections/{name}/style.css。
 *
 * - 直接以 <link> 掛載時，優先度往往低於 Angular 元件樣式
 *   （emulated encapsulation 會附加 [_ngcontent-*] 屬性選擇器而提高特異性），
 *   因此改為抓取 CSS 文字後注入 <style>，並為每個宣告自動補上 !important，
 *   確保 collection 主題能蓋過元件樣式與全站樣式。
 * - 改為 <style> 注入後，檔內相對 url() 不再依樣式表位置解析，
 *   故載入時一併改寫為以 collections/{name}/ 為基準（url(imgs/a.png)
 *   → collections/{name}/imgs/a.png）。絕對路徑與 data:/http(s): 不動。
 * - 檔案不存在（404）或 fetch 失敗時靜默略過。
 * - 每個宣告請以 ; 結尾（自動補 !important 以 ; 為界線）。
 * - apply() 回傳 dispose：切換 collection／離開資料站時移除該份樣式；
 *   尚未載入完成即 dispose 時，結果會被丟棄，多次 apply 可安全重疊。
 */
@Injectable({ providedIn: 'root' })
export class CollectionThemeService {
  private readonly document = inject(DOCUMENT);

  apply(name: string): () => void {
    const base = `collections/${name}/`;
    const style = this.document.createElement('style');
    style.dataset['collectionTheme'] = name;
    let disposed = false;

    fetch(`${base}style.css`)
      .then((res) => (res.ok ? res.text() : ''))
      .then((css) => {
        if (disposed || !css?.trim()) return;
        style.textContent = this.boost(this.rewriteUrls(css, base));
        this.document.head?.appendChild(style);
      })
      .catch(() => undefined);

    return () => {
      disposed = true;
      style.remove();
    };
  }

  /** 相對 url() 改寫為樣式表所在目錄；絕對路徑、協定相對與 data:/http(s) 保持原樣 */
  private rewriteUrls(css: string, base: string): string {
    return css.replace(
      /url\(\s*(['"]?)(?!data:|https?:|\/)([^)'"]+)\1\s*\)/gi,
      (_match, quote: string, path: string) => `url(${quote}${base}${path}${quote})`,
    );
  }

  /** 每個宣告補上 !important，提高優先度以蓋過元件樣式 */
  private boost(css: string): string {
    const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
    // 字元組刻意排除 { }，因此比對範圍不會跨過選擇器與 @rule 的 {
    // 注意回調首參是整個 match（含尾分號），宣告本體是第二參（捕獲群組）
    return withoutComments.replace(/([^{};\s][^{};]*);/g, (full, decl: string) =>
      decl.includes(':') && !decl.toLowerCase().includes('!important')
        ? `${decl.trim()} !important;`
        : full,
    );
  }
}
