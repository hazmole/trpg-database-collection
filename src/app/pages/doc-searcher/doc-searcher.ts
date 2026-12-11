import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  resource,
  signal,
} from '@angular/core';
import { ParamMap, RouterLink } from '@angular/router';
import { CollectionNavItem, CollectionsService } from '../../services/collections.service';
import { describeDataError } from '../../services/data-files.service';

/** 每個文件最多顯示的摘句行數（超過只顯示命中數與「未顯示」提示） */
const MAX_SNIPPETS = 6;

/** 一份可搜尋文件：對應 config.json 的一個 doc 節點（或 collection 首頁 home.md） */
export interface DocEntry {
  title: string;
  /** 目錄頁 url（相對 /#/{name}/；'' ＝ collection 首頁）；結果連結依此對應回目錄頁面 */
  url: string;
  /** Markdown 來源檔路徑（相對 collections/{name}/） */
  src: string;
  /** 上層群組路徑（以 ' › ' 連接；'' ＝ 無群組，如首頁） */
  group: string;
}

/** 搜尋命中：文件項目＋命中行數＋摘句（清理 Markdown 並含 <mark> 命中標記的 HTML，≤ MAX_SNIPPETS 行） */
export interface DocHit extends DocEntry {
  hits: number;
  snippets: string[];
}

/** 遞迴收攏導覽節點中設定了 url 且 src 為 .md 的 doc 節點，標註上層群組路徑（依目錄順序） */
function collectDocEntries(
  items: readonly CollectionNavItem[],
  groups: readonly string[],
): DocEntry[] {
  return items.flatMap((item) => {
    if (item.members) return collectDocEntries(item.members, [...groups, item.title]);
    if (!item.url || !item.src || !/\.md$/i.test(item.src)) return [];
    return [{ title: item.title, url: item.url, src: item.src, group: groups.join(' › ') }];
  });
}

/** 結果連結：目錄頁 url 切段為路由區段；首頁（''）＝ collection 根路徑 /#/{name} */
export function docLink(name: string, url: string): string[] {
  return url === '' ? ['/', name] : ['/', name, ...url.split('/')];
}

/**
 * 摘句行清理：去除 Markdown 區塊／行內標記與內行 HTML 標籤
 * （標題碼、清單符、引用符、粗體／斜體／程式碼、連結與圖片 alt、<b> 等標籤），
 * 摺疊多餘空白後 trim。只供搜尋摘句展示，不改動文件本身。
 */
