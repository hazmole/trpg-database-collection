import { TestBed } from '@angular/core/testing';
import { convertToParamMap, provideRouter, Router } from '@angular/router';
import { DataFilesService } from '../../services/data-files.service';
import { DataItem } from '../../shared/renderers/data-renderer';
import { DataPage, DataPageConfig, matchesDataFilter } from './data-page';

describe('matchesDataFilter', () => {
  const sample: DataItem = { type: 'legacy-劍', info: { source: 'basic' } };

  it('supports eq, neq, prefix, notPrefix, suffix, in, and/or', () => {
    expect(matchesDataFilter(sample, { field: 'type', op: 'eq', value: 'legacy-劍' })).toBe(true);
    expect(matchesDataFilter(sample, { field: 'type', op: 'neq', value: 'legacy-槍' })).toBe(true);
    expect(matchesDataFilter(sample, { field: 'type', op: 'prefix', value: 'legacy-' })).toBe(true);
    expect(matchesDataFilter(sample, { field: 'type', op: 'notPrefix', value: 'upgrade-' })).toBe(true);
    expect(matchesDataFilter(sample, { field: 'type', op: 'suffix', value: '-劍' })).toBe(true);
    expect(matchesDataFilter(sample, { field: 'type', op: 'in', value: ['legacy-劍', 'legacy-槍'] })).toBe(true);
    expect(
      matchesDataFilter(sample, {
        and: [
          { field: 'type', op: 'prefix', value: 'legacy-' },
          { field: 'info.source', op: 'eq', value: 'basic' },
        ],
      }),
    ).toBe(true);
    expect(
      matchesDataFilter(sample, {
        or: [
          { field: 'type', op: 'eq', value: 'other' },
          { field: 'info.source', op: 'eq', value: 'basic' },
        ],
      }),
    ).toBe(true);
  });
});

describe('DataPage', () => {
  const mockItems: DataItem[] = [
    { name: '鐵劍', type: 'weapon-劍', equip: 'one-hand', cost: 500, dmg: [4, 6], effect: ['<b>斬擊</b>'] },
    { name: '魔劍', type: 'legacy-劍', equip: 'two-hand', cost: '-', dmg: 8, effect: ['魔力'] },
    { name: '長槍', type: 'weapon-槍', equip: 'two-hand', cost: 800, dmg: 6, effect: ['突刺'] },
    { name: '防具鎧', type: 'legacy-鎧', equip: 'body', cost: 1000, effect: ['防禦'] },
  ];

  const cfg: DataPageConfig = {
    files: ['dat/items.json'],
    baseFilter: {
      or: [
        { field: 'type', op: 'notPrefix', value: 'legacy-' },
        { field: 'type', op: 'in', value: ['legacy-劍', 'legacy-槍'] },
      ],
    },
    tabs: [
      { key: 'sword', label: '劍', title: '武器：劍', filter: { field: 'type', op: 'suffix', value: '-劍' } },
      { key: 'spear', label: '槍', title: '武器：槍', filter: { field: 'type', op: 'suffix', value: '-槍' } },
    ],
    subTabs: [
      { key: 'normal', label: '人造', filter: { field: 'type', op: 'notPrefix', value: 'legacy-' } },
      { key: 'legacy', label: '神成', filter: { field: 'type', op: 'prefix', value: 'legacy-' } },
    ],
    search: {
      placeholder: '搜尋…',
      fields: [
        { key: 'name', label: '名稱' },
        { key: 'equip', label: '持握', valueMap: { 'one-hand': '單手', 'two-hand': '雙手' } },
        { key: 'effect', label: '效果', stripHtml: true, join: ' ' },
      ],
    },
    sort: {
      fields: [
        { key: 'cost', label: '價格', sortType: 'price' },
        { key: 'dmg', label: '傷害', sortType: 'firstNumber' },
      ],
      default: { key: 'cost', order: 'asc' },
    },
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: DataFilesService,
          useValue: { loadAll: () => Promise.resolve(mockItems) },
        },
      ],
    });
  });

  it('filters by baseFilter, tabs, and subTabs and supports valueMap/stripHtml search', async () => {
    const fixture = TestBed.createComponent(DataPage);
    fixture.componentRef.setInput('name', 'kamigakari');
    fixture.componentRef.setInput('config', cfg);
    fixture.componentRef.setInput('queryMap', convertToParamMap({}));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent).toContain('武器：劍');
    expect([...el.querySelectorAll('.item-title')].map((n) => n.textContent?.trim())).toEqual(['鐵劍']);

    // Search via mapped value ('單手')
    const input = el.querySelector('input.search') as HTMLInputElement;
    input.value = '單手';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect([...el.querySelectorAll('.item-title')].map((n) => n.textContent?.trim())).toEqual(['鐵劍']);

    // Search via stripped HTML ('斬擊')
    input.value = '斬擊';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect([...el.querySelectorAll('.item-title')].map((n) => n.textContent?.trim())).toEqual(['鐵劍']);

    // Switch subTab to legacy
    input.value = '';
    input.dispatchEvent(new Event('input'));
    fixture.componentRef.setInput('queryMap', convertToParamMap({ st: 'legacy' }));
    fixture.detectChanges();
    expect([...el.querySelectorAll('.item-title')].map((n) => n.textContent?.trim())).toEqual(['魔劍']);

    // Clicking tab navigates with merged query params
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const buttons = el.querySelectorAll<HTMLButtonElement>('app-select-tab nav.select-tab button');
    buttons[1].click();
    expect(navSpy).toHaveBeenCalledWith([], {
      queryParams: { t: 'spear' },
      queryParamsHandling: 'merge',
    });
  });
});
