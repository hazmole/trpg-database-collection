import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { DataItem, DataRenderer } from '../../../app/shared/renderers/data-renderer';

/** 用途代碼→顯示文字（sample item-renderer.js getUsageText 之 UsageTextMap）；未見代碼原樣顯示 */
const USAGE_TEXT: Record<string, string> = {
  other: '其他',
  enchantment: '法則障礙',
  rest: '小休',
  'rest-meal': '小休(用餐)',
  'rest-prepare': '小休(準備)',
  'rest-sleep': '小休(睡眠)',
};

/** 持握／部位代碼→顯示文字（sample getEquipmentText 之 EquipTextMap）；未見代碼原樣顯示 */
const EQUIP_TEXT: Record<string, string> = {
  'one-hand': '單手',
  'two-hand': '雙手',
  versatile: '單雙手',
  head: '頭',
  back: '背',
  waist: '腰',
  hand: '手',
  feet: '足',
};

/** 武器／防具辨識關鍵字（sample isWeapon／isProtector：type 第二段比對） */
const WEAPON_KEYWORDS = ['劍', '槍', '斧', '錘', '射擊', '魔法'];
const PROTECTOR_KEYWORDS = ['鎧', '盾'];

/**
 * usage 欄→中文顯示文字（陣列逐項轉換以、相接；單字串視成一項）。
 * 供頁面層做搜尋／排序欄位（usage 原始值為英文代碼，直接排序會照代碼字母序）；
 * 渲染器本身仍從原始 usage 轉義，不受此影響。
 */
export function kamigakariItemUsageText(usage: unknown): string {
  if (usage == null) return '';
  const list = Array.isArray(usage) ? usage : [usage];
  return list.map((u) => USAGE_TEXT[String(u)] ?? String(u)).join('、');
}

/**
 * equip 欄→中文顯示文字（陣列逐項轉換以、相接；單字串視成一項）。
 * 供頁面層做搜尋／排序欄位（equip 原始值為英文部位代碼，直接排序會照代碼字母序）；
 * 渲染器本身仍從原始 equip 轉義，不受此影響。
 */
export function kamigakariItemEquipText(equip: unknown): string {
  if (equip == null) return '';
  const list = Array.isArray(equip) ? equip : [equip];
  return list.map((e) => EQUIP_TEXT[String(e)] ?? String(e)).join('、');
}

