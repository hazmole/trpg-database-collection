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
import { useCollectionFiles, useQueryTab } from '../../../../app/shared/utils/collection-page-helpers';

interface ClassEntry {
  key?: string;
  label?: string;
  file?: string;
}

/** MÖRK BORG 可選職業頁面：由 `dat/classes.json` 註冊職業清單，開頭顯示角色創建說明，下方以分頁渲染對應的 `.md`。 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SelectTab],
  selector: 'app-custom-morkborg-classes',
  styleUrl: './classes.scss',
  templateUrl: './classes.html',
})
export class MorkborgClassesPage {
  readonly name = input.required<string>();
  readonly queryMap = input<ParamMap | null>(null);

  private readonly markdown = inject(MarkdownService);
  private readonly docBody = viewChild<ElementRef<HTMLElement>>('docBody');

  private readonly registry = useCollectionFiles(this.name, ['dat/classes.json']);

  private readonly entries = computed(() =>
    (this.registry.items() as ClassEntry[]).filter(
      (entry): entry is Required<ClassEntry> =>
        Boolean(entry.key && entry.label && entry.file),
    ),
  );

  protected readonly tabs = computed<SelectTabItem[]>(() =>
    this.entries().map(({ key, label }) => ({ key, label })),
  );

  protected readonly tab = useQueryTab(this.queryMap, {
    param: 'tab',
    tabs: this.tabs,
  });

  private readonly activeFile = computed(() => {
    const key = this.tab.active();
    return this.entries().find((e) => e.key === key)?.file ?? '';
  });

  private readonly docResource = resource({
    params: () => ({ slug: this.name(), file: this.activeFile() }),
    loader: async ({ params: { slug, file }, abortSignal }) => {
      if (!file) return '';
      const res = await fetch(`collections/${slug}/${file}`, { signal: abortSignal });
      if (!res.ok) throw new Error(`載入 ${file} 失敗：HTTP ${res.status}`);
      return res.text();
    },
  });

  protected readonly loading = computed(
    () => this.registry.loading() || this.docResource.isLoading(),
  );

  protected readonly error = computed(() => {
    const regErr = this.registry.error();
    if (regErr) return regErr;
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
        table.querySelectorAll('thead tr th').forEach((th, idx) => {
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
