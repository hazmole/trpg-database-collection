import { ChangeDetectionStrategy, Component, computed, effect, forwardRef, input, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { CollectionNavItem, isExternalUrl } from '../../services/collections.service';

/**
 * 遞迴渲染 config.json 導覽節點：
 * - member 屬性 → 可展開／收合的群組（點擊標題切換）
 * - url 屬性（http/https 開頭） → 外部連結，另開新分頁
 * - url 屬性（相對路徑） → 實際頁面連結，點擊後更新 URL 並進入對應頁面
 *
 * 群組會依 currentUrl（目前路由網址）自動展開對應位置
 * （自身或任一子孫相符即展開；query／fragment 不參與判定）；
 * 手動點擊後以手動狀態為準，直到下一次頁面（路徑）變化才重置回自動展開邏輯。
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, forwardRef(() => NavItem)],
  selector: 'app-nav-item',
  styleUrl: './nav-item.scss',
  template: `
    @if (item().members) {
      <button
        type="button"
        class="group-toggle"
        style="--depth: 0"
        [style.--depth]="depth()"
        [attr.aria-expanded]="expanded()"
        (click)="toggle()"
      >
        <span class="chevron" [class.open]="expanded()">▶</span>{{ item().title }}
      </button>
      @if (expanded()) {
        <div class="children">
          @for (child of item().members; track $index) {
            <app-nav-item
              [item]="child"
              [base]="base()"
              [depth]="depth() + 1"
              [currentUrl]="currentUrl()"
            />
          }
        </div>
      }
    } @else if (isExternal()) {
      <a
        class="link external"
        [style.--depth]="depth()"
        [href]="item().url"
        target="_blank"
        rel="noopener noreferrer"
        >{{ item().title }}</a
      >
    } @else if (item().url) {
      <a class="link" [style.--depth]="depth()" [routerLink]="link()" routerLinkActive="is-active">{{
        item().title
      }}</a>
    }
  `,
})
export class NavItem {
  readonly item = input.required<CollectionNavItem>();
  readonly base = input.required<string>();
  readonly depth = input(0);
  /** 目前完整路由網址（如 /amadeus/docs/combat-attack）；空字串代表不在任何資料頁。
   *  可能附帶 query／fragment（如分頁參數 ?t=...），比對時一律先剝除 */
  readonly currentUrl = input('');

  /** 僅取路徑部分：分頁等 URL 狀態（?t=xxx）不應影響自動展開判定 */
  private readonly activePath = computed(() => this.currentUrl().split(/[?#]/)[0]);

  /** 使用者手動切換的狀態；null = 尚未手動操作，交給自動展開 */
  private readonly manualExpansion = signal<boolean | null>(null);

  private readonly autoExpanded = computed(() => this.containsUrl(this.item(), this.activePath()));

  protected readonly expanded = computed(() => this.manualExpansion() ?? this.autoExpanded());

  protected readonly isExternal = computed(() => {
    const url = this.item().url;
    return !!url && isExternalUrl(url);
  });

  protected readonly link = computed(() => ['/', this.base(), ...this.item().url!.split('/')]);

  protected readonly toggle = () => this.manualExpansion.set(!this.expanded());

  constructor() {
    // 頁面（路徑）變化時重置手動狀態，讓自動展開重新接管；
    // 僅 query 改變（如切換分頁 ?t=...）代表仍在本頁，不重置
    effect(() => {
      this.activePath();
      this.manualExpansion.set(null);
    });
  }

  /** 節點本身或任一子孫的 url 是否指向目前網址所在頁面 */
  private containsUrl(node: CollectionNavItem, url: string): boolean {
    if (!url) return false;
    if (node.url) {
      if (isExternalUrl(node.url)) return false;
      const path = `/${this.base()}/${node.url}`;
      return url === path || url.startsWith(`${path}/`);
    }
    return (node.members ?? []).some((child) => this.containsUrl(child, url));
  }
}
