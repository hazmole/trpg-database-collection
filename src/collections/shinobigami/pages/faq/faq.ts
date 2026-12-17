import { ChangeDetectionStrategy, Component, computed, inject, input, resource } from '@angular/core';
import { ParamMap } from '@angular/router';
import { DataFilesService, describeDataError } from '../../../../app/services/data-files.service';
import { DataSearch, DataSort, DataViewer } from '../../../../app/shared/data-viewer/data-viewer';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DataViewer],
  selector: 'app-custom-shinobigami-faq',
  templateUrl: './faq.html',
})
export class ShinobigamiFaqPage {
  readonly name = input.required<string>();
  readonly queryMap = input<ParamMap | null>(null);

  private readonly srcFiles = ['dat/faq.json'];
  private readonly dataFiles = inject(DataFilesService);

  protected readonly files = resource({
    params: () => ({ name: this.name(), srcFiles: this.srcFiles }),
    loader: ({ params, abortSignal }) =>
      this.dataFiles.loadAll(
        params.srcFiles.map((file) => `collections/${params.name}/${file}`),
        abortSignal,
      ),
  });

  protected readonly items = computed(() => this.files.value() ?? []);
  protected readonly errorText = computed(() => describeDataError(this.files.error()));

  protected readonly searchCfg: DataSearch = {
    placeholder: '搜尋問題…',
    fields: [{ key: 'q', label: '問題' }],
  };
  protected readonly sortCfg: DataSort = {
    fields: [{ key: 'q', label: '問題' }],
    default: { key: 'q', order: 'asc' },
  };
}
