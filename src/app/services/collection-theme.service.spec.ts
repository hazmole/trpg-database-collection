import { TestBed } from '@angular/core/testing';
import { CollectionThemeService } from './collection-theme.service';

function themeStyles(): NodeListOf<HTMLStyleElement> {
  return document.head.querySelectorAll<HTMLStyleElement>('style[data-collection-theme]');
}

const response = (body: string, ok = true) =>
  ({ ok, text: async () => body }) as unknown as Response;

describe('CollectionThemeService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    themeStyles().forEach((style) => style.remove());
  });

  it('injects boosted styles and dispose removes them', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        response('app-collection-shell .sidebar { background: #fffdf5; /* 註解 */ border: 1px solid #ccc; }'),
      ),
    );
    const svc = TestBed.inject(CollectionThemeService);

    const dispose = svc.apply('amadeus');
    await new Promise((resolve) => setTimeout(resolve));

    const style = document.head.querySelector('style[data-collection-theme="amadeus"]');
    expect(style?.textContent).toContain('background: #fffdf5 !important;');
    expect(style?.textContent).toContain('border: 1px solid #ccc !important;');
    expect(style?.textContent).not.toContain('/*'); // 註解已剔除，不會干擾 !important 比對

    dispose();
    expect(document.head.querySelector('style[data-collection-theme="amadeus"]')).toBeNull();
  });

  it('rewrites relative urls against the collection folder only', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        response(
          '.bg { background: url(imgs/bg.png); }\n' +
            '.abs { background: url(/site.png); }\n' +
            '.ext { background: url(https://cdn/x.png); }',
        ),
      ),
    );
    const svc = TestBed.inject(CollectionThemeService);

    const dispose = svc.apply('amadeus');
    await new Promise((resolve) => setTimeout(resolve));

    const css = document.head.querySelector('style[data-collection-theme="amadeus"]')!.textContent!;
    expect(css).toContain('url(collections/amadeus/imgs/bg.png)');
    expect(css).toContain('url(/site.png)');
    expect(css).toContain('url(https://cdn/x.png)');

    dispose();
  });

  it('skips silently when the stylesheet is missing', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => response('', false)));
    const svc = TestBed.inject(CollectionThemeService);

    const dispose = svc.apply('amadeus');
    await new Promise((resolve) => setTimeout(resolve));

    expect(themeStyles().length).toBe(0);
    dispose();
  });

  it('discards the stylesheet if disposed before the fetch resolves', async () => {
    let resolveFetch!: (value: Response) => void;
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>((resolve) => (resolveFetch = resolve))));
    const svc = TestBed.inject(CollectionThemeService);

    const dispose = svc.apply('amadeus');
    dispose(); // 載入完成前就離開
    resolveFetch(response('.sidebar { background: #123456; }'));
    await new Promise((resolve) => setTimeout(resolve));

    expect(themeStyles().length).toBe(0);
  });
});
