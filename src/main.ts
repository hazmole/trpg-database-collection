import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import {
  LegacyRedirectRoot,
  detectLegacyPathname,
} from './app/pages/legacy-redirect/legacy-redirect';

const legacyPath = detectLegacyPathname();

if (legacyPath) {
  // 舊路徑（GH Pages 以 404.html 載入）：不提供 router、只開機重新導向提示頁，
  // 同時避免路由初始導航改寫網址而干擾自動跳轉。
  bootstrapApplication(LegacyRedirectRoot, { providers: [] }).catch((err) => console.error(err));
} else {
  bootstrapApplication(App, appConfig).catch((err) => console.error(err));
}
