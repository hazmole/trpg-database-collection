import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SiteHome } from './site-home';
import { CollectionsService, type CollectionMeta } from '../../services/collections.service';

const INDEX: CollectionMeta[] = [
  {
    name: 'kamigakari',
    title: '秘匿書庫／神我狩',
    originalTitle: 'カミガカリ',
    accent: '#4a593d',
    cover: 'kamigakari/cover.jpg',
  },
  {
    name: 'shinobigami',
    title: '秘匿書庫／忍神',
    originalTitle: 'シノビガミ',
    accent: '#0f766e',
    nopass: true,
  },
];

describe('SiteHome', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, json: async (): Promise<unknown> => INDEX })),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('strips prefix, hides enter text, shows cover fallback, and renders lock icon only when password-protected', async () => {
    TestBed.configureTestingModule({
      imports: [SiteHome],
      providers: [provideRouter([])],
    });

    const fixture = TestBed.createComponent(SiteHome);
    await TestBed.inject(CollectionsService).load();
    fixture.detectChanges();

    const cards = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLAnchorElement>('.card'),
    );
    expect(cards.length).toBe(2);

    // 1. 移除「秘匿書庫／」前綴
    expect(cards[0].querySelector('h2')?.textContent?.trim()).toBe('神我狩');
    expect(cards[1].querySelector('h2')?.textContent?.trim()).toBe('忍神');

    // 2. 移除「進入資料庫→」文字
    expect(cards[0].textContent).not.toContain('進入資料庫');
    expect(cards[1].textContent).not.toContain('進入資料庫');

    // 3. 封面圖與 no-image.jpg 預設
    expect(cards[0].querySelector<HTMLImageElement>('img.cover')?.getAttribute('src')).toBe(
      'kamigakari/cover.jpg',
    );
    expect(cards[1].querySelector<HTMLImageElement>('img.cover')?.getAttribute('src')).toBe(
      'no-image.jpg',
    );

    // 4. 密碼保護鎖圖示（nopass 未設為 true 時顯示）
    expect(cards[0].querySelector('img.lock-icon')?.getAttribute('src')).toBe('lock-icon.svg');
    expect(cards[1].querySelector('img.lock-icon')).toBeNull();
  });
});
