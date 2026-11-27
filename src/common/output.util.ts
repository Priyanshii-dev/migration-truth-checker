/** Progress and diagnostics go to stderr so `--json` output on stdout stays machine readable. */
export function writeProgress(message: string): void {
  process.stderr.write(message);
}

export function writeResult(text: string): void {
  process.stdout.write(text);
}
