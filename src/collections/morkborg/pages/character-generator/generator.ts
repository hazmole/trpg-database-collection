import {
  ABILITY_META,
  BAD_HABITS,
  BROKEN_BODIES,
  CHARACTER_NAMES,
  CLASS_DEFINITIONS,
  OCCULT_DECOCTIONS,
  OMEN_USES,
  SACRED_SCROLLS,
  STARTING_ARMORS,
  STARTING_WEAPONS,
  TERRIBLE_TRAITS,
  TROUBLING_TALES,
  UNCLEAN_SCROLLS,
  type AbilityKey,
  type CharacterClassSelection,
  type ClassDefinition,
  type ClassId,
  type NamedEntry,
} from './generator-data';

export type {
  AbilityKey,
  CharacterClassSelection,
  ClassDefinition,
  ClassId,
  NamedEntry,
} from './generator-data';

export interface ClassOption {
  id: 'classless' | ClassId;
  name: string;
  tagline: string;
}

export interface AbilityScore {
  key: AbilityKey;
  label: string;
  description: string;
  roll: number;
  formula: string;
  modifier: number;
  isBoosted: boolean;
}

export interface GeneratedWeapon {
  name: string;
  damage: string;
  ammo?: string;
  notes?: string;
  twoHanded: boolean;
}

export interface GeneratedArmor {
  tier: 0 | 1 | 2 | 3;
  name: string;
  damageReduction: string;
  notes: string;
  hasShield: boolean;
}

export interface GeneratedScroll {
  type: '不潔卷軸' | '神聖卷軸';
  name: string;
  description: string;
}

export interface EquipmentItem {
  name: string;
  notes?: string;
  source: 'base' | 'tableA' | 'tableB' | 'tableC' | 'class';
}

export interface CharacterOmens {
  count: number;
  die: string;
  uses: string[];
}

export interface CharacterFlavor {
  terribleTraits: [string, string];
  brokenBody: string;
  badHabit: string;
  troublingTale: string;
}

export interface DecoctionBatch {
  doses: number;
  decoctions: [NamedEntry, NamedEntry];
}

export interface GeneratedCharacter {
  name: string;
  classId: 'classless' | ClassId;
  className: string;
  classTagline: string;
  hp: {
    current: number;
    max: number;
    die: string;
  };
  omens: CharacterOmens;
  silver: number;
  foodDays: number;
  carryCapacity: number;
  abilities: Record<AbilityKey, AbilityScore>;
  weapon: GeneratedWeapon;
  armor: GeneratedArmor;
  equipment: EquipmentItem[];
  scrolls: GeneratedScroll[];
  classOrigin?: {
    title: string;
    text: string;
  };
  classTraits: string[];
  classSpecialTitle?: string;
  classSpecials: NamedEntry[];
  decoctions?: DecoctionBatch;
  flavor: CharacterFlavor;
}

export interface GenerateCharacterOptions {
  classSelection?: CharacterClassSelection;
  boostedAbilities?: [AbilityKey, AbilityKey];
}

export const CLASS_OPTIONS: ClassOption[] = [
  {
    id: 'classless',
    name: '無職業',
    tagline: '不依循特定職業，自選兩項屬性改擲 4D6 捨棄最低骰。',
  },
  ...(Object.values(CLASS_DEFINITIONS) as ClassDefinition[]).map((cls) => ({
    id: cls.id,
    name: cls.name,
    tagline: cls.tagline,
  })),
];

const CLASS_IDS = Object.keys(CLASS_DEFINITIONS) as ClassId[];

function rollDie(sides: number): number {
  return Math.floor(Math.random() * sides) + 1;
}

function rollDice(count: number, sides: number): number[] {
  const rolls: number[] = [];
  for (let i = 0; i < count; i++) {
    rolls.push(rollDie(sides));
  }
  return rolls;
}

function sum(values: number[]): number {
  return values.reduce((acc, val) => acc + val, 0);
}

function pickRandom<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function pickDistinct<T>(items: readonly T[], count: number): T[] {
  const pool = [...items];
  const result: T[] = [];
  while (result.length < count && pool.length > 0) {
    const idx = Math.floor(Math.random() * pool.length);
    result.push(pool.splice(idx, 1)[0]);
  }
  return result;
}

/**
 * Convert a 3D6 (or modified) roll sum into a Mörk Borg ability modifier (-3 to +3).
 */
