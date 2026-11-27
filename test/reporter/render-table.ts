/**
 * Draws the "Test Coverage Report" table.
 *
 *   ┌───────────────────────────────────────────────────────────────┐
 *   │                     Test Coverage Report                      │
 *   ├────────┬───────────┬────────────┬──────────┬───────────┬──────┤
 *   │ Module │ Component │ Test Cases │ Failures │ Durations │ ...  │
 *   ...
 *
 * How it works: the table is described as a list of lines. A "text" line is
 * made of spans, and a span can cover several columns (the title, "Subtotal"
 * and "TOTAL" cells do). A "rule" line is a horizontal border. The corner and
 * junction characters (`┬ ┼ ┴ ├ ┤ ...`) are chosen automatically by looking at
 * which vertical borders exist in the line above and the line below.
 */

import {
  DEFAULT_THRESHOLDS,
  formatDuration,
  formatRate,
  rateLevel,
  successRate,
  type RateThresholds,
} from './format.js';
import { createPalette, type Palette, type Style } from './palette.js';
import type { ModuleSummary, ReportSummary, Totals } from './summary.js';

export interface RenderOptions {
  /** Print ANSI colours. */
  colors: boolean;
  title?: string;
  thresholds?: RateThresholds;
}

type Align = 'left' | 'right' | 'center';

interface Span {
  /** First and last column covered by this span (inclusive). */
  from: number;
  to: number;
  text: string;
  align: Align;
  style: Style;
}

interface TextLine {
  kind: 'text';
  spans: Span[];
}

interface RuleLine {
  kind: 'rule';
  /** Leave the Module column open, because its cell continues down the group. */
  skipFirstColumn: boolean;
  /** Module name to print in the open Module column (vertical centring). */
  moduleLabel?: string;
}

type Line = TextLine | RuleLine;

const DEFAULT_TITLE = 'Test Coverage Report';
const HEADERS = ['Module', 'Component', 'Test Cases', 'Failures', 'Durations', 'Success Rate'];
const COLUMN_COUNT = HEADERS.length;
const CELL_PADDING = 2;

const identity: Style = (text) => text;

function span(
  from: number,
  to: number,
  text: string,
  align: Align = 'left',
  style: Style = identity,
): Span {
  return { from, to, text, align, style };
}

function cell(column: number, text: string, style: Style = identity): Span {
  return span(column, column, text, 'left', style);
}

// ---------------------------------------------------------------------------
// Building the lines
// ---------------------------------------------------------------------------

function rateCell(totals: Totals, palette: Palette, thresholds: RateThresholds): Span {
  const rate = successRate(totals.tests, totals.failures);
  if (rate === undefined) {
    return cell(5, ` ${formatRate(rate)} `, palette.dim);
  }

  const styles = {
    good: palette.rateGood,
    warn: palette.rateWarn,
    bad: palette.rateBad,
  };
  return cell(5, ` ${formatRate(rate)} `, styles[rateLevel(rate, thresholds)]);
}

/** The four number columns shared by component rows, subtotals and the grand total. */
function metricCells(totals: Totals, palette: Palette, thresholds: RateThresholds): Span[] {
  return [
    cell(2, String(totals.tests)),
    cell(3, String(totals.failures), totals.failures > 0 ? palette.danger : identity),
    cell(4, formatDuration(totals.durationMs)),
    rateCell(totals, palette, thresholds),
  ];
}

function moduleLines(module: ModuleSummary, palette: Palette, thresholds: RateThresholds): Line[] {
  const lines: Line[] = [];
  // The Module cell is one tall cell. Its label sits on the middle line of the group.
  const middle = module.components.length - 1;

  module.components.forEach((component, index) => {
    if (index > 0) {
      lines.push({
        kind: 'rule',
        skipFirstColumn: true,
        moduleLabel: lines.length === middle ? module.name : undefined,
      });
    }

    lines.push({
      kind: 'text',
      spans: [
        cell(0, lines.length === middle ? module.name : '', palette.dim),
        cell(1, component.component),
        ...metricCells(component, palette, thresholds),
      ],
    });
  });

  lines.push(
    { kind: 'rule', skipFirstColumn: false },
    {
      kind: 'text',
      spans: [
        span(0, 1, 'Subtotal', 'right', palette.subtotal),
        ...metricCells(module.subtotal, palette, thresholds),
      ],
    },
    { kind: 'rule', skipFirstColumn: false },
  );

  return lines;
}

function buildLines(summary: ReportSummary, options: RenderOptions, palette: Palette): Line[] {
  const thresholds = options.thresholds ?? DEFAULT_THRESHOLDS;
  const rule: RuleLine = { kind: 'rule', skipFirstColumn: false };

  return [
    rule,
    {
      kind: 'text',
      spans: [span(0, COLUMN_COUNT - 1, options.title ?? DEFAULT_TITLE, 'center', palette.title)],
    },
    rule,
    {
      kind: 'text',
      spans: HEADERS.map((header, column) => cell(column, header, palette.header)),
    },
    rule,
    ...summary.modules.flatMap((module) => moduleLines(module, palette, thresholds)),
    {
      kind: 'text',
      spans: [
        span(0, 1, 'TOTAL', 'right', palette.total),
        ...metricCells(summary.total, palette, thresholds),
      ],
    },
    rule,
  ];
}

