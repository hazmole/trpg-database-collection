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

  it('desc 存在時顯示 info-box tooltip；名稱逾 8 字縮為 0.9em', () => {
    const { el } = render(fullAnomaly);
    expect($(el, '.info-box')?.getAttribute('data-tooltip')).toBe(
      '讓特定建築物或地區得到邪惡意志與力量的［法則障礙］。',
    );

    // 《靈異作祟》6 字不縮字
    const titleDiv = $(el, '.TitleCell .title > div') as HTMLElement;
    expect(titleDiv.style.fontSize).toBe('');

    const long = render({ ...fullAnomaly, name: '一二三四五六七八九' });
    const longTitleDiv = $(long.el, '.TitleCell .title > div') as HTMLElement;
    expect(longTitleDiv.style.fontSize).toBe('0.9em');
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