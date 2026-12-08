import { TestBed } from '@angular/core/testing';
import { DataItem } from '../renderers/data-renderer';
import { DataSearch, DataSort, DataViewer } from './data-viewer';
import { applySearchHighlight, clearSearchHighlight } from './highlight';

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

    applySearchHighlight(host, 'hello');
    expect(host.querySelectorAll('mark.search-hit').length).toBe(2);

    applySearchHighlight(host, 'hello'); // 再呼叫：先還原再標，不疊加
    expect(host.querySelectorAll('mark.search-hit').length).toBe(2);
    expect(host.textContent).toBe('hello world hello');

    applySearchHighlight(host, '   '); // 僅空白關鍵字＝只清除
    expect(host.querySelectorAll('mark').length).toBe(0);

    clearSearchHighlight(host); // 無標記時無事發生
    expect(host.querySelector('p')?.childNodes.length).toBe(1);
    expect(host.textContent).toBe('hello world hello');
  });
});
