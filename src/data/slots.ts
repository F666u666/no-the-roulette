// The IDs in old v1 saves and URLs are stable. "33" now denotes a single
// trainer ticket. Archived matches keep their actual IDs and exact old pools.
export const trainer = '33';
export const partners = ['33', '34', '35'] as const;
export const mii = ['51', '52', '53'] as const;
export const isMii = (id: string) => id === '51' || id === '52' || id === '53';
export function slot(id: string) {
  return id === '34' || id === '35' ? trainer : id;
}
export function previousSlot(id: string | null) {
  return id && !isMii(id) ? slot(id) : null;
}
export function tickets(ids: readonly string[], previous: string | null = null): string[] {
  const skip = previousSlot(previous);
  const result = new Set<string>();
  for (const id of ids) {
    if (isMii(id)) continue;
    const key = slot(id);
    if (key !== skip) result.add(key);
  }
  return [...result];
}
