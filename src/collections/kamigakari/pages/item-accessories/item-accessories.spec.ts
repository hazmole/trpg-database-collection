import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { KamigakariItemAccessoriesPage } from './item-accessories';

/** 裝飾品資料桩：部位／價格各異、丁缺 equip／cost／effect 欄（默認照價格排序） */
const accessories = [
  { type: 'accessory', name: '斗篷', equip: ['back'], cost: 300, effect: '［裝備］中，【精神】判定的達成值獲得+1修正。' },
  { type: 'accessory', name: '手環', equip: ['hand', 'waist'], cost: 100, effect: '［裝備］中，【敏捷】判定的達成值獲得+1修正。' },
  { type: 'accessory', name: '頭巾', equip: ['head'], cost: 0, effect: '無品質要求。' },
  { type: 'accessory', name: '裸記錄' },
];

/** 渲染器類別分支樁資料：防具（驗證同渲染器其他分支不受頁面影響） */
const others = [
  { type: 'protector-鎧', name: '鐵鎧', require: ['筋力12'], equip: 'two-hand', evd: -1, spd: -1, phyArmor: 3, mgcArmor: 1, cost: 500, effect: '厚實防護。' },
];

/** 神成神器檔（items-legacy.json）樁：兩筆 legacy-裝飾＋一筆 legacy-劍（應被過濾掉） */
const legacies = [
  { type: 'legacy-裝飾', name: '神威的秘寶', equip: 'head', cost: 2000, upgrades: [{ lvl: 1, cost: 0, effect: '測試效果。' }], effect: '［裝備］中，各獲得+2修正。' },
  { type: 'legacy-裝飾', name: '白銀的秘寶', equip: 'hand', cost: 1000, effect: '［裝備］中，【運氣】獲得+1修正。' },
  { type: 'legacy-劍', name: '傳說之劍', equip: 'one-hand', cost: 2000, effect: '武器效果。' },
];

async function render(
  data: Record<string, unknown>[] = accessories,
  legacy: Record<string, unknown>[] = legacies,
) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string | URL | Request) => ({
      ok: true,
      json: async () => (String(url).includes('items-legacy') ? legacy : data),
    })),
  );
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(KamigakariItemAccessoriesPage);
  fixture.componentRef.setInput('name', 'kamigakari');
  fixture.detectChanges();
  await new Promise((resolve) => setTimeout(resolve)); // flush resource 讀檔
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

const cardsOf = (el: HTMLElement) =>
  [...el.querySelectorAll<HTMLElement>('.item-kamigakari-item')];

/** 依道具名找卡（頁面預設照價格排序，不能照索引取卡） */
const cardByName = (el: HTMLElement, name: string) => {
  const card = cardsOf(el).find(
    (c) => c.querySelector('.title')?.textContent?.includes(name),
  );
  if (!card) throw new Error(`找不到道具卡：${name}`);
  return card;
};

/** 各卡道具名（TitleCell .title 文字，照 DOM 順序＝目前的顯示順序） */
const titleNames = (el: HTMLElement) =>
  cardsOf(el).map((card) => card.querySelector('.title')?.textContent?.trim() ?? '');

/** 欄位卡內容（BlockCell 第二個 div＝值；欄名由 :before 產生不在 DOM） */
const cellTexts = (card: HTMLElement) =>
  [...card.querySelectorAll<HTMLElement>('.BlockCell')].map(
    (cell) => cell.children[1]?.textContent?.trim() ?? '',
  );

describe('KamigakariItemAccessoriesPage 排序與搜尋', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('預設依價格昇順排序（缺價格排最前），顯示全部筆數', async () => {
    const { el } = await render(accessories, []);

    // 裸記錄缺 cost（字串 ''）＜頭巾 0＜手環 100＜斗篷 300
    expect(titleNames(el)).toEqual(['裸記錄', '頭巾', '手環', '斗篷']);
    expect(el.querySelector('.count')?.textContent).toContain('全 4 筆');
  });

  it('方向按鈕切換昇／降順', async () => {
    const { fixture, el } = await render(accessories, []);
    const button = el.querySelector<HTMLButtonElement>('.data-toolbar .sort button')!;

    button.click(); // 昇順→降順
    fixture.detectChanges();

    expect(button.textContent?.trim()).toBe('↓ 降順');
    expect(titleNames(el)).toEqual(['斗篷', '手環', '頭巾', '裸記錄']);
  });

  it('排序欄提供價格／部位，切到部位時照中文部位排序', async () => {
    const { fixture, el } = await render(accessories, []);
    const select = el.querySelector<HTMLSelectElement>('.data-toolbar .sort select')!;
    expect([...select.querySelectorAll('option')].map((o) => o.textContent?.trim())).toEqual([
      '價格',
      '部位',
    ]);

    select.value = 'equipText';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    // equipText 照 zh-Hant 排序：''（裸記錄）＜手(4 strokes)＜背(9)＜頭(16)
    expect(titleNames(el)).toEqual(['裸記錄', '手環', '斗篷', '頭巾']);
  });

  it('搜尋框比對名稱過濾卡片', async () => {
    const { fixture, el } = await render(accessories, []);
    const search = el.querySelector<HTMLInputElement>('.data-toolbar .search')!;

    search.value = '斗篷';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(titleNames(el)).toEqual(['斗篷']);
    expect(el.querySelector('.count')?.textContent).toContain('符合 1 筆');
  });

  it('搜尋框比對部位中文（equipText）過濾卡片', async () => {
    const { fixture, el } = await render(accessories, []);
    const search = el.querySelector<HTMLInputElement>('.data-toolbar .search')!;

    // 「手」只出現在手環的 equipText（手、腰）
    search.value = '手';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(titleNames(el)).toEqual(['手環']);
  });
});

