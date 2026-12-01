# TRPG 資料庫合集（trpg-database-collection）

桌上角色扮演遊戲（TRPG）靜態資料網站，使用 **Angular v22**（SPA 模式）建構，
資料以 JSON 靜態檔案形式存放，部署於 GitHub Pages。

## 技術棧

- Angular 22（Standalone Components、SCSS、Vitest 單測）
- 無後端：所有資料為靜態 JSON

## 目錄結構

```
src/
  app/           Angular 應用（元件、路由）
  collections/   各 TRPG 系統的靜態資料（JSON、圖片等）
public/          應用層級靜態資源（favicon 等）
```

`src/collections/` 已於 `angular.json` 註冊為靜態資產，
建置後會輸出至 `/collections/`，元件內可用
`fetch('/trpg-database-collection/collections/<系統>/<檔案>.json')` 讀取。

## 常用指令

| 指令 | 說明 |
| --- | --- |
| `npm install` | 安裝依賴（Node 需 `^22.22.3` 或 `^24.15.0` 以上） |
| `npm start` | 啟動開發伺服器（http://localhost:4200/） |
| `npm run build` | 正式版建置（輸出至 `dist/trpg-database-collection/browser`） |
| `npm test` | 執行單元測試（Vitest） |

## GitHub Pages 部署

正式版建置已設定 `baseHref: /trpg-database-collection/`（見 `angular.json`）。

CI：`.github/workflows/deploy.yml` — 當 push 到 `main` 時自動
`npm ci && npm run build`，並將 `dist/` 產物發布至 `gh-pages` 分支。
