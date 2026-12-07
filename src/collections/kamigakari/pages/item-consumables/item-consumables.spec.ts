import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { KamigakariItemConsumablesPage } from './item-consumables';

/** 消耗品資料桩：用途分組、丁戊缺欄／雙用途（默認照價格排序） */
const consumables = [
  { type: 'consumable', name: '金枝之楔×5', usage: ['enchantment'], cost: 100, effect: '以［消去］時使用。\n【敏捷】判定的達成值獲得+1修正。' },
  { type: 'consumable', name: '芳香護符', usage: ['other'], cost: 5, effect: '以［距離：使用者／對象：使用者］來使用。' },
  { type: 'consumable', name: '卡洛里棒×5', usage: ['rest'], cost: 50, effect: '［小休］時，［休息回復量］+5。' },
  { type: 'consumable', name: '一次性咒物', usage: ['other'], cost: 100, effect: '效果四。' },
  { type: 'consumable', name: '裸記錄', cost: 25 },
];

/** 渲染器類別分支朴樁：近戰武器／火器／魔法武器／神成神器（連神器能力） */
const weapons = [
  { type: 'weapon-劍', name: '長劍', require: ['筋力10'], equip: 'one-hand', hit: 3, dmg: [4, 6], spd: 2, cost: 100, property: { range: '近距離', target: '1體', resist: '裝甲' }, effect: '命中時＋1。' },
  { type: 'weapon-射擊', name: '手槍', isFirearm: true, require: [], equip: 'one-hand', hit: 0, dmg: [9], spd: 0, cost: '-', effect: '射擊攻擊。' },
  { type: 'weapon-魔法-劍', name: '炎劍', hit: 2, dmg: 5, spd: [1, 0], cost: 0, effect: '火焰屬性。' },
  { type: 'legacy-劍', name: '神劍', require: [], equip: 'one-hand', hit: 1, dmg: 3, spd: 1, cost: '-', effect: '神劍效果。', upgrades: [{ lvl: 1, cost: 0, effect: '一等效果' }, { lvl: 2, cost: 500, effect: '二等效果' }] },
];

async function render(data: Record<string, unknown>[] = consumables) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, json: async () => data })),
  );
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(KamigakariItemConsumablesPage);
  fixture.componentRef.setInput('name', 'kamigakari');
  fixture.detectChanges();
  await new Promise((resolve) => setTimeout(resolve)); // flush resource 讀檔
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

const cardsOf = (el: HTMLElement) =>
  [...el.querySelectorAll<HTMLElement>('.item-kamigakari-item')];

/** 依道具名找卡（页面預設照價格排序，不能照索引取卡） */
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

describe('KamigakariItemConsumablesPage 排序與搜尋', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('預設依價格昇順排序，顯示全部筆數', async () => {
    const { el } = await render();

    // 5→25→50→100→100（同價照資料原始順序：金枝之楔先於一次性咒物）
    expect(titleNames(el)).toEqual(['芳香護符', '裸記錄', '卡洛里棒×5', '金枝之楔×5', '一次性咒物']);
    expect(el.querySelector('.count')?.textContent).toContain('全 5 筆');
  });

  it('方向按鈕切換昇／降順', async () => {
    const { fixture, el } = await render();
    const button = el.querySelector<HTMLButtonElement>('.data-toolbar .sort button')!;

    button.click(); // 昇順→降順
    fixture.detectChanges();

    expect(button.textContent?.trim()).toBe('↓ 降順');
    expect(titleNames(el)).toEqual(['金枝之楔×5', '一次性咒物', '卡洛里棒×5', '裸記錄', '芳香護符']);
  });

  it('排序欄提供價格／用途，切到用途時同用途者相鄰', async () => {
    const { fixture, el } = await render();
    const select = el.querySelector<HTMLSelectElement>('.data-toolbar .sort select')!;
    expect([...select.querySelectorAll('option')].map((o) => o.textContent?.trim())).toEqual([
      '價格',
      '用途',
    ]);

    select.value = 'usageText';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const names = titleNames(el);
    // usageText 照 zh-Hant 排序：''（裸記錄）＜小休＜其他（芳香護符、一次性咒物）＜法則障礙
    expect(names).toEqual([
      '裸記錄',
      '卡洛里棒×5',
      '芳香護符',
      '一次性咒物',
      '金枝之楔×5',
    ]);
  });

  it('搜尋框比對名稱過濾卡片', async () => {
    const { fixture, el } = await render();
    const search = el.querySelector<HTMLInputElement>('.data-toolbar .search')!;

    search.value = '卡洛里';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(titleNames(el)).toEqual(['卡洛里棒×5']);
    expect(el.querySelector('.count')?.textContent).toContain('符合 1 筆');
  });
});

