import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink, UrlSegment, convertToParamMap } from '@angular/router';
import { NgComponentOutlet } from '@angular/common';
import { EMPTY } from 'rxjs';
import { CollectionsService, findNavItem, isDocUrl } from '../../services/collections.service';
import { DocumentTitleService } from '../../services/document-title.service';
import { DocViewer } from '../../shared/doc-viewer/doc-viewer';
import { DataPage } from '../data-page/data-page';
import { resolveCustomComponent, resolveDataPage } from '../../../collections/_index';

export const HOME_DOC = 'home.md';

export type CollectionPageKind = 'doc' | 'home' | 'data' | 'custom' | 'unknown';

/** Dispatches /#/{name}/{url} to DocViewer, DataPage, or a registered custom component. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, DocViewer, DataPage, NgComponentOutlet],
  selector: 'app-collection-page',
  styleUrl: './collection-page.scss',
  templateUrl: './collection-page.html',
})
export class CollectionPage {
  protected readonly collections = inject(CollectionsService);
  private readonly route = inject(ActivatedRoute);
  private readonly titles = inject(DocumentTitleService);

  private readonly paramMap = toSignal(this.route.parent?.paramMap ?? EMPTY, {
    initialValue: convertToParamMap({}),
  });
  private readonly segments = toSignal(this.route.url, {
    initialValue: [] as UrlSegment[],
  });

  protected readonly queryMap = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });

  readonly name = computed(() => this.paramMap().get('name') ?? '');
  readonly url = computed(() =>
    this.segments()
      .map((s) => s.path)
      .join('/'),
  );

  protected readonly meta = computed(() => this.collections.findBySlug(this.name()));
  protected readonly navItems = computed(() => this.collections.configItems(this.name()));
  protected readonly navError = computed(() => this.collections.configError(this.name()));
  protected readonly item = computed(() => findNavItem(this.navItems() ?? [], this.url()));

  protected readonly homeDoc = HOME_DOC;

  protected readonly kind = computed<CollectionPageKind>(() => {
    const url = this.url();
    if (url === '') return 'home';
    if (isDocUrl(url)) return 'doc';
    if (this.item()?.data) return 'data';
    if (this.item()?.component) return 'custom';
    return 'unknown';
  });

  protected readonly customType = computed(() => resolveCustomComponent(this.item()?.component));
  protected readonly dataConfig = computed(() => resolveDataPage(this.item()?.data));

  constructor() {
    effect(() => {
      const meta = this.meta();
      this.titles.setCollection(meta?.title ?? this.name(), this.item()?.title, {
        description: meta?.description,
        themeColor: meta?.accent,
      });
    });
  }
}