// ---------------------------------------------------------------------------
// Measuring
// ---------------------------------------------------------------------------

/** Width of the text area inside a span, excluding its one-space padding on each side. */
function innerWidth(widths: readonly number[], from: number, to: number): number {
  let total = 0;
  for (let column = from; column <= to; column++) {
    total += widths[column] + CELL_PADDING;
  }
  // Borders swallowed by a multi-column span count as usable space too.
  return total + (to - from) - CELL_PADDING;
}

function measureColumns(lines: readonly Line[]): number[] {
  const widths = HEADERS.map(() => 0);

  for (const line of lines) {
    if (line.kind === 'rule') {
      widths[0] = Math.max(widths[0], line.moduleLabel?.length ?? 0);
      continue;
    }
    for (const item of line.spans) {
      if (item.from === item.to) {
        widths[item.from] = Math.max(widths[item.from], item.text.length);
      }
    }
  }

  // A wide title or label that does not fit makes its last column wider.
  for (const line of lines) {
    if (line.kind === 'rule') {
      continue;
    }
    for (const item of line.spans) {
      const missing = item.text.length - innerWidth(widths, item.from, item.to);
      if (item.from !== item.to && missing > 0) {
        widths[item.to] += missing;
      }
    }
  }

  return widths;
}

// ---------------------------------------------------------------------------
// Drawing
// ---------------------------------------------------------------------------

const UP = 8;
const DOWN = 4;
const LEFT = 2;
const RIGHT = 1;

const JUNCTIONS: Record<number, string> = {
  [UP | DOWN | LEFT | RIGHT]: '┼',
  [DOWN | LEFT | RIGHT]: '┬',
  [UP | LEFT | RIGHT]: '┴',
  [UP | DOWN | RIGHT]: '├',
  [UP | DOWN | LEFT]: '┤',
  [UP | DOWN]: '│',
  [DOWN | RIGHT]: '┌',
  [DOWN | LEFT]: '┐',
  [UP | RIGHT]: '└',
  [UP | LEFT]: '┘',
  [LEFT | RIGHT]: '─',
};

function junction(up: boolean, down: boolean, left: boolean, right: boolean): string {
  const key = (up ? UP : 0) | (down ? DOWN : 0) | (left ? LEFT : 0) | (right ? RIGHT : 0);
  return JUNCTIONS[key] ?? ' ';
}

/** Columns where a vertical border is drawn in a text line. */
function borderPositions(line: Line | undefined): Set<number> {
  const positions = new Set<number>();
  if (line?.kind === 'text') {
    for (const item of line.spans) {
      positions.add(item.from);
    }
    positions.add(COLUMN_COUNT);
  }
  return positions;
}

function drawTextLine(line: TextLine, widths: readonly number[], palette: Palette): string {
  const border = palette.border('│');

  const cells = line.spans.map((item) => {
    const free = Math.max(innerWidth(widths, item.from, item.to) - item.text.length, 0);
    const before = { left: 0, right: free, center: Math.floor(free / 2) }[item.align];
    const text = item.text === '' ? '' : item.style(item.text);
    return ` ${' '.repeat(before)}${text}${' '.repeat(free - before)} ${border}`;
  });

  return `${border}${cells.join('')}`;
}

function drawRule(
  line: RuleLine,
  above: Line | undefined,
  below: Line | undefined,
  widths: readonly number[],
  palette: Palette,
): string {
  const up = borderPositions(above);
  const down = borderPositions(below);
  const hasSegment = (column: number): boolean =>
    column >= 0 && column < COLUMN_COUNT && !(line.skipFirstColumn && column === 0);

  let out = '';
  for (let position = 0; position <= COLUMN_COUNT; position++) {
    const corner = junction(
      up.has(position),
      down.has(position),
      hasSegment(position - 1),
      hasSegment(position),
    );
    out += palette.border(corner);

    if (position === COLUMN_COUNT) {
      break;
    }
    if (hasSegment(position)) {
      out += palette.border('─'.repeat(widths[position] + CELL_PADDING));
    } else {
      const label = (line.moduleLabel ?? '').padEnd(widths[position]);
      out += ` ${line.moduleLabel ? palette.dim(label) : label} `;
    }
  }
  return out;
}

/** Renders the whole report as text (one string, lines separated by `\n`, no trailing newline). */
export function renderTable(summary: ReportSummary, options: RenderOptions): string {
  const palette = createPalette(options.colors);
  const lines = buildLines(summary, options, palette);
  const widths = measureColumns(lines);

  return lines
    .map((line, index) =>
      line.kind === 'text'
        ? drawTextLine(line, widths, palette)
        : drawRule(line, lines[index - 1], lines[index + 1], widths, palette),
    )
    .join('\n');
}
