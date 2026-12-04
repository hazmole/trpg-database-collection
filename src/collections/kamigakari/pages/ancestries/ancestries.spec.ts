import { TestBed } from '@angular/core/testing';
import { Router, convertToParamMap, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { KamigakariAncestriesPage } from './ancestries';

/** 主項目：甲／乙為一般結構，丙為最小結構（缺 states/feat/desc 不容許崩潰） */
const ancestries = [
  {
    name: '甲',
    states: {
      phy: { con: 5 },
      gen: { con: 4, dex: 4, int: 2, wil: 1, luc: 4 },
      mgc: { con: 2, dex: 3, int: 5, wil: 4, luc: 1 },
    },
    feat: { name: '特性甲', effect: ['效果一', '', '效果二'] },
    desc: ['甲說明一', '', '甲說明二'],
  },
  {
    name: '乙',
    states: { phy: { con: 1, dex: 2, int: 3, wil: 4, luc: 5 } },
    feat: { name: '特性乙', effect: ['效果乙'] },
    desc: ['乙說明'],
  },
  { name: '丙' },
];

/** 種族天賦：type ＝ ancestry-{種族名} */
const talents = [
  { name: '天賦甲一', type: 'ancestry-甲' },
  { name: '天賦甲二', type: 'ancestry-甲' },
  { name: '天賦乙一', type: 'ancestry-乙' },
];

/** queryMap 由 CollectionPage 轉傳，測試直接以 input 給入（t 為分頁參數）；
 *  fetch 依 URL 分流兩份資料檔（ancestries.json 主項目／talents-ancestry.json 天賦） */
async function render(query?: string) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: unknown) => ({
      ok: true,
      json: async () => (String(input).includes('ancestries.json') ? ancestries : talents),
    })),
  );
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(KamigakariAncestriesPage);
  fixture.componentRef.setInput('name', 'kamigakari');
  fixture.componentRef.setInput('queryMap', convertToParamMap(query ? { t: query } : {}));
  fixture.detectChanges();
  await new Promise((resolve) => setTimeout(resolve)); // flush 兩個 resource 讀檔
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

const tabButtons = (el: HTMLElement) =>
  [...el.querySelectorAll<HTMLButtonElement>('.select-tab button')];

describe('KamigakariAncestriesPage 種族分頁', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('依資料產生分頁，無參數時預設切第一個種族並顯示其資料與對應天賦', async () => {
    const { el } = await render();

    expect(tabButtons(el).map((b) => b.textContent?.trim())).toEqual(['甲', '乙', '丙']);
    expect(tabButtons(el)[0].classList.contains('active')).toBe(true);

    const detail = el.querySelector('.ancestry-detail');
    expect(detail?.querySelector('h2')?.textContent?.trim()).toBe('甲');
    // 能力值表：3 列 × 5 欄；缺值（甲 phy 只有 con）顯示 em-dash
    const cells = [...(detail?.querySelectorAll('.states tbody td') ?? [])];
    expect(cells.length).toBe(15);
    expect(cells[0]?.textContent?.trim()).toBe('5');
    expect(cells[1]?.textContent?.trim()).toBe('—');
    // 種族特性與描述（空字串段落剔除）
    expect(detail?.querySelector('.feat b')?.textContent?.trim()).toBe('特性甲');
    expect(detail?.querySelectorAll('.feat li').length).toBe(2);
    expect(detail?.querySelectorAll('.desc p').length).toBe(2);
    // 下方天賦僅列 ancestry-甲
    expect(el.querySelectorAll('.item').length).toBe(2);
  });

  it('帶 t 參數時切到對應種族並更新天賦清單', async () => {
    const { el } = await render('乙');

    expect(tabButtons(el)[1].classList.contains('active')).toBe(true);
    expect(el.querySelector('.ancestry-detail h2')?.textContent?.trim()).toBe('乙');
    const cells = [...(el.querySelectorAll('.states tbody td') ?? [])];
    expect(cells.slice(0, 5).map((c) => c.textContent?.trim())).toEqual(['1', '2', '3', '4', '5']);
    expect(el.querySelectorAll('.item').length).toBe(1);
  });

  it('t 參數找不到對應種族時回到第一個分頁', async () => {
    const { el } = await render('no-such-ancestry');

    expect(tabButtons(el)[0].classList.contains('active')).toBe(true);
    expect(el.querySelector('.ancestry-detail h2')?.textContent?.trim()).toBe('甲');
    expect(el.querySelectorAll('.item').length).toBe(2);
  });

  it('選擇分頁會更新 URL 參數 t={種族名}', async () => {
    const { el } = await render();
    const router = TestBed.inject(Router);

    tabButtons(el)[1].click(); // 乙
    await new Promise((resolve) => setTimeout(resolve));

    expect(router.url).toContain(`t=${encodeURIComponent('乙')}`);
  });

  it('最小結構種族（缺 states/feat/desc）不崩潰且以空狀態呈現', async () => {
    const { el } = await render('丙');

    expect(tabButtons(el)[2].classList.contains('active')).toBe(true);
    expect(el.querySelector('.ancestry-detail h2')?.textContent?.trim()).toBe('丙');
    const cells = [...(el.querySelectorAll('.states tbody td') ?? [])];
    expect(cells.length).toBe(15);
    expect(cells.every((c) => c.textContent?.trim() === '—')).toBe(true);
    expect(el.querySelector('.feat')).toBeNull();
    expect(el.querySelectorAll('.lore').length).toBe(0);
    expect(el.querySelectorAll('.item').length).toBe(0);
  });
});