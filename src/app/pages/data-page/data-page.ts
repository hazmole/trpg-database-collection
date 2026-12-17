import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ParamMap } from '@angular/router';
import { DataSearch, DataSort, DataViewer } from '../../shared/data-viewer/data-viewer';
import { getFieldValue } from '../../shared/data-viewer/search';
import { DataItem } from '../../shared/renderers/data-renderer';
import { SelectTab, SelectTabItem } from '../../shared/select-tab/select-tab';
import { useCollectionFiles, useQueryTab } from '../../shared/utils/collection-page-helpers';

export type DataFilterRule =
  | {
      field: string;
      op: 'eq' | 'neq' | 'prefix' | 'notPrefix' | 'suffix' | 'in';
      value: string | string[];
    }
  | { and: DataFilterRule[] }
  | { or: DataFilterRule[] };

export interface DataTabConfig extends SelectTabItem {
  title?: string;
  intro?: string[];
  filter?: DataFilterRule;
  sort?: DataSort;
}

/** Declarative data page configuration referenced by `config.json` nav items. */
export interface DataPageConfig {
  files: string[];
  renderer?: string;
  title?: string;
  intro?: string[];
  subtitle?: string;
  baseFilter?: DataFilterRule;
  tabs?: DataTabConfig[];
  tabParam?: string;
  tabsPosition?: 'above' | 'below';
  tabsAriaLabel?: string;
  subTabs?: DataTabConfig[];
  subTabParam?: string;
  subTabsAriaLabel?: string;
  search?: DataSearch;
  sort?: DataSort;
}

export function matchesDataFilter(item: DataItem, rule?: DataFilterRule): boolean {
  if (!rule) return true;
  if ('and' in rule) return rule.and.every((r) => matchesDataFilter(item, r));
  if ('or' in rule) return rule.or.some((r) => matchesDataFilter(item, r));
  const raw = getFieldValue(item, rule.field);
  const str = raw == null ? '' : String(raw);
  switch (rule.op) {
    case 'eq':
      return str === rule.value;
    case 'neq':
      return str !== rule.value;
    case 'prefix':
      return str.startsWith(String(rule.value));
    case 'notPrefix':
      return !str.startsWith(String(rule.value));
    case 'suffix':
      return str.endsWith(String(rule.value));
    case 'in':
      return Array.isArray(rule.value) && rule.value.includes(str);
  }
}

/** Generic declarative data page: loads JSON files, applies tab filters, and delegates rendering to DataViewer. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DataViewer, SelectTab],
  selector: 'app-data-page',
  styleUrl: './data-page.scss',
  templateUrl: './data-page.html',
})
export class DataPage {
  readonly name = input.required<string>();
  readonly queryMap = input<ParamMap | null>(null);
  readonly config = input.required<DataPageConfig>();
  readonly fallbackTitle = input<string>('');

  protected readonly files = useCollectionFiles(this.name, () => this.config().files);

  protected readonly tabs = computed(() => this.config().tabs ?? []);
  protected readonly subTabs = computed(() => this.config().subTabs ?? []);

  protected readonly mainTab = useQueryTab(this.queryMap, {
    param: 't',
    tabs: this.tabs,
  });

  protected readonly subTab = useQueryTab(this.queryMap, {
    param: 'st',
    tabs: this.subTabs,
  });

  protected readonly activeTabObj = computed(() =>
    this.tabs().find((t) => t.key === this.mainTab.active()),
  );

  protected readonly activeSubTabObj = computed(() =>
    this.subTabs().find((t) => t.key === this.subTab.active()),
  );

  protected readonly displayTitle = computed(
    () =>
      this.activeSubTabObj()?.title ??
      this.activeTabObj()?.title ??
      this.config().title ??
      this.fallbackTitle(),
  );

  protected readonly displayIntro = computed(
    () => this.activeSubTabObj()?.intro ?? this.activeTabObj()?.intro ?? this.config().intro ?? [],
  );

  protected readonly activeSort = computed(
    () => this.activeSubTabObj()?.sort ?? this.activeTabObj()?.sort ?? this.config().sort,
  );

  protected readonly visibleItems = computed(() => {
    const cfg = this.config();
    const tabFilter = this.activeTabObj()?.filter;
    const subFilter = this.activeSubTabObj()?.filter;
    return this.files.items().filter(
      (item) =>
        matchesDataFilter(item, cfg.baseFilter) &&
        matchesDataFilter(item, tabFilter) &&
        matchesDataFilter(item, subFilter),
    );
  });
}
