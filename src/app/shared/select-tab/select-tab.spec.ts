import { TestBed } from '@angular/core/testing';
import { SelectTab, SelectTabItem } from './select-tab';

const tabs: SelectTabItem[] = [
  { key: 'a', label: '甲' },
  { key: 'b', label: '乙' },
  { key: '', label: '' }, // 空標籤 → 全形空白
];

function render(active: string) {
  TestBed.configureTestingModule({ imports: [SelectTab] });
  const fixture = TestBed.createComponent(SelectTab);
  fixture.componentRef.setInput('tabs', tabs);
  fixture.componentRef.setInput('active', active);
  fixture.componentRef.setInput('ariaLabel', '測試分頁');
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

const buttonsOf = (el: HTMLElement) => [...el.querySelectorAll<HTMLButtonElement>('button')];

describe('SelectTab', () => {
  it('依 tabs 渲染按鈕，active 標記 .active 與 aria-current', () => {
    const { el } = render('b');
    const buttons = buttonsOf(el);

    expect(el.querySelector('nav')?.getAttribute('aria-label')).toBe('測試分頁');
    expect(buttons[0].textContent?.trim()).toBe('甲');
    expect(buttons[1].textContent?.trim()).toBe('乙');
    expect(buttons[2].textContent?.includes('\u3000')).toBe(true); // 空標籤＝全形空白
    expect(buttons[1].classList.contains('active')).toBe(true);
    expect(buttons[1].getAttribute('aria-current')).toBe('page');
    expect(buttons[0].hasAttribute('aria-current')).toBe(false);
  });

  it('點擊分頁 emit activeChange(key)；純呈現，不自動改變選中狀態', () => {
    const { fixture, el } = render('a');
    const emitted: string[] = [];
    fixture.componentInstance.activeChange.subscribe((key) => emitted.push(key));

    buttonsOf(el)[1].click();
    buttonsOf(el)[0].click(); // 點目前分頁也 emit（去重屬呼叫端責任）

    expect(emitted).toEqual(['b', 'a']);
    expect(buttonsOf(el)[0].classList.contains('active')).toBe(true); // active input 未變
  });
});