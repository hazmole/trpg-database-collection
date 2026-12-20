import { NgComponentOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  Type,
  computed,
  inject,
  input,
  output,
  resource,
  signal,
} from '@angular/core';
import { BookmarkService } from '../../../services/bookmark.service';
import { DataFilesService, describeDataError } from '../../../services/data-files.service';
import { matchesDataFilter } from '../../../pages/data-page/data-page';
import { filterByTerms, parseSearchTerms } from '../../data-viewer/search';
import { DataItem, DataRenderer } from '../../renderers/data-renderer';
import { resolveRenderer } from '../../renderers/registry';
import { BookmarkCategoryConfig } from '../bookmark.types';

const MAX_SEARCH_RESULTS = 30;

export interface SavedBookmarkGroup {
  category: BookmarkCategoryConfig;
  rendererType: Type<DataRenderer>;
  items: { id: string; data: DataItem | null }[];
}

export interface SearchResultEntry {
  category: BookmarkCategoryConfig;
  rendererType: Type<DataRenderer>;
  id: string;
  data: DataItem;
}

/** Modal dialog for viewing saved bookmarks by collection-defined category order and searching items to add. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgComponentOutlet],
  selector: 'app-bookmark-modal',
  styleUrl: './bookmark-modal.scss',
  templateUrl: './bookmark-modal.html',
})
export class BookmarkModal {
  readonly collection = input.required<string>();
  readonly close = output<void>();

  private readonly bookmarks = inject(BookmarkService);
  private readonly dataFiles = inject(DataFilesService);

  protected readonly mode = signal<'saved' | 'search'>('saved');
  protected readonly searchCategory = signal<string>('all');
  protected readonly searchQuery = signal<string>('');
  protected readonly armedDragKey = signal<string | null>(null);
  protected readonly dragging = signal<{ categoryKey: string; id: string } | null>(null);
  protected readonly dragOver = signal<{ categoryKey: string; id: string } | null>(null);

  private overlayPointerDown = false;

  protected readonly config = computed(() => this.bookmarks.getConfig(this.collection()));
  protected readonly categories = computed(() => this.config()?.categories ?? []);
  protected readonly entries = computed(() => this.bookmarks.entries(this.collection()));

  /** Loads JSON files on demand: only categories with saved items in 'saved' mode, or selected categories in 'search' mode. */
  private readonly neededFiles = computed(() => {
    const cats = this.categories();
    let targetCats: BookmarkCategoryConfig[];
    if (this.mode() === 'search') {
      const filterKey = this.searchCategory();
      targetCats = filterKey === 'all' ? cats : cats.filter((c) => c.key === filterKey);
    } else {
      const activeKeys = new Set(this.entries().map((e) => e.categoryKey));
      targetCats = cats.filter((c) => activeKeys.has(c.key));
    }
    const files = new Set<string>();
    for (const cat of targetCats) {
      for (const f of cat.files) files.add(f);
    }
    return [...files];
  });

  protected readonly fileResource = resource({
    params: () => ({ name: this.collection(), files: this.neededFiles() }),
    loader: async ({ params, abortSignal }) => {
      const map = new Map<string, DataItem[]>();
      await Promise.all(
        params.files.map(async (file) => {
          const rows = await this.dataFiles.load(`collections/${params.name}/${file}`, abortSignal);
          map.set(file, rows);
        }),
      );
      return map;
    },
  });

  protected readonly loading = computed(() => this.fileResource.isLoading());
  protected readonly errorText = computed(() => describeDataError(this.fileResource.error()));

  /** Resolves saved bookmarks grouped in the exact order of `config.categories`. */
  protected readonly savedGroups = computed<SavedBookmarkGroup[]>(() => {
    const cats = this.categories();
    const entries = this.entries();
    const fileMap = this.fileResource.value();
    const groups: SavedBookmarkGroup[] = [];

    for (const cat of cats) {
      const catEntries = entries.filter((e) => e.categoryKey === cat.key);
      if (catEntries.length === 0) continue;

      const byId = new Map<string, DataItem>();
      if (fileMap) {
        for (const file of cat.files) {
          for (const item of fileMap.get(file) ?? []) {
            if (!matchesDataFilter(item, cat.filter)) continue;
            const id = this.bookmarks.itemId(cat, item);
            if (id && !byId.has(id)) byId.set(id, item);
          }
        }
      }

      groups.push({
        category: cat,
        rendererType: resolveRenderer(cat.renderer),
        items: catEntries.map((e) => ({ id: e.id, data: byId.get(e.id) ?? null })),
      });
    }
    return groups;
  });

  /** Filters items across selected categories in search-to-add mode. */
  protected readonly searchResults = computed<{ items: SearchResultEntry[]; total: number }>(() => {
    if (this.mode() !== 'search') return { items: [], total: 0 };
    const fileMap = this.fileResource.value();
    if (!fileMap) return { items: [], total: 0 };

    const cats = this.categories();
    const selectedKey = this.searchCategory();
    const targetCats = selectedKey === 'all' ? cats : cats.filter((c) => c.key === selectedKey);
    const q = this.searchQuery();

    const matched: SearchResultEntry[] = [];
    for (const cat of targetCats) {
      const seen = new Set<string>();
      const pool: DataItem[] = [];
      for (const file of cat.files) {
        for (const item of fileMap.get(file) ?? []) {
          if (!matchesDataFilter(item, cat.filter)) continue;
          const id = this.bookmarks.itemId(cat, item);
          if (!id || seen.has(id)) continue;
          seen.add(id);
          pool.push(item);
        }
      }

      const terms = parseSearchTerms(q, cat.search);
      const filtered = filterByTerms(pool, terms, cat.search);
      const rendererType = resolveRenderer(cat.renderer);

      for (const item of filtered) {
        matched.push({
          category: cat,
          rendererType,
          id: this.bookmarks.itemId(cat, item),
          data: item,
        });
      }
    }

    return {
      total: matched.length,
      items: matched.slice(0, MAX_SEARCH_RESULTS),
    };
  });

  protected readonly maxResults = MAX_SEARCH_RESULTS;

  protected isBookmarked(categoryKey: string, id: string): boolean {
    return this.bookmarks.isBookmarked(this.collection(), categoryKey, id);
  }

  protected toggleResult(entry: SearchResultEntry): void {
    this.bookmarks.toggle(this.collection(), entry.category, entry.data);
  }

  protected removeSaved(categoryKey: string, id: string): void {
    this.bookmarks.remove(this.collection(), categoryKey, id);
  }

  protected onDragStart(categoryKey: string, id: string, event: DragEvent): void {
    this.dragging.set({ categoryKey, id });
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', id);
    }
  }

  protected onDragOver(categoryKey: string, id: string, event: DragEvent): void {
    const src = this.dragging();
    if (!src || src.categoryKey !== categoryKey || src.id === id) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    this.dragOver.set({ categoryKey, id });
  }

  protected onDrop(categoryKey: string, id: string, event: DragEvent): void {
    const src = this.dragging();
    if (!src || src.categoryKey !== categoryKey || src.id === id) return;
    event.preventDefault();
    this.bookmarks.reorderCategory(this.collection(), categoryKey, src.id, id);
    this.onDragEnd();
  }

  protected onDragEnd(): void {
    this.armedDragKey.set(null);
    this.dragging.set(null);
    this.dragOver.set(null);
  }

  protected moveSaved(categoryKey: string, id: string, delta: -1 | 1, event: Event): void {
    event.preventDefault();
    const catItems = this.entries().filter((e) => e.categoryKey === categoryKey);
    const idx = catItems.findIndex((e) => e.id === id);
    const target = catItems[idx + delta];
    if (target) {
      this.bookmarks.reorderCategory(this.collection(), categoryKey, id, target.id);
    }
  }

  protected onSearchInput(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement).value);
  }

  protected onCategoryChange(event: Event): void {
    this.searchCategory.set((event.target as HTMLSelectElement).value);
  }

  protected onOverlayPointerDown(event: PointerEvent): void {
    this.overlayPointerDown = event.target === event.currentTarget;
  }

  protected onOverlayClick(event: MouseEvent): void {
    const shouldClose = this.overlayPointerDown && event.target === event.currentTarget;
    this.overlayPointerDown = false;
    if (shouldClose) this.close.emit();
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.close.emit();
  }
}
