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

## 路由（hash 模式）

| URL | 頁面 |
| --- | --- |
| `#/` | 總目錄頁（各 collection 入口卡片） |
| `#/auth/{name}` | collection 密碼驗證頁（守衛跳轉目標，見下節） |
| `#/{name}` | collection 首頁：渲染 `collections/{name}/home.md`（含左側 navbar，不經 config） |
| `#/{name}/{url}` | 該 collection `config.json` 中 `url` 對應的資料頁 |

### Collection 密碼保護

- `#/{name}/**` 入口由 `collectionAuthGuard`
  （`src/app/pages/collection-auth/collection-auth.guard.ts`）把關：
  - 先讀 `localStorage` 的 `{name}-auth-status`：值為 `'true'` 時直接放行；
  - `collections/index.json` 中該 collection 有 `"nopass": true` 設定時免驗證放行；
  - 否則跳轉密碼驗證頁 `#/auth/{name}`（`src/app/pages/collection-auth/`），
    原本目標網址存於 `redirect` 參數，驗證通過後自動返回該頁。
- 密碼固定為 **collection 的 slug**（如 `kamigakari`）；驗證通過後寫入
  `localStorage` 的 `{name}-auth-status = 'true'`（跨 session 有效，清除該 key 可重新驗證）。
- 此保護為前端靜態站點層級的門面（內容檔案本身仍可下載）；需要真正保密時
  應另依賴倉庫或伺服器層級的存取控制。

### 瀏覽器分頁標題

- 分頁標題由 `DocumentTitleService`（`src/app/services/`）集中管理，格式只定義一處：
  - collection 頁面：「{collection 顯示名} - {頁面名}」，如 `神我狩 - 武器`；
    頁面名取自 `config.json` 對應導覽節點的 `title`。
  - collection 首頁（`#/{name}`）與無對應導覽節點的頁面：只顯示 collection 顯示名。
  - 總目錄（`#/`）：站內預設標題 `TRPG 資料庫合集`（與 `src/index.html` 的靜態
    `<title>` 一致）；404 兜底頁為 `找不到頁面 - TRPG 資料庫合集`。
- collection 顯示名取自 `collections/index.json` 的 `title`；尚未載入完成時先顯示
  路由 slug（如 `kamigakari`），載入完成後自動更新為顯示名。

### collection 導覽設定：`src/collections/{name}/config.json`

```jsonc
[
  { "title": "道具", "url": "dat/items", "component": "amadeus-items" }, // component → 客製化頁面元件（見下）
  {
    "title": "戰鬥",                                // members → 可展開／收合的群組（可無限嵌套）
    "members": [
      { "title": "攻擊", "url": "docs/combat-attack" } // url 可含多段路徑
    ]
  }
]
```

- 左側 navbar 完全由 `config.json` 頂層陣列生成（`member` 欄位會被視為 `members` 的相容別名）。
- 進入／重新整理頁面時，navbar 會依目前網址**自動展開**對應的群組位置（含多層巢狀）。
- url 為 `http://` 或 `https://` 開頭的導覽節點會被視為**外部連結**，渲染為另開新分頁的連結（`target="_blank" rel="noopener noreferrer"`，右側顯示 `↗`）。
- url 為 `doc` 開頭的導覽節點是**文件頁**（見下節）；帶 `component` 欄位的節點以對應的
  **客製化頁面元件**渲染（見再下節）；其餘 url 節點顯示佔位內容（`dat` 前綴已無特殊意義，僅為慣例命名）。

### 文件頁（url 為 doc 開頭）

- 導覽節點需另給 `src`：相對於 `collections/{name}/` 的 Markdown 檔案路徑，例如：

  ```json
  { "title": "世界觀", "url": "doc/basic/about-world", "src": "doc/basic/ch1_about_world.md" }
  ```

- md 檔放在 `src/collections/{name}/` 下（靜態資產管線已涵蓋所有檔案類型），
  由 `marked`（GFM：表格、列點、程式碼等）渲染；`h1`–`h3` 標題自動彙整為右側 **TOC 大綱**。
- `src` 未設定或檔案找不到（404）→ 顯示「找不到檔案」。
- TOC 於桌面為 sticky 右欄；≤1024px 收合為「☰ 大綱」按鈕展開，點選項目以
  `scrollIntoView` 卷動定位，並同步更新 URL query 參數 `h`＝標題錨點 id（刻意不用
  `#anchor`，避免干擾 hash 路由；`merge` 保留 `t`／`st` 等其他參數）。帶 `h` 參數
  進入頁面（深連結／前進／後退）時，文件渲染完成後直接跳轉到對應標題；參數找不到
  對應標題時不卷動。
