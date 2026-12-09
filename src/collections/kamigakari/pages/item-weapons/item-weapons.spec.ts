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

/** 追加效果資料樁（items-weapon-upgrade.json）：劍兩筆（800／1500）＋魔法兩筆（600＋非賣品 '-'） */
const upgrades = [
  { type: 'upgrade-劍', name: '焰之刃', value: 5, cost: 800, effect: '命中時［火傷］+1。' },
  { type: 'upgrade-劍', name: '破邪之刃', value: 2, cost: 1500, effect: '此［武器］的［物D］+3。' },
  { type: 'upgrade-魔法', name: '魔彈追加', value: 3, cost: 600, effect: '此［武器］的［魔D］+1。' },
  { type: 'upgrade-魔法', name: '魔導增幅', value: '-', cost: '-', effect: '此［武器］的［魔D］+2。' },
];

/** 排序专用樁：三把劍，命中／傷害／行動值／持握／價格各異（驗證各欄位排序） */
const sortWeapons = [
  { type: 'weapon-劍', name: '輕劍', equip: 'one-hand', hit: 0, dmg: [3], spd: [-2], cost: 500, effect: '無' },
  { type: 'weapon-劍', name: '重劍', equip: 'two-hand', hit: 2, dmg: [7], spd: [-4], cost: 1500, effect: '無' },
  { type: 'weapon-劍', name: '均劍', equip: 'versatile', hit: -1, dmg: [5], spd: [0], cost: 1000, effect: '無' },
];

/** queryMap 由 CollectionPage 轉傳，測試直接以 input 給入（t＝分頁參數、st＝子分頁參數；無參數＝劍分頁＋人造神器子分頁） */
async function render(
  data: Record<string, unknown>[] = weapons,
  legacy: Record<string, unknown>[] = legacies,
  tab?: string,
  upgrade: Record<string, unknown>[] = upgrades,
  sub?: string,
) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string | URL | Request) => {
      const u = String(url);
      // 注意：items-weapon-upgrade 須先於 items-weapon 檢查（前者 URL 含後者子字串）
      const body = u.includes('items-weapon-upgrade')
        ? upgrade
        : u.includes('items-legacy')
          ? legacy
          : data;
      return { ok: true, json: async () => body };
    }),
  );
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(KamigakariItemWeaponsPage);
  fixture.componentRef.setInput('name', 'kamigakari');
  fixture.componentRef.setInput(
    'queryMap',
    convertToParamMap({ ...(tab ? { t: tab } : {}), ...(sub ? { st: sub } : {}) }),
  );
  fixture.detectChanges();
  await new Promise((resolve) => setTimeout(resolve)); // flush resource 讀檔
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

const cardsOf = (el: HTMLElement) =>
  [...el.querySelectorAll<HTMLElement>('.item-kamigakari-item')];

/** 形狀分頁＝第一排 app-select-tab（排除子分頁排） */
const tabButtons = (el: HTMLElement) =>
  [...el.querySelectorAll<HTMLButtonElement>('app-select-tab:not(.sub-tabs) .select-tab button')];

/** 子分頁按鈕（人造神器／神成神器／追加效果） */
const subTabButtons = (el: HTMLElement) =>
  [...el.querySelectorAll<HTMLButtonElement>('.sub-tabs .select-tab button')];

/** 點子分頁（index：0＝人造神器、1＝神成神器、2＝追加效果；狀態改由 URL st 參數驅動，點擊只觸發導航） */
function clickSubTab(el: HTMLElement, index: number) {
  subTabButtons(el)[index]!.click();
}

/** 目前 .active 的子分頁文字 */
const activeSubTabLabel = (el: HTMLElement) =>
  el.querySelector('.sub-tabs .select-tab button.active')?.textContent?.trim();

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

