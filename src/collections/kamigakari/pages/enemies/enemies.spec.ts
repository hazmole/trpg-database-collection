import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { KamigakariEnemiesPage } from './enemies';

/** 敵人資料：甲（基本規則人型群聚）、乙（資料片混沌單獨、會飛行）、丙（最小結構）、丁（魔獸 Lv.6）、戊（魔獸 Lv.5，與丙同等級——驗證第二優先順位） */
const enemies = [
  {
    source: 'basic',
    name: '斷片的囚徒 ×5',
    alias: ['断片の囚人'],
    level: 1,
    type: 'humanoid',
    info: {
      fame: 9,
      size: 2,
      iq: 'low',
      sense: 'nrm',
      comm: true,
      react: 'hos',
      movement: ['w'],
      weakness: ['ele', 'poi'],
    },
    states: { p_hit: 5, p_evd: 4, m_hit: 3, m_evd: 3, s_evd: 4, speed: 5, hp: 40, p_armor: 1, m_armor: 1 },
    isGroup: true,
    actions: [
      { name: '【武器攻擊】', tags: ['肉搏攻擊', '接近狀態'], effect: ['給對象［形狀：錘］，2d+10 物理傷害。'] },
    ],
    treasures: [{ range: '2~7', name: '無' }],
    desc: '因為接觸到斷片微粒，承受了過於龐大的記憶導致精神錯亂的普通人。',
  },
  {
    source: 'ex-神魂',
    name: '嗤笑茫漠之獸',
    level: 12,
    type: 'demon',
    info: {
      fame: 24,
      size: 3,
      iq: 'cun',
      sense: 'fld',
      comm: true,
      react: 'any',
      movement: ['w', 'f'],
      weakness: ['wnd', 'fls'],
    },
    states: { p_hit: 15, p_evd: 11, m_hit: 17, m_evd: 8, s_evd: 4, speed: 20, hp: 104, p_armor: 3, m_armor: 15 },
    isGroup: false,
    actions: [
      { name: '《飛行咒文》', tags: ['開始', '7格'], effect: ['對象獲得［狀態變化：飛行］。'] },
      { name: '《千之面貌》', tags: ['常駐', '使用者'], effect: ['對象受到的［屬性：磁力、幻覺］的傷害為 0。'] },
    ],
    treasures: [{ range: '12~', name: '混沌的教皇冠', effect: '痛苦無效', value: 5 }],
    desc: '漆黑的斯芬克斯。',
  },
  {
    source: 'ex-機神',
    name: '巡邏機器人',
    level: 5,
    type: 'machine',
    info: { iq: 'nrm', react: 'hos', movement: ['w'], weakness: [] },
    states: { hp: 30 },
    isGroup: false,
    desc: '',
  },
  {
    source: 'basic',
    name: '岩漿魔',
    level: 6,
    type: 'beast',
    info: { iq: 'low', react: 'hos', movement: ['w'], weakness: ['cld'] },
    states: { hp: 25 },
    isGroup: false,
    desc: '自熔岩誕生的魔獸。',
  },
  {
    source: 'basic',
    name: '熔岩犬',
    level: 5,
    type: 'beast',
    info: { iq: 'low', react: 'hos', movement: ['w'], weakness: ['cld'] },
    states: { hp: 20 },
    isGroup: false,
    desc: '棲息於火山深處的魔獸。',
  },
];

/** queryMap 依契約宣告但本頁未用；測試直接以 input 給入空值 */
async function render() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, json: async () => enemies })),
  );
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(KamigakariEnemiesPage);
  fixture.componentRef.setInput('name', 'kamigakari');
  fixture.detectChanges();
  await new Promise((resolve) => setTimeout(resolve)); // flush resource 讀檔
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

const cardsOf = (el: HTMLElement) =>
  [...el.querySelectorAll<HTMLElement>('.item-kamigakari-enemy')];

/** 進階搜尋設定視窗內含指定文字的按鈕（選值／邏輯／完成等） */
function builderButton(el: HTMLElement, text: string): HTMLButtonElement {
  const buttons = [
    ...el.querySelectorAll<HTMLButtonElement>('.builder-overlay button'),
  ];
  const button = buttons.find((b) => b.textContent?.trim() === text);
  if (!button) throw new Error(`找不到按鈕：${text}`);
  return button;
}

