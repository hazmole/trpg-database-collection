import { TestBed } from '@angular/core/testing';
import { DataItem } from '../../../../app/shared/renderers/data-renderer';
import {
  KamigakariTalentRenderer,
  kamigakariTalentCategoryLabel,
  kamigakariTalentEffectText,
} from './talent';

/** 完整欄位天賦（對照 dat/talents-boss.json 的一筆形態；effect 內嵌 <b> 粗體標籤） */
const fullTalent: DataItem = {
  type: 'boss',
  name: '《極大靈力放出》',
  phase: ['開始', '攻擊'],
  range: '使用者',
  target: '使用者（敵對）',
  cost: ['無'],
  effect: '<b>特殊效果</b>。對象［主動判定］的達成值 +1。\n第二行效果。',
  desc: ['<b>纏繞</b>強大的靈力。', { text: '規則書註記。', page: 12 }],
  isLimit: 1,
};

/** 渲染一張天賦卡：item 為輸入，回傳 DOM 供斷言 */
function render(item: DataItem) {
  const fixture = TestBed.createComponent(KamigakariTalentRenderer);
  fixture.componentRef.setInput('item', item);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

const $ = (root: Element, selector: string) => root.querySelector(selector);
const $$ = (root: Element, selector: string) => [...root.querySelectorAll(selector)];
/** textContent 壓縮全部空白（模板換行／縮排不影響斷言） */
const flat = (node: Element | null) => node?.textContent?.replace(/\s+/g, '') ?? '';

describe('KamigakariTalentRenderer 天賦卡', () => {
  it('TitleCell：tag＝類別標籤（type 代碼轉中文）、書籤圖示＝●（isLimit=1）、天賦名原樣', () => {
    const { el } = render(fullTalent);

    expect($(el, '.TitleCell .tag')?.textContent?.trim()).toBe('BOSS');
    expect($(el, '.PrefixIcon')?.textContent).toBe('●');
    expect(flat($(el, '.TitleCell .title'))).toBe('●《極大靈力放出》');
  });

  it('名稱逾 8 字 → font-size 0.9em，否則正常；書籤圖示 isLimit=2 → ◎、isDefault → ※', () => {
    // 《極大靈力放出》＝8 字，未逾 → 正常字級（無 inline font-size）
    expect(($(render(fullTalent).el, '.TitleCell .title > div') as HTMLElement).style.fontSize).toBe('');
    expect(
      (
        $(render({ ...fullTalent, name: '《這是一道很長的天賦名稱》' }).el, '.TitleCell .title > div') as HTMLElement
      ).style.fontSize,
    ).toBe('0.9em');

    expect(flat($(render({ ...fullTalent, isLimit: 2 }).el, '.PrefixIcon'))).toBe('◎');
    expect(flat($(render({ ...fullTalent, isLimit: 0, isDefault: true }).el, '.PrefixIcon'))).toBe('※');
  });

  it('四個 BlockCell：時機以 / 相隔、距離原樣、對象全形括號拆行、代價以、相隔', () => {
    const { el } = render({ ...fullTalent, cost: ['奇', '偶'] });

    expect($$(el, '.BlockCell > div:nth-child(2)').map(flat)).toEqual([
      '開始/攻擊',
      '使用者',
      '使用者（敵對）',
      '奇、偶',
    ]);
  });

  it('effect：字串依換行拆列；內嵌 <b> 粗體標籤算繪為真實元素，不顯示字面文字', () => {
    const { el } = render(fullTalent);

    const lines = $$(el, '.Field .effect-line');
    expect(lines).toHaveLength(2);
    expect(lines[0]?.textContent).toBe('特殊效果。對象［主動判定］的達成值 +1。');
    expect(lines[1]?.textContent).toBe('第二行效果。');

    // <b> 由 [innerHTML]＋Angular 預設 sanitization 保留為粗體元素；頁面不出現字面標籤
    expect(lines[0]?.querySelector('b')?.textContent).toBe('特殊效果');
    expect(el.textContent).not.toContain('<b>');
  });

  it('effect：陣列逐項成列；缺 effect 時不渲染任何列與提示圖示', () => {
    const listed = render({
      ...fullTalent,
      effect: ['主動時使用。使用者進行［武器攻擊］。', '［物理攻擊］時：［傷害］+2d'],
    });
    expect($$(listed.el, '.Field .effect-line').map((n) => n.textContent)).toEqual([
      '主動時使用。使用者進行［武器攻擊］。',
      '［物理攻擊］時：［傷害］+2d',
    ]);

    const bare = render({ type: 'boss', name: '《未名天賦》' });
    expect($$(bare.el, '.Field .effect-line')).toHaveLength(0);
    expect(bare.el.querySelector('.info-box')).toBeNull();
  });

  it('effect："" 空字串項保留成列（樣式層 :empty 占一行高，呈現空行效果）', () => {
    const { el } = render({ ...fullTalent, effect: ['第一項效果。', '', '第三項效果。'] });

    const lines = $$(el, '.Field .effect-line');
    expect(lines).toHaveLength(3); // 空項未被過濾，與前后項各占一列
    expect(lines[0]?.textContent).toBe('第一項效果。');
    expect(lines[1]?.innerHTML).toBe(''); // 空列：:empty 命中 → min-height 呈現空行
    expect(lines[2]?.textContent).toBe('第三項效果。');

    // 單一字串內的空行（\n\n）同樣保留空列
    const split = render({ ...fullTalent, effect: '甲行。\n\n乙行。' });
    expect($$(split.el, '.Field .effect-line').map((n) => n.textContent)).toEqual(['甲行。', '', '乙行。']);
  });

  it('desc 說明：點擊右上角圖示開啟白底黑字說明視窗；陣列含頁碼者標【頁碼】前綴、內嵌格式化標籤剔除', () => {
    const { fixture, el } = render(fullTalent);

    const btn = $(el, 'button.info-box') as HTMLButtonElement | null;
    expect(btn).toBeTruthy();
    expect(btn?.getAttribute('aria-expanded')).toBe('false');
    expect($(el, '.desc-overlay')).toBeNull();

    // 點擊圖示開啟說明視窗
    btn!.click();
    fixture.detectChanges();

    const overlay = $(el, '.desc-overlay');
    expect(overlay).toBeTruthy();
    expect(overlay?.getAttribute('role')).toBe('dialog');
    expect(overlay?.getAttribute('aria-modal')).toBe('true');
    expect(btn?.getAttribute('aria-expanded')).toBe('true');
    expect($(el, '.desc-title')?.textContent?.trim()).toBe('《極大靈力放出》');
    // 說明視窗以純文字算繪：<b> 須剔除、不顯示原始標記
    expect($(el, '.desc-body')?.textContent).toBe('纏繞強大的靈力。\n【12】規則書註記。');

    // 單一字串說明
    const plain = render({ ...fullTalent, name: '', desc: '單一字串說明。' });
    (plain.el.querySelector('button.info-box') as HTMLButtonElement).click();
    plain.fixture.detectChanges();
    expect($(plain.el, '.desc-title')?.textContent?.trim()).toBe('說明');
    expect($(plain.el, '.desc-body')?.textContent).toBe('單一字串說明。');
  });

  it('desc 說明視窗關閉：✕ 按鈕／Esc／覆蓋層空白處皆關閉，面板內點擊不關閉，切換 item 自動關閉', () => {
    const { fixture, el } = render(fullTalent);
    const open = () => {
      (el.querySelector('button.info-box') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect($(el, '.desc-overlay')).toBeTruthy();
    };

    // ✕ 關閉
    open();
    (el.querySelector('.desc-close') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect($(el, '.desc-overlay')).toBeNull();

    // Esc 關閉
    open();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect($(el, '.desc-overlay')).toBeNull();

    // 覆蓋層空白處點擊關閉
    open();
    (el.querySelector('.desc-overlay') as HTMLElement).click();
    fixture.detectChanges();
    expect($(el, '.desc-overlay')).toBeNull();

    // 視窗面板內點擊不關閉
    open();
    el.querySelector('.desc-dialog')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
    expect($(el, '.desc-overlay')).toBeTruthy();

    // 切換 item 自動收起
    fixture.componentRef.setInput('item', { ...fullTalent, name: '《另一項天賦》' });
    fixture.detectChanges();
    expect($(el, '.desc-overlay')).toBeNull();
  });

  it('缺欄不顯示 null／undefined', () => {
    const { el } = render({});

    expect(el.textContent).not.toMatch(/null|undefined/);
    expect(flat($(el, '.TitleCell .tag'))).toBe('');
    expect(flat($(el, '.TitleCell .title'))).toBe('');
    expect($$(el, '.BlockCell > div:nth-child(2)').map(flat)).toEqual(['', '', '', '']);
  });
});

describe('kamigakariTalentCategoryLabel 類別標籤對應', () => {
  it('type 代碼轉中文標籤（渲染器 tag 與頁面分頁標籤共用）', () => {
    expect(kamigakariTalentCategoryLabel('boss')).toBe('BOSS');
    expect(kamigakariTalentCategoryLabel('innate')).toBe('潛在特性');
    expect(kamigakariTalentCategoryLabel('ancestry-封神')).toBe('種族-封神');
    expect(kamigakariTalentCategoryLabel('AS-始源滅殺者-A')).toBe('稱號-始源滅殺者-A');
    expect(kamigakariTalentCategoryLabel('common-ancestry')).toBe('共通種族');
    expect(kamigakariTalentCategoryLabel('common-normal')).toBe('共通');
    expect(kamigakariTalentCategoryLabel('common-advanced5')).toBe('高等-5等');
    expect(kamigakariTalentCategoryLabel('common-advanced10')).toBe('高等-10等');
    expect(kamigakariTalentCategoryLabel('common-advanced15')).toBe('高等-15等');
    expect(kamigakariTalentCategoryLabel('common-advanced20')).toBe('高等-20等');
  });
});

describe('kamigakariTalentEffectText 效果搜尋文字', () => {
  it('陣列以空白拼接、字串原樣；內嵌格式化標籤剔除（搜尋以可見文字比對）', () => {
    expect(kamigakariTalentEffectText(['第一行', '第二行'])).toBe('第一行 第二行');
    expect(kamigakariTalentEffectText('特殊效果。對象［主動判定］')).toBe('特殊效果。對象［主動判定］');
    expect(
      kamigakariTalentEffectText('<b>粗體</b>與<strong>強標</strong>、<i>斜體</i><em>強調</em><u>底線</u><br>換行'),
    ).toBe('粗體與強標、斜體強調底線換行');
  });

  it('缺漏／空值 → 空字串；空字串項略過', () => {
    expect(kamigakariTalentEffectText(undefined)).toBe('');
    expect(kamigakariTalentEffectText(null)).toBe('');
    expect(kamigakariTalentEffectText('')).toBe('');
    expect(kamigakariTalentEffectText([])).toBe('');
    expect(kamigakariTalentEffectText(['', '有效項'])).toBe('有效項');
  });
});