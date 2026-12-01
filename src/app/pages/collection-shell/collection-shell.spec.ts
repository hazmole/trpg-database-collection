import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { CollectionShell } from './collection-shell';
import { CollectionsService } from '../../services/collections.service';

const config = [
  { title: '世界觀', url: 'docs/about' },
  { title: '戰鬥', members: [{ title: '攻擊', url: 'docs/attack' }] },
];

describe('CollectionShell', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        String(url).endsWith('config.json')
          ? { ok: true, json: async () => config, text: async () => '[]' }
          : { ok: true, json: async () => [], text: async () => '' },
      ),
    );
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    document.head
      .querySelectorAll('link[data-collection-theme], style[data-collection-theme]')
      .forEach((node) => node.remove());
  });

  it('builds the left navbar from config.json', async () => {
    await TestBed.inject(CollectionsService).loadConfig('amadeus');

    const fixture = TestBed.createComponent(CollectionShell);
    fixture.componentRef.setInput('name', 'amadeus');
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.coll-title')?.textContent).toContain('amadeus');
    const link = el.querySelector('.nav a.link');
    expect(link?.textContent).toContain('世界觀');
    expect(link?.getAttribute('href')).toBe('/amadeus/docs/about');
  });

  it('expands and collapses member groups', async () => {
    await TestBed.inject(CollectionsService).loadConfig('amadeus');

    const fixture = TestBed.createComponent(CollectionShell);
    fixture.componentRef.setInput('name', 'amadeus');
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    const toggle = el.querySelector('button.group-toggle');
    expect(toggle?.textContent).toContain('戰鬥');
    expect(el.querySelectorAll('.nav a.link').length).toBe(1); // 群組預設收合

    toggle!.dispatchEvent(new MouseEvent('click'));
    fixture.detectChanges();
    const links = el.querySelectorAll('.nav a.link');
    expect(links.length).toBe(2);
    expect(links[1].getAttribute('href')).toBe('/amadeus/docs/attack'); // 多段 url

    toggle!.dispatchEvent(new MouseEvent('click'));
    fixture.detectChanges();
    expect(el.querySelectorAll('.nav a.link').length).toBe(1); // 再次收合
  });

  it('collapses the sidebar into a toggle button that opens a drawer', async () => {
    await TestBed.inject(CollectionsService).loadConfig('amadeus');

    const fixture = TestBed.createComponent(CollectionShell);
    fixture.componentRef.setInput('name', 'amadeus');
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    const btn = el.querySelector('button.nav-toggle');
    expect(btn).toBeTruthy();
    expect(btn!.getAttribute('aria-expanded')).toBe('false');
    expect(el.querySelector('.backdrop')).toBeNull(); // 預設收合：無遮罩

    btn!.dispatchEvent(new MouseEvent('click'));
    fixture.detectChanges();
    expect(el.querySelector('.sidebar')?.classList.contains('open')).toBe(true);
    expect(el.querySelector('.backdrop')).toBeTruthy(); // 展開：出現遮罩
    expect(btn!.getAttribute('aria-expanded')).toBe('true');

    el.querySelector<HTMLElement>('.backdrop')!.click(); // 點遮罩收合
    fixture.detectChanges();
    expect(el.querySelector('.sidebar')?.classList.contains('open')).toBe(false);
    expect(el.querySelector('.backdrop')).toBeNull();
  });

  it('loads the collection stylesheet with boosted priority and removes it on destroy', async () => {
    // 先快取 config，讓接下來的 fetch 只剩主題檔
    await TestBed.inject(CollectionsService).loadConfig('amadeus');
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => ({
        ok: true,
        text: async () =>
          String(url).includes('style.css')
            ? 'app-collection-shell .sidebar { background: #fffdf5; }'
            : '',
      })),
    );

    const fixture = TestBed.createComponent(CollectionShell);
    fixture.componentRef.setInput('name', 'amadeus');
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve)); // 等主題 fetch 完成

    const style = document.head.querySelector('style[data-collection-theme="amadeus"]');
    expect(style?.textContent).toContain('background: #fffdf5 !important;');

    fixture.destroy(); // 離開資料站 → 自訂樣式應自動移除
    expect(document.head.querySelector('style[data-collection-theme="amadeus"]')).toBeNull();
  });
});
