import { ComponentFixture, TestBed } from '@angular/core/testing';
import { convertToParamMap } from '@angular/router';
import { vi } from 'vitest';
import { KamigakariTalentsPage, talentCostGroups, talentTypeOrder } from './talents';

/** 三份資料檔各別範例（頁面依 srcFiles 順序合併）；cost 涵蓋各代價分組 */
const facetTalents = [
  {
    name: '《破神秘奧》',
    type: 'AS-始源滅殺者-A',
    effect: '物理攻擊。',
    phase: ['開始', '攻擊'],
    cost: ['奇'],
  },
];
const ancestryTalents = [
  { name: '《銳之一擊》', type: 'ancestry-封神', effect: '物理攻擊。', phase: ['攻擊'], cost: ['連號'] },
  // 與《銳之一擊》同秩（ancestry-*）：升降順均維持此順序（穩定排序保留原始
  // 資料順序）；若依 type 代碼排序「夜魔」會排在「封神」之前，以資區別
  { name: '《奇計》', type: 'ancestry-夜魔', effect: '特殊效果。', phase: ['特殊'], cost: ['偶'] },
];
const commonTalents = [
  {
    name: '《跳躍能力》',
    type: 'common-ancestry',
    effect: '特殊效果。',
    phase: ['常駐'],
    cost: ['3', '3'],
  },
  {
    name: '《靈威加速》',
    type: 'common-normal',
    effect: '特殊效果。',
    phase: ['特殊', '防禦'],
    cost: ['偶', '3', '3'],
  },
];

/** stub fetch：三種資料檔各回對應範例，其他 url 視為未預期 */
async function render() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      const body = url.endsWith('talents-facet.json')
        ? facetTalents
        : url.endsWith('talents-ancestry.json')
          ? ancestryTalents
          : url.endsWith('talents-common.json')
            ? commonTalents
            : null;
      if (!body) throw new Error(`unexpected fetch：${url}`);
      return { ok: true, json: async (): Promise<unknown> => body };
    }),
  );
  TestBed.configureTestingModule({});
  const fixture = TestBed.createComponent(KamigakariTalentsPage);
  fixture.componentRef.setInput('name', 'kamigakari');
  fixture.componentRef.setInput('queryMap', convertToParamMap({}));
  fixture.detectChanges();
  await new Promise((resolve) => setTimeout(resolve)); // flush resource 讀檔
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

/** 卡片上的天賦名（去除模板換行造成的空白） */
const names = (el: HTMLElement) =>
  [...el.querySelectorAll('.item .title')].map((t) => t.textContent?.replace(/\s+/g, '') ?? '');

/** 點擊進階搜尋設定視窗內的選值按鈕（以按鈕文字比對）並重新渲染 */
function clickBuilderOption(
  fixture: ComponentFixture<KamigakariTalentsPage>,
  el: HTMLElement,
  label: string,
) {
  const btn = [...el.querySelectorAll<HTMLButtonElement>('.builder-opts button')].find(
    (b) => b.textContent?.trim() === label,
  )!;
  btn.click();
  fixture.detectChanges();
}

/** 搜尋框輸入關鍵字並等待過濾渲染完成 */
async function typeSearch(fixture: ComponentFixture<KamigakariTalentsPage>, el: HTMLElement, value: string) {
  const input = el.querySelector<HTMLInputElement>('input.search');
  expect(input).toBeTruthy();
  input!.value = value;
  input!.dispatchEvent(new Event('input'));
  await new Promise((resolve) => setTimeout(resolve));
  fixture.detectChanges();
}

