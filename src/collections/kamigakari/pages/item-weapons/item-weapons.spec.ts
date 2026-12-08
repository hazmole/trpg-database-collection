import { TestBed } from '@angular/core/testing';
import { Router, convertToParamMap, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { KamigakariItemWeaponsPage } from './item-weapons';

/** 武器資料樁：劍／斧／射擊／魔法各一筆＋缺欄列（預設照價格排序） */
const weapons = [
  { type: 'weapon-劍', name: '單手劍', require: [], equip: 'one-hand', hit: 0, dmg: [3], spd: [-2], cost: 500, property: { range: '接近狀態', target: '1體', resist: null, elemental: null, rank: 1 }, effect: '能作為［射擊武器］投擲。' },
  { type: 'weapon-射擊', name: '手槍', require: ['筋力10'], equip: 'one-hand', hit: 1, dmg: [4], spd: [0], cost: 800, isFirearm: true, property: { range: '遠隔狀態', target: '1體', rank: 2 }, effect: '無' },
  { type: 'weapon-斧', name: '戰斧', require: [], equip: 'versatile', hit: 0, dmg: [4, 3], spd: [-2, -3], cost: 1200, property: { range: '接近狀態', target: '1體', rank: 1 }, effect: '無' },
  { type: 'weapon-魔法', name: '魔杖', require: ['魔導系'], equip: 'one-hand', hit: 0, dmg: [2], spd: [-1], cost: 1000, property: { range: '接近狀態', target: '1體', rank: 1 }, effect: '無' },
  { type: 'weapon-劍', name: '裸記錄' },
];

/** 神成神器檔（items-legacy.json）樁：劍／魔法各一筆＋一筆 legacy-鎧（應被過濾掉） */
const legacies = [
  { type: 'legacy-劍', name: '傳說之劍', require: [], equip: 'one-hand', hit: 1, dmg: [5], spd: [-1], cost: 2000, upgrades: [{ lvl: 1, cost: 0, effect: '測試效果。' }], property: { range: '接近狀態', target: '1體', rank: 1 }, effect: '［裝備］中，【力量】獲得+1修正。' },
  { type: 'legacy-魔法', name: '原初之杖', require: [], equip: 'one-hand', hit: 0, dmg: [3], spd: [-1], cost: 1500, effect: '無' },
  { type: 'legacy-鎧', name: '閃耀神衣', require: [], evd: -1, spd: -1, phyArmor: 3, mgcArmor: 1, cost: 1000, effect: '無' },
];

/** queryMap 由 CollectionPage 轉傳，測試直接以 input 給入（t 為分頁參數；無參數＝劍分頁） */
async function render(
  data: Record<string, unknown>[] = weapons,
  legacy: Record<string, unknown>[] = legacies,
  tab?: string,
) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string | URL | Request) => ({
      ok: true,
      json: async () => (String(url).includes('items-legacy') ? legacy : data),
    })),
  );
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(KamigakariItemWeaponsPage);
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

/** 依武器名找卡（頁面預設照價格排序，不能照索引取卡） */
const cardByName = (el: HTMLElement, name: string) => {
  const card = cardsOf(el).find(
    (c) => c.querySelector('.title')?.textContent?.includes(name),
  );
  if (!card) throw new Error(`找不到武器卡：${name}`);
  return card;
};

/** 各卡名稱（TitleCell .title 文字，照 DOM 順序＝目前的顯示順序） */
const titleNames = (el: HTMLElement) =>
  cardsOf(el).map((card) => card.querySelector('.title')?.textContent?.trim() ?? '');

/** 欄位卡內容（BlockCell 第二個 div＝值；欄名由 :before 產生不在 DOM） */
const cellTexts = (card: HTMLElement) =>
  [...card.querySelectorAll<HTMLElement>('.BlockCell')].map(
    (cell) => cell.children[1]?.textContent?.trim() ?? '',
  );

