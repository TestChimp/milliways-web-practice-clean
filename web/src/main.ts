import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';
import { initFeatureFlags } from './app/core/feature-flags';
import { initRum } from './app/core/rum';

Promise.allSettled([initRum(), initFeatureFlags()])
  .then(() => bootstrapApplication(AppComponent, appConfig))
  .catch((err) => console.error(err));
