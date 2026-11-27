/**
 * Returns a copy of the value with object keys sorted, so two structures that only differ
 * in key order serialise to the same JSON. Values with a toJSON (Date, Buffer...) are
 * converted first.
 */
export function sortKeysDeep(value: unknown): unknown {
  if (value === null || typeof value !== 'object') {
    return value;
  }

  const serialisable = value as { toJSON?: () => unknown };
  if (typeof serialisable.toJSON === 'function') {
    return sortKeysDeep(serialisable.toJSON());
  }

  if (Array.isArray(value)) {
    return value.map(sortKeysDeep);
  }

  const record = value as Record<string, unknown>;
  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(record).sort()) {
    sorted[key] = sortKeysDeep(record[key]);
  }
  return sorted;
}