/**
 * 《神話創世》道具 renderer（註冊名 `kamigakari_item`）。
 * 逐項移植 sample/item-renderer.js（CustomParser.item）：
 * - TitleCell：tag＝getCategoryText（type 代碼轉中文標籤）、title＝getName
 *   （火器※／武器追加效果◇前綴，無前綴時 IndentSpace 縮排；名稱逾 8 字縮為 0.9em）；
 * - 卡面主題色＝getCategoryColorTheme（武器／防具／裝飾专属色，其餘取 type 首段）；
 * - 欄位卡（BlockCell）依 category 分派（sample getDOMs）：
 *   upgrade＝效果值＋價格；weapon＝限制／持握／命中发动／伤害／行動值／價格＋屬性標籤與效果；
 *   protector＝限制／持握／迴避／行動值／裝甲／結界／價格＋效果；accessory＝部位／價格＋效果；
 *   sacrament／consumable＝用途／價格＋效果；hunterset＝常備品＋消耗品清單；legacyFeat＝僅效果；
 * - 神成神器（type 首段 legacy）另附展開按鈕＋神器能力細節（sample 的 onclick 全域 ToggleUtils
 *   改為元件內 signal 狀態）。
 * 欄名（用途／價格…）由樣式 :before 產生。缺欄一律以空字串處理，不顯示 null／undefined。
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-data-item-kamigakari-item',
  styleUrl: './kamigakari-item.scss',
  templateUrl: './kamigakari-item.html',
})
export class KamigakariItemRenderer implements DataRenderer {
  readonly item = input.required<DataItem>();

  /** 神成神器能力細節是否展開（sample 以 onclick ToggleUtils.click 切換，這裡改元件內狀態） */
  protected readonly legacyExpanded = signal(false);

  // ── type 判別（sample initItemRef／is* 系列） ──

  private readonly typeParts = computed(() => this.str('type').split('-'));

  protected readonly isWeapon = computed(
    () => this.typeParts().length >= 2 && WEAPON_KEYWORDS.includes(this.typeParts()[1] ?? ''),
  );

  protected readonly isProtector = computed(
    () => this.typeParts().length >= 2 && PROTECTOR_KEYWORDS.includes(this.typeParts()[1] ?? ''),
  );

  protected readonly isAccessory = computed(() => this.typeParts()[1] === '裝飾');

  protected readonly isLegacy = computed(() => this.typeParts()[0] === 'legacy');

  protected readonly isWeaponUpgrade = computed(() => this.typeParts()[0] === 'upgrade');

  /** 魔法武器：type 含「魔法」（決定命中／發動與物Ｄ／魔Ｄ欄名） */
  protected readonly isMagicWeapon = computed(() => this.str('type').includes('魔法'));

  /** 主體渲染分支（sample itemRef.category）：神成神器依武器类分支，其餘取 type 首段 */
  protected readonly category = computed(() => {
    if (this.isLegacy()) {
      if (this.isWeapon()) return 'weapon';
      if (this.isProtector()) return 'protector';
      if (this.isAccessory()) return 'accessory';
      return 'unknown';
    }
    return this.typeParts()[0] ?? '';
  });

  /** 卡面主題色 class（sample getCategoryColorTheme） */
  protected readonly theme = computed(() => {
    if (this.isWeapon()) return 'weapon';
    if (this.isProtector()) return 'protector';
    if (this.isAccessory()) return 'accessory';
    return this.typeParts()[0] ?? '';
  });

  // ── TitleCell ──

  /** 道具名（缺欄為空字串） */
  protected readonly name = computed(() => this.str('name'));

  /** 名稱逾 8 字 → 0.9em（sample titleModifyStyle 之 inline style） */
  protected readonly nameFontSize = computed(() =>
    this.name().length > 8 ? '0.9em' : null,
  );

  /** 名稱前綴（sample getNameDOM）：火器武器※；武器追加效果 value≤2 整數◇；否則空白佔位 */
  protected readonly namePrefix = computed(() => {
    const rec = this.item();
    if (this.isWeapon() && rec['isFirearm']) return '※';
    if (this.isWeaponUpgrade()) {
      const value = rec['value'];
      if (typeof value === 'number' && Number.isInteger(value) && value <= 2) return '◇';
    }
    return '';
  });

  /** 類別標籤（sample getCategoryText）：type 代碼轉中文標籤後以 - 相接 */
  protected readonly categoryText = computed(() => {
    const parts = [...this.typeParts()];
    switch (parts[0]) {
      case 'weapon':
        parts[0] = '武器';
        break;
      case 'protector':
        parts[0] = '防具';
        break;
      case 'accessory':
        parts[0] = '裝飾';
        break;
      case 'consumable':
        parts[0] = '消耗品';
        break;
      case 'sacrament':
        parts[0] = '常備品';
        break;
      case 'hunterset':
        parts[0] = '探索者套裝';
        break;
      case 'legacy':
        parts[0] = '神成神器';
        break;
      case 'legacyFeat':
        parts[0] = '神器能力';
        switch (parts[1]) {
          case 'common':
            parts[1] = '共通';
            break;
          case 'weapon':
            parts[1] = '武器';
            break;
          case 'protector':
            parts[1] = '防具';
            break;
          case 'accessory':
            parts[1] = '裝飾';
            break;
        }
        break;
      case 'upgrade':
        parts[0] = '追加效果';
        break;
    }
    return parts.join('-');
  });

  // ── 欄位文字 ──

  /** 價格（sample getCostText）：0→無、'-'→非賣品、整數→NG、其餘原樣；缺欄為空字串 */
  protected readonly costText = computed(() => {
    const cost = this.item()['cost'];
    if (cost == null || cost === '') return '';
    if (cost === 0) return '無';
    if (!cost || cost === '-') return '非賣品';
    if (Number.isInteger(cost)) return `${cost}G`;
    return String(cost);
  });

  /** 用途（sample getUsageText）：逐項轉中文，每項一列 */
  protected readonly usageLines = computed(() => {
    const usage = this.item()['usage'];
    if (usage == null) return [];
    const list = Array.isArray(usage) ? usage : [usage];
    return list.map((u) => USAGE_TEXT[String(u)] ?? String(u));
  });

  /** 限制（sample getRequireText）：空陣列→『-』；多項每列一筆、次項以 / 起首（join('<br>/')） */
  protected readonly requireLines = computed(() => {
    const req = this.item()['require'];
    if (!Array.isArray(req) || req.length === 0) return ['-'];
    return req.map((r, i) => (i === 0 ? String(r ?? '') : `/${String(r ?? '')}`));
  });

  /** 持握／部位（sample getEquipmentText）：代碼轉中文，多項以、相接 */
  protected readonly equipText = computed(() => {
    const equip = this.item()['equip'];
    if (equip == null) return '';
    const list = Array.isArray(equip) ? equip : [equip];
    return list.map((e) => EQUIP_TEXT[String(e)] ?? String(e)).join('、');
  });

  /** 是否單双手武器（傷害／行動值欄改用較小字級） */
  protected readonly isVersatile = computed(() => this.item()['equip'] === 'versatile');

  /** 效果（sample getEffectText）：陣列逐項、字串依換行拆行，每行一列 */
  protected readonly effectLines = computed(() => {
    const value = this.item()['effect'];
    if (value == null) return [];
    const list = Array.isArray(value) ? value : String(value).split('\n');
    return list.map((entry) => String(entry ?? ''));
  });

  /** 追加效果值（sample upgrade 分支：value 原樣顯示） */
  protected readonly valueText = computed(() => {
    const value = this.item()['value'];
    return value == null ? '' : String(value);
  });

  /** 命中欄名（魔法武器→發動 state-mgchit，其餘→命中 state-phyhit） */
  protected readonly hitLabel = computed(() =>
    this.isMagicWeapon() ? 'state-mgchit' : 'state-phyhit',
  );

  /** 傷害欄名（魔法武器→魔Ｄ，其餘→物Ｄ） */
  protected readonly dmgLabel = computed(() =>
    this.isMagicWeapon() ? 'state-mgcdmg' : 'state-phydmg',
  );

  /** 命中修正 */
  protected readonly hitText = computed(() => this.modifierText(this.item()['hit']));

  /** 傷害（sample getDamageText）：火器以括號原樣顯示，其餘走修正值格式；多項以 / 相接 */
  protected readonly dmgText = computed(() => {
    const dmg = this.item()['dmg'];
    const arr = Array.isArray(dmg) ? dmg : [dmg];
    const firearm = !!this.item()['isFirearm'];
    return arr
      .map((value) => (firearm ? `(${value ?? ''})` : this.modifierText(value)))
      .join('/');
  });

  /** 行動值（sample getModifierTexts）：多項時 0 也顯示 +0；以 / 相接 */
  protected readonly speedText = computed(() => this.modifierTexts(this.item()['spd']));

  /** 迴避修正 */
  protected readonly evadeText = computed(() => this.modifierText(this.item()['evd']));

  /** 裝甲修正 */
  protected readonly phyArmorText = computed(() => this.modifierText(this.item()['phyArmor']));

  /** 結界修正 */
  protected readonly mgcArmorText = computed(() => this.modifierText(this.item()['mgcArmor']));

  /** 武器屬性標籤（sample getWeaponProperty）：距離／對象有值即顯示，抵抗／屬性／階級有值才顯示 */
  protected readonly propertyTags = computed(() => {
    const property = this.item()['property'];
    if (!property || typeof property !== 'object') return [];
    const rec = property as Record<string, unknown>;
    const tags: string[] = [];
    if (rec['range'] != null) tags.push(`距離：${String(rec['range'])}`);
    if (rec['target'] != null) tags.push(`對象：${String(rec['target'])}`);
    if (rec['resist']) tags.push(`抵抗：${String(rec['resist'])}`);
    if (rec['elemental']) tags.push(`屬性：${String(rec['elemental'])}`);
    if (rec['rank']) tags.push(`階級：${String(rec['rank'])}`);
    return tags;
  });

  /** 探索者套裝：常備品清單（sacrament 陣列逐筆 name／effect） */
  protected readonly hunterSacraments = computed(() => this.nameEffectRows('sacrament'));

  /** 探索者套裝：消耗品清單（consumable 陣列逐筆 name／effect） */
  protected readonly hunterConsumables = computed(() => this.nameEffectRows('consumable'));

  /** 神成神器能力清單（upgrades 陣列：Lv／費用（0→免費）／效果） */
  protected readonly legacyUpgrades = computed(() => {
    const upgrades = this.item()['upgrades'];
    if (!Array.isArray(upgrades)) return [];
    return upgrades.map((entry) => {
      const rec = entry && typeof entry === 'object' ? (entry as Record<string, unknown>) : {};
      const cost = rec['cost'];
      return {
        lvl: rec['lvl'] == null ? '' : String(rec['lvl']),
        costText: cost === 0 ? '免費' : `${cost ?? ''}G`,
        effect: rec['effect'] == null ? '' : String(rec['effect']),
      };
    });
  });

  protected toggleLegacy(): void {
    this.legacyExpanded.update((value) => !value);
  }

  // ── 內部工具 ──

  private str(key: string): string {
    const value = this.item()[key];
    return value == null ? '' : String(value);
  }

  /** 修正值文字（sample getModifierText）：0 且非多項→『-』；非負加 + 號 */
  private modifierText(num: unknown, remainZero = false): string {
    const value = Number(num);
    if (Number.isNaN(value)) return '';
    if (value === 0 && !remainZero) return '-';
    return value >= 0 ? `+${value}` : `${value}`;
  }

  /** 修正值清單（sample getModifierTexts）：多項時 0 顯示 +0；以 / 相接 */
  private modifierTexts(values: unknown): string {
    const arr = Array.isArray(values) ? values : [values];
    const isMultiple = arr.length > 1;
    return arr.map((value) => this.modifierText(value, isMultiple)).join('/');
  }

  /** name／effect 列清單（hunterset 的 sacrament／consumable 陣列用） */
  private nameEffectRows(key: string): { name: string; effect: string }[] {
    const list = this.item()[key];
    if (!Array.isArray(list)) return [];
    return list.map((entry) => {
      const rec = entry && typeof entry === 'object' ? (entry as Record<string, unknown>) : {};
      return {
        name: rec['name'] == null ? '' : String(rec['name']),
        effect: rec['effect'] == null ? '' : String(rec['effect']),
      };
    });
  }
}