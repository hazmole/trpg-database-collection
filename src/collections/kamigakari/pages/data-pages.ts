import type { DataPageConfig, DataTabConfig } from '../../../app/pages/data-page/data-page';
import type { DataSort } from '../../../app/shared/data-viewer/data-viewer';
import { EQUIP_TEXT, USAGE_TEXT } from '../utils/kamigakari-dicts';

const ITEM_KIND_SUBTABS: DataTabConfig[] = [
  { key: 'normal', label: '人造神器', filter: { field: 'type', op: 'notPrefix', value: 'legacy-' } },
  { key: 'legacy', label: '神成神器', filter: { field: 'type', op: 'prefix', value: 'legacy-' } },
];

const CONSUMABLE_SACRAMENT_SORT: DataSort = {
  fields: [
    { key: 'cost', label: '價格' },
    { key: 'usage', label: '用途', join: '、', valueMap: USAGE_TEXT },
  ],
  default: { key: 'cost', order: 'asc' },
};

/** Kamigakari declarative data-page configurations registered via `src/collections/_index.ts`. */
export const KAMIGAKARI_DATA_PAGES: Record<string, DataPageConfig> = {
  'kamigakari-common-talents': {
    files: ['dat/talents-common.json'],
    renderer: 'kamigakari_talent',
    subtitle: '這裡列出了無關［稱號］和［種族］，任何人都可以直接習得的天賦。',
    intro: [
      '<b>共通種族天賦</b><br>這些天賦被視為《種族天賦》，但不會被視為特定［種族］的《種族天賦》。（比如說，它們不會受到像是［封神］的《不祥的血脈》這類要指定特定［種族］的效果影響）。',
      '<b>高等天賦(lv.5)</b><br>每當角色的［LV］或［世界干涉等級］達到 5、10、15、20 時，便能從中習得 1 個（不會自動習得）。',
      '<b>高等天賦(lv.10)</b><br>當角色的［LV］或［世界干涉等級］達到 10 時，會從《龍脈胎動》《稱號奧義》《稱號開花》中選擇 1 個自動習得。<br>然後，可以再從※以外的《高等天賦》中任意選擇 1 個並習得。<br>在這之後，每當角色的［LV］或［世界干涉等級］達到 15、20 時，便能再從※以外的《高等天賦》中任意選擇 1 個並習得。',
      '<b>高等天賦(lv.15)</b><br>每當角色的［LV］或［世界干涉等級］達到 15、20 時，便能從中習得一個（不會自動習得）。',
      '<b>高等天賦(lv.20)</b><br>當角色的［LV］或［世界干涉等級］達到 20 時，會自動習得《弒神之力》。<br>然後，可以再從※以外的《高等天賦》中任意選擇 1 個並習得。',
    ],
    tabsPosition: 'below',
    tabsAriaLabel: '天賦類別分頁',
    tabs: [
      { key: 'common-normal', label: '共通天賦', filter: { field: 'type', op: 'eq', value: 'common-normal' } },
      { key: 'common-ancestry', label: '共通種族天賦', filter: { field: 'type', op: 'eq', value: 'common-ancestry' } },
      { key: 'common-advanced5', label: '高等(lv.5)', filter: { field: 'type', op: 'eq', value: 'common-advanced5' } },
      { key: 'common-advanced10', label: '高等(lv.10)', filter: { field: 'type', op: 'eq', value: 'common-advanced10' } },
      { key: 'common-advanced15', label: '高等(lv.15)', filter: { field: 'type', op: 'eq', value: 'common-advanced15' } },
      { key: 'common-advanced20', label: '高等(lv.20)', filter: { field: 'type', op: 'eq', value: 'common-advanced20' } },
    ],
    search: {
      placeholder: '搜尋天賦…',
      fields: [
        { key: 'name', label: '名稱' },
        { key: 'effect', label: '效果', stripHtml: true, join: ' ' },
      ],
    },
    sort: {
      fields: [
        { key: 'name', label: '名稱' },
        { key: 'phase', label: '時機' },
      ],
      default: { key: 'isLimit', order: 'asc' },
      hidden: true,
    },
  },

  'kamigakari-facades': {
    files: ['dat/facades.json'],
    renderer: 'kamigakari_facade',
    intro: [
      '［表職業］代表著角色在現代生活中所使用的立場或職業。<br>在初次角色創建階段時，需要從中決定一個［表職業］。',
      '帶有 □ 標誌的表職業，表示適合初次接觸本系統的玩家遊玩。<br>帶有 △ 標誌的表職業，表示需要GM的許可才能選取。',
    ],
    tabsPosition: 'below',
    tabsAriaLabel: '表職業分類',
    tabs: [
      { key: '1', label: '① 一般', filter: { field: 'type', op: 'eq', value: '1' } },
      { key: '2', label: '② 神靈．幸御魂', filter: { field: 'type', op: 'eq', value: '2' } },
      { key: '3', label: '③ 英魂', filter: { field: 'type', op: 'eq', value: '3' } },
      { key: '4', label: '④ 稀人', filter: { field: 'type', op: 'eq', value: '4' } },
      { key: '5', label: '⑤ 幸御魂', filter: { field: 'type', op: 'eq', value: '5' } },
      { key: '6', label: '⑥ 仿生機械', filter: { field: 'type', op: 'eq', value: '6' } },
      { key: '7', label: '⑦ 人造生命', filter: { field: 'type', op: 'eq', value: '7' } },
    ],
    search: {
      placeholder: '搜尋表職業…',
      fields: [
        { key: 'name', label: '名稱' },
        { key: 'feat', label: '特徵' },
        { key: 'desc', label: '描述' },
      ],
    },
  },

  'kamigakari-item-weapons': {
    files: ['dat/items-weapon.json', 'dat/items-legacy.json', 'dat/items-weapon-upgrade.json'],
    renderer: 'kamigakari_item',
    baseFilter: {
      or: [
        { field: 'type', op: 'notPrefix', value: 'legacy-' },
        {
          field: 'type',
          op: 'in',
          value: ['legacy-劍', 'legacy-槍', 'legacy-斧', 'legacy-錘', 'legacy-射擊', 'legacy-魔法'],
        },
      ],
    },
    tabsAriaLabel: '武器類型分頁',
    tabs: [
      {
        key: 'sword',
        label: '劍',
        title: '肉搏武器／形狀：劍',
        intro: ['最正統的白刃戰專用人造神器。<br>透過讓靈力滲透進刀身，能將任何物體連同其概念一同斬斷。'],
        filter: { field: 'type', op: 'suffix', value: '-劍' },
      },
      {
        key: 'spear',
        label: '槍',
        title: '肉搏武器／形狀：槍',
        intro: ['易於操作的槍型人造神器。<br>雖然屬於白刃戰武器，卻擁有擅長進行遠距離或廣範圍攻擊的優點，缺點是威力略遜一籌。'],
        filter: { field: 'type', op: 'suffix', value: '-槍' },
      },
      {
        key: 'axe',
        label: '斧',
        title: '肉搏武器／形狀：斧',
        intro: ['著重於破壞力的斧型人造神器。<br>雖然稍微有些難以操作，但其足以彌補缺點的破壞力極具魅力。'],
        filter: { field: 'type', op: 'suffix', value: '-斧' },
      },
      {
        key: 'hammer',
        label: '錘',
        title: '肉搏武器／形狀：錘',
        intro: ['包括了杖、鎚、護手甲或腿甲等，專為打擊使用的人造神器。<br>雖然威力與易用性都屬一般，但容易提升防禦力，並具有能操縱［障礙物］的特性。'],
        filter: { field: 'type', op: 'suffix', value: '-錘' },
      },
      {
        key: 'shoot',
        label: '射擊',
        title: '射擊武器／形狀：射擊',
        intro: [
          '將弓或槍械等射擊武器人造神器化之後的產物。',
          '要注意的是，名稱前標有「※」記號的［射擊武器］，在使用時不會加上角色【戰鬥值】中的【物D】的數值，而只會加上該武器【物D】的數值。',
        ],
        filter: { field: 'type', op: 'suffix', value: '-射擊' },
      },
      {
        key: 'magic',
        label: '魔法',
        title: '魔法武器／形狀：魔法',
        intro: ['魔法武器型的人造神器。<br>包含魔導書、聖印、寶石、魔法生物、能啟動魔術程式的特殊行動裝置，以及伴隨聲音發出靈力的樂器等，其形態五花八門。'],
        filter: { field: 'type', op: 'suffix', value: '-魔法' },
        sort: {
          fields: [
            { key: 'hit', label: '發動' },
            { key: 'dmg', label: '魔Ｄ', sortType: 'firstNumber' },
            { key: 'spd', label: '行動值', sortType: 'firstNumber' },
            { key: 'cost', label: '價格', sortType: 'price' },
          ],
          default: { key: 'cost', order: 'asc' },
        },
      },
    ],
    subTabsAriaLabel: '子分頁',
    subTabs: [
      {
        key: 'normal',
        label: '人造神器',
        filter: {
          and: [
            { field: 'type', op: 'notPrefix', value: 'legacy-' },
            { field: 'type', op: 'notPrefix', value: 'upgrade-' },
          ],
        },
      },
      { key: 'legacy', label: '神成神器', filter: { field: 'type', op: 'prefix', value: 'legacy-' } },
      {
        key: 'upgrade',
        label: '追加效果',
        title: '追加效果',
        intro: [
          '人造神器可以透過［武裝系統］，消耗特定數量的［G］或［素材］來獲得［追加效果］，提升武器的性能。<br>不同［形狀］底下定義有不同的［追加效果］，且這些［追加效果］只能附加在該［形狀］的武器上。',
          '名稱附有◇的［追加效果］，僅限在［起始創角］階段，讓其中一個已購買的［武器］自動取得一個。',
        ],
        filter: { field: 'type', op: 'prefix', value: 'upgrade-' },
        sort: {
          fields: [{ key: 'cost', label: '價格', sortType: 'price' }],
          default: { key: 'cost', order: 'asc' },
        },
      },
    ],
    search: {
      placeholder: '搜尋武器…',
      fields: [
        { key: 'name', label: '名稱' },
        { key: 'require', label: '限制', join: '、' },
        { key: 'equip', label: '持握', join: '、', valueMap: EQUIP_TEXT },
        { key: 'effect', label: '效果' },
      ],
    },
    sort: {
      fields: [
        { key: 'hit', label: '命中' },
        { key: 'dmg', label: '物Ｄ', sortType: 'firstNumber' },
        { key: 'spd', label: '行動值', sortType: 'firstNumber' },
        { key: 'cost', label: '價格', sortType: 'price' },
      ],
      default: { key: 'cost', order: 'asc' },
    },
  },

  'kamigakari-item-protectors': {
    files: ['dat/items-protector.json', 'dat/items-legacy.json'],
    renderer: 'kamigakari_item',
    baseFilter: {
      or: [
        { field: 'type', op: 'notPrefix', value: 'legacy-' },
        { field: 'type', op: 'in', value: ['legacy-鎧', 'legacy-盾'] },
      ],
    },
    tabsAriaLabel: '鎧盾分頁',
    tabs: [
      {
        key: 'armor',
        label: '鎧',
        title: '防具：鎧',
        intro: [
          '「鎧」泛指守護全身的［形狀：鎧］的［防具］。',
          '在未［裝備］［形狀：鎧］的情況下，受到來自《天賦》的［生命力傷害］將變為 2 倍。',
        ],
        filter: { field: 'type', op: 'suffix', value: '-鎧' },
      },
      {
        key: 'shield',
        label: '盾',
        title: '防具：盾',
        intro: ['「盾」則泛指守護身體的［形狀：盾］的人造神器。<br>從使用皮革打底並釘上板金的木製圓盾，強化過後的金屬板，到覆蓋整隻手臂的護手型等，造型各式各樣。'],
        filter: { field: 'type', op: 'suffix', value: '-盾' },
      },
    ],
    subTabsAriaLabel: '神器種類子分頁',
    subTabs: ITEM_KIND_SUBTABS,
    search: {
      placeholder: '搜尋防具…',
      fields: [
        { key: 'name', label: '名稱' },
        { key: 'require', label: '限制', join: '、' },
        { key: 'effect', label: '效果' },
      ],
    },
    sort: {
      fields: [
        { key: 'evd', label: '迴避' },
        { key: 'spd', label: '行動值' },
        { key: 'phyArmor', label: '裝甲' },
        { key: 'mgcArmor', label: '結界' },
        { key: 'cost', label: '價格', sortType: 'price' },
      ],
      default: { key: 'cost', order: 'asc' },
    },
  },

  'kamigakari-item-accessories': {
    files: ['dat/items-accessory.json', 'dat/items-legacy.json'],
    renderer: 'kamigakari_item',
    title: '裝飾品',
    intro: [
      '除了［武器、防具］以外，其他賦予了靈力的武裝，統稱為［裝飾］。<br>對於以強大邪神為對手的超常存在們而言，［裝飾］類型的［道具］同樣是不可或缺的。',
      '要注意的是，同一個角色不能重複［裝備］相同［部位］的［裝飾］。',
    ],
    baseFilter: {
      or: [
        { field: 'type', op: 'notPrefix', value: 'legacy-' },
        { field: 'type', op: 'eq', value: 'legacy-裝飾' },
      ],
    },
    subTabsAriaLabel: '神器種類子分頁',
    subTabs: ITEM_KIND_SUBTABS,
    search: {
      placeholder: '搜尋裝飾品…',
      fields: [
        { key: 'name', label: '名稱' },
        { key: 'equip', label: '部位', join: '、', valueMap: EQUIP_TEXT },
        { key: 'effect', label: '效果' },
      ],
    },
    sort: {
      fields: [
        { key: 'cost', label: '價格' },
        { key: 'equip', label: '部位', join: '、', valueMap: EQUIP_TEXT },
      ],
      default: { key: 'cost', order: 'asc' },
    },
  },

  'kamigakari-item-legacy-feats': {
    files: ['dat/items-legacy-feat.json'],
    renderer: 'kamigakari_item',
    intro: ['神成神器自帶的特殊能力，依適用裝備分為武器、防具、裝飾與共通四類。'],
    tabsPosition: 'below',
    tabsAriaLabel: '神器能力分頁',
    tabs: [
      { key: 'feat-common', label: '共通', filter: { field: 'type', op: 'eq', value: 'legacyFeat-common' } },
      { key: 'feat-weapon', label: '武器', filter: { field: 'type', op: 'eq', value: 'legacyFeat-weapon' } },
      { key: 'feat-protector', label: '防具', filter: { field: 'type', op: 'eq', value: 'legacyFeat-protector' } },
      { key: 'feat-accessory', label: '裝飾', filter: { field: 'type', op: 'eq', value: 'legacyFeat-accessory' } },
    ],
    search: {
      placeholder: '搜尋神器能力…',
      fields: [
        { key: 'name', label: '名稱' },
        { key: 'effect', label: '效果' },
      ],
    },
  },

  'kamigakari-item-consumables': {
    files: ['dat/items-consumable.json'],
    renderer: 'kamigakari_item',
    intro: [
      '透過靈力秘術或愚者黃金所製造出的靈藥、秘藥、一次性咒物和符咒、護符等人造神器，統稱為［消耗品］。',
      '若［消耗品］的［名稱］中記有「×n」，則每使用 1 次， n 的數值就會減少，且會在該數值變為 0 時消滅。<br>若［消耗品］的［名稱］不存在「×n」標記，則只要使用一次之後就會立即消滅。',
    ],
    search: {
      placeholder: '搜尋消耗品…',
      fields: [
        { key: 'name', label: '名稱' },
        { key: 'usage', label: '用途', join: '、', valueMap: USAGE_TEXT },
        { key: 'effect', label: '效果' },
      ],
    },
    sort: CONSUMABLE_SACRAMENT_SORT,
  },

  'kamigakari-item-sacraments': {
    files: ['dat/items-sacrament.json'],
    renderer: 'kamigakari_item',
    intro: [
      '能在超常存在們的日常生活或［戰鬥外］場景中發揮作用的［道具］，統稱為［常備品］。<br>雖然在戰鬥中無法發揮作用，但在追查與超常存在相關的事件時，仍然是不可或缺的。',
    ],
    search: {
      placeholder: '搜尋常備品…',
      fields: [
        { key: 'name', label: '名稱' },
        { key: 'usage', label: '用途', join: '、', valueMap: USAGE_TEXT },
        { key: 'effect', label: '效果' },
      ],
    },
    sort: CONSUMABLE_SACRAMENT_SORT,
  },

  'kamigakari-item-hunter-set': {
    files: ['dat/items-hunter-set.json'],
    renderer: 'kamigakari_item',
    intro: [
      '超常存在們所持有的探索用人造神器或隨身物品全套，稱之為「探索者套裝」。<br>在初次角色創建階段時，可以從「體力型～幸運型」中選擇一個，並獲得其中的全部項目。',
    ],
  },

  'kamigakari-boss-talents': {
    files: ['dat/talents-boss.json'],
    renderer: 'kamigakari_talent',
    intro: ['這裡列出了荒御魂與［BOSS］能夠取得的《BOSS天賦》。'],
    search: {
      placeholder: '搜尋 BOSS 天賦…',
      fields: [
        { key: 'name', label: '名稱' },
        { key: 'effect', label: '效果', stripHtml: true, join: ' ' },
      ],
      keywordMatch: 'and',
      scoped: true,
    },
  },

  'kamigakari-anomalies': {
    files: ['dat/anomalies.json'],
    renderer: 'kamigakari_anomaly',
    intro: ['這裡列出了［法則障礙］的資料卡，包含感官、評級、限制、解除條件與對象，以及特殊傷害、懲罰與其他影響等資訊。'],
    search: {
      placeholder: '搜尋法則障礙…',
      fields: [
        { key: 'name', label: '名稱' },
        { key: 'sense', label: '感官', join: '／', valueMap: { '0': '不需要' } },
        { key: 'requirement', label: '限制' },
        { key: 'dispel', label: '解除' },
        { key: 'target', label: '對象' },
        { key: 'specialDmg', label: '特殊傷害' },
        { key: 'penalty', label: '懲罰' },
        { key: 'fallout.A', label: '其他影響' },
        { key: 'fallout.B' },
        { key: 'desc', label: '說明' },
      ],
      keywordMatch: 'and',
      scoped: true,
    },
  },

  'kamigakari-npc': {
    files: ['dat/npc-cards.json'],
    renderer: 'kamigakari_npc',
    intro: [
      '這個列出了一些這個世界中的重要人物，同時也是點綴故事的配角們 ── NPC。<br>要注意的是，此處記述的情報終究只是他人對該 NPC 的外部評價。<br>GM 可以根據自己的需要，自由地去追加額外設定或變更設定本身。當然，若打算調整設定的話，也最好把這些改動事先向玩家們傳達。',
      'NPC 們在現階段並未設定數據等資料。GM 可以根據需求自行設定 NPC 的數據。<br>此外，由於 NPC 皆不具備［世界干涉等級］，因此只要 PC 不進行干涉，其行動或判定等結果皆由 GM 決定。',
    ],
    search: {
      placeholder: '搜尋 NPC…',
      fields: [
        { key: 'name', label: '名稱' },
        { key: 'occupation', label: '職業' },
        { key: 'ancestry', label: '種族' },
        { key: 'desc', label: '說明', join: ' ' },
      ],
      keywordMatch: 'and',
      scoped: true,
    },
  },
};
