export function applyLwwUpdate<T extends { id: string; updatedAt?: number }>(
  currentItems: T[],
  row: Record<string, unknown>
): T[] | null {
  const payload = row as unknown as T;
  if (!payload || !payload.id) return null;
  
  const idx = currentItems.findIndex(item => item.id === payload.id);
  
  if (idx >= 0) {
    const currentUpdatedAt = currentItems[idx].updatedAt || 0;
    const newUpdatedAt = payload.updatedAt || 0;
    if (newUpdatedAt > currentUpdatedAt) {
      const newItems = [...currentItems];
      newItems[idx] = payload;
      return newItems;
    }
  } else {
    return [...currentItems, payload];
  }
  
  return null;
}
