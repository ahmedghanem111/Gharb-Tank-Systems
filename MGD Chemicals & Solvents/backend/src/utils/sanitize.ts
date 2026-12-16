/**
 * Recursively strips MongoDB operator keys (starting with '$' or containing '.')
 * from objects to protect against NoSQL injection.
 */
export function stripMongoOperators<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripMongoOperators(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
    const cleaned: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k.startsWith('$') || k.includes('.')) {
        continue;
      }
      cleaned[k] = stripMongoOperators(v);
    }
    return cleaned as T;
  }
  return value;
}

/**
 * Escapes regex special characters for safe MongoDB $regex searches.
 */
export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
