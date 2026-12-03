import { DecimalPipe } from '@angular/common';
import { Component, computed, input, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { chartWidth, niceTicks } from './chart-width';

/** The running totals at the end of one day. */
export interface CumulativeDay {
  date: string;
  delivered: number;
  confirmed: number;
}

const HEIGHT = 240;
const PAD = { top: 16, right: 40, bottom: 28, left: 36 };

/**
 * Deliveries adding up over time: everything delivered, and what of it was confirmed, one line
 * each over the same count axis. A crosshair follows the pointer, or the arrow keys, and reads both
 * out for the day under it.
 */
@Component({
  selector: 'app-cumulative-chart',
  imports: [DecimalPipe, TranslocoPipe],
  host: { class: 'relative block' },
  template: `
    <ul class="mb-sm flex flex-wrap gap-md text-caption text-text-secondary">
      <li class="flex items-center gap-xs">
        <span class="h-0.5 w-4 rounded-full bg-teal-300" aria-hidden="true"></span>{{ 'dashboard.delivered' | transloco }}
      </li>
      <li class="flex items-center gap-xs">
        <span class="h-0.5 w-4 rounded-full bg-teal-600" aria-hidden="true"></span>{{ 'dashboard.confirmed' | transloco }}
      </li>
    </ul>

    <svg
      class="block overflow-visible outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-border-focus"
      [attr.width]="width()"
      [attr.height]="height"
      tabindex="0"
      role="img"
      [attr.aria-label]="summary()"
      (pointermove)="track($event)"
      (pointerleave)="hovered.set(null)"
      (keydown)="step($event)"
      (blur)="hovered.set(null)"
    >
      <defs>
        <linearGradient id="cumulative-delivered" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" class="[stop-color:var(--color-teal-300)]" stop-opacity="0.28" />
          <stop offset="1" class="[stop-color:var(--color-teal-300)]" stop-opacity="0.02" />
        </linearGradient>
        <linearGradient id="cumulative-confirmed" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" class="[stop-color:var(--color-teal-600)]" stop-opacity="0.22" />
          <stop offset="1" class="[stop-color:var(--color-teal-600)]" stop-opacity="0.02" />
        </linearGradient>
      </defs>

      @for (tick of ticks(); track tick) {
        <line [attr.x1]="pad.left" [attr.x2]="width() - pad.right" [attr.y1]="y(tick)" [attr.y2]="y(tick)" class="stroke-gray-200" stroke-width="1" />
        <text [attr.x]="pad.left - 8" [attr.y]="y(tick)" dy="0.32em" text-anchor="end" class="fill-text-secondary text-[11px] tabular-nums">
          {{ tick | number }}
        </text>
      }

      <path [attr.d]="area('delivered')" fill="url(#cumulative-delivered)" />
      <path [attr.d]="area('confirmed')" fill="url(#cumulative-confirmed)" />
      <path [attr.d]="line('delivered')" fill="none" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" class="stroke-teal-300" />
      <path [attr.d]="line('confirmed')" fill="none" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" class="stroke-teal-600" />

      @if (last(); as end) {
        <circle [attr.cx]="x(days().length - 1)" [attr.cy]="y(end.delivered)" r="4" stroke-width="2" class="fill-teal-300 stroke-bg-surface" />
        <circle [attr.cx]="x(days().length - 1)" [attr.cy]="y(end.confirmed)" r="4" stroke-width="2" class="fill-teal-600 stroke-bg-surface" />
        <text [attr.x]="x(days().length - 1) + 10" [attr.y]="y(end.delivered)" dy="0.32em" class="fill-text-primary text-[12px] font-semibold">
          {{ end.delivered | number }}
        </text>
        @if (end.confirmed !== end.delivered) {
          <text [attr.x]="x(days().length - 1) + 10" [attr.y]="y(end.confirmed)" dy="0.32em" class="fill-text-secondary text-[12px]">
            {{ end.confirmed | number }}
          </text>
        }
      }

      <text [attr.x]="pad.left" [attr.y]="height - 6" class="fill-text-secondary text-[11px] tabular-nums">{{ days()[0]?.date }}</text>
      <text [attr.x]="width() - pad.right" [attr.y]="height - 6" text-anchor="end" class="fill-text-secondary text-[11px] tabular-nums">
        {{ last()?.date }}
      </text>

      @if (hoveredDay(); as day) {
        <line [attr.x1]="x(hovered()!)" [attr.x2]="x(hovered()!)" [attr.y1]="pad.top" [attr.y2]="height - pad.bottom" class="stroke-gray-400" stroke-width="1" />
        <circle [attr.cx]="x(hovered()!)" [attr.cy]="y(day.delivered)" r="4" stroke-width="2" class="fill-teal-300 stroke-bg-surface" />
        <circle [attr.cx]="x(hovered()!)" [attr.cy]="y(day.confirmed)" r="4" stroke-width="2" class="fill-teal-600 stroke-bg-surface" />
      }
    </svg>

    @if (hoveredDay(); as day) {
      <div
        role="status"
        class="pointer-events-none absolute top-8 z-10 flex min-w-36 flex-col gap-2xs rounded-md bg-bg-inverse px-md py-sm text-text-on-inverse shadow-lg"
        [style.left.px]="tooltipLeft()"
      >
        <span class="text-caption opacity-75">{{ day.date }}</span>
        <span class="flex items-center gap-sm">
          <span class="h-0.5 w-3 rounded-full bg-teal-300" aria-hidden="true"></span>
          <span class="text-label-md">{{ day.delivered | number }}</span>
          <span class="text-caption opacity-75">{{ 'dashboard.delivered' | transloco }}</span>
        </span>
        <span class="flex items-center gap-sm">
          <span class="h-0.5 w-3 rounded-full bg-teal-500" aria-hidden="true"></span>
          <span class="text-label-md">{{ day.confirmed | number }}</span>
          <span class="text-caption opacity-75">{{ 'dashboard.confirmed' | transloco }}</span>
        </span>
      </div>
    }
  `,
})
export class CumulativeChart {
  readonly days = input.required<CumulativeDay[]>();
  /** What the chart says, for those who cannot see it. */
  readonly summary = input('');

  protected readonly width = chartWidth();
  protected readonly height = HEIGHT;
  protected readonly pad = PAD;
  protected readonly hovered = signal<number | null>(null);

  protected readonly last = computed(() => this.days().at(-1));
  protected readonly ticks = computed(() => niceTicks(Math.max(0, ...this.days().map((day) => day.delivered))));
  private readonly top = computed(() => this.ticks().at(-1) ?? 1);
  protected readonly hoveredDay = computed(() => {
    const index = this.hovered();
    return index === null ? null : (this.days()[index] ?? null);
  });
  protected readonly tooltipLeft = computed(() => {
    const index = this.hovered() ?? 0;
    const left = this.x(index) + 12;
    return left + 160 > this.width() ? this.x(index) - 160 : left;
  });

  protected x(index: number): number {
    const span = Math.max(1, this.days().length - 1);
    return PAD.left + (index / span) * (this.width() - PAD.left - PAD.right);
  }

  protected y(value: number): number {
    return PAD.top + (1 - value / this.top()) * (HEIGHT - PAD.top - PAD.bottom);
  }

  protected line(series: 'delivered' | 'confirmed'): string {
    return this.days()
      .map((day, index) => `${index ? 'L' : 'M'}${this.x(index)},${this.y(day[series])}`)
      .join(' ');
  }

  protected area(series: 'delivered' | 'confirmed'): string {
    const days = this.days();
    if (!days.length) {
      return '';
    }
    const base = this.y(0);
    return `${this.line(series)} L${this.x(days.length - 1)},${base} L${this.x(0)},${base} Z`;
  }

  protected track(event: PointerEvent): void {
    const bounds = (event.currentTarget as SVGElement).getBoundingClientRect();
    const span = this.width() - PAD.left - PAD.right;
    const ratio = (event.clientX - bounds.left - PAD.left) / span;
    const last = this.days().length - 1;
    this.hovered.set(Math.max(0, Math.min(last, Math.round(ratio * last))));
  }

  protected step(event: KeyboardEvent): void {
    const last = this.days().length - 1;
    const current = this.hovered() ?? last;
    if (event.key === 'ArrowLeft') {
      this.hovered.set(Math.max(0, current - 1));
      event.preventDefault();
    } else if (event.key === 'ArrowRight') {
      this.hovered.set(Math.min(last, current + 1));
      event.preventDefault();
    }
  }
}
