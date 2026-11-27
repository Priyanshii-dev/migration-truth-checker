import type { Findings } from '../verification/verification.types.js';

/**
 * Counts every finding but only keeps the first few as samples, so a badly broken
 * migration cannot exhaust memory while the totals stay accurate.
 */
export class FindingCollector<T> {
  private total = 0;
  private readonly samples: T[] = [];

  constructor(private readonly sampleLimit: number) {}

  add(finding: T): void {
    this.total += 1;
    if (this.samples.length < this.sampleLimit) {
      this.samples.push(finding);
    }
  }

  snapshot(): Findings<T> {
    return { total: this.total, samples: [...this.samples] };
  }
}
