import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

// Redirect legacy hash URLs (/#/{path}) to path routing before Angular boots.
if (window.location.hash.startsWith('#/')) {
  const target = new URL(window.location.hash.slice(2), document.baseURI);
  window.history.replaceState(null, '', `${target.pathname}${target.search}`);
}

bootstrapApplication(App, appConfig).catch((err) => console.error(err));
