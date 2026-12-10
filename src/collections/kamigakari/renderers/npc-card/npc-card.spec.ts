import { TestBed } from '@angular/core/testing';
import { DataItem } from '../../../../app/shared/renderers/data-renderer';
import { KamigakariNpcCardRenderer } from './npc-card';

/** 完整欄位 NPC（對照 dat/npc-cards.json 的一筆形態） */
const fullNpc: DataItem = {
  name: '「總代代行」御劍彩音',
  quote: '「……感謝您百忙之中撥冗見面。」',
  image: 'imgs/npc-01.jpg',
  occupation: '優等生',
  ancestry: '封神',
  ages: '16',
  gender: '女性',
  desc: ['第一段說明。', '第二段說明。'],
};

/** 缺欄 NPC：所有欄位缺失，驗證不顯示 null／undefined */
const bareNpc: DataItem = {};

/** 渲染一張 NPC 卡：item 為輸入，回傳 DOM 供斷言 */
function render(item: DataItem) {
  const fixture = TestBed.createComponent(KamigakariNpcCardRenderer);
  fixture.componentRef.setInput('item', item);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

const $ = (root: Element, selector: string) => root.querySelector(selector);
const $$ = (root: Element, selector: string) => [...root.querySelectorAll(selector)];

describe('KamigakariNpcCardRenderer', () => {
  it('TitleCell 顯示名稱，InfoCell 四 entry（職業／種族／年齡／性別）', () => {
    const { el } = render(fullNpc);

    expect($(el, '.TitleCell .title')?.textContent?.trim()).toBe('「總代代行」御劍彩音');

    const entries = $$(el, '.InfoCell .entry').map((n) => n.textContent?.trim());
    expect(entries).toEqual([
      '職業：優等生',
      '種族：封神',
      '年齡：16',
      '性別：女性',
    ]);
  });

  it('BodyCell：立繪 src＝kamigakari/ 前綴＋image 值、語錄與說明逐項成段', () => {
    const { el } = render(fullNpc);

    const img = $(el, 'img.portrait') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe('kamigakari/imgs/npc-01.jpg');
    expect($(el, '.quote')?.textContent?.trim()).toBe('「……感謝您百忙之中撥冗見面。」');
    expect($$(el, '.description p').map((n) => n.textContent?.trim())).toEqual([
      '第一段說明。',
      '第二段說明。',
    ]);
  });

  it('desc 為單一字串時成一段；缺 quote／image 時不顯示對應區塊', () => {
    const { el } = render({ ...fullNpc, desc: '單段說明。', quote: '', image: '' });

    expect($$(el, '.description p').map((n) => n.textContent?.trim())).toEqual(['單段說明。']);
    expect($(el, '.quote')).toBeNull();
    expect($(el, 'img.portrait')).toBeNull();
  });

  it('缺欄 NPC 不顯示 null／undefined', () => {
    const { el } = render(bareNpc);

    expect(el.textContent).not.toMatch(/null|undefined/);
    expect($(el, '.TitleCell .title')?.textContent?.trim()).toBe('');
    expect($$(el, '.InfoCell .entry')).toHaveLength(4); // 四 entry 恆在，值為空
    expect($$(el, '.description p')).toHaveLength(0);
  });
});