- md 內的圖片（`![]()` 或 md 內直接寫的 `<img>` 標籤）可**點擊放大**（lightbox 覆蓋層，
  顯示原尺寸大圖）：點擊覆蓋層任意處或按 `Esc` 關閉；圖片包在連結（`<a href>`）內時
  以連結行為為主、不觸發放大。圖片檔放 `public/{name}/` 以網站根為基準引用
  （例：`<img src="kamigakari/cover.jpg">` → `public/kamigakari/cover.jpg`）。
- md 內可寫 **flowchart 流程圖**（`div` + class 慣例，樣式在 `doc-viewer.scss` 全站共用）：
  `.flow` 容器（直排、置中）、`.flow-step` 灰底方框（階段）、`.flow-arrow` 黑色三角形
  （流向，由上而下）、`.flow-fork` > `.flow-branch` 分岔與合併（分岔後不匯集時 fork
  加 `no-merge`；分支內可再巢狀 fork；分岔／合併的橫向連接線由 CSS 自動繪製）。
  HTML 區塊**行間不可有空白行**，否則會被 Markdown 拆段：

  ```html
  <div class="flow">
  <div class="flow-step">宣言行動</div>
  <div class="flow-arrow"></div>
  <div class="flow-step">擲骰判定</div>
  <div class="flow-fork">
  <div class="flow-branch"><div class="flow-arrow"></div><div class="flow-step">成功</div><div class="flow-arrow"></div></div>
  <div class="flow-branch"><div class="flow-arrow"></div><div class="flow-step">失敗</div><div class="flow-arrow"></div></div>
  </div>
  <div class="flow-step">結算</div>
  </div>
  ```
- md 內可寫 **`<doc-item>` 標籤**嵌入資料卡（以 renderer 註冊表的渲染器元件產生，
  例：`2_6_arm-system.md` 文末的［追加效果］卡片）：

  ```html
  <doc-item renderer="kamigakari_item">
  {"type": "upgrade-劍", "name": "破邪之刃", "value": 2, "cost": 1500, "effect": "此［武器］的［物D］+3。"}
  </doc-item>
  ```

  - `renderer`：`DATA_RENDERERS` 註冊名稱（省略時 `default`）；
  - 標籤**內文**為單一項目的 JSON 物件——資料直接填寫於 md，不另讀資料檔
    （內文不可含空行，否則 Markdown 的 HTML 區塊會在此截斷）。

  文件渲染完成後 `doc-viewer` 把佔位標籤換成對應渲染器元件（換檔時一併摧毀）；
  內文不是有效 JSON 物件時就地顯示錯誤提示。
- **表格標題與置中**：表格前一行寫 `<table-label>標題</table-label>`，渲染時由
  `MarkdownService` 併入該表的 `<caption>` 作為原生表格標題（粗體、置中；
  後面沒接表格則保留原標籤，退為獨立置中標題）。表格本體 `margin: auto`，
  整個表格（含標題）水準置中（樣式在 `doc-viewer.scss` 全站共用）。
- **元件分工**：`collection-page` 只分流 **首頁（根路徑）／doc／custom／其他**；
  文件載入、Markdown 渲染與 TOC（含自適應）都在共用元件 `src/app/shared/doc-viewer`；
  客製化頁面元件分散在各 collection 的 `src/collections/{name}/pages/`，資料頁則呼叫共用套件 `src/app/shared/data-viewer`。

### 客製化頁面元件與資料頁共用套件

導覽節點給 `component`（註冊名稱）→ 該 url 直接以對應元件渲染（不再依 url 前綴分流資料頁）：

```json
{ "title": "範例玩家資料", "url": "dat/items", "component": "amadeus-items" }
```

- 註冊表：`src/collections/_index.ts` 的 `CUSTOM_COMPONENTS`（名稱 → 元件）。
- 新增客製化頁＝比照 component 結構，於 `src/collections/{name}/pages/<頁名>/` 建立同名
  `.ts`／`.html`／`.scss`，在該 collection 的 `pages/_index.ts` barrel 匯出，並到
  `src/collections/_index.ts` 註冊名稱；
  `component` 未註冊 → 顯示「找不到客製化元件」佔位提示。
