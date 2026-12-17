import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ParamMap } from '@angular/router';
import { DataSearch, DataSort, DataViewer } from '../../../../app/shared/data-viewer/data-viewer';
import { DataItem } from '../../../../app/shared/renderers/data-renderer';
import { SelectTab, SelectTabItem } from '../../../../app/shared/select-tab/select-tab';
import { useCollectionFiles, useQueryTab } from '../../../../app/shared/utils/collection-page-helpers';

interface Ancestry {
  name?: string | null;
  states?: Record<string, Record<string, number | null | undefined> | null | undefined> | null;
  feat?: { name?: string | null; effect?: (string | null)[] | null } | null;
  desc?: (string | null)[] | null;
}

interface AncestryDetail {
  name: string;
  stateRows: { label: string; cells: (number | null)[] }[];
  featName: string;
  featEffects: string[];
  lore: string[];
}

/** Kamigakari ancestry page: displays per-ancestry stats, racial feat, lore, and filtered ancestry talents. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DataViewer, SelectTab],
  selector: 'app-custom-kamigakari-ancestries',
  styleUrl: './ancestries.scss',
  templateUrl: './ancestries.html',
})
export class KamigakariAncestriesPage {
  readonly name = input.required<string>();

  /** 全域路由 query 參數（CollectionPage 轉傳；t 欄位決定當前種族分頁） */
  readonly queryMap = input<ParamMap | null>(null);

  protected readonly stateTypes = [
    { key: 'phy', label: '戰士' },
    { key: 'gen', label: '通用' },
    { key: 'mgc', label: '魔法' },
  ];

  protected readonly abilityCols = [
    { key: 'con', label: '體力' },
    { key: 'dex', label: '敏捷' },
    { key: 'int', label: '知性' },
    { key: 'wil', label: '精神' },
    { key: 'luc', label: '幸運' },
  ];

  private readonly ancestriesState = useCollectionFiles(this.name, ['dat/ancestries.json']);
  private readonly talentsState = useCollectionFiles(this.name, ['dat/talents-ancestry.json']);

  protected readonly ancestries = this.ancestriesState.resource;
  protected readonly ancestriesError = this.ancestriesState.error;
  protected readonly talentsLoading = this.talentsState.loading;
  protected readonly talentsError = this.talentsState.error;

  protected readonly tabs = computed<SelectTabItem[]>(() =>
    this.ancestriesState
      .items()
      .map((item) => this.nameOf(item))
      .filter((n) => n !== '')
      .map((n) => ({ key: n, label: n })),
  );

  private readonly tabState = useQueryTab(this.queryMap, {
    param: 't',
    tabs: this.tabs,
  });
  protected readonly activeTab = this.tabState.active;
  protected readonly selectTab = this.tabState.select;

  protected readonly detail = computed<AncestryDetail | null>(() => {
    const key = this.activeTab();
    const row = this.ancestriesState.items().find((item) => this.nameOf(item) === key);
    if (!row) return null;
    const a = row as unknown as Ancestry;
    return {
      name: key,
      stateRows: this.stateTypes.map(({ key: typeKey, label }) => ({
        label,
        cells: this.abilityCols.map(({ key: colKey }) => {
          const raw = a.states?.[typeKey]?.[colKey];
          return typeof raw === 'number' && Number.isFinite(raw) ? raw : null;
        }),
      })),
      featName: a.feat?.name?.toString() ?? '',
      featEffects: (a.feat?.effect ?? []).filter((s): s is string => typeof s === 'string' && s.trim() !== ''),
      lore: (a.desc ?? []).filter((s): s is string => typeof s === 'string' && s.trim() !== ''),
    };
  });

  /** Filters talents matching `ancestry-{name}`. */
  protected readonly visibleTalents = computed(() => {
    const type = `ancestry-${this.activeTab()}`;
    return this.talentsState.items().filter((item) =>
      item['type'] == null ? false : String(item['type']) === type,
    );
  });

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