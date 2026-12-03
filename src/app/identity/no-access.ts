import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';

/** Where someone holding none of the roles poi-web serves is told so, and can sign out. */
@Component({
  selector: 'app-no-access',
  imports: [RouterLink, TranslocoPipe],
  template: `
    <main class="flex min-h-screen items-center justify-center p-lg">
      <div
        class="flex w-full max-w-100 flex-col gap-xl rounded-lg border border-border-default bg-bg-surface p-xl shadow-sm sm:p-2xl"
      >
        <div class="flex flex-col gap-sm" role="alert">
          <h1 class="text-h3 text-text-primary">{{ 'noAccess.title' | transloco }}</h1>
          <p class="text-body-sm text-text-secondary">{{ 'noAccess.message' | transloco }}</p>
        </div>
        <a
          class="self-start text-label-md text-text-link underline hover:text-text-link-hover"
          routerLink="/signing-out"
        >
          {{ 'account.signOut' | transloco }}
        </a>
      </div>
    </main>
  `,
})
export class NoAccess {}