- 客製化元件契約（CollectionPage 經 `ngComponentOutletInputs` 一律轉傳，未宣告的輸入
  會觸發 NG0303，故兩者都要宣告）：
  - `name`（required）＝collection slug；
  - `queryMap`（`ParamMap | null`）＝全域 URL query 參數，不用也得宣告；
    需要 URL 狀態的頁面（如共通天賦頁分頁參數 `t`／`st`、文件頁 TOC 錨點 `h`）據此還原。
- pages／renderers 目錄與根 `_index.ts` 僅供編譯，不隨靜態資產發布（angular.json assets 已
  ignore `**/*.ts`、`**/pages/**` 與 `**/renderers/**`）。
- 現有註冊：`amadeus-items`／`shinobigami-faq`／`kamigakari-common-talents`／`kamigakari-ancestries`／`kamigakari-facets`／`kamigakari-facades`／`kamigakari-item-accessories`／`kamigakari-item-consumables`／`kamigakari-item-hunter-set`／`kamigakari-item-protectors`／`kamigakari-item-sacraments`／`kamigakari-item-upgrades-feats`／`kamigakari-item-weapons`／`kamigakari-talents`（皆為下列資料頁形態）。

資料頁是最常見的客製化形態：標題／描述等頁面骨架放在客製化元件自己的模板，
**讀檔也在頁面端**（`DataFilesService`＋`resource()`）；資料陣列則交給共用套件
`app-data-viewer` 呈現（搜尋／排序／渲染都在套件內）：


```ts
// src/collections/amadeus/pages/items/items.ts（同目錄另有 items.html／items.scss）
@Component({
  selector: 'app-custom-amadeus-items',
  imports: [DataViewer],
  templateUrl: './items.html',
  styleUrl: './items.scss',
})
export class AmadeusItemsPage {
  readonly name = input.required<string>();
  /** 契約輸入（見上）：全域 query 參數，本頁未用也要宣告 */
  readonly queryMap = input<ParamMap | null>(null);

  /** 資料檔（相對 collections/{name}/；多檔依序合併） */
  private readonly srcFiles = ['dat/items.json'];
  private readonly dataFiles = inject(DataFilesService);

  /** 讀檔在呼叫端：resource 管理 loading／error，資料陣列直接傳給檢視元件 */
  protected readonly files = resource({
    params: () => ({ name: this.name(), srcFiles: this.srcFiles }),
    loader: ({ params, abortSignal }) =>
      this.dataFiles.loadAll(params.srcFiles.map((f) => `collections/${params.name}/${f}`), abortSignal),
  });
  protected readonly items = computed(() => this.files.value() ?? []);
  protected readonly errorText = computed(() => describeDataError(this.files.error()));

  /** 設定直接以參數傳給 app-data-viewer（做成元件屬性以維持參考穩定） */
  protected readonly searchCfg: DataSearch = {
    placeholder: '搜尋道具名稱或描述…',
    fields: [{ key: 'name', label: '名稱' }, { key: 'desc', label: '描述' }],
  };
  protected readonly sortCfg: DataSort = {
    fields: [{ key: 'name', label: '名稱' }, { key: 'price', label: '價格' }],
    default: { key: 'price', order: 'asc' },
  };
}
```

```html
<!-- items.html：標題／描述自行呈現，檢視元件只收資料與設定 -->
<h1>道具一覽</h1>
<p class="desc">玩家可取得的道具速查表。</p>
<app-data-viewer [src]="items()" [loading]="files.isLoading()" [error]="errorText()"
                 [search]="searchCfg" [sort]="sortCfg" />
```

`app-data-viewer` 引數（無設定檔，所有設定直接以參數傳入；標題／描述屬頁面層，
由客製化元件自己的模板呈現；**讀檔在呼叫端**，本元件為純呈現）：

| 引數 | 說明 |
| --- | --- |
| `src` | 資料陣列（**JSON 物件陣列**）；由呼叫端讀檔彙入，如 `DataFilesService.loadAll` |
| `loading` | 資料未就緒時顯示「載入資料中⋯」（如傳 `files.isLoading()`） |
| `error` | 呼叫端轉傳的載入錯誤訊息（如 `describeDataError(files.error())`）→ 顯示「找不到資料檔」狀態 |
| `renderer` | 項目渲染器（`DATA_RENDERERS` 註冊名稱），未指定時 `default` |
| `search` | `{ placeholder?, fields?, keywordMatch?, scoped?, exact?, caseSensitive?, advanced? }`；省略則無搜尋框，fields 不分大小寫部分比對；進階搜尋見下 |
| `sort` | `{ fields?, default?: { key, order }, hidden? }`；省略則無排序列；`hidden: true` 時收起排序元件但排序仍依 `default` 執行（此時 `fields` 可省略） |

