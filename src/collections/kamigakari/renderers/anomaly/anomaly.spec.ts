import { TestBed } from '@angular/core/testing';
import { DataItem } from '../../../../app/shared/renderers/data-renderer';
import { KamigakariAnomalyRenderer } from './anomaly';

/** 完整欄位法則障礙（對照 dat/anomalies.json 的一筆形態） */
const fullAnomaly: DataItem = {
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
};

/** 缺欄法則障礙：所有欄位缺失，驗證不顯示 null／undefined */
const bareAnomaly: DataItem = {};

/** 渲染一個法則障礙卡：item 為輸入，回傳 DOM 供斷言 */
function render(item: DataItem) {
  const fixture = TestBed.createComponent(KamigakariAnomalyRenderer);
  fixture.componentRef.setInput('item', item);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

const $ = (root: Element, selector: string) => root.querySelector(selector);
const $$ = (root: Element, selector: string) => [...root.querySelectorAll(selector)];

describe('KamigakariAnomalyRenderer', () => {
  it('顯示名稱、五個欄位卡（感官 0→不需要以／相連、評級、限制、解除、對象）', () => {
    const { el } = render(fullAnomaly);

    expect($(el, '.TitleCell .title')?.textContent?.trim()).toBe('《靈異作祟》');
    expect($$(el, '.blockCell')).toHaveLength(5);

    // 欄名由 CSS :before 生成（不在 textContent），此處斷言內文 div 的值
    expect($(el, '.sense')?.parentElement?.textContent?.trim()).toBe('12／14');
    expect($(el, '.rating')?.parentElement?.textContent?.trim()).toBe('3');
    expect($(el, '.require')?.parentElement?.textContent?.trim()).toBe('全體');
    expect($(el, '.dispel')?.parentElement?.textContent?.trim()).toBe('【體力】13');
    expect($(el, '.target')?.parentElement?.textContent?.trim()).toBe('地區');

    // sense 含 0 → 不需要（sample getSenseText）
    const withZero = render({ ...fullAnomaly, sense: [0, 11] });
    expect($(withZero.el, '.sense')?.parentElement?.textContent?.trim()).toBe('不需要／11');
  });

  it('效果欄恆顯示四列：特殊傷害／懲罰／其他影響Ａ／其他影響Ｂ（fallout.A／B）', () => {
    const { el } = render(fullAnomaly);

    const lines = $$(el, '.field > div').map((n) => n.textContent?.trim());
    expect(lines).toEqual([
      '特殊傷害：4d',
      '懲罰：無',
      '其他影響Ａ：【靈紋】［回復］等同［強度］的數值。',
      '其他影響Ｂ：【生命力】最大值+10。（累積）',
    ]);
    expect($$(el, '.field b').map((n) => n.textContent?.trim())).toEqual([
      '特殊傷害',
      '懲罰',
      '其他影響Ａ',
      '其他影響Ｂ',
    ]);
  });

  it('desc 存在時點擊右上角圖示開啟白底黑字說明視窗；名稱逾 8 字縮為 0.9em', () => {
    const { fixture, el } = render(fullAnomaly);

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
    expect($(el, '.desc-title')?.textContent?.trim()).toBe('《靈異作祟》');
    expect($(el, '.desc-body')?.textContent).toBe(
      '讓特定建築物或地區得到邪惡意志與力量的［法則障礙］。',
    );

    // 無名稱時標題回退為「說明」
    const unnamed = render({ ...fullAnomaly, name: '' });
    (unnamed.el.querySelector('button.info-box') as HTMLButtonElement).click();
    unnamed.fixture.detectChanges();
    expect($(unnamed.el, '.desc-title')?.textContent?.trim()).toBe('說明');

    // 《靈異作祟》6 字不縮字
    const titleDiv = $(el, '.TitleCell .title > div') as HTMLElement;
    expect(titleDiv.style.fontSize).toBe('');

    const long = render({ ...fullAnomaly, name: '一二三四五六七八九' });
    const longTitleDiv = $(long.el, '.TitleCell .title > div') as HTMLElement;
    expect(longTitleDiv.style.fontSize).toBe('0.9em');
  });

  it('desc 說明視窗關閉：✕ 按鈕／Esc／覆蓋層空白處皆關閉，面板內點擊不關閉，切換 item 自動關閉', () => {
    const { fixture, el } = render(fullAnomaly);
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
    fixture.componentRef.setInput('item', { ...fullAnomaly, name: '《另一項法則障礙》' });
    fixture.detectChanges();
    expect($(el, '.desc-overlay')).toBeNull();
  });

  it('缺欄法則障礙：效果欄值為空、無 info-box，不顯示 null／undefined', () => {
    const { el } = render(bareAnomaly);

    expect($(el, '.info-box')).toBeNull();
    expect($(el, '.sense')?.parentElement?.textContent?.trim()).toBe('');
    expect($$(el, '.field > div').map((n) => n.textContent?.trim())).toEqual([
      '特殊傷害：',
      '懲罰：',
      '其他影響Ａ：',
      '其他影響Ｂ：',
    ]);
    expect(el.textContent).not.toMatch(/null|undefined|NaN/);
  });
});