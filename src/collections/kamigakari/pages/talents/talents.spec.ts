import { TestBed } from '@angular/core/testing';
import { convertToParamMap } from '@angular/router';
import { vi } from 'vitest';
import { KamigakariTalentsPage, talentCostGroups, talentTypeOrder } from './talents';

describe('talentTypeOrder', () => {
  it('orders common -> advanced -> common-ancestry -> ancestry -> AS', () => {
    expect(talentTypeOrder('common-normal')).toBeLessThan(talentTypeOrder('common-advanced5'));
    expect(talentTypeOrder('common-advanced5')).toBeLessThan(talentTypeOrder('common-ancestry'));
    expect(talentTypeOrder('common-ancestry')).toBeLessThan(talentTypeOrder('ancestry-封神'));
    expect(talentTypeOrder('ancestry-封神')).toBeLessThan(talentTypeOrder('AS-劍士-A'));
  });
});

describe('talentCostGroups', () => {
  it('groups cost tokens and die counts', () => {
    expect(talentCostGroups(['無'])).toEqual(['無']);
    expect(talentCostGroups(['奇'])).toEqual(['奇', '一骰']);
    expect(talentCostGroups(['連號'])).toEqual(['連號', '二骰']);
    expect(talentCostGroups(['3', '3'])).toEqual(['二骰']);
    expect(talentCostGroups(['偶', '3', '3'])).toEqual(['偶', '三骰以上']);
  });
});

describe('KamigakariTalentsPage', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('merges facet, ancestry, and common talent files', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        const body = url.endsWith('talents-facet.json')
          ? [{ name: '《破神秘奧》', type: 'AS-A', effect: '攻擊' }]
          : url.endsWith('talents-ancestry.json')
            ? [{ name: '《銳之一擊》', type: 'ancestry-封神', effect: '攻擊' }]
            : [{ name: '《靈威加速》', type: 'common-normal', effect: '特殊' }];
        return { ok: true, json: async (): Promise<unknown> => body };
      }),
    );
    TestBed.configureTestingModule({});
    const fixture = TestBed.createComponent(KamigakariTalentsPage);
    fixture.componentRef.setInput('name', 'kamigakari');
    fixture.componentRef.setInput('queryMap', convertToParamMap({}));
    fixture.detectChanges();
    await new Promise((r) => setTimeout(r));
    fixture.detectChanges();

    const titles = [...(fixture.nativeElement as HTMLElement).querySelectorAll('.item .title')].map((n) =>
      n.textContent?.trim(),
    );
    expect(titles).toEqual(['《靈威加速》', '《銳之一擊》', '《破神秘奧》']);
  });
});
