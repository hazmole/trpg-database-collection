import { TestBed } from '@angular/core/testing';
import { Router, convertToParamMap, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { KamigakariItemProtectorsPage } from './item-protectors';

/** 防具資料桩：鎧／盾各二、含缺 equip／缺欄列（預設照價格排序） */
const protectors = [
  { type: 'protector-鎧', name: '強化禮裝', require: [], evd: -1, spd: -1, phyArmor: 2, mgcArmor: 0, cost: 300, effect: '無' },
  { type: 'protector-盾', name: '盾牌', require: ['筋力10'], equip: 'one-hand', evd: -1, spd: -1, phyArmor: 2, mgcArmor: 0, cost: 200, effect: '持用盾的準備動作獲得+1修正。' },
  { type: 'protector-鎧', name: '魔導禮裝', require: ['魔導系', '泛用系'], evd: 0, spd: -2, phyArmor: 1, mgcArmor: 2, cost: 800, effect: '【魔力】判定的達成值獲得+1修正。' },
  { type: 'protector-盾', name: '裸記錄' },
];

/** 神成神器檔（items-legacy.json）桩：鎧／盾各一筆＋一筆 legacy-劍（應被過濾掉） */
const legacies = [
  { type: 'legacy-鎧', name: '閃耀神衣', require: [], evd: -1, spd: -1, phyArmor: 3, mgcArmor: 1, cost: 1000, upgrades: [{ lvl: 1, cost: 0, effect: '測試效果。' }], effect: '［裝備］中，【魔力】獲得+1修正。' },
  { type: 'legacy-盾', name: '武勳之盾', require: ['筋力12'], equip: 'one-hand', evd: 0, spd: -1, phyArmor: 2, mgcArmor: 0, cost: 1000, effect: '［裝備］中，［物D］獲得+1修正。' },
  { type: 'legacy-劍', name: '傳說之劍', equip: 'one-hand', cost: 2000, effect: '武器效果。' },
];

/** queryMap 由 CollectionPage 轉傳，測試直接以 input 給入（t＝分頁參數、st＝子分頁參數；無參數＝鎧分頁＋人造神器子分頁） */
async function render(
  data: Record<string, unknown>[] = protectors,
  legacy: Record<string, unknown>[] = legacies,
  tab?: string,
  sub?: string,
) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string | URL | Request) => ({
      ok: true,
      json: async () => (String(url).includes('items-legacy') ? legacy : data),
    })),
  );
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(KamigakariItemProtectorsPage);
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

/** 形狀分頁＝第一排 app-select-tab（排除神器種類子分頁排） */
const tabButtons = (el: HTMLElement) =>
  [...el.querySelectorAll<HTMLButtonElement>('app-select-tab:not(.kind-tabs) .select-tab button')];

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

