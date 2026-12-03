import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import readXlsxFile from 'read-excel-file/browser';
import writeXlsxFile from 'write-excel-file/browser';
import {
  type WorkbookProblem,
  type WorkbookReading,
  type WorkbookSheet,
  planTemplate,
  readPlanWorkbook,
} from './plan-workbook';
import { PlansApi } from './plans-api';

/**
 * Registers an approved plan from the workbook management fills in. The template is downloaded here,
 * in the app's language; the filled-in file is read in the browser and shown as the tree poi will
 * store, or as every problem found, by row, before anything is sent. poi checks the plan again and
 * numbers its objectives and activities in the order shown.
 */
@Component({
  selector: 'app-register-plan',
  imports: [RouterLink, TranslocoPipe],
  template: `
    <main class="flex max-w-240 flex-col gap-xl p-xl">
      <header class="flex flex-col gap-xs">
        <a
          class="self-start text-label-md text-text-link underline hover:text-text-link-hover"
          routerLink="/plans"
        >
          {{ 'registerPlan.back' | transloco }}
        </a>
        <h1 class="text-h2 text-text-primary">{{ 'registerPlan.title' | transloco }}</h1>
        <p class="text-body-md text-text-secondary">{{ 'registerPlan.lead' | transloco }}</p>
      </header>

      <ol class="flex flex-col gap-lg">
        <li class="flex flex-col gap-sm rounded-lg border border-border-default bg-bg-surface p-lg">
          <h2 class="text-h4 text-text-primary">{{ 'registerPlan.templateStep' | transloco }}</h2>
          <p class="text-body-sm text-text-secondary">
            {{ 'registerPlan.templateHelp' | transloco }}
          </p>
          <ul class="list-disc pl-lg text-body-sm text-text-secondary">
            @for (rule of rules; track rule) {
              <li>{{ rule | transloco }}</li>
            }
          </ul>
          <button
            type="button"
            class="self-start h-10 rounded-md border border-border-strong bg-bg-surface px-lg text-label-md text-text-primary hover:bg-bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus"
            (click)="downloadTemplate()"
          >
            {{ 'registerPlan.downloadTemplate' | transloco }}
          </button>
        </li>

        <li class="flex flex-col gap-sm rounded-lg border border-border-default bg-bg-surface p-lg">
          <h2 class="text-h4 text-text-primary">
            <label for="plan-workbook">{{ 'registerPlan.fileStep' | transloco }}</label>
          </h2>
          <input
            id="plan-workbook"
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            class="text-body-sm text-text-primary file:mr-md file:h-10 file:rounded-md file:border file:border-border-strong file:bg-bg-surface file:px-lg file:text-label-md file:text-text-primary hover:file:bg-bg-muted"
            (change)="read($event)"
          />
          @if (fileName(); as name) {
            <p class="text-body-sm text-text-secondary">{{ name }}</p>
          }
          @if (unreadable()) {
            <p role="alert" class="text-body-sm text-status-error-text">
              {{ 'registerPlan.unreadable' | transloco }}
            </p>
          }
        </li>
      </ol>

      @if (problems(); as found) {
        <section
          class="flex flex-col gap-sm rounded-lg border border-status-error bg-status-error-subtle p-lg"
          role="alert"
          aria-labelledby="plan-problems"
        >
          <h2 id="plan-problems" class="text-h4 text-status-error-text">
            {{ 'registerPlan.problems' | transloco: { count: found.length } }}
          </h2>
          <ul class="flex flex-col gap-xs text-body-sm text-status-error-text">
            @for (problem of found; track $index) {
              <li>{{ describe(problem) }}</li>
            }
          </ul>
        </section>
      }

      @if (plan(); as plan) {
        <section
          class="flex flex-col gap-lg rounded-lg border border-border-default bg-bg-surface p-lg"
          aria-labelledby="plan-preview"
        >
          <div class="flex flex-col gap-xs">
            <h2 id="plan-preview" class="text-h4 text-text-primary">
              {{ 'registerPlan.preview' | transloco }}
            </h2>
            <p class="text-body-sm text-text-secondary">
              {{ 'registerPlan.previewHelp' | transloco }}
            </p>
          </div>
          <div class="flex flex-col gap-xs">
            <p class="text-h3 text-text-primary">
              <span class="text-text-secondary">{{ plan.code }}</span> {{ plan.name }}
            </p>
            <p class="text-body-sm text-text-secondary">{{ plan.description }}</p>
          </div>
          <ol class="flex flex-col gap-md">
            @for (objective of plan.objectives; track $index; let o = $index) {
              <li
                class="flex flex-col gap-sm rounded-md border border-border-default bg-bg-muted p-md"
              >
                <p class="text-label-lg text-text-primary">
                  <span class="text-text-secondary">{{ plan.code }}-{{ number(o) }}</span>
                  {{ objective.name }}
                </p>
                <p class="text-body-sm text-text-secondary">{{ objective.description }}</p>
                <ul class="flex flex-col gap-xs">
                  @for (activity of objective.activities; track $index; let a = $index) {
                    <li
                      class="flex flex-wrap justify-between gap-sm border-t border-border-default pt-xs text-body-sm"
                    >
                      <span class="text-text-primary">
                        <span class="text-text-secondary"
                          >{{ plan.code }}-{{ number(o) }}-{{ number(a) }}</span
                        >
                        {{ activity.name }}
                      </span>
                      <span class="text-text-secondary tabular-nums"
                        >{{ activity.target }} {{ activity.measurementUnit }}</span
                      >
                    </li>
                  }
                </ul>
              </li>
            }
          </ol>
          @if (refusal(); as message) {
            <p role="alert" class="text-body-sm text-status-error-text">{{ message }}</p>
          }
          <button
            type="button"
            class="self-start h-12 rounded-md bg-brand-primary px-xl text-label-lg text-text-on-primary hover:bg-brand-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus active:bg-brand-primary-pressed disabled:opacity-60"
            [disabled]="registering()"
            (click)="register()"
          >
            {{ (registering() ? 'registerPlan.registering' : 'registerPlan.register') | transloco }}
          </button>
        </section>
      }
    </main>
  `,
})
export class RegisterPlan {
  private readonly plansApi = inject(PlansApi);
  private readonly transloco = inject(TranslocoService);
  private readonly router = inject(Router);

