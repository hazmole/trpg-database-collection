import { Routes } from '@angular/router';
import { SiteHome } from './pages/site-home/site-home';
import { CollectionShell } from './pages/collection-shell/collection-shell';
import { CollectionPage } from './pages/collection-page/collection-page';
import { CollectionAuth } from './pages/collection-auth/collection-auth';
import { collectionAuthGuard } from './pages/collection-auth/collection-auth.guard';
import { NotFound } from './pages/not-found/not-found';

export const routes: Routes = [
  { path: '', component: SiteHome },
  {
    path: 'auth/:name',
    component: CollectionAuth,
  },
  {
    // Collection shell; guarded by collectionAuthGuard unless nopass is true in index.json
    path: ':name',
    component: CollectionShell,
    canActivate: [collectionAuthGuard],
    children: [
      { path: '', pathMatch: 'full', component: CollectionPage },
      { path: '**', component: CollectionPage },
    ],
  },
  { path: '**', component: NotFound },
];


