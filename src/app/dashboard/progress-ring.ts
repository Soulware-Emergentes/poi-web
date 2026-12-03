import { PercentPipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';

const RADIUS = 70;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * A ring filling as a target is met: the confirmed share, then what waits for review after it, on
 * a track of what remains. Drawn for a dark surface, with the confirmed share in its middle.
 */
@Component({
  selector: 'app-progress-ring',
  imports: [PercentPipe],
  host: { class: 'relative grid size-44 shrink-0 place-items-center' },
  template: `
    <svg viewBox="0 0 176 176" class="absolute inset-0 size-full -rotate-90" aria-hidden="true">
      <circle cx="88" cy="88" [attr.r]="radius" fill="none" stroke-width="14" class="stroke-navy-700" />
      @if (reviewLength() > 0) {
        <circle
          cx="88"
          cy="88"
          [attr.r]="radius"
          fill="none"
          stroke-width="14"
          stroke-linecap="round"
          class="stroke-teal-600"
          [attr.stroke-dasharray]="reviewLength() + ' ' + circumference"
          [attr.stroke-dashoffset]="-confirmedLength()"
        />
      }
      @if (confirmedLength() > 0) {
        <circle
          cx="88"
          cy="88"
          [attr.r]="radius"
          fill="none"
          stroke-width="14"
          stroke-linecap="round"
          class="stroke-teal-300"
          [attr.stroke-dasharray]="confirmedLength() + ' ' + circumference"
        />
      }
    </svg>
    <div class="relative flex flex-col items-center">
      <span class="text-[2.75rem] leading-none font-semibold">{{ confirmed() | percent: '1.0-1' }}</span>
      <span class="mt-2xs text-caption opacity-75">{{ label() }}</span>
    </div>
  `,
})
export class ProgressRing {
  /** The confirmed share of the target, 0 to 1. */
  readonly confirmed = input.required<number>();
  /** The share delivered and waiting for review, 0 to 1. */
  readonly inReview = input(0);
  readonly label = input('');

  protected readonly radius = RADIUS;
  protected readonly circumference = CIRCUMFERENCE;
  /** A sliver at least, so a share above zero shows. */
  protected readonly confirmedLength = computed(() => arc(this.confirmed()));
  protected readonly reviewLength = computed(() =>
    arc(Math.min(this.inReview(), 1 - this.confirmed())),
  );
}

function arc(share: number): number {
  return share > 0 ? Math.max(4, Math.min(1, share) * CIRCUMFERENCE) : 0;
}
