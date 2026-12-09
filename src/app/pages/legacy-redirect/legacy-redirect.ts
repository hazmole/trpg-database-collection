import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';
import { DocumentTitleService } from '../../services/document-title.service';

/**
 * 解析「舊版路徑」：location.pathname 相對於 base href 路徑的剩餘部分。
 * 新版採 hash 路由（pathname 即 base 路徑本身），回傳 null；
 * 舊版網址（如 /trpg-database-collection/kamigakari/）由 GitHub Pages 的
 * 404.html（index.html 副本）載入應用，main.ts 以此決定改開機重新導向
 * 提示頁（不啟動路由）。參數可注入便於測試（預設取自 DOM）。
 */
export function detectLegacyPathname(
  baseURI: string = document.baseURI,
  pathname: string = window.location.pathname,
): string | null {
  const basePath = new URL(baseURI).pathname;
  if (!pathname.startsWith(basePath)) return null;
  const rest = pathname.slice(basePath.length).replace(/index\.html$/i, '');
  return rest ? `/${rest.replace(/\/+$/, '')}` : null;
}

/**
 * 計算跳轉目標網址，並判斷是否為「僅 hash 不同」。
 * 當目標與目前網址的 pathname 相同（僅 hash 有別）時，瀏覽器會進行
 * 同文件導航（same-document navigation）：只改寫網址、不重新載入文件，
 * 應用也不會以新路由重新開機；此時呼叫端需在 replace() 後再 reload()。
 * 參數可注入便於測試（預設取自 DOM）。
 */
export function resolveJumpTarget(
  path: string,
  baseURI: string = document.baseURI,
  currentHref: string = window.location.href,
): { url: string; hashOnly: boolean } {
  const route = path.replace(/^\/+/, '').replace(/\/+$/, '');
  const url = new URL(`#/${route}`, baseURI).href;
  const target = new URL(url);
  const current = new URL(currentHref);
  const hashOnly = target.origin === current.origin && target.pathname === current.pathname;
  return { url, hashOnly };
}

/**
 * 舊網址重新導向提示頁：告知站點已改用新版 hash 路由網址，
 * 顯示完整新網址（可點擊）並以 3 秒倒數自動跳轉。
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-legacy-redirect',
  styleUrl: './legacy-redirect.scss',
  templateUrl: './legacy-redirect.html',
})
export class LegacyRedirect {
  private readonly titles = inject(DocumentTitleService);

  /** 舊版路徑（如 /kamigakari），由 main.ts 於開機時偵測後傳入 */
  readonly path = input.required<string>();

  /** 新版完整網址（base href + hash 路由），同時作為連結目標 */
  protected readonly newUrl = computed(() => {
    const route = this.path().replace(/^\//, '');
    return new URL(`#/${route}`, document.baseURI).href;
  });

  /** 倒數秒數（歸零後自動跳轉） */
  protected readonly countdown = signal(3);

  constructor() {
    this.titles.setSite('新版網址'); // 分頁標題：新版網址 - {站名}
    interval(1000)
      .pipe(takeUntilDestroyed())
      .subscribe(() => {
        const left = this.countdown() - 1;
        this.countdown.set(left);
        if (left <= 0) this.go();
      });
  }

  /**
   * 執行跳轉：pathname 不同時 replace() 即觸發整份文件重新載入；
   * 僅 hash 不同（同文件導航）時瀏覽器只改寫網址、不載入頁面，
   * 需手動 reload() 讓應用以新網址重新開機。
   */
  private readonly go = (): void => {
    const { url, hashOnly } = resolveJumpTarget(this.path());
    window.location.replace(url);
    if (hashOnly) window.location.reload();
  };
}

/**
 * 舊路徑專用的根元件：main.ts 偵測到舊 pathname 時以它開機
 * （不提供 router），只渲染重新導向提示頁，避免路由初始導航
 * 改寫網址而干擾自動跳轉。
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LegacyRedirect],
  selector: 'app-legacy-root',
  template: `<app-legacy-redirect [path]="path" />`,
})
export class LegacyRedirectRoot {
  protected readonly path = detectLegacyPathname() ?? '/';
}