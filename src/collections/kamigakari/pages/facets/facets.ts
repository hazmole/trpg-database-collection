import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ParamMap } from '@angular/router';
import { DataSort, DataViewer } from '../../../../app/shared/data-viewer/data-viewer';
import { DataItem } from '../../../../app/shared/renderers/data-renderer';
import { SelectTab, SelectTabItem } from '../../../../app/shared/select-tab/select-tab';
import { useCollectionFiles, useQueryTab } from '../../../../app/shared/utils/collection-page-helpers';

interface Facet {
  name?: string | null;
  alias?: (string | null)[] | null;
  category?: string | null;
  states?: Record<string, number | null | undefined> | null;
  desc?: (string | null)[] | null;
  effect?: (string | null)[] | null;
  typeA?: (string | null)[] | null;
  typeB?: (string | null)[] | null;
}

interface FacetDetail {
  name: string;
  alias: string;
  category: string;
  stateCells: (number | null)[];
  effects: string[];
  lore: string[];
  typeNotes: string[];
}

/** Kamigakari facet page: displays per-facet stats, effects, A/B type notes, and filtered facet talents. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DataViewer, SelectTab],
  selector: 'app-custom-kamigakari-facets',
  styleUrl: './facets.scss',
  templateUrl: './facets.html',
})
export class KamigakariFacetsPage {
  readonly name = input.required<string>();

  /** 全域路由 query 參數（CollectionPage 轉傳；t＝稱號分頁、s＝類型 A/B） */
  readonly queryMap = input<ParamMap | null>(null);

  protected readonly stateCols = [
    { key: 'phy_hit', label: '命中' },
    { key: 'phy_evd', label: '迴避' },
    { key: 'mgc_hit', label: '發動' },
    { key: 'mgc_evd', label: '抵抗' },
    { key: 'spc_evd', label: '看破' },
    { key: 'phy_dmg', label: '物D' },
    { key: 'mgc_dmg', label: '魔D' },
    { key: 'speed', label: '行動值' },
    { key: 'hp', label: '生命力' },
  ];

  protected readonly subTabs: SelectTabItem[] = [
    { key: 'A', label: '類型A' },
    { key: 'B', label: '類型B' },
  ];

  private readonly facetsState = useCollectionFiles(this.name, ['dat/facets.json']);
  private readonly talentsState = useCollectionFiles(this.name, ['dat/talents-facet.json']);

  protected readonly facets = this.facetsState.resource;
  protected readonly facetsError = this.facetsState.error;
  protected readonly talentsLoading = this.talentsState.loading;
  protected readonly talentsError = this.talentsState.error;

  protected readonly tabs = computed<SelectTabItem[]>(() =>
    this.facetsState
      .items()
      .map((item) => this.nameOf(item))
      .filter((n) => n !== '')
      .map((n) => ({ key: n, label: n })),
  );

  private readonly mainTab = useQueryTab(this.queryMap, {
    param: 't',
    tabs: this.tabs,
    clearParams: ['s'],
  });
  private readonly subTab = useQueryTab<'A' | 'B'>(this.queryMap, {
    param: 's',
    tabs: this.subTabs,
    defaultKey: 'A',
  });

  protected readonly activeTab = this.mainTab.active;
  protected readonly activeSub = this.subTab.active;
  protected readonly selectTab = this.mainTab.select;
  protected readonly selectSub = this.subTab.select;

  protected readonly detail = computed<FacetDetail | null>(() => {
    const key = this.activeTab();
    const row = this.facetsState.items().find((item) => this.nameOf(item) === key);
    if (!row) return null;
    const f = row as unknown as Facet;
    return {
      name: key,
      alias: (f.alias ?? [])
        .map((s) => s?.toString().trim() ?? '')
        .filter((s) => s !== '')
        .join(' / '),
      category: f.category?.toString().trim() ?? '',
      stateCells: this.stateCols.map(({ key: colKey }) => {
        const raw = f.states?.[colKey];
        return typeof raw === 'number' && Number.isFinite(raw) ? raw : null;
      }),
      effects: this.lines(f.effect),
      lore: this.lines(f.desc),
      typeNotes: this.lines(this.activeSub() === 'B' ? f.typeB : f.typeA),
    };
  });

  /** Matches `AS-{facet}-{A|B}` by suffix so prefix changes stay resilient. */
  protected readonly visibleTalents = computed(() => {
    const suffix = `-${this.activeTab()}-${this.activeSub()}`;
    return this.talentsState.items().filter((item) =>
      item['type'] == null ? false : String(item['type']).endsWith(suffix),
    );
  });

  private lines(src: (string | null)[] | null | undefined): string[] {
    return (src ?? []).filter((s): s is string => typeof s === 'string' && s.trim() !== '');
  }

  private nameOf(item: DataItem): string {
    return item['name'] == null ? '' : String(item['name']);
  }

  protected readonly sortCfg: DataSort = {
    fields: [
      { key: 'name', label: '名稱' },
      { key: 'phase', label: '時機' },
    ],
    default: { key: 'isLimit', order: 'asc' },
    hidden: true,
  };
}