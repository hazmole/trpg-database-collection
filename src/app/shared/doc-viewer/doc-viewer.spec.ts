import { TestBed } from '@angular/core/testing';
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
  return fetchMock;
}

async function render(name: string, src: string | undefined, mdOk = true) {
  setup(mdOk);
  const fixture = TestBed.createComponent(DocViewer);
  fixture.componentRef.setInput('name', name);
  if (src !== undefined) fixture.componentRef.setInput('src', src);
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
});