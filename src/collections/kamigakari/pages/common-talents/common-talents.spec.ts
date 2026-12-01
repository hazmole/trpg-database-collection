import { TestBed } from '@angular/core/testing';
import { Router, convertToParamMap, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { KamigakariCommonTalentsPage } from './common-talents';

const talents = [
  { name: '甲', type: 'common-normal' },
  { name: '乙', type: 'common-advanced5' },
  { name: '丙', type: 'common-normal' },
];

/** queryMap 由 CollectionPage 轉傳，測試直接以 input 給入（t 為分頁參數） */
async function render(query?: string) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, json: async () => talents })),
  );
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(KamigakariCommonTalentsPage);
  fixture.componentRef.setInput('name', 'kamigakari');
  fixture.componentRef.setInput('queryMap', convertToParamMap(query ? { t: query } : {}));
  fixture.detectChanges();
  await new Promise((resolve) => setTimeout(resolve)); // flush resource 讀檔
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

const tabButtons = (el: HTMLElement) =>
  [...el.querySelectorAll<HTMLButtonElement>('.select-tab button')];

describe('KamigakariCommonTalentsPage 分頁標籤', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('分頁依 type 首現順序去重，無參數時預設切第一個分頁', async () => {
    const { el } = await render();

    expect(tabButtons(el).map((b) => b.textContent?.trim())).toEqual(['共通', '高等-5等']);
    expect(tabButtons(el)[0].classList.contains('active')).toBe(true);
    expect(el.querySelectorAll('.item').length).toBe(2); // 僅顯示 common-normal
  });

  it('帶 t 參數時切到對應分頁', async () => {
    const { el } = await render('common-advanced5');

    expect(tabButtons(el)[1].classList.contains('active')).toBe(true);
    expect(el.querySelectorAll('.item').length).toBe(1); // 僅顯示 common-advanced5
  });

  it('t 參數找不到對應分頁時回到第一個分頁', async () => {
    const { el } = await render('no-such-type');

    expect(tabButtons(el)[0].classList.contains('active')).toBe(true);
    expect(el.querySelectorAll('.item').length).toBe(2);
  });

  it('選擇分頁會更新 URL 參數 t={tab}', async () => {
    const { el } = await render();
    const router = TestBed.inject(Router);

    tabButtons(el)[1].click();
    await new Promise((resolve) => setTimeout(resolve));

    expect(router.url).toContain('t=common-advanced5');
  });
});