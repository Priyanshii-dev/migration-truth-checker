import { MtcError } from './errors.js';

/** Returns the trimmed value, or throws a clear "Missing ..." error if it is empty. */
export function requireValue(value: string | undefined, description: string): string {
  if (!value || value.trim() === '') {
    throw new MtcError(`Missing ${description}`);
  }
  return value.trim();
}
