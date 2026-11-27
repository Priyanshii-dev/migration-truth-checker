/**
 * Turns raw per-file test results into the rows of the report:
 * test files are grouped into modules, and each module gets a subtotal.
 *
 * Nothing here knows about Vitest, so it is easy to test.
 */

/** Results for one spec file (a "component" in the report). */
export interface ComponentStats {
  /** Folder the spec lives in, shown in the Module column. */
  module: string;
  /** Spec file name without `.spec.ts`, shown in the Component column. */
  component: string;
  /** Test cases that ran (passed + failed). Skipped tests are not counted here. */
  tests: number;
  failures: number;
  skipped: number;
  durationMs: number;
}

export interface Totals {
  tests: number;
  failures: number;
  skipped: number;
  durationMs: number;
}

export interface ModuleSummary {
  name: string;
  components: ComponentStats[];
  subtotal: Totals;
}

export interface ReportSummary {
  modules: ModuleSummary[];
  total: Totals;
}

const SPEC_SUFFIX = /\.(spec|test)\.[cm]?[jt]sx?$/;
const ROOT_FOLDERS = new Set(['src', 'test', 'tests']);
const ACRONYMS = new Set(['cli', 'api', 'db', 'sql']);

const EMPTY_TOTALS: Totals = {
  tests: 0,
  failures: 0,
  skipped: 0,
  durationMs: 0,
};

/** `verify-options` -> `Verify Options`, `cli` -> `CLI`. */
function titleCase(folder: string): string {
  return folder
    .split(/[-_]/)
    .filter(Boolean)
    .map((word) =>
      ACRONYMS.has(word.toLowerCase())
        ? word.toUpperCase()
        : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join(' ');
}

/**
 * Works out which module and component a spec file belongs to, from its path.
 *
 *   src/cli/verify.options.spec.ts  ->  { module: 'CLI',    component: 'verify.options' }
 *   test/reporter/format.spec.ts    ->  { module: 'Reporter', component: 'format' }
 *   src/app.spec.ts                 ->  { module: 'Root',   component: 'app' }
 */
export function describeSpecFile(relativePath: string): {
  module: string;
  component: string;
} {
  const segments = relativePath.replaceAll('\\', '/').split('/').filter(Boolean);
  const file = segments.pop() ?? relativePath;

  if (segments.length > 0 && ROOT_FOLDERS.has(segments[0].toLowerCase())) {
    segments.shift();
  }

  return {
    module: segments.length > 0 ? titleCase(segments[0]) : 'Root',
    component: file.replace(SPEC_SUFFIX, ''),
  };
}

export function addTotals(a: Totals, b: Totals): Totals {
  return {
    tests: a.tests + b.tests,
    failures: a.failures + b.failures,
    skipped: a.skipped + b.skipped,
    durationMs: a.durationMs + b.durationMs,
  };
}

function sumTotals(items: readonly Totals[]): Totals {
  return items.reduce(addTotals, EMPTY_TOTALS);
}

/** Groups components by module, sorts everything alphabetically and adds subtotals and a grand total. */
export function buildSummary(components: readonly ComponentStats[]): ReportSummary {
  const byModule = new Map<string, ComponentStats[]>();
  for (const component of components) {
    const group = byModule.get(component.module) ?? [];
    group.push(component);
    byModule.set(component.module, group);
  }

  const modules: ModuleSummary[] = [...byModule.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, group]) => {
      const sorted = [...group].sort((a, b) => a.component.localeCompare(b.component));
      return { name, components: sorted, subtotal: sumTotals(sorted) };
    });

  return {
    modules,
    total: sumTotals(modules.map((module) => module.subtotal)),
  };
}
