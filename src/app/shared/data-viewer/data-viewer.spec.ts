import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { DataItem } from '../renderers/data-renderer';
import { DataSearch, DataSearchFilter, DataSort, DataViewer } from './data-viewer';
import { applySearchHighlight, clearSearchHighlight } from './highlight';
import { filterByBuilder } from './search';

const itemsData: DataItem[] = [
  { name: 'B', price: 2 },
  { name: 'A', price: 3 },
  { name: 'C', price: 1 },
];

const searchCfg: DataSearch = {
  placeholder: '搜尋…',
  fields: [{ key: 'name', label: '名稱' }],
};
const sortCfg: DataSort = {
  fields: [
    { key: 'name', label: '名稱' },
    { key: 'price', label: '價格' },
  ],
  default: { key: 'price', order: 'asc' },
};

interface RenderOpts {
  src?: DataItem[];
  loading?: boolean;
  error?: string | null;
  renderer?: string;
  search?: DataSearch;
  sort?: DataSort;
}

/** 讀檔在呼叫端：資料直接以陣列傳入，元件為純呈現，無需任何 fetch mock */
function render(opts: RenderOpts) {
  const fixture = TestBed.createComponent(DataViewer);
  fixture.componentRef.setInput('src', opts.src ?? itemsData);
  if (opts.loading !== undefined) fixture.componentRef.setInput('loading', opts.loading);
  if (opts.error !== undefined) fixture.componentRef.setInput('error', opts.error);
  if (opts.renderer !== undefined) fixture.componentRef.setInput('renderer', opts.renderer);
  if (opts.search !== undefined) fixture.componentRef.setInput('search', opts.search);
  if (opts.sort !== undefined) fixture.componentRef.setInput('sort', opts.sort);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

const titleTexts = (el: HTMLElement) =>
  [...el.querySelectorAll('.item-title')].map((n) => n.textContent?.trim());

/**
 * 提供 mock 路由（供 URL `search=` 預填測試）：searchParam 為 search 參數值
 * （null＝路由存在但無 search 參數、''＝空值）。僅設定本功能需要的 search／sort／src 輸入。
 */
function renderWithUrl(searchParam: string | null, opts: RenderOpts = {}) {
  TestBed.configureTestingModule({
    providers: [
      {
        provide: ActivatedRoute,
        useValue: {
          snapshot: {
            queryParamMap: convertToParamMap(searchParam != null ? { search: searchParam } : {}),
          },
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(DataViewer);
  fixture.componentRef.setInput('src', opts.src ?? itemsData);
  if (opts.search !== undefined) fixture.componentRef.setInput('search', opts.search);
  if (opts.sort !== undefined) fixture.componentRef.setInput('sort', opts.sort);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

describe('DataViewer', () => {
  it('renders items sorted by the sort default (price asc)', () => {
    const { el } = render({ sort: sortCfg });

    expect(el.querySelector('h1')).toBeNull(); // 標題／描述屬頁面層，共用套件不含
    expect(el.querySelectorAll('.item').length).toBe(3);
    expect(el.querySelector('.item')?.classList.contains('item-default')).toBe(true);
    expect(titleTexts(el)).toEqual(['C', 'B', 'A']);
    expect(el.querySelector('.count')?.textContent).toContain('全 3 筆');
  });

  it('keeps source order when no sort is configured', () => {
    const { el } = render({});

    expect(titleTexts(el)).toEqual(['B', 'A', 'C']); // 未設定排序：維持原順序
  });

  it('filters items via the search input', () => {
    const { fixture, el } = render({ search: searchCfg });

    const input = el.querySelector('input.search') as HTMLInputElement;
    input.value = 'a';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(titleTexts(el)).toEqual(['A']); // 不分大小寫部分比對：只有 'A' 命中
    expect(el.querySelector('.count')?.textContent).toContain('符合 1 筆');
  });

  it('switches sort field and direction from the toolbar', () => {
    const { fixture, el } = render({ sort: sortCfg });
    expect(titleTexts(el)).toEqual(['C', 'B', 'A']); // 預設：價格由小到大

    const select = el.querySelector('.sort select') as HTMLSelectElement;
    expect(select.value).toBe('price'); // 下拉顯示預設排序欄位
    select.value = 'name';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(titleTexts(el)).toEqual(['A', 'B', 'C']);

    el.querySelector<HTMLButtonElement>('.sort button')!.click(); // 切昇順/降順
    fixture.detectChanges();
    expect(titleTexts(el)).toEqual(['C', 'B', 'A']);
  });

  it('sort.hidden：收起排序元件，但預設排序仍生效', () => {
    const { el } = render({ sort: { ...sortCfg, hidden: true } });

    expect(el.querySelector('.sort')).toBeNull(); // 排序元件不出現
    expect(el.querySelector('.data-toolbar')).toBeNull(); // 無搜尋框時工具列也隨之收起
    expect(titleTexts(el)).toEqual(['C', 'B', 'A']); // 仍依 default（price asc）排序
  });

  it('sort.hidden 搭配搜尋：工具列僅剩搜尋框，排序照 default', () => {
    const { el } = render({
      sort: { hidden: true, default: { key: 'price', order: 'desc' } }, // fields 可省略
      search: searchCfg,
    });

    expect(el.querySelector('.data-toolbar')).toBeTruthy();
    expect(el.querySelector('input.search')).toBeTruthy();
    expect(el.querySelector('.sort')).toBeNull();
    expect(titleTexts(el)).toEqual(['A', 'B', 'C']); // price desc
  });

  it('uses a registered renderer when configured, falls back to default otherwise', () => {
    const talent = render({ renderer: 'kamigakari_talent' });
    expect(talent.el.querySelector('.item')?.classList.contains('item-kamigakari-talent')).toBe(true);
    expect(talent.el.querySelector('.item-kamigakari-talent .TitleCell')).toBeTruthy();

    const unknown = render({ renderer: 'no-such-renderer' });
    expect(unknown.el.querySelector('.item')?.classList.contains('item-default')).toBe(true);
  });

  it('boolean 欄位排序：true→1、false／未設定→0，依數值昇序或降序', () => {
    const src: DataItem[] = [
      { name: 'B', flag: false },
      { name: 'A' }, // 未設定 → 0
      { name: 'C', flag: true },
      { name: 'D', flag: true },
    ];

    const asc = render({ src, sort: { hidden: true, default: { key: 'flag', order: 'asc' } } });
    expect(titleTexts(asc.el)).toEqual(['B', 'A', 'C', 'D']); // 0,0,1,1（未設定與 false 皆 0，同值維持原順序）

    const desc = render({ src, sort: { hidden: true, default: { key: 'flag', order: 'desc' } } });
    expect(titleTexts(desc.el)).toEqual(['C', 'D', 'B', 'A']); // 1,1,0,0
  });

  it('shows the loading state while data is not ready', () => {
    const { el } = render({ src: [], loading: true });

    expect(el.querySelector('.state')?.textContent).toContain('載入資料中');
  });

  it('shows the caller-provided error and hides the list', () => {
    const { el } = render({ error: '找不到資料檔：collections/amadeus/dat/none.json' });

    expect(el.querySelector('.data-missing')).toBeTruthy();
    expect(el.textContent).toContain('找不到資料檔：collections/amadeus/dat/none.json');
    expect(el.querySelectorAll('.item').length).toBe(0);
  });
});

describe('DataViewer URL search= 預填', () => {
  it('搜尋設定存在且 URL 帶 search=：預填搜尋框並據以過濾清單', () => {
    const { el } = renderWithUrl('B', { search: searchCfg });

    const input = el.querySelector<HTMLInputElement>('input.search')!;
    expect(input.value).toBe('B'); // 搜尋框預填 URL 參數值
    expect(titleTexts(el)).toEqual(['B']); // name 部分比對 'B'：僅 B 命中
    expect(el.querySelector('.count')?.textContent).toContain('符合 1 筆');
  });

  it('URL 帶 search= 但無搜尋設定：無搜尋框、不預填、清單不過濾', () => {
    const { el } = renderWithUrl('B'); // 未設 search 輸入 → 無搜尋框

    expect(el.querySelector('input.search')).toBeNull();
    expect(titleTexts(el)).toEqual(['B', 'A', 'C']); // 來源順序、未被過濾
    expect(el.querySelector('.count')?.textContent).not.toContain('符合');
  });

  it('搜尋設定存在但 URL 無 search 參數：搜尋框空、清單不過濾', () => {
    const { el } = renderWithUrl(null, { search: searchCfg }); // 路由存在但無 search 參數

    const input = el.querySelector<HTMLInputElement>('input.search')!;
    expect(input.value).toBe('');
    expect(titleTexts(el)).toEqual(['B', 'A', 'C']);
  });

  it('URL search= 為空字串：視同無參數，不預填', () => {
    const { el } = renderWithUrl('', { search: searchCfg });

    const input = el.querySelector<HTMLInputElement>('input.search')!;
    expect(input.value).toBe('');
    expect(titleTexts(el)).toEqual(['B', 'A', 'C']);
  });

  it('預填後使用者仍可編輯搜尋框（手動輸入接管，不被 URL 初值覆寫）', () => {
    const { fixture, el } = renderWithUrl('B', { search: searchCfg });
    expect(titleTexts(el)).toEqual(['B']); // 初始：預填 'B' 過濾結果

    const input = el.querySelector<HTMLInputElement>('input.search')!;
    input.value = 'A';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(input.value).toBe('A');
    expect(titleTexts(el)).toEqual(['A']); // 手動輸入接管搜尋
  });
});

describe('DataViewer 搜尋結果標示', () => {
  /** hlSearch 僅搜 name／desc；預設渲染器標題取 name、其餘進欄位清單 */
  const hlSearch: DataSearch = {
    fields: [
      { key: 'name', label: '名稱' },
      { key: 'desc', label: '描述' },
    ],
  };
  const hlItems: DataItem[] = [
    { name: '火之劍', desc: '燃燒著火焰的劍' },
    { name: '冰之盾', desc: '具有冰霜之力的盾' },
  ];

  /** 等 effect／afterNextRender 的排程落定（signal 寫入經微工作＋下一個渲染趟） */
  async function settle(fixture: { detectChanges(): void }) {
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
  }

  /** 輸入搜尋關鍵字並觸發搜尋（含標示重建） */
  async function typeSearch(
    fixture: { detectChanges(): void },
    el: HTMLElement,
    value: string,
  ) {
    const input = el.querySelector<HTMLInputElement>('input.search')!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await settle(fixture);
  }

  const markTexts = (el: HTMLElement) =>
    [...el.querySelectorAll('mark.search-hit')].map((m) => m.textContent);

  it('預設無標記；搜尋時以 <mark class="search-hit"> 標出命中關鍵字', async () => {
    const { fixture, el } = render({ src: hlItems, search: hlSearch });
    expect(el.querySelectorAll('mark').length).toBe(0);

    await typeSearch(fixture, el, '劍');

    // 火之劍卡：標題「火之劍」與描述「燃燒著火焰的劍」各命中一次（冰之盾被濾掉）
    expect(markTexts(el)).toEqual(['劍', '劍']);
    expect(titleTexts(el)).toEqual(['火之劍']); // 標示不改動文字內容
    expect(el.querySelector('.count')?.textContent).toContain('符合 1 筆');
  });

  it('清空關鍵字後標記移除、還原純文字', async () => {
    const { fixture, el } = render({ src: hlItems, search: hlSearch });
    await typeSearch(fixture, el, '劍');
    expect(markTexts(el).length).toBe(2);

    await typeSearch(fixture, el, '');

    expect(el.querySelectorAll('mark').length).toBe(0);
    expect(titleTexts(el)).toEqual(['火之劍', '冰之盾']);
  });

  it('不分大小寫比對，標記保留原文大小寫', async () => {
    const { fixture, el } = render({ src: [{ name: 'AB cd' }], search: hlSearch });

    await typeSearch(fixture, el, 'ab');

    expect(markTexts(el)).toEqual(['AB']);
    expect(titleTexts(el)).toEqual(['AB cd']);
  });

  it('同一文字內多次出現的關鍵字逐次標示', async () => {
    const { fixture, el } = render({ src: [{ name: 'aa bb aa' }], search: hlSearch });

    await typeSearch(fixture, el, 'aa');

    expect(markTexts(el)).toEqual(['aa', 'aa']);
    expect(titleTexts(el)).toEqual(['aa bb aa']);
  });

  it('變更排序方向後標記乾淨重建：不殘留、不重疊文字，順序依新排序', async () => {
    // 兩張卡都含「劍」且價格排序會互換位置，驗證卡片移動不破壞標記
    const src: DataItem[] = [
      { name: '火之劍', price: 2 },
      { name: '炎之劍', price: 1 },
    ];
    const { fixture, el } = render({ src, search: hlSearch, sort: sortCfg });
    expect(titleTexts(el)).toEqual(['炎之劍', '火之劍']); // 預設 price asc

    await typeSearch(fixture, el, '劍');
    expect(markTexts(el)).toEqual(['劍', '劍']);

    el.querySelector<HTMLButtonElement>('.sort button')!.click(); // asc→desc
    fixture.detectChanges();
    await settle(fixture);

    expect(titleTexts(el)).toEqual(['火之劍', '炎之劍']);
    expect(markTexts(el)).toEqual(['劍', '劍']); // 仍是各卡一個標記，無文字接合殘留
  });

  it('applySearchHighlight 冪等：重複呼叫不疊加標記；還原後恢復單一文字節點', () => {
    const host = document.createElement('div');
    host.innerHTML = '<p>hello world hello</p>';

    applySearchHighlight(host, ['hello']);
    expect(host.querySelectorAll('mark.search-hit').length).toBe(2);

    applySearchHighlight(host, ['hello']); // 再呼叫：先還原再標，不疊加
    expect(host.querySelectorAll('mark.search-hit').length).toBe(2);
    expect(host.textContent).toBe('hello world hello');

    applySearchHighlight(host, ['   ']); // 僅空白詞＝只清除
    expect(host.querySelectorAll('mark').length).toBe(0);

    clearSearchHighlight(host); // 無標記時無事發生
    expect(host.querySelector('p')?.childNodes.length).toBe(1);
    expect(host.textContent).toBe('hello world hello');
  });

  it('applySearchHighlight 多關鍵字：逐詞標示、重疊區間合併；caseSensitive 切換大小寫敏感', () => {
    const host = document.createElement('div');
    host.innerHTML = '<p>aaa bb</p>';

    applySearchHighlight(host, ['aa', 'a']);
    // 「aaa」→「aa」＋「a」（同起點長者優先、不巢套）；「bb」無命中
    expect([...host.querySelectorAll('mark.search-hit')].map((m) => m.textContent)).toEqual(['aa', 'a']);
    expect(host.textContent).toBe('aaa bb'); // 標示不改動文字內容

    applySearchHighlight(host, ['AA'], true); // 大小寫敏感：'AA' 不命中 'aaa' → 只清除
    expect(host.querySelectorAll('mark.search-hit').length).toBe(0);

    applySearchHighlight(host, ['AA']); // 預設不分大小寫：命中 'aaa' 中的 'aa' 區間
    expect(host.querySelectorAll('mark.search-hit').length).toBe(1);
  });
});

describe('DataViewer 進階搜尋（keywordMatch／scoped／exact／caseSensitive）', () => {
  const advItems: DataItem[] = [
    { name: '火之劍', desc: '燃燒著火焰', type: 'weapon' },
    { name: '冰之盾', desc: '寒氣凍結對手', type: 'armor' },
    { name: '焰之槍', desc: '火焰噴射而出', type: 'weapon' },
  ];
  const advSearch: DataSearch = {
    fields: [
      { key: 'name', label: '名稱' },
      { key: 'desc', label: '描述' },
      { key: 'type', label: '類別' },
    ],
  };

  /** 輸入搜尋關鍵字並觸發搜尋（含過濾與標示重建） */
  async function typeSearch(fixture: { detectChanges(): void }, el: HTMLElement, value: string) {
    const input = el.querySelector<HTMLInputElement>('input.search')!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
  }

  const markTexts = (el: HTMLElement) =>
    [...el.querySelectorAll('mark.search-hit')].map((m) => m.textContent);

  it('keywordMatch 省略：整個輸入視為一個關鍵字（字面部分比對，舊行為）', async () => {
    // 「火焰」「焰火」各自含「火」或「焰」，但都不含字面「火 焰」→ 未啟用切詞時無命中
    const src: DataItem[] = [{ name: '火焰' }, { name: '焰火' }];
    const { fixture, el } = render({ src, search: { fields: [{ key: 'name' }] } });

    await typeSearch(fixture, el, '火 焰');

    expect(titleTexts(el)).toEqual([]);
  });

  it("keywordMatch: 'and'：每個關鍵字都要命中（可跨欄位湊齊）", async () => {
    const { fixture, el } = render({ src: advItems, search: { ...advSearch, keywordMatch: 'and' } });

    await typeSearch(fixture, el, '火 焰');

    // 第一筆：name「火」＋desc「焰」；第三筆相反；第二筆兩者皆無
    expect(titleTexts(el)).toEqual(['火之劍', '焰之槍']);
  });

  it("keywordMatch: 'or'：任一關鍵字命中即可", async () => {
    const { fixture, el } = render({ src: advItems, search: { ...advSearch, keywordMatch: 'or' } });

    await typeSearch(fixture, el, '冰 槍');

    expect(titleTexts(el)).toEqual(['冰之盾', '焰之槍']); // 火之劍兩者皆無
  });

  it('scoped：欄位:關鍵字只搜該欄位；欄位可用 key 或 label；未知前綴視同一般詞', async () => {
    // 每個斷言獨立 render：避免同一 fixture 連續搜尋時結果集零重疊造成卡片整體重建（NG0956 提示）
    const search = async (value: string) => {
      const { fixture, el } = render({ src: advItems, search: { ...advSearch, scoped: true } });
      await typeSearch(fixture, el, value);
      return titleTexts(el);
    };

    expect(await search('name:冰')).toEqual(['冰之盾']);
    expect(await search('desc:火焰')).toEqual(['火之劍', '焰之槍']); // 兩筆 desc 都含「火焰」
    expect(await search('名稱:火')).toEqual(['火之劍']); // label 也可作欄位名
    expect(await search('type:armor')).toEqual(['冰之盾']);
    expect(await search('foo:火')).toEqual([]); // 前綴不是欄位 → 整詞照字面比對，無命中
  });

  it('scoped 與一般詞併用：組合預設 and（指定欄位詞與一般詞都要命中）', async () => {
    const { fixture, el } = render({ src: advItems, search: { ...advSearch, scoped: true } });

    await typeSearch(fixture, el, 'desc:火焰 槍');

    expect(titleTexts(el)).toEqual(['焰之槍']); // desc 含「火焰」且各欄位含「槍」者
  });

  it('exact：欄位值須與關鍵字完全相同（子串不命中）', async () => {
    const { fixture, el } = render({ src: advItems, search: { fields: [{ key: 'name' }], exact: true } });

    await typeSearch(fixture, el, '火之劍');
    expect(titleTexts(el)).toEqual(['火之劍']);

    await typeSearch(fixture, el, '火');
    expect(titleTexts(el)).toEqual([]); // 部分比對不成立
  });

  it('caseSensitive：大小寫敏感比對；預設不分大小寫', async () => {
    const src: DataItem[] = [{ name: 'AB' }, { name: 'ab' }];

    const plain = render({ src, search: { fields: [{ key: 'name' }] } });
    await typeSearch(plain.fixture, plain.el, 'ab');
    expect(titleTexts(plain.el)).toEqual(['AB', 'ab']);

    const sensitive = render({ src, search: { fields: [{ key: 'name' }], caseSensitive: true } });
    await typeSearch(sensitive.fixture, sensitive.el, 'ab');
    expect(titleTexts(sensitive.el)).toEqual(['ab']);
  });

  it('highlighting：多關鍵字逐一標示；欄位指定只標值、不標欄位前綴', async () => {
    const src: DataItem[] = [{ name: '火之劍', desc: '燃燒著火焰' }];
    const { fixture, el } = render({ src, search: { ...advSearch, scoped: true } });

    await typeSearch(fixture, el, 'name:火 desc:焰');

    expect(titleTexts(el)).toEqual(['火之劍']); // name 含「火」且 desc 含「焰」→ 命中
    // 標題「火之劍」標「火」；desc「燃燒著火焰」依序標「火」「焰」；「name:」「desc:」前綴不標
    expect(markTexts(el)).toEqual(['火', '火', '焰']);
  });
});

describe('DataViewer 進階搜尋設定視窗（advanced：range／selection／AND-OR）', () => {
  const bItems: DataItem[] = [
    { name: '火之劍', price: 300, type: 'weapon' },
    { name: '冰之盾', price: 100, type: 'armor' },
    { name: '焰之槍', price: 200, type: 'weapon' },
    { name: '謎之器', type: 'tool' }, // 無價格：任何 range 都不命中；type 不在 options
  ];
  const bSearch: DataSearch = {
    fields: [{ key: 'name', label: '名稱' }],
    advanced: {
      items: [
        { kind: 'range', key: 'price', label: '價格', min: 0 },
        { kind: 'selection', key: 'type', label: '類別', options: ['weapon', 'armor'] },
      ],
    },
  };

  /** 開啟設定視窗 */
  function openBuilder(fixture: { detectChanges(): void }, el: HTMLElement) {
    el.querySelector<HTMLButtonElement>('.adv-search')!.click();
    fixture.detectChanges();
  }

  /** 在 range 的第 n 個輸入框（0＝下限、1＝上限）SetValue 並觸發過濾 */
  function setRange(
    fixture: { detectChanges(): void },
    el: HTMLElement,
    index: number,
    value: string,
  ) {
    const input = el.querySelectorAll<HTMLInputElement>('.builder-range input')[index];
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  /** 點擊設定視窗內的選值按鈕（以按鈕文字比對） */
  function clickOption(fixture: { detectChanges(): void }, el: HTMLElement, label: string) {
    const btn = [...el.querySelectorAll<HTMLButtonElement>('.builder-opts button')].find(
      (b) => b.textContent?.trim() === label,
    )!;
    btn.click();
    fixture.detectChanges();
  }

  const chipTexts = (el: HTMLElement) =>
    [...el.querySelectorAll('.builder-summary .chip')].map((c) => c.textContent?.trim());

  it('未設 advanced 時無按鈕；設定後工具列左側出現「進階搜尋」，點擊開視窗，✕／Esc／覆蓋層點擊可關、面板內點擊不關', () => {
    const plain = render({ search: searchCfg });
    expect(plain.el.querySelector('.adv-search')).toBeNull(); // 未設 advanced → 無按鈕

    const { fixture, el } = render({ src: bItems, search: bSearch });
    const btn = el.querySelector<HTMLButtonElement>('.adv-search')!;
    expect(btn.textContent).toContain('進階搜尋');
    expect(el.querySelector('.data-toolbar')?.firstElementChild).toBe(btn); // 工具列左側（搜尋框之前）
    expect(el.querySelector('.builder-overlay')).toBeNull();

    btn.click(); // 開啟
    fixture.detectChanges();
    const overlay = el.querySelector('.builder-overlay')!;
    expect(overlay).toBeTruthy();
    expect(overlay.getAttribute('role')).toBe('dialog');

    el.querySelector<HTMLButtonElement>('.builder-close')!.click(); // ✕ 關閉
    fixture.detectChanges();
    expect(el.querySelector('.builder-overlay')).toBeNull();

    openBuilder(fixture, el); // Esc 關閉
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(el.querySelector('.builder-overlay')).toBeNull();

    openBuilder(fixture, el); // 覆蓋層空白點擊關閉
    el.querySelector<HTMLElement>('.builder-overlay')!.click();
    fixture.detectChanges();
    expect(el.querySelector('.builder-overlay')).toBeNull();

    openBuilder(fixture, el); // 面板內點擊不關閉
    el.querySelector('.builder')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
    expect(el.querySelector('.builder-overlay')).toBeTruthy();
  });

  it('range：價格區間過濾（含端點、單側可開放、無數字值不命中）', () => {
    const { fixture, el } = render({ src: bItems, search: bSearch });
    openBuilder(fixture, el);

    setRange(fixture, el, 0, '100');
    setRange(fixture, el, 1, '200');
    expect(titleTexts(el)).toEqual(['冰之盾', '焰之槍']); // 100–200 含端點；謎之器無價格
    expect(el.querySelector('.count')?.textContent).toContain('符合 2 筆');

    setRange(fixture, el, 0, ''); // 僅上限：≤ 100
    setRange(fixture, el, 1, '100');
    expect(titleTexts(el)).toEqual(['冰之盾']);

    el.querySelector<HTMLButtonElement>('.builder-clear')!.click(); // 清除還原全部
    fixture.detectChanges();
    expect(titleTexts(el)).toEqual(['火之劍', '冰之盾', '焰之槍', '謎之器']);
  });

  it('selection：單選按鈕互斥完全比對；點「全部」還原', () => {
    const { fixture, el } = render({ src: bItems, search: bSearch });
    openBuilder(fixture, el);

    const allBtn = el.querySelector<HTMLButtonElement>('.builder-opts button')!;
    expect(allBtn.textContent?.trim()).toBe('全部');
    expect(allBtn.classList.contains('on')).toBe(true); // 未選任何值 →「全部」塗深

    clickOption(fixture, el, 'weapon');
    expect(titleTexts(el)).toEqual(['火之劍', '焰之槍']); // type 完全比對；謎之器（tool）不在 options
    expect(allBtn.classList.contains('on')).toBe(false); // 選值後「全部」取消塗深

    clickOption(fixture, el, 'armor'); // 改選 armor（單選互斥）
    expect(titleTexts(el)).toEqual(['冰之盾']);

    clickOption(fixture, el, '全部');
    expect(titleTexts(el)).toEqual(['火之劍', '冰之盾', '焰之槍', '謎之器']);
  });

  it('selection multiple：按鈕各自切換、選值之間為 OR，選取塗深', () => {
    const search: DataSearch = {
      advanced: {
        items: [
          {
            kind: 'selection',
            key: 'type',
            label: '類別',
            options: ['weapon', 'armor', 'tool'],
            multiple: true,
          },
        ],
      },
    };
    const { fixture, el } = render({ src: bItems, search });
    openBuilder(fixture, el);

    clickOption(fixture, el, 'armor');
    clickOption(fixture, el, 'tool');
    expect(titleTexts(el)).toEqual(['冰之盾', '謎之器']);

    clickOption(fixture, el, 'weapon'); // ＋weapon
    expect(titleTexts(el)).toEqual(['火之劍', '冰之盾', '焰之槍', '謎之器']);

    clickOption(fixture, el, 'armor'); // －armor：再點同值取消選取
    expect(titleTexts(el)).toEqual(['火之劍', '焰之槍', '謎之器']);

    // 塗深樣式：選取中的按鈕帶 .on（weapon／tool 深、armor 淺）
    const opts = [...el.querySelectorAll<HTMLButtonElement>('.builder-opts button')];
    expect(opts.map((b) => b.classList.contains('on'))).toEqual([true, false, true]);
  });

  it('AND／OR：項目之間的組合邏輯——設定 logic 為預設、視窗可切換且保留', () => {
    const { fixture, el } = render({ src: bItems, search: bSearch });
    openBuilder(fixture, el);
    setRange(fixture, el, 1, '200'); // 價格 ≤ 200：冰之盾、焰之槍
    clickOption(fixture, el, 'weapon'); // 類別 weapon：火之劍、焰之槍
    expect(titleTexts(el)).toEqual(['焰之槍']); // 預設 AND：只有交集命中

    const logicBtns = [...el.querySelectorAll<HTMLButtonElement>('.builder-logic button')];
    expect(logicBtns[0].classList.contains('on')).toBe(true); // 預設 AND 高亮
    logicBtns[1].click(); // 切 OR：任一命中即可
    fixture.detectChanges();
    expect(titleTexts(el)).toEqual(['火之劍', '冰之盾', '焰之槍']);

    logicBtns[0].click(); // 切回 AND
    fixture.detectChanges();
    expect(titleTexts(el)).toEqual(['焰之槍']);

    // 設定 logic: 'or' 即為預設組合（視窗不必切換）
    const orCfg = render({
      src: bItems,
      search: { ...bSearch, advanced: { ...bSearch.advanced!, logic: 'or' } },
    });
    openBuilder(orCfg.fixture, orCfg.el);
    setRange(orCfg.fixture, orCfg.el, 1, '200');
    clickOption(orCfg.fixture, orCfg.el, 'weapon');
    expect(titleTexts(orCfg.el)).toEqual(['火之劍', '冰之盾', '焰之槍']);
    const orBtns = orCfg.el.querySelectorAll<HTMLButtonElement>('.builder-logic button');
    expect(orBtns[1].classList.contains('on')).toBe(true); // OR 預設高亮
  });

  it('摘要列：無作用條件不顯示；作用時顯示於搜尋欄下方，兩項以上附邏輯徽章；清除鈕可清空', () => {
    const { fixture, el } = render({ src: bItems, search: bSearch });
    expect(el.querySelector('.builder-summary')).toBeNull(); // 無作用條件 → 不顯示

    openBuilder(fixture, el);
    setRange(fixture, el, 1, '200');
    const summary = el.querySelector('.builder-summary')!;
    expect(summary).toBeTruthy();
    // 摘要列在搜尋欄（工具列）下方、清單之前
    expect(el.querySelector('.data-toolbar')?.nextElementSibling).toBe(summary);
    expect(chipTexts(el)).toEqual(['價格：≤ 200']); // 單一項目作用：無邏輯徽章

    setRange(fixture, el, 0, '100');
    expect(chipTexts(el)).toEqual(['價格：100–200']);

    clickOption(fixture, el, 'armor');
    expect(chipTexts(el)).toEqual(['價格：100–200', '類別：armor', 'AND']); // 兩項作用：顯示組合邏輯

    const logicBtns = [...el.querySelectorAll<HTMLButtonElement>('.builder-logic button')];
    logicBtns[1].click(); // 切 OR → 徽章跟著變
    fixture.detectChanges();
    expect(chipTexts(el)[2]).toBe('OR');

    el.querySelector<HTMLButtonElement>('.summary-clear')!.click(); // 清除：條件清空、摘要列消失
    fixture.detectChanges();
    expect(el.querySelector('.builder-summary')).toBeNull();
    expect(titleTexts(el)).toEqual(['火之劍', '冰之盾', '焰之槍', '謎之器']);
  });

  it('僅進階條件作用時，計數顯示「符合」、空清單顯示「沒有符合條件的資料」', () => {
    const { fixture, el } = render({ src: bItems, search: bSearch });
    openBuilder(fixture, el);
    setRange(fixture, el, 1, '10'); // 價格 ≤ 10：無人命中

    expect(titleTexts(el)).toEqual([]);
    expect(el.querySelector('.state')?.textContent).toContain('沒有符合條件的資料');
    expect(el.querySelector('.count')?.textContent).toContain('全 4 筆，符合 0 筆');
  });

  it('與關鍵字搜尋併用：兩層過濾為 AND（關鍵字命中且進階條件命中）', async () => {
    /** 各案獨立 render：避免同一 fixture 結果集零重疊造成卡片整批重建 */
    const searchWith = async (keyword: string) => {
      const { fixture, el } = render({ src: bItems, search: bSearch });
      openBuilder(fixture, el);
      setRange(fixture, el, 0, '200'); // 價格 ≥ 200：火之劍、焰之槍
      el.querySelector<HTMLButtonElement>('.builder-close')!.click();
      fixture.detectChanges();

      const input = el.querySelector<HTMLInputElement>('input.search')!;
      input.value = keyword;
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      await new Promise((resolve) => setTimeout(resolve));
      fixture.detectChanges();
      return titleTexts(el);
    };

    expect(await searchWith('之')).toEqual(['火之劍', '焰之槍']); // 4 筆皆含「之」，但冰之盾（100）與謎之器（無價格）被進階條件濾掉
    expect(await searchWith('槍')).toEqual(['焰之槍']); // 關鍵字＋進階條件同時成立
  });

  it('視窗狀態保留：關閉再開啟，輸入值與選值不變', () => {
    const { fixture, el } = render({ src: bItems, search: bSearch });
    openBuilder(fixture, el);
    setRange(fixture, el, 0, '200');
    clickOption(fixture, el, 'weapon');
    el.querySelector<HTMLButtonElement>('.builder-close')!.click();
    fixture.detectChanges();

    openBuilder(fixture, el);
    const inputs = [...el.querySelectorAll<HTMLInputElement>('.builder-range input')];
    expect(inputs[0].value).toBe('200');
    const weaponBtn = [...el.querySelectorAll<HTMLButtonElement>('.builder-opts button')].find(
      (b) => b.textContent?.trim() === 'weapon',
    )!;
    expect(weaponBtn.classList.contains('on')).toBe(true); // 選取值以塗深按鈕呈現
    expect(titleTexts(el)).toEqual(['火之劍', '焰之槍']); // 過濾結果不變
  });
});

describe('filterByBuilder（純函式）', () => {
  const list: DataItem[] = [
    { name: 'A', price: 100, type: 'weapon' },
    { name: 'B', price: 200, type: 'armor' },
    { name: 'C', price: 300 }, // 無 type
    { name: 'D', type: 'tool' }, // 無 price
  ];
  const price: DataSearchFilter = { kind: 'range', key: 'price' };
  const type: DataSearchFilter = { kind: 'selection', key: 'type', options: ['weapon', 'tool'] };

  it('items 為空或無作用中項目時原樣返回', () => {
    expect(filterByBuilder(list, [], {}, 'and')).toBe(list);
    expect(filterByBuilder(list, [price, type], {}, 'or')).toBe(list);
    expect(filterByBuilder(list, [price], { price: { from: null, to: null } })).toBe(list); // 兩側皆開放＝不作用
  });

  it('range：含端點、單側開放、非數字不命中', () => {
    expect(filterByBuilder(list, [price], { price: { from: 100, to: 200 } })).toEqual([list[0], list[1]]);
    expect(filterByBuilder(list, [price], { price: { from: null, to: 100 } })).toEqual([list[0]]); // D 無價格
  });

  it('selection：字串完全比對（數值欄位轉字串），null 不命中', () => {
    expect(filterByBuilder(list, [type], { type: { selected: ['weapon', 'tool'] } })).toEqual([
      list[0],
      list[3],
    ]);
    const priceSelect: DataSearchFilter = { kind: 'selection', key: 'price', options: ['200'] };
    expect(filterByBuilder(list, [priceSelect], { price: { selected: ['200'] } })).toEqual([list[1]]);
  });

  it('selection 陣列欄位：任一元素命中即命中（如天賦時機 phase），null／空陣列不命中', () => {
    const list: DataItem[] = [
      { name: 'A', phase: ['常駐', '攻擊'] },
      { name: 'B', phase: ['準備'] },
      { name: 'C' }, // 無 phase 欄位
      { name: 'D', phase: [] }, // 空陣列
    ];
    const phase: DataSearchFilter = { kind: 'selection', key: 'phase', options: ['常駐', '特殊'] };
    expect(filterByBuilder(list, [phase], { phase: { selected: ['常駐'] } })).toEqual([list[0]]);
    expect(filterByBuilder(list, [phase], { phase: { selected: ['特殊', '準備'] } })).toEqual([
      list[1],
    ]);
  });

  it('多項目 and／or 組合', () => {
    const values = { price: { from: 200, to: null }, type: { selected: ['armor'] } };
    expect(filterByBuilder(list, [price, type], values)).toEqual([list[1]]); // and：B（≥200 且 armor）
    expect(filterByBuilder(list, [price, type], values, 'or')).toEqual([list[1], list[2]]); // or：B、C（價格≥200）；D 的 type=tool 不在選值（['armor']）
  });
});

describe('DataViewer 分頁（單頁最多 50 筆）', () => {
  const manyItems: DataItem[] = Array.from({ length: 120 }, (_, i) => ({ name: `項目${i}` }));
  const namesOf = (items: DataItem[]) => items.map((it) => it['name']);

  it('超過 50 筆時分頁：每頁最多 50 筆，控制列顯示頁碼，上一頁／下一頁切換', () => {
    const { fixture, el } = render({ src: manyItems });

    expect(el.querySelectorAll('.item').length).toBe(50);
    expect(titleTexts(el)).toEqual(namesOf(manyItems.slice(0, 50)));
    expect(el.querySelector('.pager-info')?.textContent).toContain('第 1 / 3 頁');
    const prev = el.querySelector<HTMLButtonElement>('.pager-prev')!;
    const next = el.querySelector<HTMLButtonElement>('.pager-next')!;
    expect(prev.disabled).toBe(true); // 第一頁：上一頁停用
    expect(next.disabled).toBe(false);

    next.click();
    fixture.detectChanges();
    expect(el.querySelectorAll('.item').length).toBe(50);
    expect(titleTexts(el)).toEqual(namesOf(manyItems.slice(50, 100)));
    expect(el.querySelector('.pager-info')?.textContent).toContain('第 2 / 3 頁');

    next.click();
    fixture.detectChanges();
    expect(el.querySelectorAll('.item').length).toBe(20); // 末頁 20 筆
    expect(titleTexts(el)).toEqual(namesOf(manyItems.slice(100)));
    expect(el.querySelector<HTMLButtonElement>('.pager-next')!.disabled).toBe(true);

    prev.click(); // 回第二頁
    fixture.detectChanges();
    expect(el.querySelector('.pager-info')?.textContent).toContain('第 2 / 3 頁');
  });

  it('50 筆以內不分頁：無控制列', () => {
    const { el } = render({ src: manyItems.slice(0, 50) });

    expect(el.querySelectorAll('.item').length).toBe(50);
    expect(el.querySelector('.pager')).toBeNull();
  });

  it('搜尋與清除關鍵字時回到第 1 頁；過濾後頁數隨結果集重算', () => {
    const { fixture, el } = render({ src: manyItems, search: { fields: [{ key: 'name' }] } });

    el.querySelector<HTMLButtonElement>('.pager-next')!.click(); // 切到第 2 頁
    fixture.detectChanges();
    expect(el.querySelector('.pager-info')?.textContent).toContain('第 2 / 3 頁');

    const input = el.querySelector<HTMLInputElement>('input.search')!;
    input.value = '項目10';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    // 「項目10」命中 項目10、項目100–109 共 11 筆 → 僅一頁：控制列消失、回到第 1 頁
    expect(el.querySelectorAll('.item').length).toBe(11);
    expect(el.querySelector('.pager')).toBeNull();
    expect(el.querySelector('.count')?.textContent).toContain('符合 11 筆');

    input.value = '';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(el.querySelector('.pager-info')?.textContent).toContain('第 1 / 3 頁');
  });

  it('換資料來源時回到第 1 頁', () => {
    const { fixture, el } = render({ src: manyItems });

    el.querySelector<HTMLButtonElement>('.pager-next')!.click(); // 切到第 2 頁
    fixture.detectChanges();
    expect(el.querySelector('.pager-info')?.textContent).toContain('第 2 / 3 頁');

    fixture.componentRef.setInput('src', manyItems.slice()); // 新陣列參考＝資料變動
    fixture.detectChanges();
    expect(el.querySelector('.pager-info')?.textContent).toContain('第 1 / 3 頁');
  });

  it('分頁與排序併用：第 2 頁呈現排序後的第 51–100 筆', () => {
    // sortCfg 預設欄位 price 在 manyItems 皆未設定：全部同值、穩定排序維持原順序
    const { fixture, el } = render({ src: manyItems, sort: sortCfg });

    el.querySelector<HTMLButtonElement>('.pager-next')!.click();
    fixture.detectChanges();

    expect(titleTexts(el)).toEqual(namesOf(manyItems.slice(50, 100)));
  });
});