export function cleanMarkdownLine(raw: string): string {
  return raw
    .replace(/^\s{0,3}#{1,6}\s*/, '') // 標題碼
    .replace(/^\s*>\s?/, '') // 引用符
    .replace(/^\s*[-*+]\s+/, '') // 不規則清單符
    .replace(/^\s*\d+[.)]\s+/, '') // 有號清單符
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1') // 圖片 → alt 文字
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1') // 連結 → 連結文字
    .replace(/<\/?[a-zA-Z][^>]*>/g, '') // 內行 HTML 標籤（如 <b>）
    .replace(/\*\*([^*]+)\*\*/g, '$1') // 粗體
    .replace(/\*([^*]+)\*/g, '$1') // 斜體
    .replace(/`([^`]+)`/g, '$1') // 行內程式碼
    .replace(/\s+/g, ' ')
    .trim();
}

/** 是否為分隔線行（---、*** 等；清理後不值得摘錄） */
function isRuleLine(text: string): boolean {
  return /^[-–—=_*]{3,}$/.test(text);
}

/**
 * 摘句視窗化：超過 max 字時取第一個命中位置前后各 pad 字的窗口（兩側加 …）；
 * 無命中位置時取前 max 字。命中位置以 terms（已小寫摺疊）比對清理後文字。
 */
export function windowSnippet(text: string, terms: readonly string[], max = 140, pad = 50): string {
  if (text.length <= max) return text;
  const lower = text.toLowerCase();
  let idx = -1;
  for (const term of terms) {
    const at = term === '' ? -1 : lower.indexOf(term);
    if (at !== -1 && (idx === -1 || at < idx)) idx = at;
  }
  if (idx === -1) return `${text.slice(0, max)}…`;
  const start = Math.max(0, idx - pad);
  const end = Math.min(text.length, start + max);
  return `${start > 0 ? '…' : ''}${text.slice(start, end)}${end < text.length ? '…' : ''}`;
}

/** HTML 文字跳脫（& 先處理）：摘句以 [innerHTML] 繫結時避免文字被解析為標記 */
function escapeHtmlText(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * 摘句命中標示（純字串）：文字跳脫後，各詞命中區間包上 `<mark class="search-hit">`
 * （樣式在全域 styles.scss），供 [innerHTML] 繫結——宣告式算繪，Angular 整子句管理，
 * 不做 DOM 後處理。多詞重疊命中區間依「起點在前、同起點長者在前」合併，不巢套不重疊
 * （與 highlight.ts 的 applySearchHighlight 同一規則；該函式為 DOM 後處理，會取代
 * Angular 管理的文字節點，與本頁清單隨搜尋詞重渲染的繫結衝突，故不使用）。
 */
function snippetHtml(text: string, terms: readonly string[]): string {
  const needles = [...new Set(terms.filter((term) => term !== ''))];
  const lower = text.toLowerCase();
  const ranges: { start: number; end: number }[] = [];
  for (const needle of needles) {
    let idx = lower.indexOf(needle);
    while (idx !== -1) {
      ranges.push({ start: idx, end: idx + needle.length });
      idx = lower.indexOf(needle, idx + needle.length);
    }
  }
  ranges.sort((a, b) => a.start - b.start || b.end - a.end);
  let html = '';
  let cursor = 0;
  for (const range of ranges) {
    if (range.start < cursor) continue; // 與已標區間重疊，跳過
    html += escapeHtmlText(text.slice(cursor, range.start));
    html += `<mark class="search-hit">${escapeHtmlText(text.slice(range.start, range.end))}</mark>`;
    cursor = range.end;
  }
  return html + escapeHtmlText(text.slice(cursor));
}

/**
 * 文件搜尋器頁面：全文搜尋本 collection 的所有 .md 文件，結果對應回 config.json 目錄中的頁面。
 *
 * 文件索引＝collection 首頁（home.md）＋ config.json 的 doc 節點（設定了 url 且 src 為 .md 者，
 * 依目錄順序、含上層群組路徑）。靜態主機無法列目錄，此索引即「目錄中所有頁面」的完整清單，
 * 也是「對應回目錄頁面」的映射來源。全文由 resource() 平行讀取（依 src 去重；單一檔案
 * 載入失敗視同空內容，不影響其他文件——如 amadeus／shinobigami 的範例 doc/example.md
 * 實際上並不存在）。
 *
 * 搜尋行為與資料頁搜尋預設一致：空白切詞、全部詞需命中（AND）、大小寫不敏感部分比對；
 * 搜尋欄留空＝列出所有文件（目錄檢視）。摘句以 snippetHtml 將命中詞標為
 * <mark class="search-hit"> HTML（全域樣式，見 styles.scss），經 [innerHTML] 繫結宣告式算繪——
 * 不用 applySearchHighlight 做 DOM 後處理：後處理會取代文字節點，與清單重渲染的
 * Angular 文字繫結衝突（更新寫入被取代的舊節點、DOM 停留舊內容）。
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  selector: 'app-doc-searcher',
  styleUrl: './doc-searcher.scss',
  templateUrl: './doc-searcher.html',
})
export class DocSearcherPage {
  /** collection slug（CustomPage 契約；由 CollectionPage 的 ngComponentOutlet 給入） */
  readonly name = input.required<string>();
  /** 全域路由 query 參數（契約 input；本頁未使用） */
  readonly queryMap = input<ParamMap | null>(null);

  private readonly collections = inject(CollectionsService);

  /** 搜尋輸入（即時搜尋，無需提交） */
  protected readonly query = signal('');

  /** 搜尋詞：空白切詞、大小寫摺疊、去空詞 */
  protected readonly terms = computed(() =>
    this.query().trim().toLowerCase().split(/\s+/).filter((term) => term !== ''),
  );

  /** 文件索引：首頁固定在前，其後為 config.json doc 節點（目錄順序） */
  protected readonly docs = computed<DocEntry[]>(() => {
    const items = this.collections.configItems(this.name()) ?? [];
    return [{ title: '首頁', url: '', src: 'home.md', group: '' }, ...collectDocEntries(items, [])];
  });

  /** 各文件全文（src → 內容）；換 collection／config 載入完成時 resource 重跑，
   *  舊表的 key 與新索引不合則自然視同空（不會錯配到新文件） */
  private readonly files = resource({
    params: () => ({ name: this.name(), docs: this.docs() }),
    loader: ({ params, abortSignal }) => {
      const bySrc = new Map<string, Promise<string>>();
      for (const doc of params.docs) {
        if (!bySrc.has(doc.src)) {
          bySrc.set(
            doc.src,
            fetch(`collections/${params.name}/${doc.src}`, { signal: abortSignal })
              .then((res) => (res.ok ? res.text() : ''))
              .catch(() => ''), // 單一檔案載入失敗：視同空內容，不中斷其他文件
          );
        }
      }
      return Promise.all(
        [...bySrc.entries()].map(async ([src, pending]) => [src, await pending] as [string, string]),
      ).then((entries) => Object.fromEntries(entries)); // src → 全文（非 Promise）
    },
  });

  private readonly contents = computed<Record<string, string>>(() => this.files.value() ?? {});

  /** 載入中：全文讀取中，或 config.json 尚未載入完成（configItems 為 null） */
  protected readonly loading = computed(
    () => this.files.isLoading() || this.collections.configItems(this.name()) === null,
  );
  protected readonly loadError = computed(
    () => describeDataError(this.files.error()) ?? this.collections.configError(this.name()),
  );

  /**
   * 搜尋結果：所有詞都出現於全文即命中（AND、大小寫不敏感）；
   * 摘句＝含任一個詞的命中行經清理／視窗化（剔除空行與分隔線），依文件順序最多 MAX_SNIPPETS 行。
   * hits＝可摘錄的命中行數（供「另有 N 處未顯示」提示）。
   */
  protected readonly results = computed<DocHit[]>(() => {
    const terms = this.terms();
    if (terms.length === 0) return [];
    const contents = this.contents();
    const hits: DocHit[] = [];
    for (const doc of this.docs()) {
      const content = contents[doc.src] ?? '';
      const lower = content.toLowerCase();
      if (!terms.every((term) => lower.includes(term))) continue;
      const snippets = content
        .split('\n')
        .filter((line) => terms.some((term) => line.toLowerCase().includes(term)))
        .map((line) => cleanMarkdownLine(line))
        .filter((text) => text !== '' && !isRuleLine(text))
        .map((text) => snippetHtml(windowSnippet(text, terms), terms));
      hits.push({ ...doc, hits: snippets.length, snippets: snippets.slice(0, MAX_SNIPPETS) });
    }
    return hits;
  });

  constructor() {
    // config.json 通常已由 CollectionShell 載入；此處再觸發一次（冪等快取），
    // 確保元件自足（單獨使用／測試時不依賴外殼）。
    effect(() => {
      const name = this.name();
      if (name) void this.collections.loadConfig(name);
    });
  }

  /** 搜尋輸入框事件：取值寫回 query signal */
  protected readonly onQueryInput = (event: Event): void => {
    this.query.set((event.target as HTMLInputElement | null)?.value ?? '');
  };

  /** 文件連結（見 docLink）：目錄頁 url 切段為路由區段；首頁＝collection 根路徑 */
  protected linkFor(doc: DocEntry): string[] {
    return docLink(this.name(), doc.url);
  }
}