describe('KamigakariEnemiesPage 敵人搜尋器', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('全部卡片以 kamigakari_enemy 渲染器呈現，預設依類型自訂秩排序（人型→魔獸→怪蟲→植物→機械→不死→幻獸→混沌）', async () => {
    const { el } = await render();

    const cards = cardsOf(el);
    expect(cards.length).toBe(5);
    // 自訂秩：人型(甲)→魔獸(戊、丁)→機械(丙)→混沌(乙)；同等級之外，同類型（魔獸）內
    // 依等級由低至高（戊 Lv.5 先於 丁 Lv.6）＝類型排序的第二優先順位；等級序則為
    // 甲1→丙5→戊5→丁6→乙12，兩者不同——證明排序走自訂秩而非標籤字串或等級
    expect(cards[0]?.querySelector('.title')?.textContent).toContain('斷片的囚徒');
    expect(cards[1]?.querySelector('.title')?.textContent).toContain('熔岩犬');
    expect(cards[2]?.querySelector('.title')?.textContent).toContain('岩漿魔');
    expect(cards[3]?.querySelector('.title')?.textContent).toContain('巡邏機器人');
    expect(cards[4]?.querySelector('.title')?.textContent).toContain('嗤笑茫漠之獸');
    // 等級欄：Lv.X（推薦值 ceil(level/5)）
    expect(cards[0]?.querySelector('.level')?.textContent).toContain('Lv.1 (1)');
    expect(el.querySelector('.count')?.textContent).toContain('全 5 筆');
  });

  it('排序切到等級時，同等級以類型自訂秩為第二優先（戊魔獸秩1 先於 丙機械秩4）', async () => {
    const { fixture, el } = await render();

    const select = el.querySelector<HTMLSelectElement>('.sort select')!;
    select.value = 'level';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    // 等級序：甲1→丙5、戊5（同級：魔獸秩1 先於 機械秩4）→丁6→乙12
    expect(cardsOf(el).map((c) => c.querySelector('.title')?.textContent)).toEqual([
      expect.stringContaining('斷片的囚徒'),
      expect.stringContaining('熔岩犬'),
      expect.stringContaining('巡邏機器人'),
      expect.stringContaining('岩漿魔'),
      expect.stringContaining('嗤笑茫漠之獸'),
    ]);
  });

  it('預設顯示「進階搜尋」按鈕；開啟視窗後依種類選值過濾並顯示摘要', async () => {
    const { fixture, el } = await render();

    // 工具列左側有「進階搜尋」按鈕
    const advBtn = el.querySelector<HTMLButtonElement>('.adv-search');
    expect(advBtn?.textContent?.trim()).toBe('進階搜尋');
    advBtn!.click();
    fixture.detectChanges();

    // 設定視窗列出全部篩選項
    const names = [...el.querySelectorAll('.builder-overlay .builder-name')].map((n) =>
      n.textContent?.trim(),
    );
    expect(names).toEqual(['篩選邏輯', '種類', '出典', '智能', '反應', '移動', '弱點', '群體', '等級', '生命力']);

    // 選「人型」→ 只剩甲；摘要列顯示條件
    builderButton(el, '人型').click();
    fixture.detectChanges();
    expect(cardsOf(el).length).toBe(1);
    expect(cardsOf(el)[0]?.querySelector('.title')?.textContent).toContain('斷片的囚徒');
    expect(el.querySelector('.builder-summary')?.textContent).toContain('種類：人型');
    expect(el.querySelector('.count')?.textContent).toContain('符合 1 筆');

    // 「清除」還原全部
    el.querySelector<HTMLButtonElement>('.summary-clear')!.click();
    fixture.detectChanges();
    expect(cardsOf(el).length).toBe(5);
  });

  it('等級區間篩選：下限 5 時只剩等級 5、6 與 12 的敵人', async () => {
    const { fixture, el } = await render();

    el.querySelector<HTMLButtonElement>('.adv-search')!.click();
    fixture.detectChanges();
    const from = el.querySelector<HTMLInputElement>('input[aria-label="等級 下限"]')!;
    from.value = '5';
    from.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(cardsOf(el).length).toBe(4);
    // 仍依預設類型排序：魔獸(戊、丁)→機械(丙)→混沌(乙)
    expect(cardsOf(el).map((c) => c.querySelector('.title')?.textContent)).toEqual([
      expect.stringContaining('熔岩犬'),
      expect.stringContaining('岩漿魔'),
      expect.stringContaining('巡邏機器人'),
      expect.stringContaining('嗤笑茫漠之獸'),
    ]);
  });

  it('關鍵字搜尋：比對名稱／別名／行動／說明欄位，並支援欄位指定語法', async () => {
    const { fixture, el } = await render();

    const search = el.querySelector<HTMLInputElement>('input.search')!;
    // 名稱部分比對
    search.value = '囚徒';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(cardsOf(el).length).toBe(1);

    // 行動欄關鍵字（scoped 語法：行動:飛行 只搜 actionsText）
    search.value = '行動:飛行';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(cardsOf(el).length).toBe(1);
    expect(cardsOf(el)[0]?.querySelector('.title')?.textContent).toContain('嗤笑茫漠之獸');

    // 清空還原
    search.value = '';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(cardsOf(el).length).toBe(5);
  });

  it('最小結構（丙：缺 fame/alias/actions、弱點空清單）不崩潰，不顯示 null／undefined', async () => {
    const { el } = await render();

    const cards = cardsOf(el);
    expect(cards.length).toBe(5);
    expect(el.textContent).not.toContain('null');
    expect(el.textContent).not.toContain('undefined');
  });
});