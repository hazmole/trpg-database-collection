import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { SiteHome } from './site-home';
import { CollectionsService } from '../../services/collections.service';

const sample = [
  { name: 'kamigakari', title: '神々喚臨', originalTitle: 'カミガカリ', tagline: 't1', description: 'd1', accent: '#7c3aed' },
  { name: 'shinobigami', title: '忍神', originalTitle: '忍', tagline: 't2', description: 'd2', accent: '#0f766e' },
  { name: 'amadeus', title: '阿瑪迪烏斯', originalTitle: 'アマーデウス', tagline: 't3', description: 'd3', accent: '#b45309' },
];

describe('SiteHome', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => sample })));
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders entry cards for every collection in the static index', async () => {
    await TestBed.inject(CollectionsService).load();

    const fixture = TestBed.createComponent(SiteHome);
    fixture.detectChanges();
    await fixture.whenStable();

    const cards = (fixture.nativeElement as HTMLElement).querySelectorAll('a.card');
    expect(cards.length).toBe(sample.length);
    const hrefs = [...cards].map((c) => c.getAttribute('href'));
    expect(hrefs).toEqual(['/', '/', '/'].map((_, i) => `/${sample[i].name}`));
    expect(cards[2].textContent).toContain('阿瑪迪烏斯');
  });

  it('分頁標題為站內預設標題', async () => {
    await TestBed.inject(CollectionsService).load();

    const fixture = TestBed.createComponent(SiteHome);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(document.title).toBe('TRPG 資料庫合集');
  });
});
