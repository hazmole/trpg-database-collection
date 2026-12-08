import { ComponentFixture, TestBed } from '@angular/core/testing';
import { convertToParamMap } from '@angular/router';
import { vi } from 'vitest';
import { KamigakariTalentsPage } from './talents';

/** 三份資料檔各別範例（頁面依 srcFiles 順序合併） */
const facetTalents = [{ name: '《破神秘奧》', type: 'AS-始源滅殺者-A', effect: '物理攻擊。' }];
const ancestryTalents = [{ name: '《銳之一擊》', type: 'ancestry-封神', effect: '物理攻擊。' }];
const commonTalents = [
  { name: '《跳躍能力》', type: 'common-ancestry', effect: '特殊效果。' },
  { name: '《靈威加速》', type: 'common-normal', effect: '特殊效果。' },
];

/** stub fetch：三種資料檔各回對應範例，其他 url 視為未預期 */
async function render() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      const body = url.endsWith('talents-facet.json')
        ? facetTalents
        : url.endsWith('talents-ancestry.json')
          ? ancestryTalents
          : url.endsWith('talents-common.json')
            ? commonTalents
            : null;
      if (!body) throw new Error(`unexpected fetch：${url}`);
      return { ok: true, json: async (): Promise<unknown> => body };
    }),
  );
  TestBed.configureTestingModule({});
  const fixture = TestBed.createComponent(KamigakariTalentsPage);
  fixture.componentRef.setInput('name', 'kamigakari');
  fixture.componentRef.setInput('queryMap', convertToParamMap({}));
  fixture.detectChanges();
  await new Promise((resolve) => setTimeout(resolve)); // flush resource 讀檔
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

/** 卡片上的天賦名（去除模板換行造成的空白） */
const names = (el: HTMLElement) =>
  [...el.querySelectorAll('.item .title')].map((t) => t.textContent?.replace(/\s+/g, '') ?? '');

/** 搜尋框輸入關鍵字並等待過濾渲染完成 */
async function typeSearch(fixture: ComponentFixture<KamigakariTalentsPage>, el: HTMLElement, value: string) {
  const input = el.querySelector<HTMLInputElement>('input.search');
  expect(input).toBeTruthy();
  input!.value = value;
  input!.dispatchEvent(new Event('input'));
  await new Promise((resolve) => setTimeout(resolve));
  fixture.detectChanges();
}

describe('KamigakariTalentsPage 全部天賦', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('彙整三份資料檔為同一清單，不渲染分頁', async () => {
    const { el } = await render();

    const urls = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls.map((c) => String(c[0]));
    expect(urls).toContain('collections/kamigakari/dat/talents-facet.json');
    expect(urls).toContain('collections/kamigakari/dat/talents-ancestry.json');
    expect(urls).toContain('collections/kamigakari/dat/talents-common.json');

    expect(el.querySelectorAll('.item').length).toBe(4);
    expect(el.querySelector('.select-tab')).toBeNull(); // 無分頁
    expect(el.querySelector('.count')?.textContent).toContain('全 4 筆');
  });

  it('渲染器依 type 顯示類別標籤（稱號／種族／共通）', async () => {
    const { el } = await render();

    const tags = [...el.querySelectorAll('.item .tag')].map((t) => t.textContent?.trim());
    expect(tags).toContain('稱號-始源滅殺者-A');
    expect(tags).toContain('種族-封神');
    expect(tags).toContain('共通種族');
    expect(tags).toContain('共通');
  });

  it('預設以類別昇順排序，切換降順後清單完全反轉', async () => {
    const { fixture, el } = await render();
    const before = names(el);
    expect(new Set(before).size).toBe(before.length); // 名稱皆唯一 → 反轉可精確斷言

    el.querySelector<HTMLButtonElement>('.sort button')?.click(); // 昇順 ↔ 降順
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();

    expect(names(el)).toEqual([...before].reverse());
  });

  it('搜尋以名稱過濾', async () => {
    const { fixture, el } = await render();
    await typeSearch(fixture, el, '靈威');

    expect(names(el)).toEqual(['《靈威加速》']);
    expect(el.querySelector('.count')?.textContent).toContain('符合 1 筆');
  });

  it('搜尋也比對類別代碼（type）', async () => {
    const { fixture, el } = await render();
    await typeSearch(fixture, el, '封神');

    expect(names(el)).toEqual(['《銳之一擊》']);
  });
});