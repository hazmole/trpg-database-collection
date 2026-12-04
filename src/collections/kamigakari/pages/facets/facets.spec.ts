import { TestBed } from '@angular/core/testing';
import { Router, convertToParamMap, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { KamigakariFacetsPage } from './facets';

/** 主項目：甲／乙為一般結構，丙為最小結構（缺一切欄位不容許崩潰） */
const facets = [
  {
    name: '甲',
    alias: ['Alpha'],
    category: '戰鬥',
    states: { phy_hit: 1, phy_evd: 2, speed: 7 },
    desc: ['甲說明一', '', '甲說明二'],
    effect: ['效果一', '效果二'],
    typeA: ['A說明一', 'A說明二'],
    typeB: ['B說明一'],
  },
  {
    name: '乙',
    states: { hp: 20 },
    desc: ['乙說明'],
    effect: ['效果乙'],
    typeA: ['乙A說明'],
    typeB: ['乙B說明'],
  },
  { name: '丙' },
];

/** 稱號天賦：type ＝ AS-{稱號名}-{A|B} */
const talents = [
  { name: '天賦甲A一', type: 'AS-甲-A' },
  { name: '天賦甲A二', type: 'AS-甲-A' },
  { name: '天賦甲B一', type: 'AS-甲-B' },
  { name: '天賦乙A一', type: 'AS-乙-A' },
];

/** queryMap 由 CollectionPage 轉傳，測試直接以 input 給入（t＝稱號、s＝類型）；
 *  fetch 依 URL 分流兩份資料檔（facets.json 主項目／talents-facet.json 天賦） */
async function render(params: { t?: string; s?: string } = {}) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: unknown) => ({
      ok: true,
      json: async () => (String(input).includes('talents-facet') ? talents : facets),
    })),
  );
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(KamigakariFacetsPage);
  fixture.componentRef.setInput('name', 'kamigakari');
  fixture.componentRef.setInput('queryMap', convertToParamMap(params));
  fixture.detectChanges();
  await new Promise((resolve) => setTimeout(resolve)); // flush 兩個 resource 讀檔
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

/** 頁面上有兩組 select-tab：[0]＝稱號主分頁、[1]＝類型子分頁 */
const navsOf = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>('.select-tab')];
const buttonsIn = (nav: Element) => [...nav.querySelectorAll<HTMLButtonElement>('button')];
const tick = () => new Promise((resolve) => setTimeout(resolve));

describe('KamigakariFacetsPage 稱號分頁', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('依資料產生分頁，無參數時預設第一稱號＋類型A，顯示資料與對應天賦', async () => {
    const { el } = await render();

    expect(buttonsIn(navsOf(el)[0]).map((b) => b.textContent?.trim())).toEqual(['甲', '乙', '丙']);
    expect(buttonsIn(navsOf(el)[0])[0].classList.contains('active')).toBe(true);

    const detail = el.querySelector('.facet-detail');
    expect(detail?.querySelector('h2')?.textContent).toContain('甲');
    expect(detail?.querySelector('.alias')?.textContent?.trim()).toBe('Alpha');
    expect(detail?.querySelector('.category')?.textContent?.trim()).toBe('戰鬥');
    // 基礎能力表：單列 9 欄；缺值顯示 em-dash
    const cells = [...(detail?.querySelectorAll('.states tbody td') ?? [])];
    expect(cells.length).toBe(9);
    expect(cells[0]?.textContent?.trim()).toBe('1');
    expect(cells[2]?.textContent?.trim()).toBe('—');
    // 描述與稱號效果（空字串段落剔除）
    expect(detail?.querySelectorAll('.desc p').length).toBe(2);
    expect(detail?.querySelectorAll('.effect li').length).toBe(2);
    // 類型 A 說明與天賦（AS-甲-A）
    expect(detail?.querySelectorAll('.notes li').length).toBe(2);
    expect(el.querySelectorAll('.item').length).toBe(2);
  });

  it('帶 s=B 時切到類型B：顯示 B 說明並列出 AS-{稱號}-B 天賦', async () => {
    const { el } = await render({ s: 'B' });

    const subButtons = buttonsIn(navsOf(el)[1]);
    expect(subButtons.map((b) => b.textContent?.trim())).toEqual(['類型A', '類型B']);
    expect(subButtons[1].classList.contains('active')).toBe(true);
    expect(el.querySelector('.facet-detail .notes li')?.textContent?.trim()).toBe('B說明一');
    expect(el.querySelectorAll('.item').length).toBe(1);
  });

  it('帶 t 參數時切到對應稱號；缺漏欄位以 em-dash／隱藏區塊呈現', async () => {
    const { el } = await render({ t: '乙' });

    expect(navsOf(el)[0].querySelectorAll('button')[1].classList.contains('active')).toBe(true);
    expect(el.querySelector('.facet-detail h2')?.textContent).toContain('乙');
    const cells = [...el.querySelectorAll('.states tbody td')];
    expect(cells[8]?.textContent?.trim()).toBe('20');
    expect(cells.slice(0, 8).every((c) => c.textContent?.trim() === '—')).toBe(true);
    expect(el.querySelector('.facet-detail .alias')).toBeNull(); // 乙無 alias → 不顯示
    expect(el.querySelectorAll('.notes li').length).toBe(1); // 乙 typeA
    expect(el.querySelectorAll('.item').length).toBe(1); // AS-乙-A
  });

  it('t 找不到或 s 非法時分別回退第一分頁與類型A', async () => {
    const { el } = await render({ t: 'no-such-facet', s: 'X' });

    expect(navsOf(el)[0].querySelectorAll('button')[0].classList.contains('active')).toBe(true);
    expect(navsOf(el)[1].querySelectorAll('button')[0].classList.contains('active')).toBe(true);
    expect(el.querySelectorAll('.item').length).toBe(2); // 回退後仍為 AS-甲-A
  });

  it('選擇類型子分頁會更新 URL 參數 s=B', async () => {
    const { el } = await render();
    const router = TestBed.inject(Router);

    buttonsIn(navsOf(el)[1])[1].click(); // 類型B
    await tick();

    expect(router.url).toContain('s=B');
  });

  it('切換主分頁會更新 t 並清除 s（自類型A重新開始）', async () => {
    const { el } = await render({ s: 'B' });
    const router = TestBed.inject(Router);

    buttonsIn(navsOf(el)[0])[1].click(); // 乙
    await tick();

    expect(router.url).toContain(`t=${encodeURIComponent('乙')}`);
    expect(router.url).not.toContain('s=');
  });

  it('最小結構稱號（丙：缺全部欄位）不崩潰且以空狀態呈現', async () => {
    const { el } = await render({ t: '丙' });

    expect(navsOf(el)[0].querySelectorAll('button')[2].classList.contains('active')).toBe(true);
    expect(el.querySelector('.facet-detail h2')?.textContent).toContain('丙');
    const cells = [...el.querySelectorAll('.states tbody td')];
    expect(cells.length).toBe(9);
    expect(cells.every((c) => c.textContent?.trim() === '—')).toBe(true);
    expect(el.querySelector('.facet-detail .desc')).toBeNull();
    expect(el.querySelector('.effect')).toBeNull();
    expect(el.querySelector('.notes')).toBeNull();
    expect(el.querySelectorAll('.item').length).toBe(0);
  });
});