import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Resolves the path aliases declared in tsconfig.json, including the ones
  // added by `nest g library`. Requires Vite 8, which ships this option.
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.spec.ts'],
    // Prints results as a "Test Coverage Report" table (see test/reporter/).
    // Run `pnpm test:verbose` to list every test case instead.
    reporters: ['./test/reporter/table-reporter.ts'],
  },
});
