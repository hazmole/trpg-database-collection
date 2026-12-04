import { TestBed } from '@angular/core/testing';
import { DataItem } from '../renderers/data-renderer';
import { DataSearch, DataSort, DataViewer } from './data-viewer';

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

/** 讀檔在呼叫端：資料直接以陣列傳入，元件為純呈現，无需任何 fetch mock */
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

    expect(el.querySelector('h1')).toBeNull(); // 標題／描述属頁面層，共用套件不含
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
