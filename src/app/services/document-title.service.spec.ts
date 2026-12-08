import { TestBed } from '@angular/core/testing';
import { DocumentTitleService, SITE_TITLE } from './document-title.service';

describe('DocumentTitleService', () => {
  let service: DocumentTitleService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(DocumentTitleService);
  });

  it('setCollection：「顯示名 - 頁面名」', () => {
    service.setCollection('神我狩', '武器');
    expect(document.title).toBe('神我狩 - 武器');
  });

  it('setCollection：無頁面名時只顯示 collection 名', () => {
    service.setCollection('神我狩');
    expect(document.title).toBe('神我狩');
  });

  it('setCollection：頁面名為純空白時等同無頁面名', () => {
    service.setCollection('神我狩', '  ');
    expect(document.title).toBe('神我狩');
  });

  it('setCollection：collection 為空時以站名退化', () => {
    service.setCollection(undefined, '武器');
    expect(document.title).toBe(`${SITE_TITLE} - 武器`);
  });

  it('setSite：站名，或「{描述} - {站名}」', () => {
    service.setSite();
    expect(document.title).toBe(SITE_TITLE);

    service.setSite('找不到頁面');
    expect(document.title).toBe(`找不到頁面 - ${SITE_TITLE}`);
  });
});