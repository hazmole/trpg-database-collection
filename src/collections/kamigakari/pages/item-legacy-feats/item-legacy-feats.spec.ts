import { TestBed } from '@angular/core/testing';
import { Router, convertToParamMap, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { KamigakariItemUpgradesFeatsPage } from './item-upgrades-feats';

/** 追加效果資料樁：劍兩筆（800／1500，預設照價格排序）＋魔法一筆（value／cost 為 '-'） */
const upgrades = [
  { type: 'upgrade-劍', name: '焰之刃', value: 5, cost: 800, effect: '命中時［火傷］+1。' },
  { type: 'upgrade-劍', name: '破邪之刃', value: 2, cost: 1500, effect: '此［武器］的［物D］+3。' },
  { type: 'upgrade-魔法', name: '魔導增幅', value: '-', cost: '-', effect: '此［武器］的［魔D］+2。' },
];

/** 神器能力資料樁：武器／共通各一筆 */
const feats = [
  { type: 'legacyFeat-weapon', name: '幻影的魔力', effect: '［裝備］中，1場戰鬥1次，［攻擊行動］的目標的［被動判定］達成值-2。' },
  { type: 'legacyFeat-common', name: '神器共鳴', effect: '［裝備］中，［HP］恢復量+1。' },
];

/** queryMap 由 CollectionPage 轉傳，測試直接以 input 給入（t 為分頁參數；無參數＝劍分頁） */
async function render(
  data: Record<string, unknown>[] = upgrades,
  feat: Record<string, unknown>[] = feats,
  tab?: string,
) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string | URL | Request) => ({
      ok: true,
      json: async () => (String(url).includes('items-legacy-feat') ? feat : data),
    })),
  );
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(KamigakariItemUpgradesFeatsPage);
  fixture.componentRef.setInput('name', 'kamigakari');
  fixture.componentRef.setInput('queryMap', convertToParamMap(tab ? { t: tab } : {}));
  fixture.detectChanges();
  await new Promise((resolve) => setTimeout(resolve)); // flush resource 讀檔
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

const cardsOf = (el: HTMLElement) =>
  [...el.querySelectorAll<HTMLElement>('.item-kamigakari-item')];

const tabButtons = (el: HTMLElement) =>
  [...el.querySelectorAll<HTMLButtonElement>('.select-tab button')];

/** 各卡名稱（TitleCell .title 文字，含◇前綴，照 DOM 順序＝目前的顯示順序） */
const titleNames = (el: HTMLElement) =>
  cardsOf(el).map((card) => card.querySelector('.title')?.textContent?.trim() ?? '');

/** 依名稱找卡（頁面預設照價格排序，不能照索引取卡） */
const cardByName = (el: HTMLElement, name: string) => {
  const card = cardsOf(el).find(
    (c) => c.querySelector('.title')?.textContent?.includes(name),
  );
  if (!card) throw new Error(`找不到卡片：${name}`);
  return card;
};

/** 欄位卡內容（BlockCell 第二個 div＝值；欄名由 :before 產生不在 DOM） */
const cellTexts = (card: HTMLElement) =>
  [...card.querySelectorAll<HTMLElement>('.BlockCell')].map(
    (cell) => cell.children[1]?.textContent?.trim() ?? '',
  );

/** 效果列文字 */
const effectLines = (card: HTMLElement) =>
  [...card.querySelectorAll<HTMLElement>('.effect-line')].map(
    (l) => l.textContent?.trim() ?? '',
  );

/** 固定分頁清單（與頁面 tabs 對應：追加效果六形＋神器能力四類） */
const TAB_LABELS = ['劍', '槍', '斧', '錘', '射擊', '魔法', '武器能力', '防具能力', '裝飾能力', '共通能力'];

