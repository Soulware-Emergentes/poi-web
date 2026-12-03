import { Component, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { Roles } from '../identity/roles';
import { PlansApi } from './plans-api';

/**
 * Every registered plan, whole: its objectives and the activities each is pursued through, with what
 * each activity sets out to deliver, and what is complete. Plans do not change once registered, so
 * this only reads.
 */
@Component({
  selector: 'app-plan-tree',
  imports: [RouterLink, TranslocoPipe],
  template: `
    <main class="flex flex-col gap-xl p-xl">
      <header class="flex flex-wrap items-end justify-between gap-md">
        <div class="flex flex-col gap-xs">
          <h1 class="text-h2 text-text-primary">{{ 'plans.title' | transloco }}</h1>
          <p class="text-body-md text-text-secondary">{{ 'plans.lead' | transloco }}</p>
        </div>
        @if (roles.canRegisterPlans()) {
          <a
            class="flex h-10 items-center rounded-md bg-brand-primary px-lg text-label-md text-text-on-primary hover:bg-brand-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus active:bg-brand-primary-pressed"
            routerLink="/plans/register"
          >
            {{ 'plans.register' | transloco }}
          </a>
        }
      </header>

      @if (plans.error()) {
        <p role="alert" class="text-body-md text-status-error-text">
          {{ 'plans.loadFailed' | transloco }}
        </p>
      } @else if (plans.value(); as all) {
        @for (plan of all; track plan.id) {
          <section
            class="flex flex-col gap-lg rounded-lg border border-border-default bg-bg-surface p-lg shadow-sm"
          >
            <div class="flex flex-wrap items-start justify-between gap-md">
              <div class="flex flex-col gap-xs">
                <h2 class="text-h3 text-text-primary">
                  <span class="text-text-secondary">{{ plan.code }}</span> {{ plan.name }}
                </h2>
                <p class="text-body-sm text-text-secondary">{{ plan.description }}</p>
              </div>
              <span [class]="badge(plan.completed)">{{ status(plan.completed) | transloco }}</span>
            </div>

            <ol class="flex flex-col gap-md">
              @for (objective of plan.objectives; track objective.id) {
                <li
                  class="flex flex-col gap-sm rounded-md border border-border-default bg-bg-muted p-md"
                >
                  <details open>
                    <summary
                      class="flex cursor-pointer flex-wrap items-center justify-between gap-sm rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus"
                    >
                      <span class="text-label-lg text-text-primary">
                        <span class="text-text-secondary">{{ objective.code }}</span>
                        {{ objective.name }}
                      </span>
                      <span [class]="badge(objective.completed)">{{
                        status(objective.completed) | transloco
                      }}</span>
                    </summary>
                    <p class="mt-xs text-body-sm text-text-secondary">
                      {{ objective.description }}
                    </p>
                    <div class="mt-md overflow-x-auto">
                      <table class="w-full text-left text-body-sm">
                        <caption class="sr-only">
                          {{
                            'plans.activitiesOf' | transloco: { objective: objective.code }
                          }}
                        </caption>
                        <thead class="text-label-sm text-text-secondary">
                          <tr>
                            <th scope="col" class="py-xs pr-md">{{ 'plans.code' | transloco }}</th>
                            <th scope="col" class="py-xs pr-md">
                              {{ 'plans.activity' | transloco }}
                            </th>
                            <th scope="col" class="py-xs pr-md">{{ 'plans.unit' | transloco }}</th>
                            <th scope="col" class="py-xs pr-md text-right">
                              {{ 'plans.target' | transloco }}
                            </th>
                            <th scope="col" class="py-xs">{{ 'plans.status' | transloco }}</th>
                          </tr>
                        </thead>
                        <tbody>
                          @for (activity of objective.activities; track activity.id) {
                            <tr class="border-t border-border-default align-top">
                              <td class="py-sm pr-md whitespace-nowrap text-text-secondary">
                                {{ activity.code }}
                              </td>
                              <td class="py-sm pr-md text-text-primary">
                                <span class="block font-medium">{{ activity.name }}</span>
                                <span class="text-text-secondary">{{ activity.description }}</span>
                              </td>
                              <td class="py-sm pr-md text-text-primary">
                                {{ activity.measurementUnit }}
                              </td>
                              <td class="py-sm pr-md text-right text-text-primary tabular-nums">
                                {{ activity.target }}
                              </td>
                              <td class="py-sm">
                                <span [class]="badge(activity.completed)">{{
                                  status(activity.completed) | transloco
                                }}</span>
                              </td>
                            </tr>
                          }
                        </tbody>
                      </table>
                    </div>
                  </details>
                </li>
              }
            </ol>
          </section>
        } @empty {
          <div
            class="flex flex-col gap-xs rounded-lg border border-border-default bg-bg-surface p-xl text-center"
          >
            <p class="text-h4 text-text-primary">{{ 'plans.emptyTitle' | transloco }}</p>
            <p class="text-body-sm text-text-secondary">{{ 'plans.emptyMessage' | transloco }}</p>
          </div>
        }
      } @else {
        <p role="status" class="text-body-md text-text-secondary">
          {{ 'plans.loading' | transloco }}
        </p>
      }
    </main>
  `,
})
export class PlanTree {
  private readonly plansApi = inject(PlansApi);
  protected readonly roles = inject(Roles);

  protected readonly plans = rxResource({ stream: () => this.plansApi.plans() });

  protected status(completed: boolean): string {
    return completed ? 'plans.completed' : 'plans.inProgress';
  }

  protected badge(completed: boolean): string {
    const tone = completed
      ? 'bg-status-success-subtle text-status-success-text'
      : 'bg-bg-surface text-text-secondary border border-border-default';
    return `shrink-0 rounded-full px-sm py-xs text-label-sm ${tone}`;
  }
}
