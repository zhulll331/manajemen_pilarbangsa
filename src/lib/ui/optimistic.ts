const OPTIMISTIC_PREFIX = 'optimistic-';

export function createOptimisticId(prefix = 'optimistic'): string {
  const safePrefix = prefix.endsWith('-') ? prefix.slice(0, -1) : prefix;
  const unique =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return `${OPTIMISTIC_PREFIX}${safePrefix}-${unique}`;
}

export function isOptimisticId(id?: string | null): boolean {
  return typeof id === 'string' && id.startsWith(OPTIMISTIC_PREFIX);
}

export function applyOptimisticRemove<T>(
  items: readonly T[],
  getId: (item: T) => string,
  targetId: string
): { nextItems: T[]; removedItem: T | null; removedIndex: number } {
  const removedIndex = items.findIndex((item) => getId(item) === targetId);
  if (removedIndex === -1) {
    return {
      nextItems: [...items],
      removedItem: null,
      removedIndex: -1,
    };
  }
  const removedItem = items[removedIndex];
  const nextItems = [
    ...items.slice(0, removedIndex),
    ...items.slice(removedIndex + 1),
  ];
  return {
    nextItems,
    removedItem,
    removedIndex,
  };
}

export function restoreOptimisticItem<T>(
  items: readonly T[],
  item: T | null,
  originalIndex: number,
  getId: (entry: T) => string
): T[] {
  if (!item) return [...items];
  const itemId = getId(item);
  if (items.some((existing) => getId(existing) === itemId)) {
    return [...items];
  }

  const clampedIndex =
    originalIndex < 0 ? 0 : Math.min(originalIndex, items.length);
  return [
    ...items.slice(0, clampedIndex),
    item,
    ...items.slice(clampedIndex),
  ];
}

export function applyOptimisticInsert<T>(
  items: readonly T[],
  tempItem: T,
  position: 'start' | 'end' = 'start'
): T[] {
  return position === 'end' ? [...items, tempItem] : [tempItem, ...items];
}

export function reconcileOptimisticItem<T>(
  items: readonly T[],
  tempId: string,
  realItem: T,
  getId: (item: T) => string
): T[] {
  const realId = getId(realItem);
  const hasRealAlready = items.some(
    (item) => getId(item) === realId && getId(item) !== tempId
  );

  if (hasRealAlready) {
    return items.filter((item) => getId(item) !== tempId);
  }

  let replaced = false;
  const next = items.map((item) => {
    if (getId(item) === tempId) {
      replaced = true;
      return realItem;
    }
    return item;
  });

  return replaced ? next : [realItem, ...next];
}

export function mergeServerWithOptimistic<T>(
  serverItems: readonly T[],
  optimisticItems: readonly T[],
  hiddenIds: ReadonlySet<string>,
  getId: (item: T) => string
): T[] {
  const visibleServer = serverItems.filter((item) => !hiddenIds.has(getId(item)));
  const serverIds = new Set(visibleServer.map((item) => getId(item)));

  const activeOptimistic = optimisticItems.filter((item) => {
    const id = getId(item);
    return !hiddenIds.has(id) && !serverIds.has(id);
  });

  return [...activeOptimistic, ...visibleServer];
}
