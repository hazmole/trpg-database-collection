import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  resource,
  viewChild,
} from '@angular/core';
import { ParamMap } from '@angular/router';
import { MarkdownService } from '../../../../app/services/markdown.service';
import { SelectTab, SelectTabItem } from '../../../../app/shared/select-tab/select-tab';
import { useQueryTab } from '../../../../app/shared/utils/collection-page-helpers';

type RandomTabKey =
  | 'names'
  | 'occult-treasures'
  | 'traps'
  | 'weather'
  | 'corpse-plundering'
  | 'basilisk-demands'
  | 'adventure-hooks'
  | 'dungeon-gen';

const RANDOM_TABS: SelectTabItem[] = [
  { key: 'names', label: '姓名' },
  { key: 'occult-treasures', label: '秘術奇物' },
  { key: 'traps', label: '陷阱與惡意機關' },
  { key: 'weather', label: '天氣' },
  { key: 'corpse-plundering', label: '搜刮屍體' },
  { key: 'basilisk-demands', label: '雙頭蛇怪之索求' },
  { key: 'adventure-hooks', label: '冒險理由' },
  { key: 'dungeon-gen', label: '隨機地城' },
];

/** MÖRK BORG 隨機表格分頁元件：依分頁直接載入並渲染 `dat/randtb-<tab>.md`，並以 URL 參數同步分頁。 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SelectTab],
  selector: 'app-custom-morkborg-random-tables',
  styleUrl: './random-tables.scss',
  templateUrl: './random-tables.html',
})
export class MorkborgRandomTablesPage {
  readonly name = input.required<string>();
  readonly queryMap = input<ParamMap | null>(null);

  private readonly markdown = inject(MarkdownService);
  private readonly docBody = viewChild<ElementRef<HTMLElement>>('docBody');

  protected readonly tabs = RANDOM_TABS;
  protected readonly tab = useQueryTab<RandomTabKey>(this.queryMap, {
    param: 'tab',
    tabs: RANDOM_TABS,
    defaultKey: 'names',
  });

  private readonly docResource = resource({
    params: () => ({ slug: this.name(), tab: this.tab.active() }),
    loader: async ({ params: { slug, tab }, abortSignal }) => {
      const file = `dat/randtb-${tab}.md`;
      const res = await fetch(`collections/${slug}/${file}`, { signal: abortSignal });
      if (!res.ok) throw new Error(`載入 ${file} 失敗：HTTP ${res.status}`);
      return res.text();
    },
  });

  protected readonly loading = computed(() => this.docResource.isLoading());
  protected readonly error = computed(() => {
    const err = this.docResource.error();
    return err ? (err instanceof Error ? err.message : String(err)) : null;
  });

  protected readonly activeHtml = computed(() => {
    const md = this.docResource.value();
    return md ? this.markdown.render(md).html : null;
  });

  constructor() {
    afterRenderEffect(() => {
      this.activeHtml();
      const host = this.docBody()?.nativeElement;
      if (!host) return;
      host.querySelectorAll('table').forEach((table) => {
        const headers = table.querySelectorAll('thead tr th');
        table.classList.toggle('wide-table', headers.length >= 3);
        headers.forEach((th, idx) => {
          if (/^D\d+$/i.test((th.textContent ?? '').trim())) {
            th.classList.add('dice-col');
            table.querySelectorAll(`tbody tr td:nth-child(${idx + 1})`).forEach((td) => {
              td.classList.add('dice-col');
            });
          }
        });
      });
    });
  }
}