  protected readonly rules = [
    'registerPlan.rules.planSheet',
    'registerPlan.rules.activitiesSheet',
    'registerPlan.rules.objectives',
    'registerPlan.rules.order',
    'registerPlan.rules.target',
  ];

  protected readonly fileName = signal<string | null>(null);
  protected readonly unreadable = signal(false);
  private readonly reading = signal<WorkbookReading | null>(null);
  protected readonly plan = computed(() => {
    const reading = this.reading();
    return reading && 'plan' in reading ? reading.plan : null;
  });
  protected readonly problems = computed(() => {
    const reading = this.reading();
    return reading && 'problems' in reading ? reading.problems : null;
  });
  protected readonly registering = signal(false);
  protected readonly refusal = signal<string | null>(null);

  protected async downloadTemplate(): Promise<void> {
    const t = (key: string): string => this.transloco.translate(`template.${key}`);
    const sheets = planTemplate({
      planSheet: t('planSheet'),
      activitiesSheet: t('activitiesSheet'),
      code: t('code'),
      name: t('name'),
      description: t('description'),
      columns: [
        t('objectiveNumber'),
        t('objective'),
        t('objectiveDescription'),
        t('activity'),
        t('activityDescription'),
        t('measurementUnit'),
        t('target'),
      ],
      sample: {
        plan: ['2027-2027', t('samplePlanName'), t('samplePlanDescription')],
        activities: [
          [
            1,
            t('sampleObjective1'),
            t('sampleObjective1Description'),
            t('sampleActivity1'),
            t('sampleActivity1Description'),
            t('sampleUnit1'),
            120,
          ],
          [
            1,
            null,
            null,
            t('sampleActivity2'),
            t('sampleActivity2Description'),
            t('sampleUnit2'),
            300,
          ],
          [
            2,
            t('sampleObjective2'),
            t('sampleObjective2Description'),
            t('sampleActivity3'),
            t('sampleActivity3Description'),
            t('sampleUnit3'),
            12,
          ],
        ],
      },
    });
    const bold = (row: unknown[]) =>
      row.map((value) => ({ value: value as string, fontWeight: 'bold' as const }));

    await writeXlsxFile(
      sheets.map(({ sheet, data }, index) => ({
        sheet,
        // The plan's labels, and the activities' header, stand out from what is filled in.
        data:
          index === 0
            ? data.map(([label, value]) => [...bold([label]), value as string])
            : [bold(data[0]!), ...data.slice(1)],
        columns:
          index === 0
            ? [{ width: 16 }, { width: 60 }]
            : [
                { width: 12 },
                { width: 30 },
                { width: 40 },
                { width: 30 },
                { width: 40 },
                { width: 20 },
                { width: 10 },
              ],
      })) as Parameters<typeof writeXlsxFile>[0],
    ).toFile(`${t('fileName')}.xlsx`);
  }

  protected async read(event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0];
    this.reading.set(null);
    this.refusal.set(null);
    this.unreadable.set(false);
    this.fileName.set(file?.name ?? null);
    if (!file) {
      return;
    }
    try {
      // Its cells are text, numbers, booleans and dates, which is what a workbook sheet holds.
      this.reading.set(readPlanWorkbook((await readXlsxFile(file)) as WorkbookSheet[]));
    } catch {
      this.unreadable.set(true);
    }
  }

  protected register(): void {
    const plan = this.plan();
    if (!plan) {
      return;
    }
    this.registering.set(true);
    this.refusal.set(null);
    this.plansApi.register(plan).subscribe({
      next: () => void this.router.navigate(['/plans']),
      error: (error: unknown) => {
        this.registering.set(false);
        const message =
          error instanceof HttpErrorResponse
            ? (error.error as { message?: string } | null)?.message
            : null;
        this.refusal.set(message ?? this.transloco.translate('registerPlan.failed'));
      },
    });
  }

  /** @returns where a problem is and what it is, in the app's language */
  protected describe(problem: WorkbookProblem): string {
    const what = this.transloco.translate(`workbook.${problem.key}`, problem.params ?? {});
    if (!problem.sheet) {
      return what;
    }
    const sheet = this.transloco.translate(`workbook.sheets.${problem.sheet}`);
    return problem.row
      ? this.transloco.translate('workbook.at', { sheet, row: problem.row, what })
      : this.transloco.translate('workbook.in', { sheet, what });
  }

  /** @returns a position as poi writes it in a code: two digits, from 01 */
  protected number(index: number): string {
    return String(index + 1).padStart(2, '0');
  }
}
