import { collectComponent, type ModuleLike } from './collect.js';

function fakeModule(
  states: string[],
  moduleState = 'passed',
  path = 'src/cli/verify.options.spec.ts',
): ModuleLike {
  return {
    relativeModuleId: path,
    state: () => moduleState,
    diagnostic: () => ({ duration: 42 }),
    children: {
      allTests: () => states.map((state) => ({ result: () => ({ state }) })),
    },
  };
}

describe('collectComponent', () => {
  it('counts executed tests, failures and skipped tests', () => {
    const result = collectComponent(
      fakeModule(['passed', 'passed', 'failed', 'skipped'], 'failed'),
    );

    expect(result).toMatchObject({ tests: 3, failures: 1, skipped: 1 });
  });

  it('reads the module, component and duration from the file', () => {
    expect(collectComponent(fakeModule(['passed']))).toMatchObject({
      module: 'CLI',
      component: 'verify.options',
      durationMs: 42,
    });
  });

  it('ignores tests that never ran', () => {
    expect(collectComponent(fakeModule(['passed', 'pending']))).toMatchObject({
      tests: 1,
    });
  });

  it('counts a file that failed to load as one failed test case', () => {
    expect(collectComponent(fakeModule([], 'failed'))).toMatchObject({
      tests: 1,
      failures: 1,
    });
  });

  it('does not add an extra failure when real tests already failed', () => {
    expect(collectComponent(fakeModule(['passed', 'failed'], 'failed'))).toMatchObject({
      tests: 2,
      failures: 1,
    });
  });
});
