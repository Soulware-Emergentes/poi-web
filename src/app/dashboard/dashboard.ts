import { DecimalPipe, PercentPipe } from '@angular/common';
import { Component, computed, inject, linkedSignal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { Activity, Plan, PlansApi } from '../plans/plans-api';
import { CumulativeChart, CumulativeDay } from './cumulative-chart';
import { DailyColumns, DailyCount } from './daily-columns';
import { ProgressRing } from './progress-ring';
import { Task, TaskStatus, TasksApi } from './tasks-api';

/** How an activity stands against what it sets out to deliver. */
interface ActivityProgress {
  activity: Activity;
  confirmed: number;
  inReview: number;
  /** Confirmed over the target, at most 1. */
  share: number;
}

/** The parts of the task status bar, in the order they are laid end to end. */
const STATUS_PARTS: { status: TaskStatus; label: string; fill: string; text: string }[] = [
  { status: 'COMPLETED', label: 'dashboard.confirmed', fill: 'bg-teal-600', text: 'text-text-on-primary' },
  { status: 'DELIVERED', label: 'dashboard.inReview', fill: 'bg-teal-300', text: 'text-text-primary' },
  { status: 'PENDING', label: 'dashboard.pending', fill: 'bg-gray-200', text: 'text-text-primary' },
];

/** The most days the daily chart spans, ending on the latest delivery. */
const DAYS_SHOWN = 21;
const DAY_MS = 86_400_000;

/**
 * How a plan is going: how much of what its activities set out to deliver is confirmed, where its
 * tasks stand, and how deliveries add up and come in day by day. Read from the plans and their tasks.
 */
@Component({
  selector: 'app-dashboard',
  imports: [CumulativeChart, DailyColumns, DecimalPipe, PercentPipe, ProgressRing, TranslocoPipe],
  template: `
    <main class="flex min-h-full flex-col gap-lg bg-bg-page p-lg md:p-xl">
      <header class="flex flex-wrap items-end justify-between gap-md">
        <div class="flex flex-col gap-xs">
          <p class="text-label-sm tracking-wide text-brand-primary uppercase">{{ 'dashboard.eyebrow' | transloco }}</p>
          <h1 class="text-h2 text-text-primary">{{ plan()?.name ?? ('dashboard.title' | transloco) }}</h1>
          @if (plan(); as current) {
            <p class="text-body-sm text-text-secondary">
              <span class="rounded-sm bg-bg-muted px-xs py-2xs font-mono text-caption">{{ current.code }}</span>
              {{ current.description }}
            </p>
          }
        </div>
        @if ((plans.value()?.length ?? 0) > 1) {
          <label class="flex flex-col gap-2xs text-label-sm text-text-secondary">
            {{ 'dashboard.plan' | transloco }}
            <select
              class="h-10 rounded-md border border-border-default bg-bg-surface px-sm text-body-md text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus"
              [value]="planId()"
              (change)="planId.set($any($event.target).value)"
            >
              @for (option of plans.value(); track option.id) {
                <option [value]="option.id">{{ option.code }} · {{ option.name }}</option>
              }
            </select>
          </label>
        }
      </header>

      @if (plans.error() || tasks.error()) {
        <p role="alert" class="rounded-md bg-status-error-subtle p-md text-body-md text-status-error-text">
          {{ 'dashboard.loadFailed' | transloco }}
        </p>
      } @else if (!plans.hasValue() || !tasks.hasValue()) {
        <div class="grid gap-lg lg:grid-cols-3" role="status" [attr.aria-label]="'dashboard.loading' | transloco">
          @for (placeholder of [1, 2, 3]; track placeholder) {
            <div class="h-56 animate-pulse rounded-xl bg-bg-muted"></div>
          }
        </div>
      } @else if (!plan()) {
        <section class="flex flex-col gap-xs rounded-xl border border-dashed border-border-strong p-xl">
          <h2 class="text-h4 text-text-primary">{{ 'dashboard.emptyTitle' | transloco }}</h2>
          <p class="text-body-md text-text-secondary">{{ 'dashboard.emptyMessage' | transloco }}</p>
        </section>
      } @else {
        <div class="grid gap-lg lg:grid-cols-5">
          <section
            class="relative flex flex-col gap-lg overflow-hidden rounded-xl bg-bg-inverse p-xl text-text-on-inverse shadow-md sm:flex-row sm:items-center lg:col-span-2"
            aria-labelledby="overall-title"
          >
            <div class="pointer-events-none absolute -top-24 -right-24 size-64 rounded-full bg-teal-600/25 blur-3xl" aria-hidden="true"></div>
            <app-progress-ring
              [confirmed]="totals().share"
              [inReview]="totals().reviewShare"
              [label]="'dashboard.confirmed' | transloco"
            />
            <div class="relative flex flex-col gap-md">
              <h2 id="overall-title" class="text-h4">{{ 'dashboard.overall' | transloco }}</h2>
              <p class="text-body-sm opacity-80">
                {{ 'dashboard.overallDetail' | transloco: { confirmed: (totals().confirmed | number), target: (totals().target | number) } }}
              </p>
              <dl class="grid grid-cols-2 gap-md">
                <div class="flex flex-col gap-2xs rounded-lg bg-navy-800 px-md py-sm">
                  <dt class="text-caption opacity-75">{{ 'dashboard.objectivesDone' | transloco }}</dt>
                  <dd class="text-h4">{{ objectivesDone() }} <span class="text-body-sm opacity-60">/ {{ objectives().length }}</span></dd>
                </div>
                <div class="flex flex-col gap-2xs rounded-lg bg-navy-800 px-md py-sm">
                  <dt class="text-caption opacity-75">{{ 'dashboard.activitiesDone' | transloco }}</dt>
                  <dd class="text-h4">{{ activitiesDone() }} <span class="text-body-sm opacity-60">/ {{ activities().length }}</span></dd>
                </div>
              </dl>
            </div>
          </section>

          <section
            class="flex flex-col gap-lg rounded-xl border border-border-default bg-bg-surface p-xl shadow-sm lg:col-span-3"
            aria-labelledby="status-title"
          >
            <div class="flex items-baseline justify-between gap-md">
              <h2 id="status-title" class="text-h4 text-text-primary">{{ 'dashboard.tasks' | transloco }}</h2>
              <span class="text-body-sm text-text-secondary">
                {{ 'dashboard.tasksTotal' | transloco: { count: (planTasks().length | number) } }}
              </span>
            </div>

            <div class="flex h-7 gap-0.5" role="img" [attr.aria-label]="statusSummary()">
              @for (part of statusParts(); track part.status) {
                @if (part.count > 0) {
                  <div
                    class="flex min-w-1 items-center rounded-[4px] px-sm text-label-sm"
                    [class]="part.fill + ' ' + part.text"
                    [style.flex-grow]="part.count"
                    [title]="(part.label | transloco) + ': ' + part.count"
                  >
                    @if (part.share >= 0.12) {
                      {{ part.share | percent: '1.0-0' }}
                    }
                  </div>
                }
              }
            </div>

            <dl class="grid gap-md sm:grid-cols-3">
              @for (part of statusParts(); track part.status) {
                <div class="flex flex-col gap-2xs rounded-lg bg-bg-muted px-md py-sm">
                  <dt class="flex items-center gap-xs text-label-sm text-text-secondary">
                    <span class="size-2.5 shrink-0 rounded-sm" [class]="part.fill" aria-hidden="true"></span>
                    {{ part.label | transloco }}
                  </dt>
                  <dd class="flex items-baseline gap-sm">
                    <span class="text-h3 font-semibold text-text-primary">{{ part.count | number }}</span>
                    <span class="text-caption text-text-secondary">{{ part.share | percent: '1.0-1' }}</span>
                  </dd>
                </div>
              }
            </dl>
          </section>
        </div>

        <div class="grid gap-lg xl:grid-cols-5">
          <section
            class="flex min-w-0 flex-col gap-md rounded-xl border border-border-default bg-bg-surface p-xl shadow-sm xl:col-span-3"
            aria-labelledby="cumulative-title"
          >
            <div class="flex flex-col gap-2xs">
              <h2 id="cumulative-title" class="text-h4 text-text-primary">{{ 'dashboard.cumulative' | transloco }}</h2>
              <p class="text-caption text-text-secondary">{{ 'dashboard.cumulativeLead' | transloco }}</p>
            </div>
            @if (cumulative().length > 1) {
              <app-cumulative-chart [days]="cumulative()" [summary]="cumulativeSummary()" />
            } @else {
              <p class="grid h-60 place-items-center rounded-lg border border-dashed border-border-default text-body-sm text-text-secondary">
                {{ 'dashboard.noDeliveries' | transloco }}
              </p>
            }
          </section>

          <section
            class="flex min-w-0 flex-col gap-md rounded-xl border border-border-default bg-bg-surface p-xl shadow-sm xl:col-span-2"
            aria-labelledby="daily-title"
          >
            <div class="flex flex-col gap-2xs">
              <h2 id="daily-title" class="text-h4 text-text-primary">{{ 'dashboard.deliveries' | transloco }}</h2>
              <p class="text-caption text-text-secondary">{{ 'dashboard.deliveriesLead' | transloco: { days: daily().length } }}</p>
            </div>
            @if (daily().length) {
              <app-daily-columns class="mt-auto" [days]="daily()" [label]="'dashboard.deliveries' | transloco" />
              <details class="text-body-sm">
                <summary class="cursor-pointer text-label-sm text-text-link hover:text-text-link-hover">
                  {{ 'dashboard.showTable' | transloco }}
                </summary>
                <table class="mt-sm w-full text-left tabular-nums">
                  <thead class="text-caption text-text-secondary">
                    <tr>
                      <th scope="col" class="py-2xs font-normal">{{ 'dashboard.day' | transloco }}</th>
                      <th scope="col" class="py-2xs text-right font-normal">{{ 'dashboard.deliveredCount' | transloco }}</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-border-default">
                    @for (day of daily(); track day.date) {
                      @if (day.count) {
                        <tr>
                          <td class="py-2xs">{{ day.date }}</td>
                          <td class="py-2xs text-right">{{ day.count | number }}</td>
                        </tr>
                      }
                    }
                  </tbody>
                </table>
              </details>
            } @else {
              <p class="grid h-60 place-items-center rounded-lg border border-dashed border-border-default text-body-sm text-text-secondary">
                {{ 'dashboard.noDeliveries' | transloco }}
              </p>
            }
          </section>
        </div>

        <section
          class="flex flex-col gap-lg rounded-xl border border-border-default bg-bg-surface p-xl shadow-sm"
          aria-labelledby="activities-title"
        >
          <div class="flex flex-wrap items-center justify-between gap-sm">
            <h2 id="activities-title" class="text-h4 text-text-primary">{{ 'dashboard.activities' | transloco }}</h2>
            <ul class="flex flex-wrap gap-md text-caption text-text-secondary">
              <li class="flex items-center gap-xs">
                <span class="h-2 w-3 rounded-sm bg-teal-600" aria-hidden="true"></span>{{ 'dashboard.confirmed' | transloco }}
              </li>
              <li class="flex items-center gap-xs">
                <span class="h-2 w-3 rounded-sm bg-teal-300" aria-hidden="true"></span>{{ 'dashboard.inReview' | transloco }}
              </li>
              <li class="flex items-center gap-xs">
                <span class="h-2 w-3 rounded-sm bg-gray-200" aria-hidden="true"></span>{{ 'dashboard.remaining' | transloco }}
              </li>
            </ul>
          </div>

          <ol class="grid gap-md md:grid-cols-2">
            @for (row of activities(); track row.activity.id) {
              <li class="flex flex-col gap-md rounded-lg border border-border-default p-lg">
                <div class="flex items-start justify-between gap-md">
                  <div class="flex min-w-0 flex-col gap-2xs">
                    <span class="font-mono text-caption text-text-secondary">{{ row.activity.code }}</span>
                    <span class="text-label-lg text-text-primary">{{ row.activity.name }}</span>
                  </div>
                  <span class="text-h3 font-semibold text-text-primary">{{ row.share | percent: '1.0-0' }}</span>
                </div>
                <div
                  class="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-gray-200"
                  role="img"
                  [attr.aria-label]="
                    'dashboard.activityBar'
                      | transloco: { confirmed: row.confirmed, inReview: row.inReview, target: row.activity.target, unit: row.activity.measurementUnit }
                  "
                >
                  @if (row.confirmed) {
                    <span class="min-w-1 rounded-full bg-teal-600" [style.width.%]="width(row.confirmed, row.activity.target)"></span>
                  }
                  @if (row.inReview) {
                    <span class="min-w-1 rounded-full bg-teal-300" [style.width.%]="width(row.inReview, row.activity.target)"></span>
                  }
                </div>
                <p class="flex flex-wrap justify-between gap-sm text-caption text-text-secondary">
                  <span>
                    <span class="font-semibold text-text-primary">{{ row.confirmed | number }}</span>
                    / {{ row.activity.target | number }} {{ row.activity.measurementUnit }}
                  </span>
                  @if (row.inReview) {
                    <span>{{ 'dashboard.inReviewCount' | transloco: { count: row.inReview } }}</span>
                  }
                </p>
              </li>
            } @empty {
              <li class="text-body-sm text-text-secondary">{{ 'dashboard.noActivities' | transloco }}</li>
            }
          </ol>
        </section>
      }
    </main>
  `,
})
export class Dashboard {
  private readonly plansApi = inject(PlansApi);
  private readonly tasksApi = inject(TasksApi);
  private readonly transloco = inject(TranslocoService);

  protected readonly plans = rxResource({ stream: () => this.plansApi.plans() });
  protected readonly tasks = rxResource({ stream: () => this.tasksApi.all() });

  /** The plan shown, the first until another is picked. */
  protected readonly planId = linkedSignal(() => (this.plans.hasValue() ? this.plans.value()[0]?.id : undefined));
  protected readonly plan = computed<Plan | undefined>(() =>
    this.plans.hasValue() ? this.plans.value().find((plan) => plan.id === this.planId()) : undefined,
  );

  /** The plan's tasks: those whose code starts with its own. */
  protected readonly planTasks = computed(() => {
    const plan = this.plan();
    const tasks = this.tasks.hasValue() ? this.tasks.value() : [];
    return plan ? tasks.filter((task) => task.code.startsWith(plan.code + '-')) : [];
  });

  protected readonly objectives = computed(() => this.plan()?.objectives ?? []);
  protected readonly objectivesDone = computed(() => this.objectives().filter((objective) => objective.completed).length);
  protected readonly activitiesDone = computed(() => this.activities().filter((row) => row.activity.completed).length);

  protected readonly activities = computed<ActivityProgress[]>(() =>
    this.objectives().flatMap((objective) =>
      objective.activities.map((activity) => {
        const tasks = this.planTasks().filter((task) => task.code.startsWith(activity.code + '-'));
        const confirmed = count(tasks, 'COMPLETED');
        return {
          activity,
          confirmed,
          inReview: count(tasks, 'DELIVERED'),
          share: activity.target > 0 ? Math.min(1, confirmed / activity.target) : 0,
        };
      }),
    ),
  );

  protected readonly totals = computed(() => {
    const rows = this.activities();
    const target = rows.reduce((sum, row) => sum + row.activity.target, 0);
    const confirmed = rows.reduce((sum, row) => sum + Math.min(row.confirmed, row.activity.target), 0);
    const inReview = rows.reduce((sum, row) => sum + row.inReview, 0);
    return {
      target,
      confirmed,
      share: target > 0 ? confirmed / target : 0,
      reviewShare: target > 0 ? inReview / target : 0,
    };
  });

  protected readonly statusParts = computed(() => {
    const tasks = this.planTasks();
    return STATUS_PARTS.map((part) => {
      const partCount = count(tasks, part.status);
      return { ...part, count: partCount, share: tasks.length ? partCount / tasks.length : 0 };
    });
  });
  protected readonly statusSummary = computed(() =>
    this.statusParts()
      .map((part) => `${this.transloco.translate(part.label)}: ${part.count}`)
      .join(', '),
  );

  /** Running totals from the day before the first delivery to the latest, so the lines rise from zero. */
  protected readonly cumulative = computed<CumulativeDay[]>(() => {
    const delivered = this.planTasks().filter((task) => task.executionDate !== null);
    const range = dayRange(delivered.map((task) => task.executionDate!), Infinity, 1);
    let deliveredSoFar = 0;
    let confirmedSoFar = 0;
    return range.map((date) => {
      const onDay = delivered.filter((task) => task.executionDate === date);
      deliveredSoFar += onDay.length;
      confirmedSoFar += count(onDay, 'COMPLETED');
      return { date, delivered: deliveredSoFar, confirmed: confirmedSoFar };
    });
  });
  protected readonly cumulativeSummary = computed(() => {
    const last = this.cumulative().at(-1);
    return last ? this.transloco.translate('dashboard.cumulativeSummary', { ...last }) : '';
  });

  /** Deliveries per day, every day from the first shown to the latest, empty ones too. */
  protected readonly daily = computed<DailyCount[]>(() => {
    const dates = this.planTasks()
      .map((task) => task.executionDate)
      .filter((date): date is string => date !== null);
    return dayRange(dates, DAYS_SHOWN, 0).map((date) => ({
      date,
      count: dates.filter((day) => day === date).length,
    }));
  });

  /** @returns a part's width in a bar whose whole is the target, never past it */
  protected width(part: number, target: number): number {
    return target > 0 ? Math.min(100, (part / target) * 100) : 0;
  }
}

function count(tasks: Task[], status: TaskStatus): number {
  return tasks.filter((task) => task.status === status).length;
}

/**
 * @returns every day, ISO, from the earliest date (or `lead` days before it) to the latest, at most
 *   `most` days ending on the latest; none without dates
 */
function dayRange(dates: string[], most: number, lead: number): string[] {
  if (!dates.length) {
    return [];
  }
  const times = dates.map((date) => Date.parse(date + 'T00:00:00Z'));
  const last = Math.max(...times);
  const first = Math.max(Math.min(...times) - lead * DAY_MS, last - (most - 1) * DAY_MS);
  const days: string[] = [];
  for (let time = first; time <= last; time += DAY_MS) {
    days.push(new Date(time).toISOString().slice(0, 10));
  }
  return days;
}
