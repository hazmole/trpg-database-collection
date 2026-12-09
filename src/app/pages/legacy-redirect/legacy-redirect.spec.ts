import { TestBed } from '@angular/core/testing';
import {
  LegacyRedirect,
  LegacyRedirectRoot,
  detectLegacyPathname,
  resolveJumpTarget,
} from './legacy-redirect';

const PROD_BASE = 'https://hazmole.github.io/trpg-database-collection/';

describe('detectLegacyPathname', () => {
  it('returns null for new hash-routing URLs (pathname equals the base path)', () => {
    expect(detectLegacyPathname(PROD_BASE, '/trpg-database-collection/')).toBeNull();
    expect(detectLegacyPathname(PROD_BASE, '/trpg-database-collection/index.html')).toBeNull();
  });

  it('detects a legacy collection path (with or without trailing slash)', () => {
    expect(detectLegacyPathname(PROD_BASE, '/trpg-database-collection/kamigakari/')).toBe(
      '/kamigakari',
    );
    expect(detectLegacyPathname(PROD_BASE, '/trpg-database-collection/kamigakari')).toBe(
      '/kamigakari',
    );
  });

  it('detects a deeper legacy path', () => {
    expect(
      detectLegacyPathname(PROD_BASE, '/trpg-database-collection/kamigakari/docs/basic'),
    ).toBe('/kamigakari/docs/basic');
  });

  it('works with the dev-server base (pathname "/")', () => {
    expect(detectLegacyPathname('http://localhost:4200/', '/kamigakari/')).toBe('/kamigakari');
    expect(detectLegacyPathname('http://localhost:4200/', '/')).toBeNull();
  });
});

describe('LegacyRedirect', () => {
  async function setup(path = '/kamigakari') {
    TestBed.configureTestingModule({ imports: [LegacyRedirect] });
    const fixture = TestBed.createComponent(LegacyRedirect);
    fixture.componentRef.setInput('path', path);
    fixture.detectChanges();
    return fixture;
  }

  it('shows the legacy path and a link to the new hash URL', async () => {
    const fixture = await setup();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('h1')?.textContent).toContain('新版網址');
    expect(root.querySelector('code')?.textContent).toBe('/kamigakari');
    const link = root.querySelector<HTMLAnchorElement>('.new-url a');
    expect(link?.textContent).toContain('#/kamigakari');
    expect(link?.getAttribute('href')).toContain('#/kamigakari');
  });

  it('shows the countdown before jumping', async () => {
    const fixture = await setup();

    expect((fixture.nativeElement as HTMLElement).querySelector('.state')?.textContent).toContain(
      '3 秒後自動前往',
    );
  });
describe('resolveJumpTarget', () => {
  it('builds the hash URL and reports a full-load jump for a legacy pathname', () => {
    const result = resolveJumpTarget(
      '/kamigakari',
      PROD_BASE,
      'https://hazmole.github.io/trpg-database-collection/kamigakari/',
    );
    expect(result.url).toBe('https://hazmole.github.io/trpg-database-collection/#/kamigakari');
    expect(result.hashOnly).toBe(false);
  });

  it('flags a hash-only navigation (same pathname) so the caller can reload', () => {
    const result = resolveJumpTarget(
      '/kamigakari',
      PROD_BASE,
      'https://hazmole.github.io/trpg-database-collection/',
    );
    expect(result.url).toBe('https://hazmole.github.io/trpg-database-collection/#/kamigakari');
    expect(result.hashOnly).toBe(true);
  });

  it('works with the dev-server base', () => {
    const result = resolveJumpTarget(
      '/kamigakari',
      'http://localhost:4200/',
      'http://localhost:4200/kamigakari/',
    );
    expect(result.url).toBe('http://localhost:4200/#/kamigakari');
    expect(result.hashOnly).toBe(false);
  });
});

describe('LegacyRedirectRoot', () => {
  it('renders the notice page with the detected path', () => {
    TestBed.configureTestingModule({ imports: [LegacyRedirectRoot] });
    const fixture = TestBed.createComponent(LegacyRedirectRoot);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('app-legacy-redirect')).toBeTruthy();
    expect(root.querySelector('code')?.textContent).toBeTruthy();
  });
});
});