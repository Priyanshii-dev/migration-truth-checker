/**
 * Terminal colours for the test report.
 *
 * A palette is a bag of small functions that wrap text in ANSI escape codes.
 * When colours are switched off every function returns the text unchanged, so
 * the report stays readable in CI logs, files and pipes.
 */

export type Style = (text: string) => string;

export interface Palette {
  /** Table borders. */
  border: Style;
  /** The report title. */
  title: Style;
  /** Column headers. */
  header: Style;
  /** Quiet text, such as module names. */
  dim: Style;
  /** The "Subtotal" label. */
  subtotal: Style;
  /** The "TOTAL" label. */
  total: Style;
  /** A number that signals trouble, such as a failure count. */
  danger: Style;
  /** Success rate at or above the "good" threshold. */
  rateGood: Style;
  /** Success rate between the "warn" and "good" thresholds. */
  rateWarn: Style;
  /** Success rate below the "warn" threshold. */
  rateBad: Style;
  /** The PASSED badge in the footer. */
  passed: Style;
  /** The FAILED badge in the footer. */
  failed: Style;
}

const RESET = '\u001B[0m';

function ansi(...codes: string[]): Style {
  const open = `\u001B[${codes.join(';')}m`;
  return (text) => `${open}${text}${RESET}`;
}

const plain: Style = (text) => text;

const NO_COLOR_PALETTE: Palette = {
  border: plain,
  title: plain,
  header: plain,
  dim: plain,
  subtotal: plain,
  total: plain,
  danger: plain,
  rateGood: plain,
  rateWarn: plain,
  rateBad: plain,
  passed: plain,
  failed: plain,
};

const COLOR_PALETTE: Palette = {
  border: ansi('90'),
  title: ansi('94'),
  header: ansi('97'),
  dim: ansi('90'),
  subtotal: ansi('90', '4'),
  total: ansi('97', '1', '4'),
  danger: ansi('91'),
  rateGood: ansi('30', '48;5;112'),
  rateWarn: ansi('38;5;208'),
  rateBad: ansi('30', '48;5;204'),
  passed: ansi('30', '48;5;112', '1'),
  failed: ansi('97', '48;5;160', '1'),
};

export function createPalette(colors: boolean): Palette {
  return colors ? COLOR_PALETTE : NO_COLOR_PALETTE;
}

/**
 * Decides whether to print colours. Follows the usual conventions:
 * NO_COLOR turns colours off, FORCE_COLOR turns them on, otherwise colours are
 * used only when writing to an interactive terminal.
 */
export function supportsColor(
  env: NodeJS.ProcessEnv = process.env,
  isTTY: boolean = Boolean(process.stdout.isTTY),
): boolean {
  if (env.NO_COLOR !== undefined && env.NO_COLOR !== '') {
    return false;
  }
  if (env.FORCE_COLOR !== undefined) {
    return env.FORCE_COLOR !== '0' && env.FORCE_COLOR !== 'false';
  }
  return isTTY && env.TERM !== 'dumb';
}
