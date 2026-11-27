import { describeSpecFile, type ComponentStats } from './summary.js';

/**
 * The few things we read from a Vitest `TestModule` (one spec file).
 * Describing them here, instead of importing Vitest's class, lets the tests
 * use small fake objects.
 */
export interface ModuleLike {
  relativeModuleId: string;
  state(): string;
  diagnostic(): { duration: number };
  children: { allTests(): Iterable<{ result(): { state: string } }> };
}

/** Counts the test cases in one spec file. */
export function collectComponent(module: ModuleLike): ComponentStats {
  let passed = 0;
  let failures = 0;
  let skipped = 0;

  for (const test of module.children.allTests()) {
    const { state } = test.result();
    if (state === 'passed') {
      passed++;
    } else if (state === 'failed') {
      failures++;
    } else if (state === 'skipped') {
      skipped++;
    }
  }

  // A file that crashes while loading (bad import, syntax error) has no test
  // results at all. Count it as one failed case so it cannot hide behind 100%.
  let tests = passed + failures;
  if (module.state() === 'failed' && failures === 0) {
    failures = 1;
    tests += 1;
  }

  return {
    ...describeSpecFile(module.relativeModuleId),
    tests,
    failures,
    skipped,
    durationMs: module.diagnostic().duration,
  };
}
