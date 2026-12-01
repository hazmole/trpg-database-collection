import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** 無對應路由时的兜底頁面（例如 /#/a/b 這類多層路徑） */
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
export class NotFound {}
