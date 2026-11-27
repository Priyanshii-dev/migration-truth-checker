import { createPalette } from './palette.js';
import { renderTable } from './render-table.js';
import { buildSummary, type ComponentStats } from './summary.js';

const stats = (
  module: string,
  component: string,
  tests: number,
  failures: number,
  durationMs: number,
): ComponentStats => ({
  module,
  component,
  tests,
  failures,
  skipped: 0,
  durationMs,
});

const plain = { colors: false };

describe('renderTable', () => {
  it('draws title, headers, merged module cells, subtotals and a total', () => {
    const summary = buildSummary([
      stats('Services', 'User', 50, 4, 187_000),
      stats('Services', 'Payment', 100, 0, 435_000),
      stats('Controllers', 'Order', 24, 0, 90_000),
    ]);

    expect(renderTable(summary, plain).split('\n')).toEqual([
      '┌────────────────────────────────────────────────────────────────────────────┐',
      '│                            Test Coverage Report                            │',
      '├─────────────┬───────────┬────────────┬──────────┬───────────┬──────────────┤',
      '│ Module      │ Component │ Test Cases │ Failures │ Durations │ Success Rate │',
      '├─────────────┼───────────┼────────────┼──────────┼───────────┼──────────────┤',
      '│ Controllers │ Order     │ 24         │ 0        │ 1m 30s    │  100.0%      │',
      '├─────────────┴───────────┼────────────┼──────────┼───────────┼──────────────┤',
      '│                Subtotal │ 24         │ 0        │ 1m 30s    │  100.0%      │',
      '├─────────────┬───────────┼────────────┼──────────┼───────────┼──────────────┤',
      '│             │ Payment   │ 100        │ 0        │ 7m 15s    │  100.0%      │',
      '│ Services    ├───────────┼────────────┼──────────┼───────────┼──────────────┤',
      '│             │ User      │ 50         │ 4        │ 3m 7s     │  92.0%       │',
      '├─────────────┴───────────┼────────────┼──────────┼───────────┼──────────────┤',
      '│                Subtotal │ 150        │ 4        │ 10m 22s   │  97.3%       │',
      '├─────────────────────────┼────────────┼──────────┼───────────┼──────────────┤',
      '│                   TOTAL │ 174        │ 4        │ 11m 52s   │  97.7%       │',
      '└─────────────────────────┴────────────┴──────────┴───────────┴──────────────┘',
    ]);
  });

  it('uses a custom title', () => {
    const output = renderTable(buildSummary([stats('A', 'x', 1, 0, 1)]), {
      ...plain,
      title: 'My Report',
    });
    expect(output).toContain('My Report');
    expect(output).not.toContain('Test Coverage Report');
  });

  it('keeps every line the same width, even with a long title', () => {
    const summary = buildSummary([stats('A', 'x', 1, 0, 1)]);
    const output = renderTable(summary, {
      ...plain,
      title: 'A title that is much wider than the table would normally be, on purpose',
    });

    const widths = new Set(output.split('\n').map((line) => line.length));
    expect(widths.size).toBe(1);
  });

  it('shows n/a when a file has no test cases', () => {
    const output = renderTable(buildSummary([stats('A', 'empty', 0, 0, 0)]), plain);
    expect(output).toContain('n/a');
  });

  it('prints no escape codes when colours are off', () => {
    const output = renderTable(buildSummary([stats('A', 'x', 1, 0, 1)]), plain);
    expect(output).not.toContain('\u001B');
  });

  describe('with colours', () => {
    const palette = createPalette(true);
    const render = (tests: number, failures: number) =>
      renderTable(buildSummary([stats('A', 'x', tests, failures, 1)]), {
        colors: true,
      });

    it('marks a high success rate green', () => {
      expect(render(100, 0)).toContain(palette.rateGood(' 100.0% '));
    });

    it('marks a middling success rate orange', () => {
      expect(render(4, 1)).toContain(palette.rateWarn(' 75.0% '));
    });

    it('marks a low success rate red', () => {
      expect(render(10, 7)).toContain(palette.rateBad(' 30.0% '));
    });

    it('colours failure counts above zero', () => {
      expect(render(10, 2)).toContain(palette.danger('2'));
      expect(render(10, 0)).not.toContain(palette.danger('0'));
    });

    it('honours custom thresholds', () => {
      const output = renderTable(buildSummary([stats('A', 'x', 100, 5, 1)]), {
        colors: true,
        thresholds: { good: 99, warn: 90 },
      });
      expect(output).toContain(palette.rateWarn(' 95.0% '));
    });
  });
});