describe('KamigakariItemWeaponsPage 排序與搜尋', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('預設劍分頁依價格昇順排序（缺價格排最前），顯示全部筆數', async () => {
    const { el } = await render(weapons, []);

    // 劍分頁僅兩列：裸記錄缺 cost（''）＜單手劍 500
    expect(titleNames(el)).toEqual(['裸記錄', '單手劍']);
    expect(el.querySelector('.count')?.textContent).toContain('全 2 筆');
  });

  it('方向按鈕切換昇／降順', async () => {
    const { fixture, el } = await render(weapons, []);
    const button = el.querySelector<HTMLButtonElement>('.data-toolbar .sort button')!;

    button.click(); // 昇順→降順
    fixture.detectChanges();

    expect(button.textContent?.trim()).toBe('↓ 降順');
    expect(titleNames(el)).toEqual(['單手劍', '裸記錄']);
  });

  it('排序欄提供價格／限制，切到限制欄不崩潰且顯示全部', async () => {
    const { fixture, el } = await render(weapons, []);
    const select = el.querySelector<HTMLSelectElement>('.data-toolbar .sort select')!;
    expect([...select.querySelectorAll('option')].map((o) => o.textContent?.trim())).toEqual([
      '價格',
      '限制',
    ]);

    select.value = 'requireText';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(titleNames(el).length).toBe(2);
  });

  it('搜尋框比對名稱過濾卡片', async () => {
    const { fixture, el } = await render(weapons, []);
    const search = el.querySelector<HTMLInputElement>('.data-toolbar .search')!;

    search.value = '單手';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(titleNames(el)).toEqual(['單手劍']);
    expect(el.querySelector('.count')?.textContent).toContain('符合 1 筆');
  });

  it('搜尋框比對限制（requireText）過濾卡片（魔法分頁）', async () => {
    const { fixture, el } = await render(weapons, [], 'magic');
    const search = el.querySelector<HTMLInputElement>('.data-toolbar .search')!;

    // 「魔導」只出現在魔杖的 require
    search.value = '魔導';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(titleNames(el)).toEqual(['魔杖']);
  });

  it('搜尋框比對持握（equipText 中文欄）過濾卡片（魔法分頁）', async () => {
    const { fixture, el } = await render(weapons, [], 'magic');
    const search = el.querySelector<HTMLInputElement>('.data-toolbar .search')!;

    // equip 原始值是英文代碼 one-hand， equipText 欄轉「單手」後比對得到
    search.value = '單手';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(titleNames(el)).toEqual(['魔杖']);
  });
});
describe('KamigakariItemWeaponsPage 人造／神成神器複選篩選', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** 點篩選按鈕（index：0＝人造神器、1＝神成神器） */
  function clickKind(el: HTMLElement, fixture: { detectChanges: () => void }, index: number) {
    [...el.querySelectorAll<HTMLButtonElement>('.kind-filter button')][index]!.click();
    fixture.detectChanges();
  }

  it('預設什麼都不選＝視同全選：劍分頁顯示人造＋神成劍（legacy-鎧 不顯示）', async () => {
    const { el } = await render();

    // 劍分頁照價格昇順：''（裸記錄）＜500＜2000；原初之杖屬魔法分頁、閃耀神衣被過濾
    expect(titleNames(el)).toEqual(['裸記錄', '單手劍', '傳說之劍']);
    expect(el.textContent).not.toContain('閃耀神衣');
    expect(el.textContent).not.toContain('原初之杖');
    expect(el.querySelector('.count')?.textContent).toContain('全 3 筆');
    // 什麼都沒選：兩顆按鈕皆非 active
    expect(el.querySelector('.kind-filter .active')).toBeNull();
  });

  it('單選：點人造神器只看人造、點神成神器只看神成（限劍分頁）', async () => {
    const { fixture, el } = await render();

    clickKind(el, fixture, 0); // 人造神器
    expect(titleNames(el)).toEqual(['裸記錄', '單手劍']);
    expect(el.querySelector('.count')?.textContent).toContain('全 2 筆');
    expect([...el.querySelectorAll('.kind-filter button')][0]!.classList.contains('active')).toBe(true);

    clickKind(el, fixture, 1); // 加選神成神器 → 兩項都選＝全顯
    expect(titleNames(el).length).toBe(3);

    clickKind(el, fixture, 0); // 取消人造 → 只剩神成神器
    expect(titleNames(el)).toEqual(['傳說之劍']);
    expect(el.textContent).not.toContain('閃耀神衣');
  });

  it('取消最後一個選項＝什麼都不選，恢復全選顯示', async () => {
    const { fixture, el } = await render();

    clickKind(el, fixture, 0); // 人造神器
    clickKind(el, fixture, 0); // 再點同一顆 → 取消
    expect(titleNames(el).length).toBe(3);
    expect(el.querySelector('.kind-filter .active')).toBeNull();
  });

  it('神成神器卡：主題／標籤／欄位卡照 renderer 格式＋展開神器能力按鈕', async () => {
    const { fixture, el } = await render();

    clickKind(el, fixture, 1); // 神成神器

    const card = cardByName(el, '傳說之劍');
    expect(card.classList.contains('weapon')).toBe(true);
    expect(card.querySelector('.tag')?.textContent?.trim()).toBe('神成神器-劍');
    // 限制／持握／命中／傷害／行動值／價格
    expect(cellTexts(card)).toEqual(['-', '單手', '+1', '+5', '-1', '2000G']);
    expect([...card.querySelectorAll('.effect-line')].map((l) => l.textContent?.trim())).toEqual([
      '［裝備］中，【力量】獲得+1修正。',
    ]);

    // 神器能力細節：點擊展開後顯示 upgrades 列（cost 0→免費）
    const toggle = card.querySelector<HTMLButtonElement>('.ToggleBtnWrapper')!;
    expect(toggle.textContent).toContain('展開神器能力細節');
    toggle.click();
    fixture.detectChanges();
    expect([...card.querySelectorAll('.legacy-upgrade')].map((u) => u.textContent?.trim())).toEqual([
      'Lv.1免費測試效果。',
    ]);
  });

  it('搜尋作用於目前分頁＋篩選結果（單選人造後神成神器卡無「傳說」符合）', async () => {
    const { fixture, el } = await render();
    const search = el.querySelector<HTMLInputElement>('.data-toolbar .search')!;

    search.value = '傳說';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(titleNames(el)).toEqual(['傳說之劍']); // 全選狀態下兩類都搜得到

    clickKind(el, fixture, 0); // 單選人造神器 → 「傳說」無符合
    expect(cardsOf(el).length).toBe(0);
    expect(el.querySelector('.count')?.textContent).toContain('符合 0 筆');
  });
});
describe('KamigakariItemWeaponsPage 渲染器武器卡面', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('劍卡：theme weapon／標籤／欄位卡照 renderer 格式／屬性標籤／效果列', async () => {
    const { el } = await render(weapons, []);

    const card = cardByName(el, '單手劍');
    expect(card.classList.contains('weapon')).toBe(true);
    expect(card.querySelector('.tag')?.textContent?.trim()).toBe('武器-劍');
    // 限制／持握／命中／傷害／行動值／價格（命中 0→-）
    expect(cellTexts(card)).toEqual(['-', '單手', '-', '+3', '-2', '500G']);
    // resist／elemental 為 null → 不顯示；rank 有值 → 顯示
    expect(
      [...card.querySelectorAll<HTMLElement>('.WeaponProp .property .tag')].map((t) =>
        t.textContent?.trim(),
      ),
    ).toEqual(['距離：接近狀態', '對象：1體', '階級：1']);
    expect([...card.querySelectorAll('.effect-line')].map((l) => l.textContent?.trim())).toEqual([
      '能作為［射擊武器］投擲。',
    ]);
  });

  it('火器卡：名稱※前綴＋傷害以括號原樣顯示（射擊分頁）', async () => {
    const { el } = await render(weapons, [], 'shoot');

    const card = cardByName(el, '手槍');
    expect(card.querySelector('.title')?.textContent?.trim()).toBe('※手槍');
    expect(cellTexts(card)).toEqual(['筋力10', '單手', '+1', '(4)', '-', '800G']);
  });

  it('魔法卡：命中欄改「發動」、傷害欄改「魔Ｄ」（魔法分頁）', async () => {
    const { el } = await render(weapons, [], 'magic');

    const card = cardByName(el, '魔杖');
    const cells = [...card.querySelectorAll<HTMLElement>('.BlockCell')];
    expect(cells[2].firstElementChild?.classList.contains('state-mgchit')).toBe(true);
    expect(cells[3].firstElementChild?.classList.contains('state-mgcdmg')).toBe(true);
    expect(cellTexts(card)).toEqual(['魔導系', '單手', '-', '+2', '-1', '1000G']);
  });

  it('單雙手卡：持握「單雙手」、多項傷害／行動值以 / 相接、數值欄改小字級（斧分頁）', async () => {
    const { el } = await render(weapons, [], 'axe');

    const card = cardByName(el, '戰斧');
    expect(cellTexts(card)).toEqual(['-', '單雙手', '-', '+4/+3', '-2/-3', '1200G']);
    const cells = [...card.querySelectorAll<HTMLElement>('.BlockCell')];
    // versatile → 傷害（idx 3）／行動值（idx 4）欄加 small
    expect(cells[3].classList.contains('small')).toBe(true);
    expect(cells[4].classList.contains('small')).toBe(true);
  });

  it('缺欄列（裸記錄）：各欄空白不崩潰、無屬性標籤與效果列、無 null/undefined 字樣', async () => {
    const { el } = await render(weapons, []);

    const card = cardByName(el, '裸記錄');
    expect(cellTexts(card)).toEqual(['-', '', '', '', '', '']);
    expect(card.querySelectorAll('.WeaponProp .property .tag').length).toBe(0);
    expect(card.querySelectorAll('.effect-line').length).toBe(0);
    expect(card.textContent).not.toContain('null');
    expect(card.textContent).not.toContain('undefined');
  });
});

