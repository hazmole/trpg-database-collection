import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { ParamMap } from '@angular/router';
import {
  AbilityKey,
  AbilityScore,
  CLASS_OPTIONS,
  CharacterClassSelection,
  GeneratedCharacter,
  formatModifier,
  generateCharacter,
} from './generator';

const ABILITY_ORDER: AbilityKey[] = ['strength', 'agility', 'presence', 'toughness'];

/** MÖRK BORG 隨機角色產生器頁面：支援職業選擇、重骰角色、純文字複製與列印。 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [],
  selector: 'app-custom-morkborg-character-generator',
  styleUrl: './character-generator.scss',
  templateUrl: './character-generator.html',
})
export class MorkborgCharacterGeneratorPage {
  readonly name = input.required<string>();
  readonly queryMap = input<ParamMap | null>(null);

  protected readonly classOptions = CLASS_OPTIONS;
  protected readonly classSelection = signal<CharacterClassSelection>('random');
  protected readonly character = signal<GeneratedCharacter>(
    generateCharacter({ classSelection: 'random' }),
  );
  protected readonly copied = signal(false);

  protected readonly abilityList = computed<AbilityScore[]>(() => {
    const abilities = this.character().abilities;
    return ABILITY_ORDER.map((key) => abilities[key]);
  });

  protected readonly hasScroll = computed(() => this.character().scrolls.length > 0);

  protected readonly armorWarning = computed(() => {
    const char = this.character();
    const warnings: string[] = [];
    const scrollBlockedTier = char.classId === 'heretical-priest' ? 3 : 2;
    if (char.armor.tier >= scrollBlockedTier) {
      warnings.push(
        char.classId === 'heretical-priest'
          ? '穿著重型護甲時無法施放不潔或神聖卷軸。'
          : '穿著中/重型護甲時無法施放不潔或神聖卷軸。',
      );
    }
    if (char.weapon.twoHanded && char.armor.hasShield) {
      warnings.push('雙手武器無法與盾牌同時使用。');
    }
    return warnings;
  });

  protected formatMod(modifier: number): string {
    return formatModifier(modifier);
  }

  protected onClassSelectionChange(event: Event): void {
    const select = event.target as HTMLSelectElement;
    const selection = select.value as CharacterClassSelection;
    this.classSelection.set(selection);
    this.character.set(generateCharacter({ classSelection: selection }));
  }

  protected onNameInput(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    this.character.update((char) => ({
      ...char,
      name: inputEl.value,
    }));
  }

  protected rerollAll(): void {
    this.character.set(generateCharacter({ classSelection: this.classSelection() }));
  }

  protected async copyPlainText(): Promise<void> {
    const text = this.buildPlainTextSheet(this.character());
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    this.copied.set(true);
    setTimeout(() => this.copied.set(false), 2000);
  }

  private buildPlainTextSheet(char: GeneratedCharacter): string {
    const lines: string[] = [
      `# ${char.name || '無名之人'}（${char.className}）`,
      `HP：${char.hp.current}/${char.hp.max} | 預兆：${char.omens.count}（${char.omens.die}）`,
      '',
      '## 核心屬性',
      ...ABILITY_ORDER.map((key) => {
        const ab = char.abilities[key];
        return `- ${ab.label}：${formatModifier(ab.modifier)}`;
      }),
      '',
      '## 物品',
      `負重上限：${char.carryCapacity} 件物品`,
      `- ${char.silver} 銀幣`,
      `- ${char.weapon.name}（傷害 ${char.weapon.damage}${char.weapon.twoHanded ? '，雙手' : ''}）${char.weapon.ammo ? `｜${char.weapon.ammo}` : ''}${char.weapon.notes ? `｜${char.weapon.notes}` : ''}`,
      ...(char.armor.tier > 0
        ? [
            `- ${char.armor.name}（減傷 ${char.armor.damageReduction}${char.armor.hasShield ? '，含盾牌' : ''}）${char.armor.notes ? `｜${char.armor.notes}` : ''}`,
          ]
        : char.armor.hasShield
          ? [`- 盾牌（${char.armor.notes || '減傷 -1'}）`]
          : []),
      ...char.equipment.map((item) => `- ${item.name}${item.notes ? `（${item.notes}）` : ''}`),
    ];

    if (char.scrolls.length > 0) {
      for (const scroll of char.scrolls) {
        lines.push(`- [${scroll.type}] ${scroll.name}：${scroll.description}`);
      }
    }

    if (char.decoctions) {
      lines.push(`- ${char.classSpecialTitle ?? '秘教煎劑'}（今日共 ${char.decoctions.doses} 劑量）：`);
      for (const dec of char.decoctions.decoctions) {
        lines.push(`  • ${dec.name}：${dec.description}`);
      }
    }

    lines.push('', `## ${char.className}`, char.classTagline);
    if (char.classOrigin) {
      lines.push('', `${char.classOrigin.title}：${char.classOrigin.text}`);
    }
    lines.push(
      '',
      char.flavor.terribleTraits.join('、'),
      char.flavor.brokenBody,
      char.flavor.badHabit,
      char.flavor.troublingTale,
      '',
      '---',
    );
    for (const trait of char.classTraits) {
      lines.push(`- ${trait}`);
    }
    if (char.classSpecials.length > 0) {
      lines.push(`- ${char.classSpecialTitle ?? '職業特殊能力'}：`);
      for (const sp of char.classSpecials) {
        lines.push(`  • ${sp.name}：${sp.description}`);
      }
    }

    return lines.join('\n');
  }
}
