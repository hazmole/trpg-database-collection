import type { DataPageConfig } from '../../../app/pages/data-page/data-page';

/** MÖRK BORG declarative data-page configurations registered via `src/collections/_index.ts`. */
export const MORKBORG_DATA_PAGES: Record<string, DataPageConfig> = {
  'morkborg-items': {
    files: ['dat/items.json'],
    renderer: 'morkborg_item',
    title: '物品與服務',
    tabsAriaLabel: '裝備物品與服務分類',
    tabs: [
      { key: 'weapons', label: '武器', title: '武器', filter: { field: 'category', op: 'eq', value: '武器' } },
      { key: 'armor', label: '防具', title: '防具', filter: { field: 'category', op: 'eq', value: '防具' } },
      { key: 'gear', label: '冒險裝備', title: '雜物', filter: { field: 'category', op: 'eq', value: '雜物' } },
      { key: 'services', label: '服務', title: '服務', filter: { field: 'category', op: 'eq', value: '服務' } },
      { key: 'animals', label: '動物', title: '動物', filter: { field: 'category', op: 'eq', value: '動物' } },
      { key: 'sacred-scrolls', label: '神聖卷軸', title: '神聖卷軸', filter: { field: 'category', op: 'eq', value: '法術卷軸-神聖' } },
      { key: 'unclean-scrolls', label: '不潔卷軸', title: '不潔卷軸', filter: { field: 'category', op: 'eq', value: '法術卷軸-不潔' } },
    ],
    search: {
      placeholder: '搜尋名稱、價格、備註…',
      fields: [
        { key: 'name', label: '名稱' },
        { key: 'price', label: '價格' },
        { key: 'notes', label: '備註' },
      ],
    },
  },
};
