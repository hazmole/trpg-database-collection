import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink, UrlSegment, convertToParamMap } from '@angular/router';
import { NgComponentOutlet } from '@angular/common';
import { EMPTY } from 'rxjs';
import { CollectionsService, findNavItem, isDocUrl } from '../../services/collections.service';
import { DocumentTitleService } from '../../services/document-title.service';
import { DocViewer } from '../../shared/doc-viewer/doc-viewer';
import { resolveCustomComponent } from '../../../collections/_index';

/** collection 首頁固定讀取的 Markdown 檔（位於 collections/{name}/ 下） */
export const HOME_DOC = 'home.md';

/** 頁面類型分流：doc → DocViewer、home（根路徑）→ home.md、custom → 客製化元件、other → 佔位 */
export type CollectionPageKind = 'doc' | 'home' | 'custom' | 'unknown';

/**
 * 資料頁面：/#/{name}/{url}
 * url 為 config.json 導覽節點的 url 屬性（可含多段，例如 doc/combat-attack）。
 *
 * 本元件只依 url／config 節點判斷類型並分流至對應顯示模組：
 * - home（url 為空＝根路徑 /#/{name}）→ DocViewer 固定渲染 home.md，不經 config 導覽
 * - doc → DocViewer（Markdown 渲染＋右側 TOC）
 * - custom（config 節點指定 component）→ 註冊表中的客製化元件
 * - 其他 → 通用佔位提示
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, DocViewer, NgComponentOutlet],
  selector: 'app-collection-page',
  styleUrl: './collection-page.scss',
  templateUrl: './collection-page.html',
})
export class CollectionPage {
  protected readonly collections = inject(CollectionsService);
  private readonly route = inject(ActivatedRoute);
  private readonly titles = inject(DocumentTitleService);

  private readonly paramMap = toSignal(this.route.parent?.paramMap ?? EMPTY, {
    initialValue: convertToParamMap({}),
  });
  private readonly segments = toSignal(this.route.url, {
    initialValue: [] as UrlSegment[],
  });

  /** 全域 query 參數（轉傳給客製化元件；如共通天賦頁的分頁參數 t） */
  protected readonly queryMap = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });

  readonly name = computed(() => this.paramMap().get('name') ?? '');
  readonly url = computed(() =>
    this.segments()
      .map((s) => s.path)
      .join('/'),
  );

  protected readonly meta = computed(() => this.collections.findBySlug(this.name()));
  protected readonly navItems = computed(() => this.collections.configItems(this.name()));
  protected readonly navError = computed(() => this.collections.configError(this.name()));
  protected readonly item = computed(() => findNavItem(this.navItems() ?? [], this.url()));

  /** home 頁固定讀取的 Markdown 檔名 */
  protected readonly homeDoc = HOME_DOC;

  protected readonly kind = computed<CollectionPageKind>(() => {
    const url = this.url();
    if (url === '') return 'home'; // 根路徑 /#/{name}
    if (isDocUrl(url)) return 'doc';
    if (this.item()?.component) return 'custom'; // config 指定客製化元件
    return 'unknown';
  });

  /** 解析客製化頁面元件（component 未註冊時為 undefined，由模板顯示佔位） */
  protected readonly customType = computed(() => resolveCustomComponent(this.item()?.component));

  constructor() {
    // 瀏覽器分頁標題：「{collection 顯示名} - {頁面名}」（格式見 DocumentTitleService）。
    // meta／item 均為 reactive：index.json／config.json 載入完成後會自動從
    // slug／無頁面名更新為正式標題；collection 首頁（根路徑）無導覽節點，只顯示 collection 名。
    effect(() => {
      this.titles.setCollection(this.meta()?.title ?? this.name(), this.item()?.title);
    });
  }
}

