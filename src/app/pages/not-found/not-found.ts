import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DocumentTitleService } from '../../services/document-title.service';

/** 無對應路由時的兜底頁面（例如 /#/a/b 這類多層路徑） */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  selector: 'app-not-found',
  styles: [
    `
      :host {
        display: block;
        width: min(1100px, 100% - 2rem);
        margin-inline: auto;
        padding-block: 2rem;
      }

      a {
        text-decoration: underline;
      }
    `,
  ],
  template: `
    <h1>找不到此頁面</h1>
    <p>網址可能有誤，請回到<a routerLink="/">總目錄</a>。</p>
  `,
})
export class NotFound {
  constructor() {
    inject(DocumentTitleService).setSite('找不到頁面'); // 分頁標題：找不到頁面 - {站名}
  }
}
