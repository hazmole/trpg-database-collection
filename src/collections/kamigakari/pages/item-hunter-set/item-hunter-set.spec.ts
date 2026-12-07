import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { KamigakariItemHunterSetPage } from './item-hunter-set';

/** 探索者套裝資料桩：丙缺 sacrament／consumable 欄（默認照套裝名稱排序） */
const sets = [
  { type: 'hunterset', name: '體力型套裝', sacrament: [{ name: '靈毛睡袋', effect: '［小休(睡眠)］休息回復量 +4' }, { name: '靈力手套', effect: '［消去］時【體力】+1' }], consumable: [{ name: '芳香護符', effect: '登場判定自動成功' }] },
  { type: 'hunterset', name: '敏捷型套裝', sacrament: [{ name: '靈巧腰帶', effect: '［登場］時【敏捷】+1' }], consumable: [{ name: '金枝之楔×5', effect: '［消去］時【敏捷】+1' }, { name: '裸記錄' }] },
  { type: 'hunterset', name: '空殼套裝' },
];

async function render(data: Record<string, unknown>[] = sets) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, json: async () => data })),
  );
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(KamigakariItemHunterSetPage);
  fixture.componentRef.setInput('name', 'kamigakari');
  fixture.detectChanges();
  await new Promise((resolve) => setTimeout(resolve)); // flush resource 讀檔
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

const cardsOf = (el: HTMLElement) =>
  [...el.querySelectorAll<HTMLElement>('.item-kamigakari-item')];

/** 依套裝名找卡（頁面照資料原始順序呈現，仍以此輔助提升可讀性） */
const cardByName = (el: HTMLElement, name: string) => {
  const card = cardsOf(el).find(
    (c) => c.querySelector('.title')?.textContent?.includes(name),
  );
  if (!card) throw new Error(`找不到套裝卡：${name}`);
  return card;
};

/** 各卡套裝名（TitleCell .title 文字，照 DOM 順序＝目前的顯示順序） */
const titleNames = (el: HTMLElement) =>
  cardsOf(el).map((card) => card.querySelector('.title')?.textContent?.trim() ?? '');

/** content-group 內所有列（.content-title＋.content，照 DOM 順序） */
const groupRows = (card: HTMLElement) =>
  [...card.querySelectorAll<HTMLElement>('.content-title, .content')].map((n) =>
    n.textContent?.trim() ?? '',
  );

describe('KamigakariItemHunterSetPage 呈現', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('顯示全部套裝與筆數（照資料原始順序）', async () => {
    const { el } = await render();

    expect(titleNames(el)).toEqual(['體力型套裝', '敏捷型套裝', '空殼套裝']);
    expect(el.querySelector('.count')?.textContent).toContain('全 3 筆');
  });

  it('不提供搜尋／排序工具列（data-viewer 未傳 search／sort）', async () => {
    const { el } = await render();

    // count 在工具列外，僅驗證筆數列存在；工具列本身不渲染
    expect(el.querySelector('.data-toolbar')).toBeNull();
    expect(el.querySelector('.count')).toBeTruthy();
  });
});

describe('KamigakariItemRenderer 探索者套裝卡面（sample 對照）', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('套裝卡：主題 class／標籤／無欄位卡／常備品＋消耗品清單', async () => {
    const { el } = await render();
    const card = cardByName(el, '體力型套裝');

    expect(card.classList.contains('hunterset')).toBe(true);
    expect(card.querySelector('.tag')?.textContent?.trim()).toBe('探索者套裝');
    // hunterset 無價格／用途欄位卡（BlockCell 不存在）
    expect(card.querySelectorAll('.BlockCell').length).toBe(0);
    expect(groupRows(card)).toEqual([
      '常備品',
      '靈毛睡袋：［小休(睡眠)］休息回復量 +4',
      '靈力手套：［消去］時【體力】+1',
      '消耗品',
      '芳香護符：登場判定自動成功',
    ]);
  });

  it('清單內缺 effect 欄的項目顯示「名稱：」（效果留空）', async () => {
    const { el } = await render();
    const card = cardByName(el, '敏捷型套裝');

    const rows = groupRows(card);
    // 渲染器固定輸出「名稱：效果」，效果空字串 → 冒號後留空
    expect(rows).toContain('裸記錄：');
  });

  it('缺 sacrament／consumable 欄（空殼套裝）不崩潰、不顯示 null／undefined', async () => {
    const { el } = await render();
    const card = cardByName(el, '空殼套裝');

    expect(card.querySelector('.tag')?.textContent?.trim()).toBe('探索者套裝');
    expect(card.querySelectorAll('.content').length).toBe(0);
    expect(card.textContent).not.toContain('null');
    expect(card.textContent).not.toContain('undefined');
  });
});