export function getAbilityModifier(rollSum: number): number {
  if (rollSum <= 4) return -3;
  if (rollSum <= 6) return -2;
  if (rollSum <= 8) return -1;
  if (rollSum <= 12) return 0;
  if (rollSum <= 14) return 1;
  if (rollSum <= 16) return 2;
  return 3;
}

/**
 * Format an ability modifier with explicit sign (e.g. "+2", "±0", "-1").
 */
export function formatModifier(modifier: number): string {
  if (modifier > 0) return `+${modifier}`;
  if (modifier < 0) return `${modifier}`;
  return '±0';
}

function resolveClassId(selection: CharacterClassSelection = 'random'): 'classless' | ClassId {
  if (selection === 'random') {
    return pickRandom(CLASS_IDS);
  }
  return selection;
}

function rollScroll(kind?: 'unclean' | 'sacred'): GeneratedScroll {
  const resolved = kind ?? (rollDie(2) === 1 ? 'unclean' : 'sacred');
  if (resolved === 'unclean') {
    const entry = pickRandom(UNCLEAN_SCROLLS);
    return { type: '不潔卷軸', name: entry.name, description: entry.description };
  }
  const entry = pickRandom(SACRED_SCROLLS);
  return { type: '神聖卷軸', name: entry.name, description: entry.description };
}

function rollOriginForClass(cls: ClassDefinition): { title: string; text: string } {
  if (cls.id === 'occult-herbmaster') {
    const roll = rollDie(8);
    // 1-3 share index 0, 4->1, 5->2, 6->3, 7->4, 8->5
    const index = roll <= 3 ? 0 : roll - 3;
    return { title: cls.originTitle, text: cls.origins[index].text };
  }
  return { title: cls.originTitle, text: pickRandom(cls.origins).text };
}

/**
 * Roll a random character name from the D6 × D8 name table.
 */
export function rerollName(): string {
  return pickRandom(CHARACTER_NAMES);
}

/**
 * Roll all four abilities for a given class (or classless with 2 boosted 4D6-drop-lowest abilities).
 */
export function rerollAbilities(
  classId: 'classless' | ClassId,
  boostedAbilities?: [AbilityKey, AbilityKey],
): Record<AbilityKey, AbilityScore> {
  const cls = classId === 'classless' ? undefined : CLASS_DEFINITIONS[classId];
  const boostedSet = new Set<AbilityKey>(
    classId === 'classless'
      ? (boostedAbilities ?? pickDistinct(ABILITY_META.map((m) => m.key), 2))
      : [],
  );

  const result = {} as Record<AbilityKey, AbilityScore>;

  for (const meta of ABILITY_META) {
    const isBoosted = boostedSet.has(meta.key);
    const classMod = cls?.abilityModifiers[meta.key] ?? 0;

    let rawSum: number;
    let formula: string;

    if (isBoosted) {
      const dice = rollDice(4, 6).sort((a, b) => a - b);
      rawSum = sum(dice.slice(1));
      formula = '4D6 捨最低';
    } else {
      rawSum = sum(rollDice(3, 6)) + classMod;
      formula = classMod > 0 ? `3D6+${classMod}` : classMod < 0 ? `3D6${classMod}` : '3D6';
    }

    result[meta.key] = {
      key: meta.key,
      label: meta.label,
      description: meta.description,
      roll: rawSum,
      formula,
      modifier: getAbilityModifier(rawSum),
      isBoosted,
    };
  }

  return result;
}

/**
 * Roll starting HP (minimum 1) based on class hit die and Toughness modifier.
 */
export function rerollHp(
  classId: 'classless' | ClassId,
  toughnessModifier: number,
): GeneratedCharacter['hp'] {
  const hpDie = classId === 'classless' ? 8 : CLASS_DEFINITIONS[classId].hpDie;
  const max = Math.max(1, rollDie(hpDie) + toughnessModifier);
  return {
    current: max,
    max,
    die: `D${hpDie} + 體質`,
  };
}

/**
 * Roll starting Omens (always included per optional rules).
 */
export function rerollOmen(classId: 'classless' | ClassId): CharacterOmens {
  const omenDie = classId === 'classless' ? 2 : CLASS_DEFINITIONS[classId].omenDie;
  return {
    count: rollDie(omenDie),
    die: `D${omenDie}`,
    uses: [...OMEN_USES],
  };
}

/**
 * Roll character flavor traits (Terrible Traits ×2, Broken Body, Bad Habit, Troubling Tale).
 */
