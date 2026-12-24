import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CollectionMeta, CollectionsService } from '../../services/collections.service';
import { DocumentTitleService } from '../../services/document-title.service';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  selector: 'app-site-home',
  styleUrl: './site-home.scss',
  templateUrl: './site-home.html',
})
export class SiteHome {
  protected readonly collections = inject(CollectionsService);
  private readonly titles = inject(DocumentTitleService);

  constructor() {
    this.collections.load();
    this.titles.setSite();
  }

  protected displayTitle(title: string): string {
    return title.replace(/^秘匿書庫／/, '');
  }

  protected coverSrc(collection: CollectionMeta): string {
    return collection.cover?.trim() || 'no-image.jpg';
  }
}
