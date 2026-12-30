import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { CollectionNavItem } from '../../services/collections.service';
import { NavItem } from './nav-item';

describe('NavItem', () => {
  const group: CollectionNavItem = {
    title: '規則書',
    url: 'docs',
    members: [
      { title: '攻擊判定', url: 'docs/combat-attack' },
      { title: '進階', members: [{ title: '深層', url: 'docs/advanced/deep' }] },
    ],
  };

  function render(currentUrl: string) {
    TestBed.configureTestingModule({ imports: [NavItem], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(NavItem);
    fixture.componentRef.setInput('item', group);
    fixture.componentRef.setInput('base', 'amadeus');
    fixture.componentRef.setInput('currentUrl', currentUrl);
    fixture.detectChanges();
    return fixture;
  }

  it('auto-expands ancestor groups of the current page', () => {
    const fixture = render('/amadeus/docs/combat-attack');

    const toggle = fixture.nativeElement.querySelector('button.group-toggle');
    expect(toggle.getAttribute('aria-expanded')).toBe('true'); // 載入即展開對應位置
    expect(fixture.nativeElement.textContent).toContain('攻擊判定');
  });

  it('auto-expands for deeper nested descendants', () => {
    const fixture = render('/amadeus/docs/advanced/deep');

    expect(fixture.nativeElement.querySelector('button.group-toggle').getAttribute('aria-expanded')).toBe(
      'true',
    );
    expect(fixture.nativeElement.textContent).toContain('深層'); // 下層群組也逐級展開
  });

  it('網址附帶 query／fragment（如分頁參數 ?t=xxx）時仍正確自動展開', () => {
    const fixture = render('/amadeus/docs/combat-attack?t=common-advanced5#top');

    expect(fixture.nativeElement.querySelector('button.group-toggle').getAttribute('aria-expanded')).toBe(
      'true',
    );
    expect(fixture.nativeElement.textContent).toContain('攻擊判定');
  });

  it('僅 query 變化（如切換分頁 ?t=）不重置手動收合狀態', () => {
    const fixture = render('/amadeus/docs/combat-attack');
    const toggle = fixture.nativeElement.querySelector('button.group-toggle');
    expect(toggle.getAttribute('aria-expanded')).toBe('true'); // 自動展開

    toggle.click(); // 手動收合
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');

    fixture.componentRef.setInput('currentUrl', '/amadeus/docs/combat-attack?t=common-advanced5');
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('false'); // 仍在同頁，維持手動收合
  });

  it('stays collapsed for unrelated urls; manual toggle still works', () => {
    const fixture = render('/amadeus/items');

    const toggle = fixture.nativeElement.querySelector('button.group-toggle');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(fixture.nativeElement.textContent).not.toContain('攻擊判定');

    toggle.click();
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(fixture.nativeElement.textContent).toContain('攻擊判定');
  });

  it('renders external url as a new-tab anchor with safe rel attributes', () => {
    TestBed.configureTestingModule({ imports: [NavItem], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(NavItem);
    fixture.componentRef.setInput('item', {
      title: '官方網站',
      url: 'https://example.com/path?a=1',
    });
    fixture.componentRef.setInput('base', 'amadeus');
    fixture.componentRef.setInput('currentUrl', '/amadeus/docs/combat-attack');
    fixture.detectChanges();

    const anchor: HTMLAnchorElement | null = fixture.nativeElement.querySelector('a.link.external');
    expect(anchor).not.toBeNull();
    expect(anchor?.getAttribute('href')).toBe('https://example.com/path?a=1');
    expect(anchor?.getAttribute('target')).toBe('_blank');
    expect(anchor?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(anchor?.textContent?.trim()).toBe('官方網站');
  });
});
