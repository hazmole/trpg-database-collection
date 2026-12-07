import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { KamigakariItemSacramentsPage } from './item-sacraments';

/** 常備品資料桩：用途各異（單一代碼避免混合值）、戊缺 usage／effect 欄（默認照價格排序） */
const sacraments = [
  { type: 'sacrament', name: '替換衣物', usage: ['other'], cost: 0, effect: '無' },
  { type: 'sacrament', name: '行動裝置', usage: ['other'], cost: 0, effect: '能與1名角色對話。' },
  { type: 'sacrament', name: '輕便帳篷', usage: ['rest-sleep'], cost: 250, effect: '［小休］時可安稳入睡，［休息回復量］+2。' },
  { type: 'sacrament', name: '急救包', usage: ['rest-meal'], cost: 100, effect: '以［消去］時使用。\n回復1點生命力。' },
  { type: 'sacrament', name: '裸記錄', cost: 25 },
];

/** 渲染器類別分支朴樁：魔法武器／防具（驗證同渲染器其他分支不受頁面影響） */
const others = [
  { type: 'weapon-魔法-劍', name: '炎劍', hit: 2, dmg: 5, spd: [1, 0], cost: 0, effect: '火焰屬性。' },
  { type: 'protector-鎧', name: '鐵鎧', require: ['筋力12'], equip: 'two-hand', evd: -1, spd: -1, phyArmor: 3, mgcArmor: 1, cost: 500, effect: '厚實防護。' },
];

async function render(data: Record<string, unknown>[] = sacraments) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, json: async () => data })),
  );
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(KamigakariItemSacramentsPage);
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

describe('KamigakariItemSacramentsPage 排序與搜尋', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('預設依價格昇順排序，顯示全部筆數', async () => {
    const { el } = await render();

    // 0→0→25→100→250（同價照資料原始順序：替換衣物先於行動裝置）
    expect(titleNames(el)).toEqual(['替換衣物', '行動裝置', '裸記錄', '急救包', '輕便帳篷']);
    expect(el.querySelector('.count')?.textContent).toContain('全 5 筆');
  });

  it('方向按鈕切換昇／降順', async () => {
    const { fixture, el } = await render();
    const button = el.querySelector<HTMLButtonElement>('.data-toolbar .sort button')!;

    button.click(); // 昇順→降順
    fixture.detectChanges();

    expect(button.textContent?.trim()).toBe('↓ 降順');
    // 同價（0）照資料原始順序（穩定排序）：替換衣物先於行動裝置
    expect(titleNames(el)).toEqual(['輕便帳篷', '急救包', '裸記錄', '替換衣物', '行動裝置']);
  });

  it('排序欄提供價格／用途，切到用途時照中文用途排序', async () => {
    const { fixture, el } = await render();
    const select = el.querySelector<HTMLSelectElement>('.data-toolbar .sort select')!;
    expect([...select.querySelectorAll('option')].map((o) => o.textContent?.trim())).toEqual([
      '價格',
      '用途',
    ]);

    select.value = 'usageText';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    // usageText 照 zh-Hant 排序：''（裸記錄）＜小休(用餐)、小休(睡眠)＜
    // 其他（替換衣物、行動裝置，同值照原始順序）
    expect(titleNames(el)).toEqual([
      '裸記錄',
      '急救包',
      '輕便帳篷',
      '替換衣物',
      '行動裝置',
    ]);
  });

  it('搜尋框比對名稱過濾卡片', async () => {
    const { fixture, el } = await render();
    const search = el.querySelector<HTMLInputElement>('.data-toolbar .search')!;

    search.value = '帳篷';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(titleNames(el)).toEqual(['輕便帳篷']);
    expect(el.querySelector('.count')?.textContent).toContain('符合 1 筆');
  });
});

describe('KamigakariItemRenderer 常備品卡面（sample 對照）', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('常備品卡：主題 class／標籤／用途中文／價格（0→無）／效果列', async () => {
    const { el } = await render();
    const card = cardByName(el, '替換衣物');

    expect(card.classList.contains('sacrament')).toBe(true);
    expect(card.querySelector('.tag')?.textContent?.trim()).toBe('常備品');
    // 無前綴 → IndentSpace 縮排佔位
    expect(card.querySelector('.title > div')?.classList.contains('IndentSpace')).toBe(true);
    // 兩張欄位卡：用途（其他）＋價格（0→無）
    expect(cellTexts(card)).toEqual(['其他', '無']);
    expect([...card.querySelectorAll('.effect-line')].map((l) => l.textContent?.trim())).toEqual(['無']);
  });

  it('用途代碼逐項轉中文（rest-sleep→小休(睡眠)）、價格整數加 G', async () => {
    const { el } = await render();
    const card = cardByName(el, '輕便帳篷');

    expect(cellTexts(card)).toEqual(['小休(睡眠)', '250G']);
  });

  it('效果含換行時逐列呈現', async () => {
    const { el } = await render();
    const card = cardByName(el, '急救包');

    expect([...card.querySelectorAll('.effect-line')].map((l) => l.textContent?.trim())).toEqual([
      '以［消去］時使用。',
      '回復1點生命力。',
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

  it('同渲染器其他類別分支不受本頁影響（魔法武器／防具）', async () => {
    const { el } = await render(others);

    const sword = cardByName(el, '炎劍');
    expect(sword.classList.contains('weapon')).toBe(true);
    expect(cellTexts(sword)).toEqual(['-', '', '+2', '+5', '+1/+0', '無']);

    const armor = cardByName(el, '鐵鎧');
    expect(armor.classList.contains('protector')).toBe(true);
    expect(cellTexts(armor)).toEqual(['筋力12', '雙手', '-1', '-1', '+3', '+1', '500G']);
  });
});