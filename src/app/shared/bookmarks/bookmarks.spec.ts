import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { BookmarkService } from '../../services/bookmark.service';
import { DataFilesService } from '../../services/data-files.service';
import { DataViewer } from '../data-viewer/data-viewer';
import { BookmarkFab } from './bookmark-fab/bookmark-fab';
import { BookmarkModal } from './bookmark-modal/bookmark-modal';

describe('BookmarkService', () => {
  let service: BookmarkService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(BookmarkService);
  });

  it('enables bookmarks for configured collections and disables unconfigured ones', () => {
    expect(service.isEnabled('kamigakari')).toBe(true);
    expect(service.isEnabled('shinobigami')).toBe(false);
    expect(service.isEnabled('amadeus')).toBe(false);
  });

  it('resolves category, toggles bookmarks, and persists per collection in localStorage', () => {
    const talent = { type: 'ancestry-封神', name: '《銳之一擊》' };
    const cat = service.resolveCategory('kamigakari', 'kamigakari_talent', talent)!;
    expect(cat?.key).toBe('talent_ancestry');
    expect(
      service.resolveCategory('kamigakari', 'kamigakari_talent', {
        type: 'AS-劍士-A',
        name: '《破神秘奧》',
      })?.key,
    ).toBe('talent_facet');
    expect(
      service.resolveCategory('kamigakari', 'kamigakari_talent', {
        type: 'common-normal',
        name: '《靈威加速》',
      })?.key,
    ).toBe('talent_other');

    service.toggle('kamigakari', cat, talent);
    expect(service.count('kamigakari')).toBe(1);
    expect(service.isBookmarked('kamigakari', 'talent_ancestry', 'ancestry-封神::《銳之一擊》')).toBe(true);
    expect(localStorage.getItem('trpg-db-bookmarks:kamigakari')).toContain('《銳之一擊》');

    service.toggle('kamigakari', cat, talent);
    expect(service.count('kamigakari')).toBe(0);
  });

  it('reorders items within the same category', () => {
    service.add('kamigakari', 'enemy', 'A');
    service.add('kamigakari', 'talent_other', 'X');
    service.add('kamigakari', 'enemy', 'B');
    service.add('kamigakari', 'enemy', 'C');

    service.reorderCategory('kamigakari', 'enemy', 'C', 'A');
    expect(service.entries('kamigakari')).toEqual([
      { categoryKey: 'enemy', id: 'C' },
      { categoryKey: 'talent_other', id: 'X' },
      { categoryKey: 'enemy', id: 'A' },
      { categoryKey: 'enemy', id: 'B' },
    ]);
  });
});

describe('BookmarkFab', () => {
  beforeEach(() => localStorage.clear());

  it('emits open on click without drag, and drags without emitting open or persisting position', () => {
    const fixture = TestBed.createComponent(BookmarkFab);
    fixture.componentRef.setInput('collection', 'kamigakari');
    fixture.detectChanges();

    let opened = 0;
    fixture.componentInstance.open.subscribe(() => opened++);

    const btn = (fixture.nativeElement as HTMLElement).querySelector('button.fab') as HTMLButtonElement;
    btn.dispatchEvent(new PointerEvent('pointerdown', { button: 0, pointerId: 1, clientX: 100, clientY: 100 }));
    btn.dispatchEvent(new PointerEvent('pointerup', { button: 0, pointerId: 1, clientX: 101, clientY: 101 }));
    expect(opened).toBe(1);

    // Drag >= 5px moves FAB in session without opening modal or saving position to localStorage
    btn.dispatchEvent(new PointerEvent('pointerdown', { button: 0, pointerId: 2, clientX: 100, clientY: 100 }));
    btn.dispatchEvent(new PointerEvent('pointermove', { button: 0, pointerId: 2, clientX: 150, clientY: 140 }));
    btn.dispatchEvent(new PointerEvent('pointerup', { button: 0, pointerId: 2, clientX: 150, clientY: 140 }));
    fixture.detectChanges();

    expect(opened).toBe(1);
    expect(btn.style.left).not.toBe('');
    expect(localStorage.getItem('trpg-db-bookmarks:kamigakari')).toBeNull();
  });
});