describe('KamigakariTalentsPage 全部天賦', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('彙整三份資料檔為同一清單，不渲染分頁', async () => {
    const { el } = await render();

    const urls = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls.map((c) => String(c[0]));
    expect(urls).toContain('collections/kamigakari/dat/talents-facet.json');
    expect(urls).toContain('collections/kamigakari/dat/talents-ancestry.json');
    expect(urls).toContain('collections/kamigakari/dat/talents-common.json');

    expect(el.querySelectorAll('.item').length).toBe(5);
    expect(el.querySelector('.select-tab')).toBeNull(); // 無分頁
    expect(el.querySelector('.count')?.textContent).toContain('全 5 筆');
  });

  it('渲染器依 type 顯示類別標籤（稱號／種族／共通）', async () => {
    const { el } = await render();

    const tags = [...el.querySelectorAll('.item .tag')].map((t) => t.textContent?.trim());
    expect(tags).toContain('稱號-始源滅殺者-A');
    expect(tags).toContain('種族-封神');
    expect(tags).toContain('共通種族');
    expect(tags).toContain('共通');
  });

  it('預設以類別自訂秩昇順排序，切換降順後分組反轉、同組維持原始順序', async () => {
    const { fixture, el } = await render();
    // 自訂秩：common-normal → common-advanced* → common-ancestry → ancestry-* → AS-*
    expect(names(el)).toEqual(['《靈威加速》', '《跳躍能力》', '《銳之一擊》', '《奇計》', '《破神秘奧》']);

    el.querySelector<HTMLButtonElement>('.sort button')?.click(); // 昇順 ↔ 降順
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();

    // 降順：分組順序反轉（AS-* 在最前）；同秩的兩張 ancestry-* 仍維持原始
    // 資料順序（穩定排序，非依 type 代碼次序反轉）
    expect(names(el)).toEqual(['《破神秘奧》', '《銳之一擊》', '《奇計》', '《跳躍能力》', '《靈威加速》']);
  });

  it('搜尋以名稱過濾', async () => {
    const { fixture, el } = await render();
    await typeSearch(fixture, el, '靈威');

    expect(names(el)).toEqual(['《靈威加速》']);
    expect(el.querySelector('.count')?.textContent).toContain('符合 1 筆');
  });

  it('搜尋也比對類別代碼（type）', async () => {
    const { fixture, el } = await render();
    await typeSearch(fixture, el, '封神');

    expect(names(el)).toEqual(['《銳之一擊》']);
  });

  it('進階搜尋：空格多關鍵字須全部命中（keywordMatch and）', async () => {
    const { fixture, el } = await render();

    await typeSearch(fixture, el, '物理 攻擊');
    expect(names(el)).toHaveLength(2); // 稱號＋種族天賦的效果皆含「物理」「攻擊」

    await typeSearch(fixture, el, '物理 跳躍');
    expect(names(el)).toEqual([]); // 沒有一條同時含兩詞（個別含單詞者不命中）
  });

  it('進階搜尋：欄位:關鍵字只搜該欄位（name／type）', async () => {
    const { fixture, el } = await render();

    await typeSearch(fixture, el, 'name:跳躍');
    expect(names(el)).toEqual(['《跳躍能力》']); // 「跳躍」見於 name 欄位

    await typeSearch(fixture, el, 'type:common');
    expect(names(el)).toEqual(['《靈威加速》', '《跳躍能力》']); // 「common」見於 type 代碼，依類別自訂秩（normal 先於 ancestry）

    await typeSearch(fixture, el, 'name:特殊');
    expect(names(el)).toEqual([]); // 「特殊」見於 effect，指定 name 欄位 → 不命中（一般詞則命中 2 筆）
  });

  it('進階搜尋：欄位指定也可用 label（類別:封神）', async () => {
    const { fixture, el } = await render();
    await typeSearch(fixture, el, '類別:封神');

    expect(names(el)).toEqual(['《銳之一擊》']);
  });

  it('進階搜尋：時機篩選項（phase 陣列欄位，任一選值命中即顯示）', async () => {
    const { fixture, el } = await render();
    el.querySelector<HTMLButtonElement>('.adv-search')!.click();
    fixture.detectChanges();

    clickBuilderOption(fixture, el, '防禦'); // 僅《靈威加速》的 phase 含「防禦」
    expect(names(el)).toEqual(['《靈威加速》']);

    clickBuilderOption(fixture, el, '攻擊'); // ＋攻擊：《破神秘奧》《銳之一擊》也命中（選值間 OR）
    expect(names(el)).toEqual(['《靈威加速》', '《銳之一擊》', '《破神秘奧》']);
  });

  it('進階搜尋：分類篩選項（type 代碼三大分組，選值間 OR、再點取消）', async () => {
    const { fixture, el } = await render();
    el.querySelector<HTMLButtonElement>('.adv-search')!.click();
    fixture.detectChanges();

    // ancestry-封神／夜魔 與 common-ancestry 同屬種族天賦（依類別自訂秩）
    clickBuilderOption(fixture, el, '種族天賦');
    expect(names(el)).toEqual(['《跳躍能力》', '《銳之一擊》', '《奇計》']);

    clickBuilderOption(fixture, el, '稱號天賦'); // ＋稱號：AS-* 也命中
    expect(names(el)).toEqual(['《跳躍能力》', '《銳之一擊》', '《奇計》', '《破神秘奧》']);

    clickBuilderOption(fixture, el, '種族天賦'); // －種族：再點同值取消
    expect(names(el)).toEqual(['《破神秘奧》']);

    clickBuilderOption(fixture, el, '共通天賦'); // ＋共通：《靈威加速》命中；《跳躍能力》屬種族（common-ancestry）未選取不計
    expect(names(el)).toEqual(['《靈威加速》', '《破神秘奧》']);
  });

  it('進階搜尋：代價篩選項（costG 陣列欄位：種類＋骰數組，任一命中即顯示）', async () => {
    const { fixture, el } = await render();
    el.querySelector<HTMLButtonElement>('.adv-search')!.click();
    fixture.detectChanges();

    // 《破神秘奧》cost ['奇']＝奇＋一骰；《奇計》['偶']＝偶＋一骰
    clickBuilderOption(fixture, el, '一骰');
    expect(names(el)).toEqual(['《奇計》', '《破神秘奧》']);

    // ＋二骰：《銳之一擊》（連號需兩骰）與《跳躍能力》（雙代價 3,3）也命中
    clickBuilderOption(fixture, el, '二骰');
    expect(names(el)).toEqual(['《跳躍能力》', '《銳之一擊》', '《奇計》', '《破神秘奧》']);

    // ＋三骰以上：《靈威加速》（偶＋3＋3 三代價）
    clickBuilderOption(fixture, el, '三骰以上');
    expect(names(el)).toEqual(['《靈威加速》', '《跳躍能力》', '《銳之一擊》', '《奇計》', '《破神秘奧》']);

    // －一骰：再點同值取消；三骰以上仍作用中——《靈威加速》（偶＋三骰以上）留在清單，
    // 《奇計》（偶＋一骰）與《破神秘奧》（奇＋一骰）隨之移出
    clickBuilderOption(fixture, el, '一骰');
    expect(names(el)).toEqual(['《靈威加速》', '《跳躍能力》', '《銳之一擊》']);
  });
});

