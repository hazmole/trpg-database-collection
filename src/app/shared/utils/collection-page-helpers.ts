import { computed, inject, resource, ResourceRef, Signal } from '@angular/core';
import { ParamMap, Router } from '@angular/router';
import { DataFilesService, describeDataError } from '../../services/data-files.service';
import { DataItem } from '../renderers/data-renderer';
import { SelectTabItem } from '../select-tab/select-tab';

export interface CollectionFilesState {
  resource: ResourceRef<DataItem[] | undefined>;
  items: Signal<DataItem[]>;
  loading: Signal<boolean>;
  error: Signal<string | null>;
}

/** Loads collection JSON files via `resource()`. Must be called in an injection context. */
export function useCollectionFiles(
  name: () => string,
  srcFiles: readonly string[] | (() => readonly string[]),
): CollectionFilesState {
  const dataFiles = inject(DataFilesService);
  const res = resource({
    params: () => ({
      name: name(),
      files: typeof srcFiles === 'function' ? srcFiles() : srcFiles,
    }),
    loader: ({ params, abortSignal }) =>
      params.files.length === 0
        ? Promise.resolve([])
        : dataFiles.loadAll(
            params.files.map((file) => `collections/${params.name}/${file}`),
            abortSignal,
          ),
  });

  return {
    resource: res,
    items: computed(() => res.value() ?? []),
    loading: computed(() => res.isLoading()),
    error: computed(() => describeDataError(res.error())),
  };
}

export interface QueryTabOptions<T extends string = string> {
  param?: string;
  tabs: readonly SelectTabItem[] | (() => readonly SelectTabItem[]);
  defaultKey?: T;
  clearParams?: readonly string[];
}

export interface QueryTabState<T extends string = string> {
  active: Signal<T>;
  select: (key: string) => void;
}

/** Syncs tab selection with URL query parameters. Must be called in an injection context. */
export function useQueryTab<T extends string = string>(
  queryMap: () => ParamMap | null,
  options: QueryTabOptions<T>,
): QueryTabState<T> {
  const router = inject(Router);
  const param = options.param ?? 't';
  const getTabs = typeof options.tabs === 'function' ? options.tabs : () => options.tabs as readonly SelectTabItem[];

  const active = computed<T>(() => {
    const val = queryMap()?.get(param);
    const tabs = getTabs();
    if (val != null && tabs.some((tab) => tab.key === val)) {
      return val as T;
    }
    return (options.defaultKey ?? tabs[0]?.key ?? '') as T;
  });

  const select = (key: string): void => {
    const tabs = getTabs();
    if (tabs.length > 0 && !tabs.some((tab) => tab.key === key)) return;
    if (key === active()) return;
    const queryParams: Record<string, string | null> = { [param]: key };
    for (const clear of options.clearParams ?? []) {
      queryParams[clear] = null;
    }
    void router.navigate([], { queryParams, queryParamsHandling: 'merge' });
  };

  return { active, select };
}
