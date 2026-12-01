import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CollectionsService } from '../../services/collections.service';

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

  constructor() {
    this.collections.load();
  }
}
