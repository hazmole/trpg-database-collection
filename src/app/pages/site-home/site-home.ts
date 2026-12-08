import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CollectionsService } from '../../services/collections.service';
import { DocumentTitleService } from '../../services/document-title.service';

/** 總目錄頁：/#/ — 列出所有 collections 的進入點 */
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
    this.titles.setSite(); // 分頁標題：站名（無 collection 語境）
  }
}