export function rerollTraits(): CharacterFlavor {
  const [traitA, traitB] = pickDistinct(TERRIBLE_TRAITS, 2);
  return {
    terribleTraits: [traitA, traitB],
    brokenBody: pickRandom(BROKEN_BODIES),
    badHabit: pickRandom(BAD_HABITS),
    troublingTale: pickRandom(TROUBLING_TALES),
  };
}

/**
 * Roll a starting weapon respecting class weapon die and scroll restrictions (D6 if carrying a scroll).
 */
export function rerollWeapon(
  classId: 'classless' | ClassId,
  presenceModifier: number,
  hasScroll: boolean,
): GeneratedWeapon {
  const classMaxDie = classId === 'classless' ? 10 : CLASS_DEFINITIONS[classId].weaponDie;
  const effectiveDie = Math.min(classMaxDie, hasScroll ? 6 : 10);
  const template = STARTING_WEAPONS[rollDie(effectiveDie) - 1];

  return {
    name: template.name,
    damage: template.damage,
    ammo: template.ammoType
      ? `${Math.max(1, presenceModifier + 10)} 支${template.ammoType}`
      : undefined,
    notes: template.notes,
    twoHanded: Boolean(template.twoHanded),
  };
}

/**
 * Roll starting armor respecting class armor die, Wretched Royalty heavy-armor reroll, and scroll restrictions.
 */
export function rerollArmor(
  classId: 'classless' | ClassId,
  hasScroll: boolean,
  hasShield = false,
): GeneratedArmor {
  const cls = classId === 'classless' ? undefined : CLASS_DEFINITIONS[classId];
  const classMaxDie = cls ? cls.armorDie : 4;
  let effectiveDie = Math.min(classMaxDie, hasScroll ? 2 : 4);

  if (cls?.rerollHeavyArmor && effectiveDie === 4) {
    effectiveDie = 3;
  }

  const template = STARTING_ARMORS[rollDie(effectiveDie) - 1];
  return {
    tier: template.tier,
    name: template.name,
    damageReduction: template.damageReduction,
    notes: template.notes,
    hasShield,
  };
}

/**
 * Roll starting equipment (waterskin, D4 food days, Table A/B/C items, and any starting scrolls).
 */
