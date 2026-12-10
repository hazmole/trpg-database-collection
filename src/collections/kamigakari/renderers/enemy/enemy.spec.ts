import { TestBed } from '@angular/core/testing';
import { DataItem } from '../../../../app/shared/renderers/data-renderer';
import { KamigakariEnemyRenderer } from './enemy';

/** 完整字段敵怪（對照 gh-pages enemy.json 的一筆形態） */
const fullEnemy: DataItem = {
  name: '岩熔龍',
  type: 'eudemon',
  level: 12,
  info: {
    fame: 3,
    size: '大',
    iq: 'cun',
    sense: 'mgc',
    comm: false,
    react: 'hos',
    movement: ['w', 'f'],
    weakness: ['cld', 'xyz'], // xyz 未見代碼 → 空字串（但［］仍在）
  },
  states: {
    p_hit: 10,
    p_evd: 8,
    m_hit: 12,
    m_evd: 9,
    s_evd: 7,
    speed: 13,
    hp: 45,
    p_armor: 4,
    m_armor: 6,
  },
  actions: [
    { name: '龍息', tags: ['火炎', '範圍'], effect: ['對前方敵造成傷害', '附燃燒狀態'] },
  ],
  treasures: [
    { name: '龍鱗', range: '常' },
    { name: '龍之寶玉', range: ' rare', effect: '素材', value: 3 },
    { name: '結晶', range: '王', effect: '強化', value: 2, cost: '800G' },
  ],
  desc: '棲息於火山深處的幻獸。',
};

/** 缺欄敵怪：所有欄位缺失，驗證不顯示 null／undefined */
const bareEnemy: DataItem = {};

