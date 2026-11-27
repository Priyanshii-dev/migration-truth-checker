import { buildSummary, describeSpecFile, type ComponentStats } from './summary.js';

const stats = (
  module: string,
  component: string,
  tests: number,
  failures = 0,
  durationMs = 10,
  skipped = 0,
): ComponentStats => ({
  module,
  component,
  tests,
  failures,
  skipped,
  durationMs,
});

describe('describeSpecFile', () => {
  it('uses the folder under src as the module and the file name as the component', () => {
    expect(describeSpecFile('src/config/mapping.parser.spec.ts')).toEqual({
      module: 'Config',
      component: 'mapping.parser',
    });
  });

  it('writes well-known acronyms in capitals', () => {
    expect(describeSpecFile('src/cli/verify.options.spec.ts').module).toBe('CLI');
  });

  it('also understands the test folder and .test.ts files', () => {
    expect(describeSpecFile('test/reporter/format.test.ts')).toEqual({
      module: 'Reporter',
      component: 'format',
    });
  });

  it('turns hyphens into spaces and capitalises each word', () => {
    expect(describeSpecFile('src/data-access/repo.spec.ts').module).toBe('Data Access');
  });

  it('groups only by the first folder, however deep the file is', () => {
    expect(describeSpecFile('src/verification/deep/er/x.spec.ts').module).toBe('Verification');
  });

  it('puts files with no folder under Root', () => {
    expect(describeSpecFile('src/app.spec.ts')).toEqual({
      module: 'Root',
      component: 'app',
    });
  });

  it('accepts Windows style paths', () => {
    expect(describeSpecFile('src\\init\\type-mapper.spec.ts')).toEqual({
      module: 'Init',
      component: 'type-mapper',
    });
  });
});

describe('buildSummary', () => {
  it('groups components by module and sorts both alphabetically', () => {
    const summary = buildSummary([
      stats('Config', 'b', 1),
      stats('CLI', 'x', 1),
      stats('Config', 'a', 1),
    ]);

    expect(summary.modules.map((module) => module.name)).toEqual(['CLI', 'Config']);
    expect(summary.modules[1].components.map((component) => component.component)).toEqual([
      'a',
      'b',
    ]);
  });

  it('adds up subtotals and the grand total', () => {
    const summary = buildSummary([
      stats('Config', 'a', 8, 1, 100, 2),
      stats('Config', 'b', 4, 0, 50),
      stats('CLI', 'x', 3, 2, 25),
    ]);

    expect(summary.modules[1].subtotal).toEqual({
      tests: 12,
      failures: 1,
      skipped: 2,
      durationMs: 150,
    });
    expect(summary.total).toEqual({
      tests: 15,
      failures: 3,
      skipped: 2,
      durationMs: 175,
    });
  });

  it('returns an empty summary when there are no components', () => {
    expect(buildSummary([])).toEqual({
      modules: [],
      total: { tests: 0, failures: 0, skipped: 0, durationMs: 0 },
    });
  });
});