describe('BookmarkModal', () => {
  const mockFiles: Record<string, Record<string, unknown>[]> = {
    'collections/kamigakari/dat/talents-common.json': [
      { type: 'common-normal', name: '《靈威加速》', effect: ['加速'] },
    ],
    'collections/kamigakari/dat/enemies.json': [
      { name: '斷片囚徒', type: 'humanoid', level: 1, desc: '一般人' },
    ],
  };

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        {
          provide: DataFilesService,
          useValue: {
            load: (url: string) => Promise.resolve(mockFiles[url] ?? []),
          },
        },
      ],
    });
  });

  it('displays saved bookmarks in collection category order, supports removal and search-to-add', async () => {
    const svc = TestBed.inject(BookmarkService);
    // Add enemy first, then talent_other; modal must still render talent_other before enemy (config order)
    svc.add('kamigakari', 'enemy', '斷片囚徒');
    svc.add('kamigakari', 'talent_other', 'common-normal::《靈威加速》');

    const fixture = TestBed.createComponent(BookmarkModal);
    fixture.componentRef.setInput('collection', 'kamigakari');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const categoryTitles = [...el.querySelectorAll('.category-title')].map((h) => h.textContent?.trim());
    expect(categoryTitles[0]).toContain('其他天賦');
    expect(categoryTitles[1]).toContain('敵人');

    // Remove the first item (talent_other)
    el.querySelector<HTMLButtonElement>('.item-row .action-btn.remove')!.click();
    fixture.detectChanges();
    expect(svc.count('kamigakari')).toBe(1);

    // Switch to search tab, search and add talent_other back
    const tabs = el.querySelectorAll<HTMLButtonElement>('.mode-tabs button');
    tabs[1].click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const input = el.querySelector<HTMLInputElement>('.search-input')!;
    input.value = '靈威';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const addBtn = el.querySelector<HTMLButtonElement>('.search-row .bookmark-btn')!;
    expect(addBtn.textContent?.trim()).toBe('☆ 加入書籤');
    addBtn.click();
    fixture.detectChanges();
    expect(svc.isBookmarked('kamigakari', 'talent_other', 'common-normal::《靈威加速》')).toBe(true);
  });

  it('does not close when pointerdown starts inside dialog and releases on overlay', () => {
    const fixture = TestBed.createComponent(BookmarkModal);
    fixture.componentRef.setInput('collection', 'kamigakari');
    fixture.detectChanges();

    let closed = 0;
    fixture.componentInstance.close.subscribe(() => closed++);

    const el = fixture.nativeElement as HTMLElement;
    const overlay = el.querySelector('.bookmark-overlay') as HTMLElement;
    const dialog = el.querySelector('.bookmark-dialog') as HTMLElement;

    // Simulate resize/drag starting inside dialog and releasing on overlay
    dialog.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    overlay.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(closed).toBe(0);

    // Direct click on overlay closes modal
    overlay.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    overlay.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(closed).toBe(1);
  });
});

describe('DataViewer bookmark integration', () => {
  beforeEach(() => localStorage.clear());

  it('shows hover bookmark toggle only when collection enables bookmarks for the item', () => {
    const fixture = TestBed.createComponent(DataViewer);
    fixture.componentRef.setInput('collection', 'kamigakari');
    fixture.componentRef.setInput('renderer', 'kamigakari_talent');
    fixture.componentRef.setInput('src', [{ type: 'common-normal', name: '《靈威加速》' }]);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const btn = el.querySelector<HTMLButtonElement>('.bookmark-btn');
    expect(btn).toBeTruthy();
    expect(btn?.textContent?.trim()).toBe('☆ 加入書籤');

    btn!.click();
    fixture.detectChanges();
    expect(btn?.textContent?.trim()).toBe('★ 已加入書籤');

    // Disabled collection hides bookmark button
    fixture.componentRef.setInput('collection', 'shinobigami');
    fixture.detectChanges();
    expect(el.querySelector('.bookmark-btn')).toBeNull();
  });
});
