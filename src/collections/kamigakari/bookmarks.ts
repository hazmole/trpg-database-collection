import type { CollectionBookmarkConfig } from '../../app/shared/bookmarks/bookmark.types';

/** Kamigakari bookmark configuration; category order defines display order in the bookmark modal. */
export const KAMIGAKARI_BOOKMARKS: CollectionBookmarkConfig = {
  enabled: true,
  categories: [
    {
      key: 'talent_ancestry',
      label: '種族天賦',
      renderer: 'kamigakari_talent',
      filter: {
        or: [
          { field: 'type', op: 'prefix', value: 'ancestry-' },
          { field: 'type', op: 'eq', value: 'common-ancestry' },
        ],
      },
      files: [
        'dat/talents-ancestry.json',
        'dat/talents-common.json',
      ],
      idFields: ['type', 'name'],
      search: {
        placeholder: '搜尋種族天賦…',
        fields: [
          { key: 'name', label: '名稱' },
          { key: 'effect', label: '效果', stripHtml: true, join: ' ' },
        ],
      },
    },
    {
      key: 'talent_facet',
      label: '稱號天賦',
      renderer: 'kamigakari_talent',
      filter: { field: 'type', op: 'prefix', value: 'AS-' },
      files: [
        'dat/talents-facet.json',
      ],
      idFields: ['type', 'name'],
      search: {
        placeholder: '搜尋稱號天賦…',
        fields: [
          { key: 'name', label: '名稱' },
          { key: 'effect', label: '效果', stripHtml: true, join: ' ' },
        ],
      },
    },
    {
      key: 'talent_common',
      label: '共通天賦',
      renderer: 'kamigakari_talent',
      filter: {
        and: [
          { field: 'type', op: 'prefix', value: 'common-' },
          { field: 'type', op: 'neq', value: 'common-ancestry' },
        ],
      },
      files: [
        'dat/talents-common.json',
      ],
      idFields: ['type', 'name'],
      search: {
        placeholder: '搜尋共通天賦…',
        fields: [
          { key: 'name', label: '名稱' },
          { key: 'effect', label: '效果', stripHtml: true, join: ' ' },
        ],
      },
    },
    {
      key: 'talent_boss',
      label: 'BOSS天賦',
      renderer: 'kamigakari_talent',
      filter: { field: 'type', op: 'prefix', value: 'boss-' },
      files: [
        'dat/talents-boss.json',
      ],
      idFields: ['type', 'name'],
      search: {
        placeholder: '搜尋BOSS天賦…',
        fields: [
          { key: 'name', label: '名稱' },
          { key: 'effect', label: '效果', stripHtml: true, join: ' ' },
        ],
      },
    },
    {
      key: 'item',
      label: '道具',
      renderer: 'kamigakari_item',
      files: [
        'dat/items-weapon.json',
        'dat/items-protector.json',
        'dat/items-accessory.json',
        'dat/items-legacy.json',
        'dat/items-legacy-feat.json',
        'dat/items-consumable.json',
        'dat/items-sacrament.json',
        'dat/items-weapon-upgrade.json',
        'dat/items-hunter-set.json',
      ],
      idFields: ['type', 'name'],
      search: {
        placeholder: '搜尋道具…',
        fields: [
          { key: 'name', label: '名稱' },
          { key: 'effect', label: '效果', join: ' ' },
        ],
      },
    },
    {
      key: 'enemy',
      label: '敵人',
      renderer: 'kamigakari_enemy',
      files: ['dat/enemies.json'],
      idFields: ['name'],
      search: {
        placeholder: '搜尋敵人…',
        fields: [
          { key: 'name', label: '名稱' },
          { key: 'alias', label: '別名', join: '、' },
          { key: 'desc', label: '說明', join: ' ' },
        ],
      },
    },
  ],
};