/** 效果列文字 */
const effectLines = (card: HTMLElement) =>
  [...card.querySelectorAll<HTMLElement>('.effect-line')].map(
    (l) => l.textContent?.trim() ?? '',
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

  it('人造神器子分頁（劍形）：排序欄提供價格／持握／命中／物Ｄ／行動值', async () => {
    const { el } = await render(weapons, []);
    const select = el.querySelector<HTMLSelectElement>('.data-toolbar .sort select')!;
    expect([...select.querySelectorAll('option')].map((o) => o.textContent?.trim())).toEqual([
      '價格',
      '持握',
      '命中',
      '物Ｄ',
      '行動值',
    ]);
  });

  it('魔法分頁（人造神器子分頁）：命中欄改「發動」、傷害欄改「魔Ｄ」', async () => {
    const { el } = await render(weapons, [], 'magic');
    const select = el.querySelector<HTMLSelectElement>('.data-toolbar .sort select')!;
    expect([...select.querySelectorAll('option')].map((o) => o.textContent?.trim())).toEqual([
      '價格',
      '持握',
      '發動',
      '魔Ｄ',
      '行動值',
    ]);
  });

  it('追加效果子分頁（st 參數）：排序欄僅價格', async () => {
    const { el } = await render(weapons, legacies, undefined, upgrades, '追加效果');
    const select = el.querySelector<HTMLSelectElement>('.data-toolbar .sort select')!;
    expect([...select.querySelectorAll('option')].map((o) => o.textContent?.trim())).toEqual([
      '價格',
    ]);
  });

  it('神成神器子分頁（st 參數）：排序欄同人造（價格／持握／命中／物Ｄ／行動值）', async () => {
    const { el } = await render(weapons, legacies, undefined, upgrades, '神成神器');
    const select = el.querySelector<HTMLSelectElement>('.data-toolbar .sort select')!;
    expect([...select.querySelectorAll('option')].map((o) => o.textContent?.trim())).toEqual([
      '價格',
      '持握',
      '命中',
      '物Ｄ',
      '行動值',
    ]);
  });

  it('照命中昇順排序（均劍 -1 ＜ 輕劍 0 ＜ 重劍 2）', async () => {
    const { fixture, el } = await render(sortWeapons, []);
    const select = el.querySelector<HTMLSelectElement>('.data-toolbar .sort select')!;
    select.value = 'hit';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(titleNames(el)).toEqual(['均劍', '輕劍', '重劍']);
  });

  it('照物Ｄ昇順排序（dmg 陣列取首值：輕劍 3 ＜ 均劍 5 ＜ 重劍 7）', async () => {
    const { fixture, el } = await render(sortWeapons, []);
    const select = el.querySelector<HTMLSelectElement>('.data-toolbar .sort select')!;
    select.value = 'sortDmg';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(titleNames(el)).toEqual(['輕劍', '均劍', '重劍']);
  });

  it('照行動值昇順排序（重劍 -4 ＜ 輕劍 -2 ＜ 均劍 0）', async () => {
    const { fixture, el } = await render(sortWeapons, []);
    const select = el.querySelector<HTMLSelectElement>('.data-toolbar .sort select')!;
    select.value = 'sortSpd';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(titleNames(el)).toEqual(['重劍', '輕劍', '均劍']);
  });

  it('照持握昇順排序（equipText 中文：單手＜單雙手＜雙手）', async () => {
    const { fixture, el } = await render(sortWeapons, []);
    const select = el.querySelector<HTMLSelectElement>('.data-toolbar .sort select')!;
    select.value = 'equipText';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(titleNames(el)).toEqual(['輕劍', '均劍', '重劍']);
  });

  it('價格排序時非賣品（cost \'－\'）排最後（追加效果子分頁、魔法分頁）', async () => {
    const { el } = await render(weapons, [], 'magic', upgrades, '追加效果');

    // 魔法分頁：魔彈追加 600 在前，魔導增幅 cost '-' → 排序鍵取哨兵值排最後
    expect(titleNames(el)).toEqual(['魔彈追加', '魔導增幅']);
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

  it('搜尋作用於目前子分頁：追加效果子分頁（st 參數）比對名稱與效果', async () => {
    const { fixture, el } = await render(weapons, legacies, undefined, upgrades, '追加效果');
    const search = el.querySelector<HTMLInputElement>('.data-toolbar .search')!;

    // 「火傷」只出現在焰之刃的效果
    search.value = '火傷';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(titleNames(el)).toEqual(['焰之刃']);
    expect(el.querySelector('.count')?.textContent).toContain('符合 1 筆');
  });
});
describe('KamigakariItemWeaponsPage 子分頁（人造／神成／追加效果）', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('預設選擇人造神器：劍分頁只顯示人造（神成劍／魔法／追加效果不顯示）', async () => {
    const { el } = await render();

    // 劍分頁照價格昇順：''（裸記錄）＜500；傳說之劍屬神成子分頁、原初之杖屬魔法分頁、閃耀神衣被過濾；追加效果不混入人造
    expect(titleNames(el)).toEqual(['裸記錄', '單手劍']);
    expect(el.textContent).not.toContain('閃耀神衣');
    expect(el.textContent).not.toContain('原初之杖');
    expect(el.textContent).not.toContain('傳說之劍');
    expect(el.textContent).not.toContain('焰之刃');
    expect(el.querySelector('.count')?.textContent).toContain('全 2 筆');
    // 預設子分頁：人造神器 active；預設頁面說明：劍形狀
    expect(activeSubTabLabel(el)).toBe('人造神器');
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('肉搏武器／形狀：劍');
  });

  it('帶 st=追加效果 參數：劍分頁顯示追加效果列（預設照價格昇順），頁面說明切換為追加效果', async () => {
    const { el } = await render(weapons, legacies, undefined, upgrades, '追加效果');

    expect(titleNames(el)).toEqual(['焰之刃', '◇破邪之刃']);
    expect(el.querySelector('.count')?.textContent).toContain('全 2 筆');
    expect(activeSubTabLabel(el)).toBe('追加效果');
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('追加效果');
  });

  it('帶 st=追加效果 參數隨形狀分頁：魔法分頁顯示魔法追加效果（非賣品排最後）', async () => {
    const { el } = await render(weapons, [], 'magic', upgrades, '追加效果');

    expect(titleNames(el)).toEqual(['魔彈追加', '魔導增幅']);
    expect(el.querySelector('.count')?.textContent).toContain('全 2 筆');
  });

  it('帶 st=神成神器 參數：只顯示神成劍（legacy-鎧 仍被過濾）', async () => {
    const { el } = await render(weapons, legacies, undefined, upgrades, '神成神器');

    expect(titleNames(el)).toEqual(['傳說之劍']);
    expect(el.querySelector('.count')?.textContent).toContain('全 1 筆');
    expect(activeSubTabLabel(el)).toBe('神成神器');
  });

  it('st 參數找不到對應子分頁時回到人造神器', async () => {
    const { el } = await render(weapons, legacies, undefined, upgrades, 'no-such-sub');

    expect(activeSubTabLabel(el)).toBe('人造神器');
    expect(titleNames(el)).toEqual(['裸記錄', '單手劍']);
  });

  it('選擇子分頁會更新 URL 參數 st={sub}', async () => {
    const { el } = await render(weapons, [], 'magic');
    const router = TestBed.inject(Router);

    clickSubTab(el, 2); // 追加效果
    await new Promise((resolve) => setTimeout(resolve));

    expect(decodeURIComponent(router.url)).toContain('st=追加效果');
  });

  it('點擊已選子分頁不產生導航：URL 保持原樣（恆維持一個選取）', async () => {
    const { el } = await render(weapons, [], 'magic', upgrades, '神成神器');
    const router = TestBed.inject(Router);

    clickSubTab(el, 1); // 再點同一顆神成神器
    await new Promise((resolve) => setTimeout(resolve));

    expect(decodeURIComponent(router.url)).not.toContain('st=');
  });

  it('神成神器卡（st 參數）：主題／標籤／欄位卡照 renderer 格式＋展開神器能力按鈕', async () => {
    const { fixture, el } = await render(weapons, legacies, undefined, upgrades, '神成神器');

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

  it('搜尋作用於目前子分頁結果（預設人造神器子分頁無「傳說」符合）', async () => {
    const { fixture, el } = await render();
    const search = el.querySelector<HTMLInputElement>('.data-toolbar .search')!;

    search.value = '傳說';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(cardsOf(el).length).toBe(0); // 預設人造神器子分頁：無符合
    expect(el.querySelector('.count')?.textContent).toContain('符合 0 筆');
  });

  it('st=神成神器 時「傳說」符合神成劍卡', async () => {
    const { fixture, el } = await render(weapons, legacies, undefined, upgrades, '神成神器');
    const search = el.querySelector<HTMLInputElement>('.data-toolbar .search')!;

    search.value = '傳說';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(titleNames(el)).toEqual(['傳說之劍']);
    expect(el.querySelector('.count')?.textContent).toContain('符合 1 筆');
  });
});
describe('KamigakariItemWeaponsPage 追加效果卡面', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('追加效果卡：標籤／◇前綴／效果值＋價格欄／效果列（劍分頁＋st=追加效果）', async () => {
    const { el } = await render(weapons, legacies, undefined, upgrades, '追加效果');

    const card = cardByName(el, '破邪之刃');
    expect(card.querySelector('.tag')?.textContent?.trim()).toBe('追加效果-劍');
    // value 2 ≤ 2 整數 → ◇前綴
    expect(card.querySelector('.title')?.textContent?.trim()).toBe('◇破邪之刃');
    // 效果值＋價格（cost 整數 → G 後綴）
    expect(cellTexts(card)).toEqual(['2', '1500G']);
    expect(effectLines(card)).toEqual(['此［武器］的［物D］+3。']);
  });

  it('value／cost 為 "-" 的追加效果卡：原樣顯示、價格「非賣品」（魔法分頁＋st=追加效果）', async () => {
    const { el } = await render(weapons, [], 'magic', upgrades, '追加效果');

    const card = cardByName(el, '魔導增幅');
    // '-' 非整數 → 無◇前綴
    expect(card.querySelector('.title')?.textContent?.trim()).toBe('魔導增幅');
    expect(cellTexts(card)).toEqual(['-', '非賣品']);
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