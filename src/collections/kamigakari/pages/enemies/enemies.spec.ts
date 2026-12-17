import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { KamigakariEnemiesPage } from './enemies';

const enemies = [
  { source: 'ex-神魂', name: '混沌獸', level: 12, type: 'demon', info: { iq: 'cun', react: 'any', movement: ['w', 'f'], weakness: ['wnd'] }, states: { hp: 104 } },
  { source: 'basic', name: '岩漿魔', level: 6, type: 'beast', info: { iq: 'low', react: 'hos', movement: ['w'], weakness: ['cld'] }, states: { hp: 25 } },
  { source: 'basic', name: '熔岩犬', level: 5, type: 'beast', info: { iq: 'low', react: 'hos', movement: ['w'], weakness: ['cld'] }, states: { hp: 20 } },
  { source: 'basic', name: '斷片囚徒', level: 1, type: 'humanoid', info: { iq: 'low', react: 'hos', movement: ['w'], weakness: ['ele'] }, states: { hp: 40 } },
];

describe('KamigakariEnemiesPage', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('pre-sorts by category rank then level', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, json: async (): Promise<unknown> => enemies })),
    );
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(KamigakariEnemiesPage);
    fixture.componentRef.setInput('name', 'kamigakari');
    fixture.detectChanges();
    await new Promise((r) => setTimeout(r));
    fixture.detectChanges();

    const names = [...(fixture.nativeElement as HTMLElement).querySelectorAll('.item .title')].map((n) =>
      n.textContent?.trim(),
    );
    expect(names).toEqual(['斷片囚徒', '熔岩犬', '岩漿魔', '混沌獸']);
  });
});