export function rerollEquipment(
  classId: 'classless' | ClassId,
  presenceModifier: number,
): {
  foodDays: number;
  equipment: EquipmentItem[];
  scrolls: GeneratedScroll[];
  hasShield: boolean;
} {
  const cls = classId === 'classless' ? undefined : CLASS_DEFINITIONS[classId];
  const illiterate = Boolean(cls?.illiterate);

  const foodDays = rollDie(4);
  const equipment: EquipmentItem[] = [
    { name: '水袋', source: 'base' },
    { name: `食物（${foodDays} 天份）`, source: 'base' },
  ];
  const scrolls: GeneratedScroll[] = [];
  let hasShield = false;

  // Table A (D6)
  const rollA = rollDie(6);
  if (rollA === 3) {
    equipment.push({ name: '背包', notes: '可裝 7 件一般大小的物品', source: 'tableA' });
  } else if (rollA === 4) {
    equipment.push({ name: '麻袋', notes: '可裝 10 件一般大小的物品', source: 'tableA' });
  } else if (rollA === 5) {
    equipment.push({ name: '小推車', notes: '或改選背包／麻袋', source: 'tableA' });
  } else if (rollA === 6) {
    equipment.push({ name: '驢子', notes: '還不賴。或改選背包／麻袋／小推車', source: 'tableA' });
  }

  // Table B (D12) — illiterate classes reroll scroll results (5)
  let rollB = rollDie(12);
  while (illiterate && rollB === 5) {
    rollB = rollDie(12);
  }

  switch (rollB) {
    case 1:
      equipment.push({ name: '30 呎繩索', source: 'tableB' });
      break;
    case 2:
      equipment.push({ name: `${Math.max(1, presenceModifier + 4)} 支火把`, source: 'tableB' });
      break;
    case 3:
      equipment.push({
        name: '提燈與燈油',
        notes: `燈油可燃燒 ${Math.max(1, presenceModifier + 6)} 小時`,
        source: 'tableB',
      });
      break;
    case 4:
      equipment.push({ name: '鎂條', source: 'tableB' });
      break;
    case 5: {
      const scroll = rollScroll('unclean');
      scrolls.push(scroll);
      equipment.push({
        name: `不潔卷軸：${scroll.name}`,
        notes: scroll.description,
        source: 'tableB',
      });
      break;
    }
    case 6:
      equipment.push({ name: '尖針', source: 'tableB' });
      break;
    case 7:
      equipment.push({
        name: `醫療箱（可使用 ${Math.max(1, presenceModifier + 4)} 次）`,
        notes: '止血，消除感染，並恢復 D6 HP',
        source: 'tableB',
      });
      break;
    case 8:
      equipment.push({ name: '金屬銼刀與撬鎖工具', source: 'tableB' });
      break;
    case 9:
      equipment.push({
        name: '捕熊夾',
        notes: '需要通過 DR14 表現檢定才能察覺，D8 傷害',
        source: 'tableB',
      });
      break;
    case 10:
      equipment.push({ name: '炸彈瓶', notes: '密封玻璃瓶，D10 傷害', source: 'tableB' });
      break;
    case 11:
      equipment.push({
        name: `紅色毒藥（${rollDie(4)} 劑量）`,
        notes: '需要通過 DR12 體質檢定，否則受到 D10 傷害',
        source: 'tableB',
      });
      break;
    case 12:
      equipment.push({ name: '銀十字架', source: 'tableB' });
      break;
  }

  // Table C (D12) — illiterate classes reroll scroll results (2)
  let rollC = rollDie(12);
  while (illiterate && rollC === 2) {
    rollC = rollDie(12);
  }

  switch (rollC) {
    case 1:
      equipment.push({
        name: `生命靈藥（${rollDie(4)} 劑量）`,
        notes: '恢復 D6 HP 並消除感染',
        source: 'tableC',
      });
      break;
    case 2: {
      const scroll = rollScroll('sacred');
      scrolls.push(scroll);
      equipment.push({
        name: `神聖卷軸：${scroll.name}`,
        notes: scroll.description,
        source: 'tableC',
      });
      break;
    }
    case 3:
      equipment.push({
        name: '體型小但兇猛的狗',
        notes: 'D6+2 HP，啃咬 D4，只服從你',
        source: 'tableC',
      });
      break;
    case 4:
      equipment.push({
        name: `${rollDie(4)} 隻猴子`,
        notes: '會無視你但愛著你（D4+2 HP，拳打／啃咬 D4）',
        source: 'tableC',
      });
      break;
    case 5:
      equipment.push({ name: '精緻香水', notes: '價值 25 銀幣', source: 'tableC' });
      break;
    case 6:
      equipment.push({
        name: '工具箱',
        notes: '內附 10 根鐵釘、鐵鎚、小鋸子與鑽頭',
        source: 'tableC',
      });
      break;
    case 7:
      equipment.push({ name: '15 呎重鐵鍊', source: 'tableC' });
      break;
    case 8:
      equipment.push({ name: '抓鉤', source: 'tableC' });
      break;
    case 9:
      hasShield = true;
      equipment.push({
        name: '盾牌',
        notes: '-1 HP 傷害，或讓盾牌碎裂以無視一次攻擊',
        source: 'tableC',
      });
      break;
    case 10:
      equipment.push({ name: '撬棍', notes: 'D4 傷害', source: 'tableC' });
      break;
    case 11:
      equipment.push({ name: '豬油', notes: '緊要關頭可充當 5 份餐食', source: 'tableC' });
      break;
    case 12:
      equipment.push({ name: '帳篷', source: 'tableC' });
      break;
  }

  // Esoteric Hermit extra random scroll
  if (cls?.extraRandomScroll) {
    const extra = rollScroll();
    scrolls.push(extra);
    equipment.push({
      name: `${extra.type}：${extra.name}`,
      notes: extra.description,
      source: 'class',
    });
  }

  return { foodDays, equipment, scrolls, hasShield };
}

/**
 * Reroll class-specific origin/memory/event. Returns undefined for classless characters.
 */
export function rerollClassOrigin(
  classId: 'classless' | ClassId,
): GeneratedCharacter['classOrigin'] {
  if (classId === 'classless') return undefined;
  return rollOriginForClass(CLASS_DEFINITIONS[classId]);
}

/**
 * Reroll class-specific starting items/specialties/decoctions.
 */