describe('KamigakariItemAccessoriesPage 人造／神成神器複選篩選', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** 點篩選按鈕（index：0＝人造神器、1＝神成神器） */
  function clickKind(el: HTMLElement, fixture: { detectChanges: () => void }, index: number) {
    [...el.querySelectorAll<HTMLButtonElement>('.kind-filter button')][index]!.click();
    fixture.detectChanges();
  }

  it('預設什麼都不選＝視同全選：人造＋神成神器（legacy-裝飾）全部顯示', async () => {
    const { el } = await render();

    // 照價格昇順：''（裸記錄）＜0＜100＜300＜1000＜2000；legend 樁的 legacy-劍 仍不顯示
    expect(titleNames(el)).toEqual([
      '裸記錄',
      '頭巾',
      '手環',
      '斗篷',
      '白銀的秘寶',
      '神威的秘寶',
    ]);
    expect(el.textContent).not.toContain('傳說之劍');
    expect(el.querySelector('.count')?.textContent).toContain('全 6 筆');
    // 什麼都沒選：兩顆按鈕皆非 active
    expect(el.querySelector('.kind-filter .active')).toBeNull();
  });

  it('單選：點人造神器只看人造、點神成神器只看神成（legacy-劍 永不顯示）', async () => {
    const { fixture, el } = await render();

    clickKind(el, fixture, 0); // 人造神器
    expect(titleNames(el)).toEqual(['裸記錄', '頭巾', '手環', '斗篷']);
    expect(el.querySelector('.count')?.textContent).toContain('全 4 筆');
    expect([...el.querySelectorAll('.kind-filter button')][0]!.classList.contains('active')).toBe(true);

    clickKind(el, fixture, 1); // 加選神成神器 → 兩項都選＝全顯
    expect(titleNames(el).length).toBe(6);

    clickKind(el, fixture, 0); // 取消人造 → 只剩神成神器
    expect(titleNames(el)).toEqual(['白銀的秘寶', '神威的秘寶']);
    expect(el.textContent).not.toContain('傳說之劍');
    expect(el.textContent).not.toContain('斗篷');
  });

  it('取消最後一個選項＝什麼都不選，恢復全選顯示', async () => {
    const { fixture, el } = await render();

    clickKind(el, fixture, 0); // 人造神器
    clickKind(el, fixture, 0); // 再點同一顆 → 取消
    expect(titleNames(el).length).toBe(6);
    expect(el.querySelector('.kind-filter .active')).toBeNull();
  });

  it('神成神器卡：主題／標籤／部位（單字串 equip）／價格／效果＋展開神器能力按鈕', async () => {
    const { fixture, el } = await render();

    clickKind(el, fixture, 1); // 神成神器

    const card = cardByName(el, '神威的秘寶');
    expect(card.classList.contains('accessory')).toBe(true);
    expect(card.querySelector('.tag')?.textContent?.trim()).toBe('神成神器-裝飾');
    expect(cellTexts(card)).toEqual(['頭', '2000G']);
    expect([...card.querySelectorAll('.effect-line')].map((l) => l.textContent?.trim())).toEqual([
      '［裝備］中，各獲得+2修正。',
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

  it('搜尋作用於目前篩選結果（取消選取後人造清單無「白銀」符合）', async () => {
    const { fixture, el } = await render();
    const search = el.querySelector<HTMLInputElement>('.data-toolbar .search')!;

    search.value = '白銀';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(titleNames(el)).toEqual(['白銀的秘寶']); // 全選狀態下兩類都搜

    clickKind(el, fixture, 0); // 單選人造神器 → 「白銀」無符合
    expect(cardsOf(el).length).toBe(0);
    expect(el.querySelector('.count')?.textContent).toContain('符合 0 筆');
  });
});

describe('KamigakariItemRenderer 裝飾品卡面（sample 對照）', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('裝飾品卡：主題 class／標籤／部位中文／價格／效果列', async () => {
    const { el } = await render(accessories, []);
    const card = cardByName(el, '斗篷');

    expect(card.classList.contains('accessory')).toBe(true);
    expect(card.querySelector('.tag')?.textContent?.trim()).toBe('裝飾');
    // 兩張欄位卡：部位（背）＋價格
    expect(cellTexts(card)).toEqual(['背', '300G']);
    expect([...card.querySelectorAll('.effect-line')].map((l) => l.textContent?.trim())).toEqual([
      '［裝備］中，【精神】判定的達成值獲得+1修正。',
    ]);
  });

  it('多部位 equip 陣列逐項轉中文以、相接', async () => {
    const { el } = await render(accessories, []);
    const card = cardByName(el, '手環');

    expect(cellTexts(card)).toEqual(['手、腰', '100G']);
  });

  it('價格 0 顯示「無」', async () => {
    const { el } = await render(accessories, []);
    const card = cardByName(el, '頭巾');

    expect(cellTexts(card)).toEqual(['頭', '無']);
  });

  it('缺 equip／cost／effect 欄（裸記錄）不崩潰、不顯示 null／undefined', async () => {
    const { el } = await render(accessories, []);
    const card = cardByName(el, '裸記錄');

    expect(cellTexts(card)).toEqual(['', '']); // 部位／價格皆空
    expect(card.querySelectorAll('.effect-line').length).toBe(0);
    expect(card.textContent).not.toContain('null');
    expect(card.textContent).not.toContain('undefined');
  });

  it('同渲染器其他類別分支不受本頁影響（防具）', async () => {
    const { el } = await render(others, []);

    const armor = cardByName(el, '鐵鎧');
    expect(armor.classList.contains('protector')).toBe(true);
    expect(cellTexts(armor)).toEqual(['筋力12', '雙手', '-1', '-1', '+3', '+1', '500G']);
  });
});