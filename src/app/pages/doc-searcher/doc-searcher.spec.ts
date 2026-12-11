import { ComponentFixture, TestBed } from '@angular/core/testing';
import { convertToParamMap, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { DocSearcherPage, cleanMarkdownLine, docLink, windowSnippet } from './doc-searcher';

/** .mock config.json：兩個群組共 3 個 doc 頁＋1 個資料頁（component 節點不進文件索引） */
const config = [
  {
    title: '規則文件',
    members: [
      {
        title: 'Ⅰ. 世界章節',
        members: [
          { title: '世界觀', url: 'doc/basic/about-world', src: 'doc/basic/about-world.md' },
          { title: '世界的情勢', url: 'doc/basic/world-society', src: 'doc/basic/world-society.md' },
        ],
      },
      {
        title: 'Ⅲ. 規則章節',
        members: [
          { title: '潛在特性', url: 'doc/basic/innate-power', src: 'doc/basic/innate-power.md' },
        ],
      },
    ],
  },
  {
    title: '玩家資料',
    members: [{ title: '種族', url: 'dat/ancestries', component: 'kamigakari-ancestries' }],
  },
];

/** .mock md 全文：只有「潛在特性」頁含「靈紋」（含內行 HTML 標籤，供清理驗證） */
const docs: Record<string, string> = {
  'home.md': '# 首頁\n\n歡迎來到 kamigakari。',
  'doc/basic/about-world.md': '## 世界觀\n\n久代市是一個靈區與現實交錯的城市。\n\n靈區交界之處時有異常現象。',
  'doc/basic/world-society.md': '## 世界的情勢\n\n組織與 Society 的對立。',
  'doc/basic/innate-power.md':
    '# 潛在特性\n\n<b>靈紋燃燒</b>：消耗靈力獲得強化。\n\n靈紋是力量的根源。\n',
};

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));

/** fetch mock：config.json → 導覽設定；collections/kamigakari/*.md → docs 表（缺檔回 404） */
function stubFetch(): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: unknown) => {
      const url = String(input);
      if (url.endsWith('config.json')) return { ok: true, json: async () => config };
      const key = url.replace('collections/kamigakari/', '');
      return key in docs ? { ok: true, text: async () => docs[key] } : { ok: false, status: 404 };
    }),
  );
}

/** 建立元件並 flush config.json 與各 md 全文載入（尚未輸入了詞） */
async function createPage(): Promise<ComponentFixture<DocSearcherPage>> {
  stubFetch();
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(DocSearcherPage);
  fixture.componentRef.setInput('name', 'kamigakari');
  fixture.componentRef.setInput('queryMap', convertToParamMap({}));
  fixture.detectChanges();
  await flush();
  fixture.detectChanges(); // config.json → 文件索引
  await flush();
  fixture.detectChanges(); // 各 md 全文
  return fixture;
}

/** 寫入搜尋欄並觸發 input，等待渲染（摘句標記 HTML 隨渲染寫入） */
async function typeQuery(fixture: ComponentFixture<DocSearcherPage>, value: string): Promise<void> {
  const input = fixture.nativeElement.querySelector('.doc-search-input') as HTMLInputElement;
  input.value = value;
  input.dispatchEvent(new Event('input'));
  fixture.detectChanges();
  await flush();
  fixture.detectChanges();
}