describe('KamigakariItemProtectorsPage 排序與搜尋', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('預設鎧分頁依價格昇順排序（缺價格排最前），顯示全部筆數', async () => {
    const { el } = await render(protectors, []);

    // 鎧分頁僅兩列：強化禮裝 300＜魔導禮裝 800
    expect(titleNames(el)).toEqual(['強化禮裝', '魔導禮裝']);
    expect(el.querySelector('.count')?.textContent).toContain('全 2 筆');
  });

  it('方向按鈕切換昇／降順', async () => {
    const { fixture, el } = await render(protectors, []);
    const button = el.querySelector<HTMLButtonElement>('.data-toolbar .sort button')!;

    button.click(); // 昇順→降順
    fixture.detectChanges();

    expect(button.textContent?.trim()).toBe('↓ 降順');
    expect(titleNames(el)).toEqual(['魔導禮裝', '強化禮裝']);
  });

  it('排序欄僅提供價格欄位', async () => {
    const { el } = await render(protectors, []);
    const select = el.querySelector<HTMLSelectElement>('.data-toolbar .sort select')!;
    expect([...select.querySelectorAll('option')].map((o) => o.textContent?.trim())).toEqual([
      '價格',
    ]);
  });

  it('搜尋框比對名稱過濾卡片', async () => {
    const { fixture, el } = await render(protectors, []);
    const search = el.querySelector<HTMLInputElement>('.data-toolbar .search')!;

    search.value = '魔導';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(titleNames(el)).toEqual(['魔導禮裝']);
    expect(el.querySelector('.count')?.textContent).toContain('符合 1 筆');
  });

  it('搜尋框比對限制（requireText）過濾卡片（盾分頁）', async () => {
    const { fixture, el } = await render(protectors, [], 'shield');
    const search = el.querySelector<HTMLInputElement>('.data-toolbar .search')!;

    // 「筋力」只出現在盾牌的 require
    search.value = '筋力';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(titleNames(el)).toEqual(['盾牌']);
  });
});
describe('KamigakariItemProtectorsPage 人造／神成神器子分頁', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** 點神器種類子分頁（index：0＝人造神器、1＝神成神器；狀態改由 URL st 參數驅動，點擊只觸發導航） */
  function clickKind(el: HTMLElement, index: number) {
    [...el.querySelectorAll<HTMLButtonElement>('.kind-tabs .select-tab button')][index]!.click();
  }

  /** 目前.active 的神器種類子分頁文字 */
  const activeKindLabel = (el: HTMLElement) =>
    el.querySelector('.kind-tabs .select-tab button.active')?.textContent?.trim();

  it('預設選擇人造神器：鎧分頁只顯示人造（神成鎧／劍／盾不顯示）', async () => {
    const { el } = await render();

    // 鎧分頁照價格昇順：300＜800；閃耀神衣屬神成子分頁、盾牌／武勳之盾屬盾分頁、傳說之劍被過濾
    expect(titleNames(el)).toEqual(['強化禮裝', '魔導禮裝']);
    expect(el.textContent).not.toContain('閃耀神衣');
    expect(el.textContent).not.toContain('傳說之劍');
    expect(el.textContent).not.toContain('盾牌');
    expect(el.querySelector('.count')?.textContent).toContain('全 2 筆');
    // 預設子分頁：人造神器 active
    expect(activeKindLabel(el)).toBe('人造神器');
  });

  it('帶 st=神成神器 參數：鎧分頁只顯示神成鎧', async () => {
    const { el } = await render(protectors, legacies, undefined, '神成神器');

    expect(titleNames(el)).toEqual(['閃耀神衣']);
    expect(el.querySelector('.count')?.textContent).toContain('全 1 筆');
    expect(activeKindLabel(el)).toBe('神成神器');
  });

  it('st 參數找不到對應子分頁時回到人造神器', async () => {
    const { el } = await render(protectors, legacies, undefined, 'no-such-sub');

    expect(activeKindLabel(el)).toBe('人造神器');
    expect(titleNames(el)).toEqual(['強化禮裝', '魔導禮裝']);
  });

  it('選擇子分頁會更新 URL 參數 st={kind}', async () => {
    const { el } = await render();
    const router = TestBed.inject(Router);

    clickKind(el, 1); // 神成神器
    await new Promise((resolve) => setTimeout(resolve));

    expect(decodeURIComponent(router.url)).toContain('st=神成神器');
  });

  it('點擊已選子分頁不產生導航：URL 保持原樣（恆維持一個選取）', async () => {
    const { el } = await render(protectors, legacies, undefined, '神成神器');
    const router = TestBed.inject(Router);

    clickKind(el, 1); // 再點同一顆神成神器
    await new Promise((resolve) => setTimeout(resolve));

    expect(decodeURIComponent(router.url)).not.toContain('st=');
  });

  it('盾分頁預設人造：顯示盾牌／裸記錄', async () => {
    const { el } = await render(protectors, legacies, 'shield');

    // 盾分頁預設人造神器：''（裸記錄）＜200（盾牌）；武勳之盾屬神成子分頁
    expect(titleNames(el)).toEqual(['裸記錄', '盾牌']);
  });

  it('盾分頁 st=神成神器：顯示武勳之盾（含持握欄）', async () => {
    const { el } = await render(protectors, legacies, 'shield', '神成神器');

    expect(titleNames(el)).toEqual(['武勳之盾']);
    const card = cardByName(el, '武勳之盾');
    expect(card.querySelector('.tag')?.textContent?.trim()).toBe('神成神器-盾');
    expect(cellTexts(card)).toEqual(['筋力12', '單手', '-', '-1', '+2', '-', '1000G']);
  });

  it('神成神器卡（st 參數）：主題／標籤／無 equip 則不顯示持握欄／價格／效果＋展開神器能力按鈕', async () => {
    const { fixture, el } = await render(protectors, legacies, undefined, '神成神器');

    const card = cardByName(el, '閃耀神衣');
    expect(card.classList.contains('protector')).toBe(true);
    expect(card.querySelector('.tag')?.textContent?.trim()).toBe('神成神器-鎧');
    // 無 equip 欄：限制／迴避／行動值／裝甲／結界／價格
    expect(cellTexts(card)).toEqual(['-', '-1', '-1', '+3', '+1', '1000G']);
    expect([...card.querySelectorAll('.effect-line')].map((l) => l.textContent?.trim())).toEqual([
      '［裝備］中，【魔力】獲得+1修正。',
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

  it('搜尋作用於目前子分頁結果（預設人造神器子分頁無「閃耀」符合）', async () => {
    const { fixture, el } = await render();
    const search = el.querySelector<HTMLInputElement>('.data-toolbar .search')!;

    search.value = '閃耀';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(cardsOf(el).length).toBe(0); // 預設人造神器子分頁：無符合
    expect(el.querySelector('.count')?.textContent).toContain('符合 0 筆');
  });

  it('st=神成神器 時「閃耀」符合神成鎧卡', async () => {
    const { fixture, el } = await render(protectors, legacies, undefined, '神成神器');
    const search = el.querySelector<HTMLInputElement>('.data-toolbar .search')!;

    search.value = '閃耀';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(titleNames(el)).toEqual(['閃耀神衣']);
    expect(el.querySelector('.count')?.textContent).toContain('符合 1 筆');
  });
});
describe('KamigakariItemProtectorsPage 渲染器防具卡面', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('鎧卡：theme protector／標籤／欄位卡照 renderer 格式／效果列', async () => {
    const { el } = await render(protectors, []);

    const card = cardByName(el, '強化禮裝');
    expect(card.classList.contains('protector')).toBe(true);
    expect(card.querySelector('.tag')?.textContent?.trim()).toBe('防具-鎧');
    // 無 equip 欄：限制／迴避／行動值／裝甲／結界／價格（結界 0→-）
    expect(cellTexts(card)).toEqual(['-', '-1', '-1', '+2', '-', '300G']);
    expect([...card.querySelectorAll('.effect-line')].map((l) => l.textContent?.trim())).toEqual(['無']);
  });

  it('盾卡：標籤「防具-盾」＋持握欄（equip one-hand→單手）', async () => {
    const { el } = await render(protectors, [], 'shield');

    const card = cardByName(el, '盾牌');
    expect(card.classList.contains('protector')).toBe(true);
    expect(card.querySelector('.tag')?.textContent?.trim()).toBe('防具-盾');
    // 有 equip 欄：限制／持握／迴避／行動值／裝甲／結界／價格
    expect(cellTexts(card)).toEqual(['筋力10', '單手', '-1', '-1', '+2', '-', '200G']);
  });

  it('限制多項各佔一行（requireLines：首項裸列、後續 / 前綴）', async () => {
    const { el } = await render(protectors, []);

    const card = cardByName(el, '魔導禮裝');
    const requireCell = card.querySelector<HTMLElement>('.BlockCell')!;
    expect(requireCell.children.length).toBe(2);
    expect(requireCell.children[1]!.querySelectorAll('div').length).toBe(2);
    expect(requireCell.children[1]!.textContent?.trim()).toBe('魔導系/泛用系');
  });

  it('缺欄列（裸記錄）：各欄空白不崩潰、無效果列、無 null/undefined 字樣', async () => {
    const { el } = await render(protectors, [], 'shield');

    const card = cardByName(el, '裸記錄');
    expect(cellTexts(card)).toEqual(['-', '', '', '', '', '']);
    expect(card.querySelectorAll('.effect-line').length).toBe(0);
    expect(card.textContent).not.toContain('null');
    expect(card.textContent).not.toContain('undefined');
  });
});

describe('KamigakariItemProtectorsPage 分頁標籤', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('固定顯示鎧／盾兩分頁，無參數時預設鎧分頁', async () => {
    const { el } = await render(protectors, []);

    expect(tabButtons(el).map((b) => b.textContent?.trim())).toEqual(['鎧', '盾']);
    expect(tabButtons(el)[0].classList.contains('active')).toBe(true);
    // 鎧分頁僅顯示鎧列（含 legacy-鎧 時會更多；此桩無 legacy）
    expect(titleNames(el)).toEqual(['強化禮裝', '魔導禮裝']);
  });

  it('帶 t=shield 參數時切到盾分頁', async () => {
    const { el } = await render(protectors, [], 'shield');

    expect(tabButtons(el)[1].classList.contains('active')).toBe(true);
    // 盾分頁照價格昇順：''（裸記錄）＜200
    expect(titleNames(el)).toEqual(['裸記錄', '盾牌']);
  });

  it('t 參數找不到對應分頁時回到鎧分頁', async () => {
    const { el } = await render(protectors, [], 'no-such-tab');

    expect(tabButtons(el)[0].classList.contains('active')).toBe(true);
    expect(titleNames(el)).toEqual(['強化禮裝', '魔導禮裝']);
  });

  it('選擇分頁會更新 URL 參數 t={tab}', async () => {
    const { el } = await render(protectors, []);
    const router = TestBed.inject(Router);

    tabButtons(el)[1].click(); // 盾
    await new Promise((resolve) => setTimeout(resolve));

    expect(decodeURIComponent(router.url)).toContain('t=shield');
  });
});