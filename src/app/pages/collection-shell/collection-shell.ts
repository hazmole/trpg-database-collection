import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { CollectionsService } from '../../services/collections.service';
import { CollectionThemeService } from '../../services/collection-theme.service';
import { NavItem } from '../../shared/nav-item/nav-item';

/**
 * 資料站外殼：/#/{name}/** — 左側 navbar（由 collections/{name}/config.json 生成）＋右側頁面。
 * name 由 withComponentInputBinding 自父路由參數綁定。
 *
 * 響應式：≤720px 時目錄收合為左上角按鈕，點擊以 drawer 方式展開。
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NavItem, RouterLink, RouterOutlet],
  selector: 'app-collection-shell',
  styleUrl: './collection-shell.scss',
  templateUrl: './collection-shell.html',
})
export class CollectionShell {
  protected readonly collections = inject(CollectionsService);
  private readonly themes = inject(CollectionThemeService);
  private readonly router = inject(Router);

  readonly name = input.required<string>();

  /** 手機版目錄 drawer 開合（桌機不受影響，目錄恆顯示） */
  protected readonly navOpen = signal(false);

  /** 目前完整路由網址（如 /amadeus/docs/combat-attack），供 navbar 自動展開對應群組 */
  protected readonly routerUrl = signal('');

  constructor() {
    this.collections.load();
    effect((onCleanup) => {
      const name = this.name();
      this.collections.loadConfig(name);
      // collection 自訂樣式表（collections/{name}/style.css，選填）：
      // 切換 collection 或離開資料站（元件銷毀）時自動移除
      onCleanup(this.themes.apply(name));
    });
    // 跳轉完成後：記錄網址（自動展開）＋收合手機版 drawer
    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((event) => {
        this.routerUrl.set(event.urlAfterRedirects);
        this.navOpen.set(false);
      });
  }

  protected readonly toggleNav = () => this.navOpen.update((v) => !v);

  protected readonly meta = computed(() => this.collections.findBySlug(this.name()));
  protected readonly navItems = computed(() => this.collections.configItems(this.name()));
  protected readonly navError = computed(() => this.collections.configError(this.name()));
}