- 搜尋時，渲染卡片內命中關鍵字的文字以 `<mark class="search-hit">` 黃底標示（動態節點
  沒有元件樣式 scope 屬性，樣式定義於全域 `src/styles.scss`）；標記在關鍵字或清單變動時
  冪等重建，清空關鍵字即還原純文字。
- 進階搜尋皆為 `search` 的可選參數（全部省略時維持舊行為＝單一關鍵字不分大小寫部分比對，
  解析與過濾核心在 `data-viewer/search.ts`）：`keywordMatch: 'and' | 'or'` 把輸入以空白
  切成多個關鍵字（`'and'`＝全部都要命中、可跨欄位湊齊；`'or'`＝任一命中即可）；
  `scoped: true` 啟用 `欄位:關鍵字` 指定欄位語法（欄位＝`fields[].key` 或 `label`、
  不分大小寫、冒號後不能有空格；前綴不是任何欄位或值為空時整詞視同一般關鍵字），
  指定詞只搜該欄位，啟用後輸入恆以空白切詞（組合預設 `'and'`）；`exact: true` 要求
  欄位值與關鍵字完全相同；`caseSensitive: true` 改用大小寫敏感比對。標示時逐詞標出
  命中的值（欄位指定只標值、不含 `欄位:` 前綴）。
- `search.advanced` 設定**篩選項設定視窗**：設定後工具列左側出現「進階搜尋」按鈕，
  點擊開啟設定視窗（✕／覆蓋層空白／Esc 關閉）。項目有兩種——`range` 數值區間
  （`{ kind: 'range', key, label?, min?, max?, step? }`：資料值須為數字且落在區間、
  含端點，輸入留白＝該側開放，非數字不命中）與 `selection` 列舉選值
  （`{ kind: 'selection', key, label?, options, multiple? }`：欄位值轉字串後完全比對
  （欄位值為陣列時任一元素命中即命中，如天賦的時機 `phase`），
  `multiple: true` 可多選）；選值以「項目邏輯」同款方框按鈕呈現（選取時塗深；
  單選互斥、附「全部」鈕清除，多選選值之間為 OR）；項目之間的 AND／OR 由
  `advanced.logic` 決定（預設 `'and'`），視窗內「項目邏輯」可即時切換。作用中條件
  以 chip 顯示於搜尋欄下方（兩項以上作用中顯示邏輯徽章，並附清除鈕），過濾核心為
  `search.ts` 的 `filterByBuilder`，與關鍵字搜尋併用時為 AND 關係。範例：

  ```ts
  advanced: {
    logic: 'and',
    items: [
      { kind: 'range', key: 'price', label: '價格', min: 0 },
      { kind: 'selection', key: 'type', label: '類別', options: ['weapon', 'armor'], multiple: true },
    ],
  },
  ```
- 參數若傳陣列或物件（如 `src`／`search`／`sort`），請維持固定參考（元件屬性或
  computed），每次變更偵測都新建參考會造成無謂重算。
- 清單內建分頁：單頁最多 50 筆，過濾＋排序後的清單超過一頁時，計數列下方出現
  「‹ 上一頁／第 X / Y 頁／下一頁 ›」控制列（首／末頁對應按鈕停用）；搜尋、
  進階篩選或資料來源變動時回到第 1 頁，清單縮小導致頁碼超出時自動夾至最後一頁。
- 需要分頁的資料頁可搭配共用 `app-select-tab`（`src/app/shared/select-tab/`）：
  輸入 `[tabs]`（`{ key, label }[]`）、`[active]`（選中 key）與 `ariaLabel`，
  點選後輸出 `activeChange(key)`；純呈現、不帶狀態，事實源由呼叫端決定
  （如 kamigakari 共通天賦頁放 URL query 參數 `t`，深連結與前進／後退自然支援）。
  分頁恆為單行不換行：寬度不足時兩側出現 ‹ › 箭頭點擊滾動，該側滾到底即自動
  隱藏且毫不佔位（標籤貼齊邊緣；支援滑動／縮小即時重算）；深連結選中視野外
  分頁時會自動捲入視線。
- 排序時數字欄位依數值比較，布爾欄位視同數值（true＝1、false＝0，未設定以 0 計，
  例如天賦 `isLimit` 昇序＝非限定在前、限定在後），其餘以 `zh-Hant` 排序；搜尋比對值一律轉字串。
