import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding, withHashLocation } from '@angular/router';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withHashLocation(), // 頁面以 #/{path} 呈現，靜態站點直接重整也不會 404
      withComponentInputBinding(), // 路由參數 :name 直接綁定至元件 input
    ),
  ],
};