describe('talentCostGroups 代價分組', () => {
  it('無＝無代價，不另計骰數組', () => {
    expect(talentCostGroups(['無'])).toEqual(['無']);
  });

  it('單代價：奇／偶／數字＝一骰；連號／對數（骰）＝二骰', () => {
    expect(talentCostGroups(['奇'])).toEqual(['奇', '一骰']);
    expect(talentCostGroups(['偶'])).toEqual(['偶', '一骰']);
    expect(talentCostGroups(['4'])).toEqual(['一骰']); // 其他單代價（數字）
    expect(talentCostGroups(['連號'])).toEqual(['連號', '二骰']);
    expect(talentCostGroups(['對數'])).toEqual(['對數', '二骰']);
  });

  it('雙代價＝二骰；三代價以上＝三骰以上；token 種類以出現順序成組', () => {
    expect(talentCostGroups(['3', '3'])).toEqual(['二骰']); // 其他雙代價（數字對）
    expect(talentCostGroups(['偶', '1'])).toEqual(['偶', '二骰']);
    expect(talentCostGroups(['偶', '奇'])).toEqual(['偶', '奇', '二骰']);
    expect(talentCostGroups(['偶', '3', '3'])).toEqual(['偶', '三骰以上']);
    expect(talentCostGroups(['1', '1', '1', '1'])).toEqual(['三骰以上']);
  });

  it('缺漏或空值＝無分組', () => {
    expect(talentCostGroups(undefined)).toEqual([]);
    expect(talentCostGroups('')).toEqual([]);
    expect(talentCostGroups([])).toEqual([]);
  });
});

describe('talentTypeOrder 類別排序秩', () => {
  it('自訂分組順序：common-normal → common-advanced* → common-ancestry → ancestry-* → AS-*', () => {
    expect(talentTypeOrder('common-normal')).toBe(0);
    expect(talentTypeOrder('common-advanced')).toBe(1);
    expect(talentTypeOrder('common-advanced5')).toBe(1);
    expect(talentTypeOrder('common-advanced10')).toBe(1);
    expect(talentTypeOrder('common-advanced20')).toBe(1);
    expect(talentTypeOrder('common-ancestry')).toBe(2);
    expect(talentTypeOrder('ancestry-封神')).toBe(3);
    expect(talentTypeOrder('ancestry-夜魔')).toBe(3);
    expect(talentTypeOrder('AS-始源滅殺者-A')).toBe(4);
  });

  it('其他代碼排最後', () => {
    expect(talentTypeOrder('')).toBe(5);
    expect(talentTypeOrder('other')).toBe(5);
  });
});