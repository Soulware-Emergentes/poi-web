import { DecimalPipe } from '@angular/common';
import { Component, computed, input, signal } from '@angular/core';
import { chartWidth, niceTicks } from './chart-width';

/** A count on one day. */
export interface DailyCount {
  date: string;
  count: number;
}

const HEIGHT = 200;
const PAD = { top: 20, right: 8, bottom: 28, left: 32 };
const MAX_BAR = 24;

/**
 * One column per day on a shared count axis, rounded at the top and square at the baseline. Each
 * column, hovered or focused, gives its day and count; the busiest one carries its count on its cap.
 */
@Component({
  selector: 'app-daily-columns',
  imports: [DecimalPipe],
  host: { class: 'relative block' },
  template: `
    <svg class="block overflow-visible" [attr.width]="width()" [attr.height]="height" role="group" [attr.aria-label]="label()">
      @for (tick of ticks(); track tick) {
        <line [attr.x1]="pad.left" [attr.x2]="width() - pad.right" [attr.y1]="y(tick)" [attr.y2]="y(tick)" class="stroke-gray-200" stroke-width="1" />
        <text [attr.x]="pad.left - 8" [attr.y]="y(tick)" dy="0.32em" text-anchor="end" class="fill-text-secondary text-[11px] tabular-nums">
          {{ tick | number }}
        </text>
      }

      @for (day of days(); track day.date; let index = $index) {
        <g
          tabindex="0"
          role="img"
          class="cursor-default outline-none"
          [attr.aria-label]="day.date + ': ' + day.count"
          (pointerenter)="hovered.set(index)"
          (pointerleave)="hovered.set(null)"
          (focus)="hovered.set(index)"
          (blur)="hovered.set(null)"
        >
          <rect [attr.x]="slotX(index)" [attr.y]="pad.top" [attr.width]="slot()" [attr.height]="height - pad.top - pad.bottom" fill="transparent" />
          @if (hovered() === index) {
            <rect [attr.x]="slotX(index) + 1" [attr.y]="pad.top" [attr.width]="slot() - 2" [attr.height]="height - pad.top - pad.bottom" rx="4" class="fill-bg-muted" />
          }
          @if (day.count > 0) {
            <path [attr.d]="column(index, day.count)" [class]="hovered() === index ? 'fill-teal-500' : 'fill-teal-600'" />
          }
          @if (day.count > 0 && day.count === peak() && index === peakIndex()) {
            <text [attr.x]="center(index)" [attr.y]="y(day.count) - 6" text-anchor="middle" class="fill-text-primary text-[12px] font-semibold">
              {{ day.count | number }}
            </text>
          }
        </g>
      }

      <line [attr.x1]="pad.left" [attr.x2]="width() - pad.right" [attr.y1]="y(0)" [attr.y2]="y(0)" class="stroke-gray-400" stroke-width="1" />
      <text [attr.x]="pad.left" [attr.y]="height - 6" class="fill-text-secondary text-[11px] tabular-nums">{{ days()[0]?.date }}</text>
      <text [attr.x]="width() - pad.right" [attr.y]="height - 6" text-anchor="end" class="fill-text-secondary text-[11px] tabular-nums">
        {{ days().at(-1)?.date }}
      </text>
    </svg>

    @if (hovered() !== null && days()[hovered()!]; as day) {
      <div
        role="status"
        class="pointer-events-none absolute z-10 flex -translate-x-1/2 flex-col items-center rounded-md bg-bg-inverse px-sm py-xs whitespace-nowrap text-text-on-inverse shadow-lg"
        [style.left.px]="center(hovered()!)"
        [style.top.px]="0"
      >
        <span class="text-label-md">{{ day.count | number }}</span>
        <span class="text-caption opacity-75">{{ day.date }}</span>
      </div>
    }
  `,
})
export class DailyColumns {
  readonly days = input.required<DailyCount[]>();
  readonly label = input('');

  protected readonly width = chartWidth();
  protected readonly height = HEIGHT;
  protected readonly pad = PAD;
  protected readonly hovered = signal<number | null>(null);

  protected readonly peak = computed(() => Math.max(0, ...this.days().map((day) => day.count)));
  protected readonly peakIndex = computed(() => this.days().findIndex((day) => day.count === this.peak()));
  protected readonly ticks = computed(() => niceTicks(this.peak()));
  private readonly top = computed(() => this.ticks().at(-1) ?? 1);
  protected readonly slot = computed(() => (this.width() - PAD.left - PAD.right) / Math.max(1, this.days().length));

  protected slotX(index: number): number {
    return PAD.left + index * this.slot();
  }

  protected center(index: number): number {
    return this.slotX(index) + this.slot() / 2;
  }

  protected y(value: number): number {
    return PAD.top + (1 - value / this.top()) * (HEIGHT - PAD.top - PAD.bottom);
  }

  /** A column with a 2px gap to its neighbours, 4px rounded at the top only. */
  protected column(index: number, count: number): string {
    const width = Math.min(MAX_BAR, this.slot() - 2);
    const left = this.center(index) - width / 2;
    const top = this.y(count);
    const base = this.y(0);
    const radius = Math.min(4, width / 2, base - top);
    return [
      `M${left},${base}`,
      `V${top + radius}`,
      `Q${left},${top} ${left + radius},${top}`,
      `H${left + width - radius}`,
      `Q${left + width},${top} ${left + width},${top + radius}`,
      `V${base}`,
      'Z',
    ].join(' ');
  }
}
