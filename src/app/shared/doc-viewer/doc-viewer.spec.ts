import { TestBed } from '@angular/core/testing';
import { Router, convertToParamMap, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { DocViewer } from './doc-viewer';

const md = '# 攻擊判定\n\n擲 `2d6`。\n\n## 步驟\n\n- 宣言\n- 擲骰\n';

const mdImg =
  '# 封面\n\n<img src="kamigakari/cover.jpg" alt="封面圖" height="100">\n\n<a href="#"><img src="kamigakari/link.png" alt="連結圖"></a>\n';

function setup(mdOk = true, mdText = md) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    if (String(input).endsWith('.md')) {
      return mdOk
        ? { ok: true, text: async (): Promise<string> => mdText }
        : { ok: false, status: 404, text: async (): Promise<string> => '' };
    }
    return { ok: true, json: async (): Promise<unknown> => [] };
  });
  vi.stubGlobal('fetch', fetchMock);
  TestBed.configureTestingModule({ providers: [provideRouter([])] }); // DocViewer 注入 Router（TOC 錨點 h 參數）
  return fetchMock;
}

async function render(name: string, src: string | undefined, mdOk = true, params?: Record<string, string>) {
  setup(mdOk);
  const fixture = TestBed.createComponent(DocViewer);
  fixture.componentRef.setInput('name', name);
  if (src !== undefined) fixture.componentRef.setInput('src', src);
  if (params !== undefined) {
    // 同步真實 URL 與 queryMap input：現實中 queryMap 由路由狀態支撐，
    // 這也確保 merge 語意（保留既有參數）與真實環境一致
    await TestBed.inject(Router).navigate([], { queryParams: params, queryParamsHandling: 'merge' });
    fixture.componentRef.setInput('queryMap', convertToParamMap(params));
  }
  fixture.detectChanges();
  await new Promise((resolve) => setTimeout(resolve)); // 等 md fetch
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('DocViewer', () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn(); // jsdom 無實作
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders markdown with toc and scrolls on toc click', async () => {
    const el = await render('amadeus', 'doc/attack.md');

    expect(el.querySelector('.doc-body h1')?.textContent).toContain('攻擊判定');
    expect(el.querySelector('.doc-body code')?.textContent).toBe('2d6');
    expect(el.querySelector('.doc-body li')?.textContent).toBe('宣言');

    const tocItems = el.querySelectorAll('.toc button'); // h1 + h2 進大綱
    expect(tocItems.length).toBe(2);
    expect(tocItems[1].textContent).toBe('步驟');

    (tocItems[1] as HTMLElement).click(); // 點擊 → 卷軸至對應標題
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });

  it('toc click updates the url param h, preserving other params', async () => {
    const el = await render('amadeus', 'doc/attack.md', true, { t: 'rules' });
    const router = TestBed.inject(Router);

    (el.querySelectorAll('.toc button')[1] as HTMLElement).click(); // 步驟（slug 保留中文）
    await new Promise((resolve) => setTimeout(resolve)); // 等 navigate 完成

    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
    expect(decodeURIComponent(router.url)).toContain('h=步驟');
    expect(router.url).toContain('t=rules'); // merge：其他參數保留
  });

  it('scrolls to the heading given by the h param on entry (deep link)', async () => {
    await render('amadeus', 'doc/attack.md', true, { h: '步驟' });

    expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' });
  });

  it('does not scroll when the url has no h param', async () => {
    await render('amadeus', 'doc/attack.md');

    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
  });

  it('does not scroll when the h param matches no heading', async () => {
    await render('amadeus', 'doc/attack.md', true, { h: 'no-such-heading' });

    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
  });

  it('clicking the heading already in the url scrolls again without navigating', async () => {
    const el = await render('amadeus', 'doc/attack.md', true, { h: '步驟' });
    const router = TestBed.inject(Router);
    const urlBefore = router.url;

    (el.querySelectorAll('.toc button')[1] as HTMLElement).click();
    await new Promise((resolve) => setTimeout(resolve));

    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
    expect(router.url).toBe(urlBefore); // 已指向同一錨點：不再導航
  });

  it('shows file-missing state when src is not set', async () => {
    const el = await render('amadeus', undefined);

    expect(el.querySelector('.doc-missing h1')?.textContent).toContain('找不到檔案');
    expect(el.textContent).toContain('未在 config.json 設定 src');
  });

  it('shows file-missing state when the md file is absent', async () => {
    const el = await render('amadeus', 'doc/attack.md', false);

    expect(el.querySelector('.doc-missing h1')?.textContent).toContain('找不到檔案');
    expect(el.textContent).toContain('collections/amadeus/doc/attack.md');
  });

  it('reloads content when the src input changes (route reuse)', async () => {
    const fetchMock = setup();
    const fixture = TestBed.createComponent(DocViewer);
    fixture.componentRef.setInput('name', 'amadeus');
    fixture.componentRef.setInput('src', 'doc/a.md');
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('.doc-body h1')).toBeTruthy();

    fixture.componentRef.setInput('src', 'doc/b.md'); // 同頁面換 url：實例重用
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();

    const urls = fetchMock.mock.calls.map((call) => String(call[0]));
    expect(urls).toContain('collections/amadeus/doc/a.md');
    expect(urls).toContain('collections/amadeus/doc/b.md');
    expect((fixture.nativeElement as HTMLElement).querySelector('.doc-body h1')).toBeTruthy();
  });

  it('hides the toc toggle and aside when showToc is false', async () => {
    setup();
    const fixture = TestBed.createComponent(DocViewer);
    fixture.componentRef.setInput('name', 'amadeus');
    fixture.componentRef.setInput('src', 'home.md');
    fixture.componentRef.setInput('showToc', false);
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.doc-body h1')).toBeTruthy();
    expect(el.querySelector('.doc-layout')?.classList.contains('no-toc')).toBe(true);
    expect(el.querySelector('.toc-toggle')).toBeNull();
    expect(el.querySelector('.toc')).toBeNull();
  });

  /** 以指定 md 內容建立一份文件（供 lightbox 測試操作事件） */
  async function renderWithMd(mdText: string) {
    setup(true, mdText);
    const fixture = TestBed.createComponent(DocViewer);
    fixture.componentRef.setInput('name', 'kamigakari');
    fixture.componentRef.setInput('src', 'home.md');
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('opens a lightbox when clicking a md <img>; closes on overlay click or Escape', async () => {
    const { fixture, el } = await renderWithMd(mdImg);

    const img = el.querySelector('.doc-body img') as HTMLImageElement;
    expect(img.getAttribute('alt')).toBe('封面圖');

    img.click(); // 點擊 md 圖片 → 放大
    fixture.detectChanges();
    expect(el.querySelector('.lightbox')).toBeTruthy();
    expect(el.querySelector('.lightbox-img')?.getAttribute('src')).toBe(
      new URL('kamigakari/cover.jpg', document.baseURI).href, // 瀏覽器解析後的絕對位址
    );
    expect(el.querySelector('.lightbox')?.getAttribute('aria-label')).toBe('封面圖');
    expect(el.querySelector('.lightbox-caption')?.textContent).toBe('封面圖');

    (el.querySelector('.lightbox-close') as HTMLElement).click(); // 關閉鈕：事件冒泡至覆蓋層
    fixture.detectChanges();
    expect(el.querySelector('.lightbox')).toBeNull();

    img.click(); // 再打開 → Esc 關閉
    fixture.detectChanges();
    expect(el.querySelector('.lightbox')).toBeTruthy();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(el.querySelector('.lightbox')).toBeNull();
  });

  it('does not open the lightbox for images wrapped in a link (link wins)', async () => {
    const { fixture, el } = await renderWithMd(mdImg);

    const linked = el.querySelectorAll<HTMLImageElement>('.doc-body img')[1]; // <a href> 內
    linked.click();
    fixture.detectChanges();

    expect(el.querySelector('.lightbox')).toBeNull();
  });

  /** flowchart 慣例（README）：md 內以 div+class 書寫，HTML 區塊內不可有空白行 */
  const mdFlow = [
    '# 判定流程',
    '',
    '<div class="flow">',
    '<div class="flow-step">宣言行動</div>',
    '<div class="flow-arrow"></div>',
    '<div class="flow-step">擲骰判定</div>',
    '<div class="flow-fork">',
    '<div class="flow-branch"><div class="flow-arrow"></div><div class="flow-step">成功</div><div class="flow-arrow"></div></div>',
    '<div class="flow-branch"><div class="flow-arrow"></div><div class="flow-step">失敗</div><div class="flow-arrow"></div></div>',
    '</div>',
    '<div class="flow-step">結算</div>',
    '</div>',
    '',
  ].join('\n');

  it('renders flowchart markup (steps, arrows, fork/merge branches) from md', async () => {
    const { el } = await renderWithMd(mdFlow);

    const flow = el.querySelector('.doc-body .flow');
    expect(flow).toBeTruthy();
    expect(flow?.classList.contains('flow')).toBe(true);

    // 灰底方框（階段）5 個；黑色三角形 5 個（頂部 1＋每分支上下各 1）
    expect(flow?.querySelectorAll('.flow-step').length).toBe(5);
    expect(flow?.querySelectorAll('.flow-arrow').length).toBe(5);

    // 分岔與合併結構：一個 fork、兩個 branch，且分支內含自己的階段
    expect(flow?.querySelectorAll('.flow-fork').length).toBe(1);
    const branches = flow?.querySelectorAll('.flow-branch') ?? [];
    expect(branches.length).toBe(2);
    expect(branches[0]?.querySelector('.flow-step')?.textContent).toBe('成功');
    expect(branches[1]?.querySelector('.flow-step')?.textContent).toBe('失敗');

    // 順序：分岔橫線前後分別是「擲骰判定」與「結算」
    const top = [...(flow?.children ?? [])] as HTMLElement[];
    expect(top.map((c) => c.className)).toEqual([
      'flow-step',
      'flow-arrow',
      'flow-step',
      'flow-fork',
      'flow-step',
    ]);
  });

  it('keeps the no-merge variant class on a flow fork', async () => {
    const mdTerminal = [
      '<div class="flow">',
      '<div class="flow-step">判定</div>',
      '<div class="flow-fork no-merge">',
      '<div class="flow-branch"><div class="flow-step">好結果</div></div>',
      '<div class="flow-branch"><div class="flow-step">壞結果</div></div>',
      '</div>',
      '</div>',
    ].join('\n');

    const { el } = await renderWithMd(mdTerminal);

    expect(el.querySelector('.doc-body .flow-fork')?.classList.contains('no-merge')).toBe(true);
    expect(el.querySelectorAll('.doc-body .flow-branch').length).toBe(2);
  });

  // ── <doc-item> 嵌入資料卡（renderer 註冊表 → createComponent 掛載；資料直接填寫於 md 內文） ──

  /** 建立含 <doc-item> 的文件（掛載為同步操作，只需等 md fetch＋渲染完成） */
  async function renderDocItem(mdText: string) {
    setup(true, mdText);
    const fixture = TestBed.createComponent(DocViewer);
    fixture.componentRef.setInput('name', 'kamigakari');
    fixture.componentRef.setInput('src', 'doc/arm.md');
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve)); // 等 md fetch＋渲染
    fixture.detectChanges(); // innerHTML 寫入；afterRenderEffect 同步掛佔位
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  /** 與 2_6_arm-system.md 文末相同的佔位標籤（單筆資料直接寫在標籤內文） */
  const mdDocItem = [
    '# 武裝系統',
    '',
    '<doc-item renderer="kamigakari_item">',
    '{"type": "upgrade-劍", "name": "破邪之刃", "value": 2, "cost": 1500, "effect": "此［武器］的［物D］+3。"}',
    '</doc-item>',
    '',
  ].join('\n');

  it('replaces the doc-item placeholder with a single card built from the inline JSON', async () => {
    const el = await renderDocItem(mdDocItem);

    expect(el.querySelector('doc-item')).toBeNull(); // 佔位已被替換
    const cards = el.querySelectorAll('.doc-items app-data-item-kamigakari-item');
    expect(cards.length).toBe(1); // 僅顯示一個項目
    expect(cards[0]?.textContent).toContain('破邪之刃');
    expect(cards[0]?.querySelector('.tag')?.textContent).toBe('追加效果-劍');
    expect(cards[0]?.textContent).toContain('［物D］+3');
  });

  it('mounts one card per doc-item tag with its own inline data', async () => {
    const mdTwo = [
      '# 道具',
      '',
      '<doc-item renderer="kamigakari_item">',
      '{"type": "upgrade-劍", "name": "甲"}',
      '</doc-item>',
      '',
      '<doc-item renderer="kamigakari_item">',
      '{"type": "upgrade-槍", "name": "乙"}',
      '</doc-item>',
      '',
    ].join('\n');
    const el = await renderDocItem(mdTwo);

    const cards = el.querySelectorAll('.doc-items app-data-item-kamigakari-item');
    expect(cards.length).toBe(2);
    expect(cards[0]?.textContent).toContain('甲');
    expect(cards[1]?.textContent).toContain('乙');
  });

  /** 內嵌 <b> 標籤的天賦卡（3_4_innate-power.md《靈紋燃燒》effect 同形態） */
  const mdDocItemTalent = [
    '# 潛在特性',
    '',
    '<doc-item renderer="kamigakari_talent">',
    '{"type": "boss", "name": "《靈紋燃燒》", "effect": ["<b>［物理超越］</b>感情數量：① 或以上。"]}',
    '</doc-item>',
    '',
  ].join('\n');

  it('keeps inline HTML tags inside doc-item JSON as literal text: the talent renderer shows bold', async () => {
    const el = await renderDocItem(mdDocItemTalent);

    const cards = el.querySelectorAll('.doc-items app-data-item-kamigakari-talent');
    expect(cards.length).toBe(1);
    // <b> 由 talent 渲染器 [innerHTML] 算繪為真實粗體元素，頁面不顯示字面標籤
    expect(cards[0]?.querySelector('.effect-line b')?.textContent).toBe('［物理超越］');
    expect(cards[0]?.textContent).not.toContain('<b>');
    expect(cards[0]?.querySelector('.effect-line')?.textContent).toContain('感情數量：① 或以上。');
  });

  it('uses the default renderer when the renderer attribute is omitted', async () => {
    const mdDefault = ['# 道具', '', '<doc-item>', '{"name": "A"}', '</doc-item>', ''].join('\n');
    const el = await renderDocItem(mdDefault);

    expect(el.querySelectorAll('.doc-items app-data-item-default').length).toBe(1);
  });

  it('shows an inline error when the content is not a single JSON object', async () => {
    const mdBad = ['# 道具', '', '<doc-item>', '[{"name": "A"}]', '</doc-item>', ''].join('\n');
    const el = await renderDocItem(mdBad);

    expect(el.querySelector('doc-item')).toBeNull();
    expect(el.querySelector('.doc-item-error')?.textContent).toContain('JSON 物件');
  });
});