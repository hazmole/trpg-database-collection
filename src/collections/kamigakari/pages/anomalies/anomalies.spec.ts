import { TestBed } from '@angular/core/testing';
import { convertToParamMap } from '@angular/router';
import { vi } from 'vitest';
import { KamigakariAnomaliesPage } from './anomalies';

/** 法則障礙資料：甲（完整欄位）、乙（最小結構，sense 含 0） */
const anomalies = [
  {
    name: '《靈異作祟》',
    sense: [12, 14],
    rating: 3,
    requirement: '全體',
    dispel: '【體力】13',
    target: '地區',
    specialDmg: '4d',
    penalty: '無',
    fallout: {
      A: '【靈紋】［回復］等同［強度］的數值。',
      B: '【生命力】最大值+10。（累積）',
    },
    desc: '讓特定建築物或地區得到邪惡意志與力量的［法則障礙］。',
  },
  {
    name: '《未名障礙》',
    sense: [0, 11],
    rating: 2,
  },
];

/** stub fetch：anomalies.json 回對應範例，其他 url 視為未預期 */
async function render() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (!url.endsWith('anomalies.json')) throw new Error(`unexpected fetch：${url}`);
      return { ok: true, json: async (): Promise<unknown> => anomalies };
    }),
  );
  TestBed.configureTestingModule({});
  const fixture = TestBed.createComponent(KamigakariAnomaliesPage);
  fixture.componentRef.setInput('name', 'kamigakari');
  fixture.componentRef.setInput('queryMap', convertToParamMap({}));
  fixture.detectChanges();
  await new Promise((resolve) => setTimeout(resolve)); // flush resource 讀檔
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

/** 卡片上的障礙名（去除模板換行造成的空白） */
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

describe('KamigakariAnomaliesPage 法則障礙', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('全部卡片以 kamigakari_anomaly 渲染器呈現，無進階搜尋與排序', async () => {
    const { el } = await render();

    const urls = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls.map((c) => String(c[0]));
    expect(urls).toContain('collections/kamigakari/dat/anomalies.json');

    expect(el.querySelectorAll('.item').length).toBe(2);
    expect(el.querySelector('.count')?.textContent).toContain('全 2 筆');
    expect(el.querySelector('.item-kamigakari-anomaly')).toBeTruthy();
    // 無進階搜尋按鈕、無排序列（未傳 sort／未設 advanced）
    expect(el.querySelector('.adv-search')).toBeNull();
    expect(el.querySelector('.sort')).toBeNull();
  });

  it('關鍵字搜尋以名稱／感官／其他影響過濾（含 senseText、falloutText 拼接文字）', async () => {
    const { el } = await render();

    await typeSearch(el, '靈異');
    expect(names(el)).toEqual(['《靈異作祟》']);

    // sense 陣列（經 senseText 拼接，0→不需要）可命中
    await typeSearch(el, '不需要');
    expect(names(el)).toEqual(['《未名障礙》']);

    // fallout 物件（經 falloutText 拼接）可命中
    await typeSearch(el, '累積');
    expect(names(el)).toEqual(['《靈異作祟》']);

    // 欄位比對（scoped 語法：欄位標籤＋冒號，只搜該欄位）
    await typeSearch(el, '對象:地區');
    expect(names(el)).toEqual(['《靈異作祟》']);

    // 清空還原
    await typeSearch(el, '');
    expect(el.querySelectorAll('.item').length).toBe(2);
  });

  it('最小結構（乙：無 requirement／desc 等欄位）不崩潰，不顯示 null／undefined', async () => {
    const { el } = await render();

    expect(el.querySelectorAll('.item').length).toBe(2);
    const text = el.textContent ?? '';
    expect(text).not.toContain('null');
    expect(text).not.toContain('undefined');
    expect(text).not.toContain('NaN');
  });
});