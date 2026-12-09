import { Routes } from '@angular/router';
import { SiteHome } from './pages/site-home/site-home';
import { CollectionShell } from './pages/collection-shell/collection-shell';
import { CollectionPage } from './pages/collection-page/collection-page';
import { CollectionAuth } from './pages/collection-auth/collection-auth';
import { collectionAuthGuard } from './pages/collection-auth/collection-auth.guard';
import { NotFound } from './pages/not-found/not-found';

export const routes: Routes = [
  // /#/ → 總目錄頁
  { path: '', component: SiteHome },
  {
    // /#/auth/{name} → collection 密碼驗證頁（collectionAuthGuard 的跳轉目標）
    path: 'auth/:name',
    component: CollectionAuth,
  },
  {
    // /#/{name} → 資料站外殼（左側 navbar 由 collections/{name}/config.json 生成）
    // 密碼守衛見 collection-auth.guard.ts：index.json 設 "nopass": true 或已驗證時放行
    path: ':name',
    component: CollectionShell,
    canActivate: [collectionAuthGuard],
    children: [
      // /#/{name} → collection 首頁：CollectionPage 的 home 分流，固定渲染 home.md
      { path: '', pathMatch: 'full', component: CollectionPage },
      // /#/{name}/{url} → config.json 中 url 屬性對應的實際頁面
      { path: '**', component: CollectionPage },
    ],
  },
  // 其餘路徑 → 找不到頁面
  { path: '**', component: NotFound },
];


