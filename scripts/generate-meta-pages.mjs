import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const distDir = join(process.cwd(), 'dist', 'trpg-database-collection', 'browser');
const collectionsDir = join(process.cwd(), 'src', 'collections');
const indexHtmlPath = join(distDir, 'index.html');

if (!existsSync(indexHtmlPath)) {
  console.error(`Missing build output: ${indexHtmlPath}`);
  process.exit(1);
}

const template = readFileSync(indexHtmlPath, 'utf8');

// Copy index.html to 404.html for GitHub Pages SPA fallback.
copyFileSync(indexHtmlPath, join(distDir, '404.html'));

const escapeHtml = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');

function renderMetaHtml({ title, description, themeColor, ogImage }) {
  const safeTitle = escapeHtml(title);
  const safeDesc = escapeHtml(description);
  const safeTheme = escapeHtml(themeColor);

  let html = template
    .replace(/<title>[^<]*<\/title>/i, `<title>${safeTitle}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="description" content="${safeDesc}">`,
    )
    .replace(
      /<meta\s+name="theme-color"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="theme-color" content="${safeTheme}">`,
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:title" content="${safeTitle}">`,
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:description" content="${safeDesc}">`,
    );

  if (ogImage) {
    const safeImg = escapeHtml(ogImage);
    html = html.replace(
      /<\/head>/i,
      `  <meta property="og:image" content="${safeImg}">\n  <meta name="twitter:image" content="${safeImg}">\n</head>`,
    );
  }

  return html;
}

const collections = JSON.parse(readFileSync(join(collectionsDir, 'index.json'), 'utf8'));
let pageCount = 0;

for (const col of collections) {
  const slug = String(col.name ?? '').trim();
  if (!slug) continue;

  const title = String(col.title ?? slug).trim();
  const description = String(col.description ?? '').trim() || `${title} TRPG 規則文件與資料庫。`;
  const themeColor = String(col.accent ?? '#1f2933').trim();
  const ogImage = typeof col.ogImage === 'string' ? col.ogImage.trim() : '';

  const targetDir = join(distDir, slug);
  mkdirSync(targetDir, { recursive: true });
  writeFileSync(
    join(targetDir, 'index.html'),
    renderMetaHtml({ title, description, themeColor, ogImage }),
    'utf8',
  );
  pageCount++;
}

console.log(`Generated ${pageCount} collection metadata pages in ${distDir}`);