/** 渲染：query 有值時寫入搜尋欄並等待命中標示 */
async function render(query?: string) {
  const fixture = await createPage();
  if (query !== undefined) await typeQuery(fixture, query);
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

describe('DocSearcherPage 文件搜尋器', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('搜尋欄空白時列出所有文件（首頁＋config doc 節點），連結對應回目錄頁面', async () => {
    const { el } = await render();

    const links = [...el.querySelectorAll<HTMLAnchorElement>('.doc-index-item a')];
    expect(links.map((a) => a.textContent?.trim())).toEqual([
      '首頁',
      '世界觀',
      '世界的情勢',
      '潛在特性',
    ]);
    // 連結映射回 config.json 的目錄頁 url（首頁＝collection 根路徑）
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      '/kamigakari',
      '/kamigakari/doc/basic/about-world',
      '/kamigakari/doc/basic/world-society',
      '/kamigakari/doc/basic/innate-power',
    ]);
    // 上層群組路徑；component 節點（dat 頁）不進文件索引
    expect(el.querySelector('.doc-index-group')?.textContent).toBe('規則文件 › Ⅰ. 世界章節');
    expect(el.textContent).not.toContain('種族');
  });

  it('搜尋命中：結果為目錄頁面，摘句清理 Markdown 標籤並標註命中詞', async () => {
    const { el } = await render('靈紋');

    expect(el.querySelector('.result-summary')?.textContent).toContain('找到 1 個頁面');
    const hits = [...el.querySelectorAll('.doc-hit')];
    expect(hits).toHaveLength(1);
    expect(hits[0].querySelector('.doc-hit-title')?.textContent?.trim()).toBe('潛在特性');
    expect(hits[0].querySelector('.doc-hit-group')?.textContent).toBe('規則文件 › Ⅲ. 規則章節');
    expect(hits[0].querySelector('.doc-hit-count')?.textContent?.trim()).toBe('2 處命中');
    // 摘句：<b> 標籤剔除、命中行依文件順序
    const snippets = [...hits[0].querySelectorAll('.doc-snippets li')].map((li) =>
      li.textContent?.trim(),
    );
    expect(snippets).toEqual(['靈紋燃燒：消耗靈力獲得強化。', '靈紋是力量的根源。']);
    // 命中標示（applySearchHighlight → 全域 mark.search-hit）
    expect(hits[0].querySelector('mark.search-hit')?.textContent).toBe('靈紋');
  });

  it('多詞需全部命中（AND）：僅含部分詞的文件不顯示', async () => {
    const { el } = await render('靈力 強化');
    expect(el.querySelectorAll('.doc-hit')).toHaveLength(1); // 兩詞皆見於潛在特性頁
  });

  it('無文件同時含所有詞時顯示空狀態提示', async () => {
    const { el } = await render('靈力 不存在');
    expect(el.querySelectorAll('.doc-hit')).toHaveLength(0);
    expect(el.querySelector('.state')?.textContent).toContain('沒有文件包含');
  });

  it('搜尋大小寫不敏感', async () => {
    const { el } = await render('society'); // 內容為 'Society'
    expect([...el.querySelectorAll('.doc-hit-title')].map((a) => a.textContent?.trim())).toEqual(
      ['世界的情勢'],
    );
  });

  it('連續改詞命中同一頁：摘句與命中標記隨新詞更新（innerHTML 整體改寫不殘留舊內容）', async () => {
    const fixture = await createPage();
    const snippets = (): string[] =>
      [
        ...fixture.nativeElement.querySelectorAll('.doc-snippets li'),
      ].map((li) => li.textContent?.trim() ?? '');

    await typeQuery(fixture, '靈區'); // 世界觀頁命中兩行
    expect(snippets()).toEqual([
      '久代市是一個靈區與現實交錯的城市。',
      '靈區交界之處時有異常現象。',
    ]);

    // 仍命中同一頁但詞不同：li 沿用節點時摘句以 [innerHTML] 整體改寫，不得停留舊內容
    await typeQuery(fixture, '久代市');
    expect(snippets()).toEqual(['久代市是一個靈區與現實交錯的城市。']);
    const marks = [
      ...fixture.nativeElement.querySelectorAll('.doc-snippets mark.search-hit'),
    ].map((m) => m.textContent);
    expect(marks.length).toBeGreaterThan(0);
    expect(marks.every((t) => t === '久代市')).toBe(true);
  });

  it('首頁 home.md 可被搜尋，結果連結對應 collection 根路徑', async () => {
    const { el } = await render('kamigakari');

    expect(el.querySelectorAll('.doc-hit')).toHaveLength(1);
    expect(el.querySelector('.doc-hit-title')?.textContent?.trim()).toBe('首頁');
    expect(el.querySelector('.doc-hit-title')?.getAttribute('href')).toBe('/kamigakari');
  });

  it('docLink：目錄頁 url 切段為路由區段，首頁（空字串 url）映射根路徑', () => {
    expect(docLink('kamigakari', 'doc/basic/check')).toEqual([
      '/',
      'kamigakari',
      'doc',
      'basic',
      'check',
    ]);
    expect(docLink('kamigakari', '')).toEqual(['/', 'kamigakari']);
  });

  it('cleanMarkdownLine 去除 Markdown 區塊／行內標記與 HTML 標籤', () => {
    expect(cleanMarkdownLine('###   **標題**  ')).toBe('標題');
    expect(cleanMarkdownLine('- 項目一')).toBe('項目一');
    expect(cleanMarkdownLine('1. 項目二')).toBe('項目二');
    expect(cleanMarkdownLine('> 引用')).toBe('引用');
    expect(cleanMarkdownLine('[文字](url)、**粗體**與 `code`')).toBe('文字、粗體與 code');
    expect(cleanMarkdownLine('![說明圖](img.png)')).toBe('說明圖');
    expect(cleanMarkdownLine('<b>靈紋燃燒</b>：消耗靈力')).toBe('靈紋燃燒：消耗靈力');
  });

  it('windowSnippet 超長行以命中位置開窗，未超限或無命中時截斷', () => {
    const long = `${'前'.repeat(100)}靈紋${'後'.repeat(100)}`;
    const out = windowSnippet(long, ['靈紋']);
    expect(out.startsWith('…')).toBe(true);
    expect(out).toContain('靈紋');
    expect(out.length).toBeLessThanOrEqual(142); // 窗口 140＋兩側 …

    expect(windowSnippet('短線', ['x'])).toBe('短線'); // 未超限：原樣返回
    expect(windowSnippet('前'.repeat(200), ['不存在'])).toMatch(/…$/); // 無命中：截前段
  });
});