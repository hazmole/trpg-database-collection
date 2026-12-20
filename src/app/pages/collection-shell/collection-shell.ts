import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { BookmarkService } from '../../services/bookmark.service';
import { CollectionsService } from '../../services/collections.service';
import { CollectionThemeService } from '../../services/collection-theme.service';
import { BookmarkFab } from '../../shared/bookmarks/bookmark-fab/bookmark-fab';
import { BookmarkModal } from '../../shared/bookmarks/bookmark-modal/bookmark-modal';
import { NavItem } from '../../shared/nav-item/nav-item';

/** Shell layout for /#/{name}/** with sidebar navigation and responsive mobile drawer. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NavItem, RouterLink, RouterOutlet, BookmarkFab, BookmarkModal],
  selector: 'app-collection-shell',
  styleUrl: './collection-shell.scss',
  templateUrl: './collection-shell.html',
})
export class CollectionShell {
  protected readonly collections = inject(CollectionsService);
  private readonly bookmarks = inject(BookmarkService);
  private readonly themes = inject(CollectionThemeService);
  private readonly router = inject(Router);

  readonly name = input.required<string>();

  protected readonly navOpen = signal(false);
  protected readonly routerUrl = signal('');
  protected readonly bookmarkModalOpen = signal(false);
  protected readonly bookmarksEnabled = computed(() => this.bookmarks.isEnabled(this.name()));

  constructor() {
    this.collections.load();
    effect((onCleanup) => {
      const name = this.name();
      this.collections.loadConfig(name);
      onCleanup(this.themes.apply(name));
    });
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
