import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CollectionsService } from '../../services/collections.service';
import { DocumentTitleService } from '../../services/document-title.service';
import { authorizeCollection } from './collection-auth.guard';

/**
 * Collection 密碼驗證頁：/#/auth/{name}（collectionAuthGuard 的跳轉目標）。
 * 密碼固定為 collection 的 slug（{name}）；驗證通過後寫入 localStorage
 * {name}-auth-status = 'true'，並跳回 redirect 參數指向的網址
 * （只接受同 collection 下的路徑，否則回到 collection 首頁）。
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  selector: 'app-collection-auth',
  styleUrl: './collection-auth.scss',
  templateUrl: './collection-auth.html',
})
export class CollectionAuth {
  private readonly collections = inject(CollectionsService);
  private readonly titles = inject(DocumentTitleService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly name = input.required<string>();

  protected readonly passwordEl = viewChild.required<ElementRef<HTMLInputElement>>('password');
  /** 上次送出密碼是否錯誤（重新建立元件時清空） */
  protected readonly showError = signal(false);

  protected readonly title = computed(
    () => this.collections.findBySlug(this.name())?.title ?? this.name(),
  );

  constructor() {
    this.collections.load(); // 分頁標題：collection 顯示名（未載入時以 slug 退化）－ 密碼驗證
    effect(() => this.titles.setCollection(this.title(), '密碼驗證'));
  }

  protected readonly onSubmit = (event: Event): void => {
    event.preventDefault();
    if (this.passwordEl().nativeElement.value.trim() !== this.name()) {
      this.showError.set(true);
      return;
    }
    authorizeCollection(this.name());
    void this.router.navigateByUrl(this.redirectTarget());
  };

  /** 驗證通過後的返回目標：redirect 參數（只接受同 collection 下的路徑），否則 collection 首頁 */
  private redirectTarget(): string {
    const redirect = this.route.snapshot.queryParamMap.get('redirect');
    const home = `/${this.name()}`;
    return redirect?.startsWith(`${home}/`) ? redirect : home;
  }
}