/** 渲染一個敵怪卡：item 為輸入，回傳 DOM 供斷言 */
function render(item: DataItem) {
  const fixture = TestBed.createComponent(KamigakariEnemyRenderer);
  fixture.componentRef.setInput('item', item);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

const $ = (root: Element, selector: string) => root.querySelector(selector);
const $$ = (root: Element, selector: string) => [...root.querySelectorAll(selector)];

/** 點展開按鈕並重新渲染（signal 更新需 detectChanges 才生效） */
function expand(fixture: { detectChanges(): void }, el: HTMLElement) {
  const btn = $(el, '.ToggleBtnWrapper') as HTMLButtonElement;
  btn.click();
  fixture.detectChanges();
  return btn;
}

describe('KamigakariEnemyRenderer', () => {
  it('顯示名稱、等級欄（getLvText：ceil(level/5) 為推薦值）與種類欄', () => {
    const { el } = render(fullEnemy);

    expect($(el, '.TitleCell .title')?.textContent?.trim()).toBe('岩熔龍');
    expect($(el, '.level')?.textContent?.trim()).toBe('Lv.12 (3)');
    expect($(el, '.type')?.classList.contains('eudemon')).toBe(true);
    expect($(el, '.type-text')?.textContent?.trim()).toBe('幻獸');
  });

  it('知名度／體型欄取 info 欄位', () => {
    const { el } = render(fullEnemy);

    const fame = $(el, '.fame')?.parentElement;
    expect(fame?.querySelector('div:not(.fame)')?.textContent?.trim()).toBe('3');
    expect($$(el, '.blockCell').some((cell) => cell.textContent?.includes('大'))).toBe(true);
  });

  it('戰鬥狀態欄五欄，副值＝值+7；行動值副值＝ceil((speed+5)/3)', () => {
    const { el } = render(fullEnemy);

    // 欄名由 CSS :before 生成（不在 textContent），此處斷言內文 div 的數值
    const battleCells = $$(el, '.battle-state').map(
      (cell) => cell.parentElement?.textContent?.trim(),
    );
    expect(battleCells).toHaveLength(5);
    expect(battleCells[0]).toBe('10(17)');
    expect(battleCells[1]).toBe('8(15)');

    const speed = $(el, '.speed')?.parentElement;
    expect(speed?.querySelector('.mainVal')?.textContent?.trim()).toBe('13');
    expect(speed?.querySelector('.subVal')?.textContent?.trim()).toBe('(6)');
  });

  it('生命力／裝甲／結界欄取 states 欄位', () => {
    const { el } = render(fullEnemy);

    expect($(el, '.health')?.parentElement?.textContent?.trim()).toBe('45');
    expect($(el, '.p_armor')?.parentElement?.textContent?.trim()).toBe('4');
    expect($(el, '.m_armor')?.parentElement?.textContent?.trim()).toBe('6');
  });

  it('細節預設收合；點展開後顯示其他情報（代碼轉中文）', () => {
    const { fixture, el } = render(fullEnemy);
    expect($(el, '.ToggleExpandContent')).toBeNull();

    const btn = expand(fixture, el);
    expect(btn.querySelector('.icon-chevron')?.classList.contains('open')).toBe(true);

    const content = $(el, '.ToggleExpandContent')!;
    const labels = $$(content, '.label-title').map((n) => n.textContent?.trim());
    const values = $$(content, '.label-value').map((n) => n.textContent?.trim());
    expect(labels).toEqual(['智能', '感官', '對話', '反應', '移動', '弱點']);
    expect(values).toEqual(['狡猾', '魔力', '不可', '敵對', '步行、飛行', '［寒氣］［］']);
  });

  it('展開後顯示行動列（tags 以「／」相連、effect 逐列）與素材列（無 cost 時 500×value）', () => {
    const { fixture, el } = render(fullEnemy);
    expand(fixture, el);

    const content = $(el, '.ToggleExpandContent')!;
    const action = $(content, '.Talent.SubEntry');
    expect(action?.querySelector('.title')?.textContent?.trim()).toBe('龍息');
    expect(action?.querySelector('.tags')?.textContent?.trim()).toBe('火炎／範圍');
    expect($$(action!, '.effect > div').map((n) => n.textContent?.trim())).toEqual([
      '對前方敵造成傷害',
      '附燃燒狀態',
    ]);

    const contents = $$(content, '.Treasure.SubEntry .content').map((n) => n.textContent?.trim());
    expect(contents).toEqual([
      '龍鱗',
      '龍之寶玉 ／ 素材：1500G（效果值 3）',
      '結晶 ／ 強化：800G（效果值 2）',
    ]);
  });

  it('desc 存在時顯示說明區塊；名稱逾 8 字縮為 0.9em', () => {
    const { fixture, el } = render(fullEnemy);
    expand(fixture, el);
    expect($(el, '.TitleRow')?.textContent?.trim()).toBe('行動');
    expect($$(el, '.TitleRow').map((n) => n.textContent?.trim())).toEqual(['行動', '素材', '說明']);
    expect($(el, '.Description')?.textContent?.trim()).toBe('棲息於火山深處的幻獸。');

    const longName = { ...fullEnemy, name: '一二三四五六七八九' };
    const long = render(longName);
    const titleDiv = $(long.el, '.TitleCell .title > div') as HTMLElement;
    expect(titleDiv.style.fontSize).toBe('0.9em');
  });

  it('弱點空清單顯示「無」；缺欄敵怪不顯示 null／undefined', () => {
    const info = fullEnemy['info'] as Record<string, unknown>;
    const { fixture, el } = render({ ...fullEnemy, info: { ...info, weakness: [] } });
    expand(fixture, el);
    expect($$(el, '.label-value').pop()?.textContent?.trim()).toBe('無');

    const bare = render(bareEnemy);
    expect(bare.el.textContent).not.toMatch(/null|undefined|NaN/);
    expect($(bare.el, '.level')?.textContent?.trim()).toBe('');
    expect($$(bare.el, '.battle-state')).toHaveLength(0);
    expand(bare.fixture, bare.el);
    expect(bare.el.textContent).not.toMatch(/null|undefined|NaN/);
  });
});