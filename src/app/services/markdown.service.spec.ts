import { TestBed } from '@angular/core/testing';
import { SafeHtml } from '@angular/platform-browser';
import { MarkdownService, slugHeading } from './markdown.service';

/** 取出 SafeHtml 內部的原始字串（僅供測試斷言） */
function safeHtmlText(html: SafeHtml): string {
  return (html as unknown as { changingThisBreaksApplicationSecurity: string })
    .changingThisBreaksApplicationSecurity;
}

describe('MarkdownService', () => {
  it('slugHeading keeps CJK/latin letters and turns spaces into dashes', () => {
    expect(slugHeading('世界觀')).toBe('世界觀');
    expect(slugHeading('Attack Table!!')).toBe('attack-table');
    expect(slugHeading('## 複合 標題')).toBe('複合-標題');
    expect(slugHeading('!!!')).toBe('section');
  });

  it('renders markdown and assigns unique heading ids with h1-h3 toc', () => {
    const svc = TestBed.inject(MarkdownService);

    const doc = svc.render(
      '# 攻擊判定\n\n正文 `d66`\n\n## 步驟\n\n- 一\n\n## 步驟\n\n### 進階\n\n#### 小節\n',
    );

    const toc = doc.toc.map((t) => [t.id, t.level]);
    expect(toc).toEqual([
      ['攻擊判定', 1],
      ['步驟', 2],
      ['步驟-2', 2], // 重複標題自動加後綴
      ['進階', 3],
    ]); // h4 不進 TOC

    const html = safeHtmlText(doc.html);
    expect(html).toContain('<code>d66</code>');
    expect(html).toContain('<li>一</li>');
    expect(html).toContain('id="步驟-2"');
    expect(html).toContain('<h4 id="小節">小節</h4>');
  });

  it('renders GFM tables', () => {
    const svc = TestBed.inject(MarkdownService);
    const doc = svc.render('| a | b |\n| - | - |\n| 1 | 2 |\n');
    const html = safeHtmlText(doc.html);
    expect(html).toContain('<table>');
    expect(html).toContain('<td>1</td>');
  });
});
