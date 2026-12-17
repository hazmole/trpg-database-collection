import type { DataItem } from '../renderers/data-renderer';
import type { BuilderFilterState, DataField, DataSearch, DataSearchFilter } from './data-viewer';

/**
 * Pure search-term parser and filter engine for DataViewer.
 */

export interface SearchTerm {
  field?: string;
  value: string;
}

/** Splits query into search terms; supports `field:value` when `scoped` is enabled. */
export function parseSearchTerms(query: string, cfg?: DataSearch): SearchTerm[] {
  const q = query.trim();
  if (!q) return [];
  if (cfg?.keywordMatch == null && cfg?.scoped !== true) return [{ value: q }];

  const fields = cfg?.fields ?? [];
  return q.split(/\s+/).map((token): SearchTerm => {
    if (cfg?.scoped === true) {
      const colon = token.indexOf(':');
      if (colon > 0) {
        const prefix = token.slice(0, colon).toLowerCase();
        const value = token.slice(colon + 1);
        const field = fields.find(
          (f) => f.key.toLowerCase() === prefix || f.label?.toLowerCase() === prefix,
        );
        if (field && value !== '') return { field: field.key, value };
      }
    }
    return { value: token };
  });
}

/** Resolves a field value, supporting dot-separated nested paths. */
export function getFieldValue(item: DataItem, key: string): unknown {
  if (key in item) return item[key];
  const parts = key.split('.');
  let cur: unknown = item;
  for (const part of parts) {
    if (cur == null || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur;
}

const INLINE_HTML_TAG_RE = /<\/?(?:b|strong|i|em|u|br)\s*\/?>/gi;

/** Normalizes a field value via `valueMap`, `stripHtml`, and `join` before matching or sorting. */
export function formatFieldValue(value: unknown, field?: DataField): unknown {
  if (value == null) return value;
  const map = field?.valueMap;
  const strip = field?.stripHtml === true;
  const norm = (v: unknown): unknown => {
    if (v == null || typeof v === 'object') return v;
    let s = String(v);
    if (map && s in map) s = map[s];
    if (strip) s = s.replace(INLINE_HTML_TAG_RE, '');
    return map || strip ? s : v;
  };
  if (Array.isArray(value)) {
    const mapped = map || strip ? value.map(norm) : value;
    return field?.join !== undefined ? mapped.map((v) => String(v ?? '')).join(field.join) : mapped;
  }
  return norm(value);
}

/** Matches a value against a search term (recursively traverses arrays, skips plain objects). */
function termHitsValue(
  rawValue: unknown,
  term: SearchTerm,
  cfg?: DataSearch,
  fieldCfg?: DataField,
): boolean {
  const formatted = fieldCfg ? formatFieldValue(rawValue, fieldCfg) : rawValue;
  if (formatted == null) return false;
  if (Array.isArray(formatted)) {
    return formatted.some((entry) => termHitsValue(entry, term, cfg));
  }
  if (typeof formatted === 'object') return false;
  const sensitive = cfg?.caseSensitive === true;
  const text = sensitive ? String(formatted) : String(formatted).toLowerCase();
  const value = sensitive ? term.value : term.value.toLowerCase();
  return cfg?.exact === true ? text === value : text.includes(value);
}

export function filterByTerms(list: DataItem[], terms: SearchTerm[], cfg?: DataSearch): DataItem[] {
  if (terms.length === 0) return list;
  const fields = cfg?.fields?.length ? cfg.fields : null;
  const fieldByKey = fields ? new Map(fields.map((f) => [f.key, f])) : null;
  const mode = cfg?.keywordMatch ?? 'and';
  return list.filter((item) => {
    const termHits = (term: SearchTerm): boolean => {
      if (term.field != null) {
        return termHitsValue(getFieldValue(item, term.field), term, cfg, fieldByKey?.get(term.field));
      }
      if (fields) {
        return fields.some((f) => termHitsValue(getFieldValue(item, f.key), term, cfg, f));
      }
      return Object.values(item).some((v) => termHitsValue(v, term, cfg));
    };
    return mode === 'or' ? terms.some(termHits) : terms.every(termHits);
  });
}

export function isFilterActive(state: BuilderFilterState | undefined): state is BuilderFilterState {
  if (!state) return false;
  return 'from' in state ? state.from != null || state.to != null : state.selected.length > 0;
}

function filterHits(item: DataItem, filter: DataSearchFilter, state: BuilderFilterState): boolean {
  const raw = getFieldValue(item, filter.key);
  if ('from' in state) {
    if (typeof raw !== 'number' || !Number.isFinite(raw)) return false;
    return (state.from == null || raw >= state.from) && (state.to == null || raw <= state.to);
  }
  if (raw == null) return false;
  if (Array.isArray(raw)) return raw.some((v) => v != null && state.selected.includes(String(v)));
  return state.selected.includes(String(raw));
}

export function filterByBuilder(
  list: DataItem[],
  items: readonly DataSearchFilter[],
  values: Readonly<Record<string, BuilderFilterState>>,
  logic: 'and' | 'or' = 'and',
): DataItem[] {
  const active = items.flatMap((filter) => {
    const state = values[filter.key];
    return isFilterActive(state) ? [{ filter, state }] : [];
  });
  if (active.length === 0) return list;
  return list.filter((item) =>
    logic === 'or'
      ? active.some(({ filter, state }) => filterHits(item, filter, state))
      : active.every(({ filter, state }) => filterHits(item, filter, state)),
  );
}