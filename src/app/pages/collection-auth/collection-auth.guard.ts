import { inject } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { CollectionsService } from '../../services/collections.service';

/** 授權狀態 key：localStorage 的 {name}-auth-status 為 'true' 代表已通過該 collection 的密碼驗證 */
const authKey = (name: string): string => `${name}-auth-status`;

/** 是否已通過 collection 密碼驗證（storage 不可用時安全地視為未驗證） */
export function isCollectionAuthorized(name: string): boolean {
  try {
    return localStorage.getItem(authKey(name)) === 'true';
  } catch {
    return false;
  }
}

/** 標記已通過 collection 密碼驗證（storage 不可用時忽略，不影響當次跳轉） */
export function authorizeCollection(name: string): void {
  try {
    localStorage.setItem(authKey(name), 'true');
  } catch {
    // 忽略：localStorage 不可用（如無痕模式）時，下次進入仍會要求驗證
  }
}

/**
 * #/{name}/** 入口守衛：
 * - collections/index.json 對該 collection 設定 "nopass": true → 放行；
 * - localStorage {name}-auth-status 已為 'true' → 放行；
 * - 否則跳轉 /auth/{name}（原本目標網址存於 redirect query 參數）。
 * index.json 未登錄的未知 collection 放行，交給 NotFound 兜底頁處理。
 */
export const collectionAuthGuard: CanActivateFn = async (route, state) => {
  const collections = inject(CollectionsService);
  const router = inject(Router);
  const name = route.paramMap.get('name') ?? '';

  await collections.load(); // 確保 index.json 已讀取（load 冪等快取，重複呼叫不重複請求）
  const meta = collections.findBySlug(name);
  if (!meta || meta.nopass === true) return true;
  if (isCollectionAuthorized(name)) return true;

  return router.createUrlTree(['/auth', name], { queryParams: { redirect: state.url } });
};