- 渲染器各自一個檔案：共用渲染器放 `src/app/shared/renderers/items/`；特定
  collection 專屬的渲染器放該 collection 自己的 `src/collections/{name}/renderers/`
  （比照 component 結構：同名 `.ts`／`.html`／`.scss`，如 kamigakari 的
  `kamigakari-talent`／`kamigakari-facade`／`kamigakari-item`，樣式隨元件、不寫進 `style.css`）。兩者經各自 `_index.ts`
  barrel 匯出，註冊表為 `registry.ts` 的 `DATA_RENDERERS`（現有 `default`／
  `kamigakari_talent`／`kamigakari_facade`／`kamigakari_item`）；新增渲染器＝實作具 `item` 輸入（`DataItem`）的元件、匯出
  並在註冊表註冊名稱；共用型別與工具在 `renderers/data-renderer.ts`。
- 資料檔找不到 → 頁面把 `DataFilesService` 拋出的錯誤經 `describeDataError` 轉給
  `error`，由檢視元件顯示「找不到資料檔」狀態。

### Collection 首頁（根路徑 `#/{name}`）

- 根路徑 `/#/{name}` **固定渲染 `collections/{name}/home.md`**，完全不經 config 導覽
  （config 不需、也不應再加入「首頁」節點）。
- `/home` 已不再是特殊 url：config 沒有該 url 時即顯示「找不到資料頁」。
- 與文件頁相同以 Markdown 渲染，但**不顯示右側 TOC**；外框帶 `.homepage`
  class 以取消段落 `text-indent`。
- `home.md` 缺失時與文件頁相同顯示「找不到檔案」。
- 渲染內容的排版以 `::ng-deep .doc-body` 定義；collection 的 `style.css` 可繼續覆寫。
- 資安前提：md 皆為本站自行編寫的靜態內容（信任來源），渲染時跳過 Angular
  innerHTML 自動消毒以保留 `id` 等屬性。

### collection 自訂樣式：`src/collections/{name}/style.css`

- **選填**。進入 `#/{name}` 時由 `CollectionThemeService` 抓取內容並注入 `<style>`，
  切換 collection 或離開資料站時自動移除；沒有此檔案時靜默略過。
- 為確保能蓋過 Angular 元件樣式（emulated encapsulation 的 `[_ngcontent-*]`
  屬性會提高特異性），載入時會**自動為每個宣告補上 `!important`**，
  撰寫主題時不需自行加註；每個宣告請以 `;` 結尾。
- 檔內相對路徑（如 `url(imgs/bg.png)`）會自動改寫為以
  `collections/{name}/` 為基準（→ `/collections/{name}/imgs/bg.png`）；
  絕對路徑與 `data:`／`http(s):` URL 保持原樣。
- 這是**全域樣式表**，請用元件標籤限定範圍，例如：

  ```css
  app-collection-shell .sidebar { background: #fffdf5; }
  app-nav-item .link.is-active { color: #8a6d1c; }
  ```

- 檔內相對路徑（如 `url(imgs/bg.png)`）會依 style.css 所在目錄解析
  （→ `/collections/{name}/imgs/bg.png`）。
- 三個 collection 目前各附一份示範主題（Amadeus 金／神々紅白／忍墨藍）。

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
`npm ci && npm run build`，將 `index.html` 複製一份為 `404.html` 後，
把 `dist/` 產物發布至 `gh-pages` 分支。

### 舊網址重新導向

- 舊版網址格式為 `https://hazmole.github.io/trpg-database-collection/kamigakari/`；
  新版上線後應為 `https://hazmole.github.io/trpg-database-collection/#/kamigakari/`。
- GitHub Pages 對不存在的路徑會提供站根的 `404.html`（即 index.html 副本），
  因此舊路徑也能載入 Angular 應用；`main.ts` 以 `detectLegacyPathname()`
  （`src/app/pages/legacy-redirect/legacy-redirect.ts`）判斷 `location.pathname`
  是否超出 base 路徑，若是則**不提供 router**、只開機重新導向提示頁
  （`LegacyRedirectRoot`），避免路由初始導航改寫網址而干擾跳轉。提示頁
  列出完整新網址（可點擊）並以 3 秒倒數自動跳轉；若新舊網址僅差 hash
  （同文件導航不會重新載入文件），則在 `location.replace` 後補 `reload()`。
- 本地開發（`ng serve`）直接存取 `http://localhost:4200/kamigakari/` 也會
  觸發同一提示頁，便於驗證。
