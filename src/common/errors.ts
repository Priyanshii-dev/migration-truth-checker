/** An error whose message is safe and useful to show directly to the person running the CLI. */
export class MtcError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MtcError';
  }
}

export const EXIT_CODES = {
  OK: 0,
  MISMATCH: 1,
  ERROR: 2,
} as const;

export function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
