import { TestBed } from '@angular/core/testing';
import { Router, convertToParamMap, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { KamigakariItemLegacyFeatsPage } from './item-legacy-feats';

/** 神器能力資料樁：共通／武器／防具／裝飾各一筆（各分頁僅一筆，避免無價格排序不穩定） */
const feats = [
  { type: 'legacyFeat-common', name: '神器共鳴', effect: '［裝備］中，［HP］恢復量+1。' },
  { type: 'legacyFeat-weapon', name: '幻影的魔力', effect: '［裝備］中，1場戰鬥1次，［攻擊行動］的目標的［被動判定］達成值-2。' },
  { type: 'legacyFeat-protector', name: '守護的结界', effect: '［裝備］中，受到攻擊時［物D］+1。' },
  { type: 'legacyFeat-accessory', name: '裝飾共鳴', effect: '［裝備］中，［HP］最大值+2。' },
];

/** queryMap 由 CollectionPage 轉傳，測試直接以 input 給入（t 為分頁參數；無參數＝共通分頁） */
async function render(
  feat: Record<string, unknown>[] = feats,
  tab?: string,
) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({
      ok: true,
      json: async () => feat,
    })),
  );
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(KamigakariItemLegacyFeatsPage);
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

/** 各卡名稱（TitleCell .title 文字，照 DOM 順序＝目前的顯示順序） */
const titleNames = (el: HTMLElement) =>
  cardsOf(el).map((card) => card.querySelector('.title')?.textContent?.trim() ?? '');

/** 依名稱找卡 */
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

/** 固定分頁清單（與頁面 tabs 對應：神器能力四類） */
const TAB_LABELS = ['共通', '武器', '防具', '裝飾'];

describe('KamigakariItemLegacyFeatsPage 分頁標籤', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('固定顯示共通／武器／防具／裝飾四分頁，無參數時預設共通分頁', async () => {
    const { el } = await render();

    expect(tabButtons(el).map((b) => b.textContent?.trim())).toEqual(TAB_LABELS);
    expect(tabButtons(el)[0].classList.contains('active')).toBe(true);
    // 共通分頁僅一筆；武器／防具／裝飾筆不顯示
    expect(titleNames(el)).toEqual(['神器共鳴']);
    expect(el.textContent).not.toContain('幻影的魔力');
    expect(el.textContent).not.toContain('守護的结界');
    expect(el.textContent).not.toContain('裝飾共鳴');
    expect(el.querySelector('.count')?.textContent).toContain('全 1 筆');
  });

  it('帶 t=feat-weapon 參數時切到武器分頁', async () => {
    const { el } = await render(feats, 'feat-weapon');

    expect(tabButtons(el)[1].classList.contains('active')).toBe(true);
    expect(titleNames(el)).toEqual(['幻影的魔力']);
    expect(el.textContent).not.toContain('神器共鳴');
  });

  it('t 參數找不到對應分頁時回到共通分頁', async () => {
    const { el } = await render(feats, 'no-such-tab');

    expect(tabButtons(el)[0].classList.contains('active')).toBe(true);
    expect(titleNames(el)).toEqual(['神器共鳴']);
  });

  it('選擇分頁會更新 URL 參數 t={tab}', async () => {
    const { el } = await render();
    const router = TestBed.inject(Router);

    tabButtons(el)[3].click(); // 裝飾
    await new Promise((resolve) => setTimeout(resolve));

    expect(router.url).toContain('t=feat-accessory');
  });
});

describe('KamigakariItemLegacyFeatsPage 搜尋', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('搜尋框比對名稱過濾卡片（共通分頁）', async () => {
    const { fixture, el } = await render();
    const search = el.querySelector<HTMLInputElement>('.data-toolbar .search')!;

    search.value = '共鳴';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(titleNames(el)).toEqual(['神器共鳴']);
    expect(el.querySelector('.count')?.textContent).toContain('符合 1 筆');
  });

  it('神器能力分頁搜尋比對效果欄', async () => {
    const { fixture, el } = await render(feats, 'feat-weapon');
    const search = el.querySelector<HTMLInputElement>('.data-toolbar .search')!;

    search.value = '被動判定';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(titleNames(el)).toEqual(['幻影的魔力']);
  });
});

describe('KamigakariItemLegacyFeatsPage 渲染器卡面', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('神器能力卡：標籤＋僅效果列，無欄位卡與展開按鈕', async () => {
    const { el } = await render(feats, 'feat-weapon');

    const card = cardByName(el, '幻影的魔力');
    expect(card.querySelector('.tag')?.textContent?.trim()).toBe('神器能力-武器');
    expect(cellTexts(card)).toEqual([]);
    expect(card.querySelector('.ToggleBtnWrapper')).toBeNull();
    expect(effectLines(card)).toEqual([
      '［裝備］中，1場戰鬥1次，［攻擊行動］的目標的［被動判定］達成值-2。',
    ]);
  });
});