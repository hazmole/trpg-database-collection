import { TestBed } from '@angular/core/testing';
import { Router, convertToParamMap, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { KamigakariFacadesPage } from './facades';

/** 表職業資料：甲涵蓋起始道具三分支（有 effect／只有 name／只有 label），乙為 type 2，丙為最小結構 */
const facades = [
  {
    type: 1,
    icon: '□',
    name: '甲',
    feat: '［特徵甲］：【體力】判定的達成值+1。',
    items: [
      { name: '道具一', effect: '效果一' },
      { name: '道具二' },
      { label: '取得任3個相異道具。' },
    ],
    desc: '甲的描述。',
  },
  { type: 2, icon: '△', name: '乙', feat: '［特徵乙］：+2。', items: [], desc: '乙的描述。' },
  { type: 1, name: '丙' },
];

/** queryMap 由 CollectionPage 轉傳，測試直接以 input 給入（t 為分頁參數） */
async function render(t?: string) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, json: async () => facades })),
  );
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(KamigakariFacadesPage);
  fixture.componentRef.setInput('name', 'kamigakari');
  fixture.componentRef.setInput('queryMap', convertToParamMap(t ? { t } : {}));
  fixture.detectChanges();
  await new Promise((resolve) => setTimeout(resolve)); // flush resource 讀檔
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

const tabButtons = (el: HTMLElement) =>
  [...el.querySelectorAll<HTMLButtonElement>('.select-tab button')];

/** 固定分頁清單（與頁面 tabs 同步；不隨資料有無增減） */
const TAB_LABELS = ['① 一般', '② 神靈．幸御魂', '③ 英魂', '④ 稀人', '⑤ 幸御魂', '⑥ 仿生機械', '⑦ 人造生命'];

const cardsOf = (el: HTMLElement) =>
  [...el.querySelectorAll<HTMLElement>('.item-kamigakari-facade')];

describe('KamigakariFacadesPage 分頁標籤', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('固定顯示七個分頁，無參數時預設切第一個分頁（僅顯示 type 1）', async () => {
    const { el } = await render();

    expect(tabButtons(el).map((b) => b.textContent?.trim())).toEqual(TAB_LABELS);
    expect(tabButtons(el)[0].classList.contains('active')).toBe(true);
    expect(cardsOf(el).length).toBe(2); // 甲、丙
  });

  it('帶 t 參數時切到對應分頁', async () => {
    const { el } = await render('2');

    expect(tabButtons(el)[1].classList.contains('active')).toBe(true); // ② 神靈．幸御魂
    expect(cardsOf(el).length).toBe(1); // 僅乙
  });

  it('t 參數找不到對應分頁時回到第一個分頁', async () => {
    const { el } = await render('no-such-type');

    expect(tabButtons(el)[0].classList.contains('active')).toBe(true);
    expect(cardsOf(el).length).toBe(2);
  });

  it('選擇分頁會更新 URL 參數 t={tab}', async () => {
    const { el } = await render();
    const router = TestBed.inject(Router);

    tabButtons(el)[1].click(); // 神靈
    await new Promise((resolve) => setTimeout(resolve));

    expect(router.url).toContain('t=2');
  });

  it('卡片呈現對照 sample：icon＋名稱／特徵段落／起始道具三分支', async () => {
    const { el } = await render();
    const card = cardsOf(el)[0];

    expect(card.querySelector('.TitleCell .title')?.textContent).toContain('甲');
    expect(card.querySelector('.PrefixIcon')?.textContent?.trim()).toBe('□');
    expect(card.querySelector('.description')?.textContent?.trim()).toBe('甲的描述。');
    // feat 為字串 → 標題走預設《特徵》，內容為原字串
    expect([...card.querySelectorAll('.content-title')].map((t) => t.textContent?.trim())).toEqual([
      '特徵',
      '起始道具',
    ]);
    const contents = [...card.querySelectorAll('.content')];
    expect(contents[0]?.textContent?.trim()).toBe('［特徵甲］：【體力】判定的達成值+1。');
    // 有 effect：粗體名稱＋效果
    expect(contents[1]?.querySelector('b')?.textContent).toBe('道具一');
    expect(contents[1]?.textContent?.trim()).toBe('道具一：效果一');
    // 只有 name：僅粗體名稱
    expect(contents[2]?.querySelector('b')?.textContent).toBe('道具二');
    expect(contents[2]?.textContent?.trim()).toBe('道具二');
    // 只有 label：純說明、無粗體
    expect(contents[3]?.querySelector('b')).toBeNull();
    expect(contents[3]?.textContent?.trim()).toBe('取得任3個相異道具。');
  });

  it('最小結構（丙：缺 icon/feat/items/desc）不崩潰並佔位回退', async () => {
    const { el } = await render();
    const card = cardsOf(el)[1];

    expect(card.querySelector('.title')?.classList.contains('IndentSpace')).toBe(true);
    expect(card.querySelector('.description')).toBeNull(); // 缺 desc → 不顯示描述區塊
    expect(card.querySelectorAll('.content').length).toBe(0); // 缺 feat 內容與 items
    expect([...card.querySelectorAll('.content-title')].length).toBe(2); // 標題仍固定兩條
  });
});