describe('KamigakariItemWeaponsPage 分頁標籤', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('固定顯示劍／槍／斧／錘／射擊／魔法六分頁，無參數時預設劍分頁', async () => {
    const { el } = await render(weapons, []);

    expect(tabButtons(el).map((b) => b.textContent?.trim())).toEqual([
      '劍',
      '槍',
      '斧',
      '錘',
      '射擊',
      '魔法',
    ]);
    expect(tabButtons(el)[0].classList.contains('active')).toBe(true);
    // 劍分頁僅顯示劍列（此樁無 legacy 劍）
    expect(titleNames(el)).toEqual(['裸記錄', '單手劍']);
  });

  it('帶 t=shoot 參數時切到射擊分頁', async () => {
    const { el } = await render(weapons, [], 'shoot');

    expect(tabButtons(el)[4].classList.contains('active')).toBe(true);
    expect(titleNames(el)).toEqual(['※手槍']);
  });

  it('t 參數找不到對應分頁時回到劍分頁', async () => {
    const { el } = await render(weapons, [], 'no-such-tab');

    expect(tabButtons(el)[0].classList.contains('active')).toBe(true);
    expect(titleNames(el)).toEqual(['裸記錄', '單手劍']);
  });

  it('選擇分頁會更新 URL 參數 t={tab}', async () => {
    const { el } = await render(weapons, []);
    const router = TestBed.inject(Router);

    tabButtons(el)[4].click(); // 射擊
    await new Promise((resolve) => setTimeout(resolve));

    expect(decodeURIComponent(router.url)).toContain('t=shoot');
  });
});