import type { Page } from '@/api/types';

/**
 * Flattens cursor pages into one list in server order, keeping only the first
 * item for each id. A post can show up on two pages when new posts arrive
 * between page requests.
 */
export function combinePages<T extends { id: string }>(pages: readonly Page<T>[] | undefined): T[] {
  if (!pages) return [];
  const seen = new Set<string>();
  const items: T[] = [];
  for (const page of pages) {
    for (const item of page.items) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      items.push(item);
    }
  }
  return items;
}