describe('KamigakariItemUpgradesFeatsPage 分頁標籤', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('固定顯示十個分頁，無參數時預設劍分頁照價格昇順', async () => {
    const { el } = await render();

    expect(tabButtons(el).map((b) => b.textContent?.trim())).toEqual(TAB_LABELS);
    expect(tabButtons(el)[0].classList.contains('active')).toBe(true);
    // 劍分頁僅兩列：焰之刃 800 ＜ 破邪之刃 1500（value 2 → ◇前綴）
    expect(titleNames(el)).toEqual(['焰之刃', '◇破邪之刃']);
    expect(el.querySelector('.count')?.textContent).toContain('全 2 筆');
  });

  it('帶 t=feat-weapon 參數時切到武器能力分頁', async () => {
    const { el } = await render(undefined, undefined, 'feat-weapon');

    expect(tabButtons(el)[6].classList.contains('active')).toBe(true);
    expect(titleNames(el)).toEqual(['幻影的魔力']);
    expect(el.textContent).not.toContain('神器共鳴');
  });

  it('t 參數找不到對應分頁時回到劍分頁', async () => {
    const { el } = await render(undefined, undefined, 'no-such-tab');

    expect(tabButtons(el)[0].classList.contains('active')).toBe(true);
    expect(titleNames(el)).toEqual(['焰之刃', '◇破邪之刃']);
  });

  it('選擇分頁會更新 URL 參數 t={tab}', async () => {
    const { el } = await render();
    const router = TestBed.inject(Router);

    tabButtons(el)[9].click(); // 共通能力
    await new Promise((resolve) => setTimeout(resolve));

    expect(router.url).toContain('t=feat-common');
  });
});

describe('KamigakariItemUpgradesFeatsPage 排序與搜尋', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('排序欄提供價格／效果值，切到效果值昇順重新排列', async () => {
    const { fixture, el } = await render();
    const select = el.querySelector<HTMLSelectElement>('.data-toolbar .sort select')!;
    expect([...select.querySelectorAll('option')].map((o) => o.textContent?.trim())).toEqual([
      '價格',
      '效果值',
    ]);

    select.value = 'value';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    // 效果值昇順：破邪之刃 2 ＜ 焰之刃 5
    expect(titleNames(el)).toEqual(['◇破邪之刃', '焰之刃']);
  });

  it('搜尋框比對名稱過濾卡片', async () => {
    const { fixture, el } = await render();
    const search = el.querySelector<HTMLInputElement>('.data-toolbar .search')!;

    search.value = '焰之';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(titleNames(el)).toEqual(['焰之刃']);
    expect(el.querySelector('.count')?.textContent).toContain('符合 1 筆');
  });

  it('神器能力分頁搜尋比對效果欄', async () => {
    const { fixture, el } = await render(undefined, undefined, 'feat-common');
    const search = el.querySelector<HTMLInputElement>('.data-toolbar .search')!;

    search.value = '恢復';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(titleNames(el)).toEqual(['神器共鳴']);
  });
});

describe('KamigakariItemUpgradesFeatsPage 渲染器卡面', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('追加效果卡：標籤／◇前綴／效果值＋價格欄／效果列（劍分頁）', async () => {
    const { el } = await render();

    const card = cardByName(el, '破邪之刃');
    expect(card.querySelector('.tag')?.textContent?.trim()).toBe('追加效果-劍');
    // value 2 ≤ 2 整數 → ◇前綴
    expect(card.querySelector('.title')?.textContent?.trim()).toBe('◇破邪之刃');
    // 效果值＋價格（cost 整數 → G 後綴）
    expect(cellTexts(card)).toEqual(['2', '1500G']);
    expect(effectLines(card)).toEqual(['此［武器］的［物D］+3。']);
  });

  it("value／cost 為 '-' 的追加效果卡：原樣顯示、價格「非賣品」（魔法分頁）", async () => {
    const { el } = await render(undefined, undefined, 'magic');

    const card = cardByName(el, '魔導增幅');
    // '-' 非整數 → 無◇前綴
    expect(card.querySelector('.title')?.textContent?.trim()).toBe('魔導增幅');
    expect(cellTexts(card)).toEqual(['-', '非賣品']);
  });

  it('神器能力卡：標籤＋僅效果列，無欄位卡與展開按鈕', async () => {
    const { el } = await render(undefined, undefined, 'feat-weapon');

    const card = cardByName(el, '幻影的魔力');
    expect(card.querySelector('.tag')?.textContent?.trim()).toBe('神器能力-武器');
    expect(cellTexts(card)).toEqual([]);
    expect(card.querySelector('.ToggleBtnWrapper')).toBeNull();
    expect(effectLines(card)).toEqual([
      '［裝備］中，1場戰鬥1次，［攻擊行動］的目標的［被動判定］達成值-2。',
    ]);
  });
});