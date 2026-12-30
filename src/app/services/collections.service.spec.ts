import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { CollectionsService, isExternalUrl } from './collections.service';

describe('CollectionsService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('loads collection index once and exposes metadata', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => [
        {
          name: 'amadeus',
          title: '阿瑪迪烏斯',
          originalTitle: 'アマーデウス',
          tagline: 't',
          description: 'd',
          accent: '#b45309',
        },
      ],
    }));
    vi.stubGlobal('fetch', fetchMock);

    const svc = TestBed.inject(CollectionsService);
    await svc.load();
    await svc.load(); // 冪等，不應重複請求

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('collections/index.json');
    expect(svc.collections()).toHaveLength(1);
    expect(svc.loading()).toBe(false);
    expect(svc.error()).toBeNull();
    expect(svc.findBySlug('amadeus')?.title).toBe('阿瑪迪烏斯');
    expect(svc.findBySlug('nope')).toBeUndefined();
  });

  it('records error when request fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 404 })));

    const svc = TestBed.inject(CollectionsService);
    await svc.load();

    expect(svc.collections()).toEqual([]);
    expect(svc.error()).toContain('404');
    expect(svc.loading()).toBe(false);
  });

  it('loads and caches a collection config once', async () => {
    const fetchMock = vi.fn(async (url: string) =>
      String(url).endsWith('config.json')
        ? {
            ok: true,
            json: async () => [
              { title: '物品', url: 'items' },
              { title: '規則', member: [{ title: '攻擊', url: 'doc/attack' }] },
            ],
          }
        : { ok: true, json: async () => [] },
    );
    vi.stubGlobal('fetch', fetchMock);

    const svc = TestBed.inject(CollectionsService);
    const items = await svc.loadConfig('amadeus');
    await svc.loadConfig('amadeus'); // 冪等，不應重複請求

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('collections/amadeus/config.json');
    expect(items[0]).toEqual({ title: '物品', url: 'items' });
    expect(items[1]?.members).toEqual([{ title: '攻擊', url: 'doc/attack' }]); // member 別名正規化為 members
    expect(svc.configItems('amadeus')).toEqual(items);
    expect(svc.configError('amadeus')).toBeNull();
  });

  it('records config error on failed request', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 404 })));

    const svc = TestBed.inject(CollectionsService);
    await svc.loadConfig('nope');

    expect(svc.configItems('nope')).toEqual([]);
    expect(svc.configError('nope')).toContain('404');
  });
});

describe('isExternalUrl', () => {
  it('recognizes http and https urls case-insensitively', () => {
    expect(isExternalUrl('https://example.com')).toBe(true);
    expect(isExternalUrl('http://example.com/a?b=1')).toBe(true);
    expect(isExternalUrl('HTTPS://EXAMPLE.COM')).toBe(true);
  });

  it('rejects internal relative paths', () => {
    expect(isExternalUrl('doc/about-world')).toBe(false);
    expect(isExternalUrl('dat/items')).toBe(false);
    expect(isExternalUrl('/amadeus/doc/a')).toBe(false);
    expect(isExternalUrl('')).toBe(false);
  });
});