describe('KamigakariItemRenderer 消耗品卡面（sample 對照）', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('消耗品卡：主題 class／標籤／用途／價格／效果列', async () => {
    const { el } = await render();
    const card = cardByName(el, '芳香護符');

    expect(card.classList.contains('consumable')).toBe(true);
    expect(card.querySelector('.tag')?.textContent?.trim()).toBe('消耗品');
    // 無前綴 → IndentSpace 縮排佔位
    expect(card.querySelector('.title > div')?.classList.contains('IndentSpace')).toBe(true);
    // 兩張欄位卡：用途（其他）＋價格（5G）
    expect(cellTexts(card)).toEqual(['其他', '5G']);
    // 效果逐列（單列）
    const lines = [...card.querySelectorAll('.effect-line')].map((l) => l.textContent?.trim());
    expect(lines).toEqual(['以［距離：使用者／對象：使用者］來使用。']);
  });

  it('效果含換行時逐列呈現、用途代碼以中文顯示', async () => {
    const { el } = await render();
    const card = cardByName(el, '金枝之楔');

    expect(cellTexts(card)).toEqual(['法則障礙', '100G']);
    expect([...card.querySelectorAll('.effect-line')].map((l) => l.textContent?.trim())).toEqual([
      '以［消去］時使用。',
      '【敏捷】判定的達成值獲得+1修正。',
    ]);
  });

  it('缺 usage／effect 欄（裸記錄）不崩潰、不顯示 null／undefined', async () => {
    const { el } = await render();
    const card = cardByName(el, '裸記錄');

    expect(cellTexts(card)).toEqual(['', '25G']); // 用途空、價格仍在
    expect(card.querySelectorAll('.effect-line').length).toBe(0);
    expect(card.textContent).not.toContain('null');
    expect(card.textContent).not.toContain('undefined');
  });
});

describe('KamigakariItemRenderer 類別分支（朴樁資料）', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('武器卡：主題色／標籤／限制／持握／命中／伤害／行動值／價格／屬性標籤', async () => {
    const { el } = await render(weapons);
    const card = cardByName(el, '長劍');

    expect(card.classList.contains('weapon')).toBe(true);
    expect(card.querySelector('.tag')?.textContent?.trim()).toBe('武器-劍');
    expect(card.querySelector('.state-phyhit')).not.toBeNull(); // 非魔法武器→命中欄
    expect(cellTexts(card)).toEqual(['筋力10', '單手', '+3', '+4/+6', '+2', '100G']);
    expect([...card.querySelectorAll('.property .tag')].map((t) => t.textContent?.trim())).toEqual([
      '距離：近距離',
      '對象：1體',
      '抵抗：裝甲',
    ]);
  });

  it('火器：※前綴、伤害括號原樣、0 修正以 - 顯示、非賣品', async () => {
    const { el } = await render(weapons);
    const card = cardByName(el, '手槍');

    expect(card.querySelector('.PrefixIcon')?.textContent?.trim()).toBe('※');
    expect(cellTexts(card)).toEqual(['-', '單手', '-', '(9)', '-', '非賣品']);
  });

  it('魔法武器：發動／魔Ｄ欄名、多項行動值、價格 0→無', async () => {
    const { el } = await render(weapons);
    const card = cardByName(el, '炎劍');

    expect(card.querySelector('.tag')?.textContent?.trim()).toBe('武器-魔法-劍');
    expect(card.querySelector('.state-mgchit')).not.toBeNull();
    expect(card.querySelector('.state-mgcdmg')).not.toBeNull();
    expect(cellTexts(card)).toEqual(['-', '', '+2', '+5', '+1/+0', '無']);
  });

  it('神成神器：走武器分支＋展開按鈕切換神器能力細節', async () => {
    const { fixture, el } = await render(weapons);
    const card = cardByName(el, '神劍');

    expect(card.classList.contains('weapon')).toBe(true);
    expect(card.querySelector('.tag')?.textContent?.trim()).toBe('神成神器-劍');
    expect(card.querySelectorAll('.legacy-upgrade').length).toBe(0); // 預設收合

    card.querySelector<HTMLButtonElement>('.ToggleBtnWrapper')!.click();
    fixture.detectChanges();

    const rows = [...card.querySelectorAll('.legacy-upgrade')];
    expect(rows.length).toBe(2);
    expect(rows[0].querySelector('.lvl')?.textContent?.trim()).toBe('Lv.1');
    expect(rows[0].querySelector('.cost')?.textContent?.trim()).toBe('免費');
    expect(rows[1].querySelector('.cost')?.textContent?.trim()).toBe('500G');

    card.querySelector<HTMLButtonElement>('.ToggleBtnWrapper')!.click();
    fixture.detectChanges();
    expect(card.querySelectorAll('.legacy-upgrade').length).toBe(0); // 再 click 收合
  });
});