export function rerollClassSpecials(classId: 'classless' | ClassId): {
  classSpecialTitle?: string;
  classSpecials: NamedEntry[];
  decoctions?: DecoctionBatch;
  extraEquipment: EquipmentItem[];
} {
  if (classId === 'classless') {
    return { classSpecials: [], extraEquipment: [] };
  }

  const cls = CLASS_DEFINITIONS[classId];

  if (classId === 'occult-herbmaster') {
    const [first, second] = pickDistinct(OCCULT_DECOCTIONS, 2);
    return {
      classSpecialTitle: cls.specialTitle,
      classSpecials: [],
      decoctions: {
        doses: rollDie(4),
        decoctions: [first, second],
      },
      extraEquipment: [
        {
          name: '可攜式實驗室',
          notes: '每天可釀造兩種隨機煎劑（共 D4 劑量，24 小時後失效）',
          source: 'class',
        },
      ],
    };
  }

  const chosen = pickDistinct(cls.specials, cls.specialCount);
  const extraEquipment: EquipmentItem[] = [];

  // Gutterborn Scum #2 Dirty Tricks grants lockpicks
  if (classId === 'gutterborn-scum' && chosen.some((entry) => entry.name === '骯髒巧手')) {
    extraEquipment.push({
      name: '撬鎖工具',
      notes: '來自專長「骯髒巧手」',
      source: 'class',
    });
  }

  // Pale One intuitive daily random spell (replaces unusable scrolls)
  if (classId === 'pale-one') {
    const spell = rollScroll();
    extraEquipment.push({
      name: `今日直覺法術：${spell.name}`,
      notes: `${spell.type}（黎明或黃昏替換）｜${spell.description}`,
      source: 'class',
    });
  }

  return {
    classSpecialTitle: cls.specialTitle,
    classSpecials: chosen,
    extraEquipment,
  };
}

/**
 * Generate a complete Mörk Borg player character, always including Omens and flavor traits.
 */
export function generateCharacter(options: GenerateCharacterOptions = {}): GeneratedCharacter {
  const classId = resolveClassId(options.classSelection ?? 'random');
  const cls = classId === 'classless' ? undefined : CLASS_DEFINITIONS[classId];

  const name = rerollName();
  const abilities = rerollAbilities(classId, options.boostedAbilities);
  const presenceMod = abilities.presence.modifier;
  const strengthMod = abilities.strength.modifier;
  const toughnessMod = abilities.toughness.modifier;

  const classOrigin = rerollClassOrigin(classId);
  const classSpecialBundle = rerollClassSpecials(classId);

  const hasStarsAligned =
    classId === 'pale-one' &&
    classSpecialBundle.classSpecials.some((entry) => entry.name === '群星正位');
  const hasFleshWings =
    classId === 'pale-one' &&
    classSpecialBundle.classSpecials.some((entry) => entry.name === '肉膜雙翼');

  const hp = rerollHp(classId, toughnessMod);
  const omens = hasStarsAligned
    ? { count: rollDie(4) + 2, die: 'D4+2', uses: [...OMEN_USES] }
    : rerollOmen(classId);
  const silverDiceCount = cls ? cls.silverDice : 2;
  const silver = sum(rollDice(silverDiceCount, 6)) * 10;
  const carryCapacity = strengthMod + 8;

  const gear = rerollEquipment(classId, presenceMod);
  const hasScroll = gear.scrolls.length > 0;

  const weapon = rerollWeapon(classId, presenceMod, hasScroll);
  const armor = hasFleshWings
    ? {
        tier: 0 as const,
        name: '無護甲',
        damageReduction: '0 級護甲',
        notes: '受「肉膜雙翼」影響無法穿戴任何護甲',
        hasShield: gear.hasShield,
      }
    : rerollArmor(classId, hasScroll, gear.hasShield);

  const equipment = [...gear.equipment, ...classSpecialBundle.extraEquipment];
  const flavor = rerollTraits();

  return {
    name,
    classId,
    className: cls ? cls.name : '無職業',
    classTagline: cls ? cls.tagline : '在末日行走的無名之輩，只憑運氣與掙扎求生。',
    hp,
    omens,
    silver,
    foodDays: gear.foodDays,
    carryCapacity,
    abilities,
    weapon,
    armor,
    equipment,
    scrolls: gear.scrolls,
    classOrigin,
    classTraits: cls ? [...cls.traits] : [],
    classSpecialTitle: classSpecialBundle.classSpecialTitle,
    classSpecials: classSpecialBundle.classSpecials,
    decoctions: classSpecialBundle.decoctions,
    flavor,
  };
}
