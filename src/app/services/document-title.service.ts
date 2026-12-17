import { Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';

export const SITE_TITLE = '秘匿書庫資料站';
export const SITE_DESCRIPTION = '集中收錄各套 TRPG 規則與資料的靜態資料庫。';
export const SITE_THEME_COLOR = '#1f2933';

export interface CollectionTitleMeta {
  description?: string;
  themeColor?: string;
}

/** Centralized browser tab title and runtime meta tag management. */
@Injectable({ providedIn: 'root' })
export class DocumentTitleService {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);

  setCollection(collection: string | undefined, page?: string, info?: CollectionTitleMeta): void {
    const base = collection?.trim() || SITE_TITLE;
    const name = page?.trim();
    const fullTitle = name ? `${base} - ${name}` : base;
    this.title.setTitle(fullTitle);
    this.applyMeta(
      base,
      info?.description?.trim() || SITE_DESCRIPTION,
      info?.themeColor?.trim() || SITE_THEME_COLOR,
    );
  }

  setSite(page?: string): void {
    const name = page?.trim();
    const fullTitle = name ? `${name} - ${SITE_TITLE}` : SITE_TITLE;
    this.title.setTitle(fullTitle);
    this.applyMeta(fullTitle, SITE_DESCRIPTION, SITE_THEME_COLOR);
  }

  private applyMeta(title: string, description: string, themeColor: string): void {
    this.meta.updateTag({ name: 'description', content: description });
    this.meta.updateTag({ name: 'theme-color', content: themeColor });
    this.meta.updateTag({ property: 'og:title', content: title });
    this.meta.updateTag({ property: 'og:description', content: description });
  }
}
