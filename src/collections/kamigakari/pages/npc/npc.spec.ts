import { TestBed } from '@angular/core/testing';
import { convertToParamMap } from '@angular/router';
import { vi } from 'vitest';
import { KamigakariNpcPage } from './npc';

/** NPC 卡資料：甲（desc 陣列）、乙（最小結構，僅 name／desc 單字串） */
const npcCards = [
  {
    name: '「總代代行」御劍彩音',
    quote: '「……感謝您百忙之中撥冗見面。」',
    image: 'imgs/npc-01.jpg',
    occupation: '優等生',
    ancestry: '封神',
    ages: '16',
    gender: '女性',
    desc: ['在統籌協會事務的八部眾中，御劍宗家作為其中的首席而聞名。', '她透過斷片獲得了操縱真言的［稱號：聖語詠唱者］。'],
  },
  {
    name: '「情報屋」竹內城太郎',
    occupation: '一般學生',
    ancestry: '半妖',
    desc: '他是八部眾名門，竹內家的男子。',
  },
];

/** stub fetch：npc-cards.json 回對應範例，其他 url 視為未預期 */
async function render() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (!url.endsWith('npc-cards.json')) throw new Error(`unexpected fetch：${url}`);
      return { ok: true, json: async (): Promise<unknown> => npcCards };
    }),
  );
  TestBed.configureTestingModule({});
  const fixture = TestBed.createComponent(KamigakariNpcPage);
  fixture.componentRef.setInput('name', 'kamigakari');
  fixture.componentRef.setInput('queryMap', convertToParamMap({}));
  fixture.detectChanges();
  await new Promise((resolve) => setTimeout(resolve)); // flush resource 讀檔
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

/** 卡片上的 NPC 名（去除模板換行造成的空白） */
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

describe('KamigakariNpcPage NPC 圖鑑', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('全部卡片以 kamigakari_npc 渲染器呈現，無進階搜尋與排序', async () => {
    const { el } = await render();

    const urls = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls.map((c) => String(c[0]));
    expect(urls).toContain('collections/kamigakari/dat/npc-cards.json');

    expect(el.querySelectorAll('.item').length).toBe(2);
    expect(el.querySelector('.count')?.textContent).toContain('全 2 筆');
    expect(el.querySelector('.item-kamigakari-npc-card')).toBeTruthy();
    expect(el.querySelector('.item-kamigakari-npc-card img.portrait')?.getAttribute('src')).toContain(
      'imgs/npc-01.jpg',
    );
    // 無進階搜尋按鈕、無排序列（未傳 sort／未設 advanced）
    expect(el.querySelector('.adv-search')).toBeNull();
    expect(el.querySelector('.sort')).toBeNull();
  });

  it('關鍵字搜尋以名稱／職業／種族／說明過濾（含 desc 陣列拼接文字）', async () => {
    const { el } = await render();

    await typeSearch(el, '御劍');
    expect(names(el)).toEqual(['「總代代行」御劍彩音']);

    // desc 陣列內容（經 descText 拼接）可命中
    await typeSearch(el, '聖語詠唱者');
    expect(names(el)).toEqual(['「總代代行」御劍彩音']);

    // 職業欄比對（scoped 語法：欄位標籤＋冒號，只搜該欄位）
    await typeSearch(el, '職業:一般學生');
    expect(names(el)).toEqual(['「情報屋」竹內城太郎']);

    // 清空還原
    await typeSearch(el, '');
    expect(el.querySelectorAll('.item').length).toBe(2);
  });

  it('最小結構（乙：無 image／quote，desc 為字串）不崩潰，不顯示 null／undefined', async () => {
    const { el } = await render();

    expect(el.querySelectorAll('.item').length).toBe(2);
    const text = el.textContent ?? '';
    expect(text).not.toContain('null');
    expect(text).not.toContain('undefined');
  });
});