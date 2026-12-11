import { TestBed } from '@angular/core/testing';
import { convertToParamMap } from '@angular/router';
import { vi } from 'vitest';
import { KamigakariBossTalentsPage } from './boss-talents';

/** BOSS 天賦資料：甲（effect 字串、內嵌 <b> 粗體標籤）、乙（effect 陣列）、丙（最小結構，僅 type／name） */
const bossTalents = [
  {
    type: 'boss',
    name: '《極大靈力放出》',
    phase: ['開始'],
    range: '使用者',
    target: '使用者',
    cost: ['無'],
    effect: '<b>特殊效果</b>。對象［主動判定］的達成值 +1，並使受到的［武器攻擊］的［傷害］給［減半］。',
    desc: '纏繞強大的靈力，彈開特定的攻擊。',
  },
  {
    type: 'boss',
    name: '《死之烈風》',
    phase: ['攻擊'],
    range: '7格',
    target: '4體',
    cost: ['無'],
    effect: [
      '主動時使用。使用者進行［武器攻擊］，並根據其內容得到相應修正。',
      '［物理攻擊］時：［傷害］+2d',
    ],
    desc: '使用被封印的武技或禁斷的魔術等，橫掃周遭。',
  },
  {
    type: 'boss',
    name: '《未名天賦》',
  },
];

/** stub fetch：talents-boss.json 回對應範例，其他 url 視為未預期 */
async function render() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (!url.endsWith('talents-boss.json')) throw new Error(`unexpected fetch：${url}`);
      return { ok: true, json: async (): Promise<unknown> => bossTalents };
    }),
  );
  TestBed.configureTestingModule({});
  const fixture = TestBed.createComponent(KamigakariBossTalentsPage);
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

/** 搜尋框輸入關鍵字並等待過濾渲染完成 */
async function typeSearch(el: HTMLElement, value: string) {
  const input = el.querySelector<HTMLInputElement>('input.search');
  expect(input).toBeTruthy();
  input!.value = value;
  input!.dispatchEvent(new Event('input'));
  await new Promise((resolve) => setTimeout(resolve));
}

describe('KamigakariBossTalentsPage BOSS 天賦', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('全部卡片以 kamigakari_talent 渲染器呈現（tag＝BOSS），無進階搜尋與排序', async () => {
    const { el } = await render();

    const urls = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls.map((c) => String(c[0]));
    expect(urls).toContain('collections/kamigakari/dat/talents-boss.json');

    expect(el.querySelectorAll('.item').length).toBe(3);
    expect(el.querySelector('.count')?.textContent).toContain('全 3 筆');
    const tags = [...el.querySelectorAll('.item .tag')].map((t) => t.textContent?.trim());
    expect(tags).toEqual(['BOSS', 'BOSS', 'BOSS']);
    // 無進階搜尋按鈕、無排序列（未傳 sort／未設 advanced）
    expect(el.querySelector('.adv-search')).toBeNull();
    expect(el.querySelector('.sort')).toBeNull();
  });

  it('關鍵字搜尋以名稱／效果過濾（空格切詞須全部命中）', async () => {
    const { el } = await render();

    await typeSearch(el, '烈風');
    expect(names(el)).toEqual(['《死之烈風》']);
    expect(el.querySelector('.count')?.textContent).toContain('符合 1 筆');

    // 效果內文字也可命中（乙 effect 陣列含「物理攻擊」）
    await typeSearch(el, '物理攻擊');
    expect(names(el)).toEqual(['《死之烈風》']);

    // 多關鍵字 and：須全部命中
    await typeSearch(el, '極大 物理');
    expect(names(el)).toEqual([]);

    // 清空還原
    await typeSearch(el, '');
    expect(el.querySelectorAll('.item').length).toBe(3);
  });

  it('效果內嵌 <b> 粗體標籤：算繪為粗體元素，關鍵字搜尋以去標籤文字比對', async () => {
    const { el } = await render();

    // <b> 算繪為真實粗體元素，頁面不顯示字面標籤
    expect(el.querySelector('.item .effect-line b')?.textContent).toBe('特殊效果');
    expect(el.textContent).not.toContain('<b>');

    // 跨標籤邊界的關鍵字仍命中：剔除後「效果。對象」為連續文字
    await typeSearch(el, '效果。對象');
    expect(names(el)).toEqual(['《極大靈力放出》']);
  });

  it('最小結構（丙：僅 type／name）不崩潰，不顯示 null／undefined', async () => {
    const { el } = await render();

    expect(el.querySelectorAll('.item').length).toBe(3);
    const text = el.textContent ?? '';
    expect(text).not.toContain('null');
    expect(text).not.toContain('undefined');
  });
});