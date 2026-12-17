import { ActivatedRoute, UrlSegment, convertToParamMap, provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { CollectionPage } from './collection-page';
import { CollectionsService } from '../../services/collections.service';

const md = '# 攻擊判定\n\n擲 `2d6`。\n';

const config = [
  { title: '世界觀', url: 'doc/attack', src: 'doc/attack.md' },
  { title: '道具', url: 'dat/items', data: { files: ['dat/items.json'], title: '道具一覽' } },
  { title: '壞掉的資料', url: 'broken/data', data: 'no-such-data-page' },
  { title: '壞掉的', url: 'broken/page', component: 'no-such-component' },
  { title: '其他', url: 'misc/intro' },
];

function setup(urlPaths: string[]) {
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith('.md')) {
      return { ok: true, text: async (): Promise<string> => md };
    }
    if (url.endsWith('index.json')) {
      return {
        ok: true,
        json: async (): Promise<unknown> => [
          { name: 'amadeus', title: '阿瑪迪烏斯', originalTitle: 'アマーデウス', accent: '#b45309' },
        ],
      };
    }
    if (url.endsWith('dat/items.json')) {
      return {
        ok: true,
        json: async (): Promise<unknown> => [{ name: '治療藥草', price: 120 }],
      };
    }
    return { ok: true, json: async (): Promise<unknown> => config };
  }));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      {
        provide: ActivatedRoute,
        useValue: {
          parent: { paramMap: of(convertToParamMap({ name: 'amadeus' })) },
          url: of(urlPaths.map((p) => new UrlSegment(p, {}))),
          queryParamMap: of(convertToParamMap({})),
          snapshot: { queryParamMap: convertToParamMap({}) },
        },
      },
    ],
  });
}

async function renderPage(urlPaths: string[]) {
  await TestBed.inject(CollectionsService).load(); // index.json：collection 顯示名（分頁標題用）
  await TestBed.inject(CollectionsService).loadConfig('amadeus');
  const fixture = TestBed.createComponent(CollectionPage);
  fixture.detectChanges();
  await new Promise((resolve) => setTimeout(resolve)); // 等子元件 md fetch
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('CollectionPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('routes doc urls to the DocViewer component', async () => {
    setup(['doc', 'attack']);
    const el = await renderPage(['doc', 'attack']);

    expect(el.querySelector('app-doc-viewer')).toBeTruthy();
    expect(el.querySelector('.doc-body h1')?.textContent).toContain('攻擊判定');
  });

  it('routes component urls to the custom page component (DataViewer inside)', async () => {
    setup(['dat', 'items']);
    const el = await renderPage(['dat', 'items']);

    expect(el.querySelector('app-doc-viewer')).toBeNull();
    expect(el.querySelector('app-data-viewer')).toBeTruthy(); // AmadeusItemsPage 內部呼叫共用套件
    expect(el.querySelector('h1')?.textContent).toContain('道具一覽'); // 頁面模板自己的標題
    expect(el.querySelector('.item-title')?.textContent).toContain('治療藥草');
  });

  it('shows a placeholder when the configured component is not registered', async () => {
    setup(['broken', 'page']);
    const el = await renderPage(['broken', 'page']);

    expect(el.querySelector('h1')?.textContent).toContain('壞掉的');
    expect(el.querySelector('.placeholder')?.textContent).toContain('no-such-component');
  });

  it('shows a placeholder when the configured data key is not registered', async () => {
    setup(['broken', 'data']);
    const el = await renderPage(['broken', 'data']);

    expect(el.querySelector('h1')?.textContent).toContain('壞掉的資料');
    expect(el.querySelector('.placeholder')?.textContent).toContain('no-such-data-page');
  });

  it('renders home.md at the root path (empty url) without toc', async () => {
    setup([]);
    const el = await renderPage([]);

    expect(el.querySelector('app-doc-viewer')).toBeTruthy();
    expect(el.querySelector('app-doc-viewer')?.classList.contains('homepage')).toBe(true);
    expect(el.querySelector('.doc-layout')?.classList.contains('no-toc')).toBe(true);
    expect(el.querySelector('.toc-toggle')).toBeNull();
    expect(el.querySelector('.doc-body h1')).toBeTruthy();

    const urls = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls.map((c) => String(c[0]));
    expect(urls).toContain('collections/amadeus/home.md'); // 固定檔名，不吃 config
  });

  it('routes other urls to the generic placeholder', async () => {
    setup(['misc', 'intro']);
    const el = await renderPage(['misc', 'intro']);

    expect(el.querySelector('app-doc-viewer')).toBeNull();
    expect(el.querySelector('h1')?.textContent).toContain('其他');
    expect(el.querySelector('.placeholder')?.textContent).toContain('尚無');
  });

  it('shows not-found for a url absent from config.json (home 已不再是特殊 url)', async () => {
    setup(['home']);
    const el = await renderPage(['home']);

    expect(el.textContent).toContain('找不到資料頁');
  });

  describe('瀏覽器分頁標題（DocumentTitleService）', () => {
    it('doc 頁：「{collection 顯示名} - {導覽節點標題}」', async () => {
      setup(['doc', 'attack']);
      await renderPage(['doc', 'attack']);
      expect(document.title).toBe('阿瑪迪烏斯 - 世界觀');
    });

    it('客製化頁：「{collection 顯示名} - {導覽節點標題}」', async () => {
      setup(['dat', 'items']);
      await renderPage(['dat', 'items']);
      expect(document.title).toBe('阿瑪迪烏斯 - 道具');
    });

    it('collection 首頁（根路徑）：只顯示 collection 顯示名', async () => {
      setup([]);
      await renderPage([]);
      expect(document.title).toBe('阿瑪迪烏斯');
    });

    it('無對應導覽節點的 url：只顯示 collection 顯示名', async () => {
      setup(['home']);
      await renderPage(['home']);
      expect(document.title).toBe('阿瑪迪烏斯');
    });
  });
});

