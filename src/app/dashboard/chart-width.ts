import { DestroyRef, ElementRef, afterNextRender, inject, signal } from '@angular/core';

/**
 * The width of the host element, kept current as it resizes, for a chart to lay itself out in
 * pixels rather than stretch its text with a viewBox. Call it in a component's injection context.
 */
export function chartWidth(initial = 480) {
  const width = signal(initial);
  const host = inject<ElementRef<HTMLElement>>(ElementRef);
  const destroyRef = inject(DestroyRef);

  afterNextRender(() => {
    const observer = new ResizeObserver(([entry]) => {
      if (entry) {
        width.set(Math.max(160, Math.floor(entry.contentRect.width)));
      }
    });
    observer.observe(host.nativeElement);
    destroyRef.onDestroy(() => observer.disconnect());
  });

  return width.asReadonly();
}

/** @returns a round ceiling for an axis, and its ticks, at most `count` steps */
export function niceTicks(max: number, count = 4): number[] {
  const top = Math.max(1, max);
  const rough = top / count;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((factor) => factor * magnitude).find((candidate) => candidate >= rough) ?? rough;
  const ticks: number[] = [];
  for (let tick = 0; tick <= top + step / 2; tick += step) {
    ticks.push(tick);
    if (tick >= top) {
      break;
    }
  }
  if (ticks[ticks.length - 1] < top) {
    ticks.push(ticks[ticks.length - 1] + step);
  }
  return ticks;
}
