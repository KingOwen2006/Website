// Small, bounded caches for public content only. Never use for accounts or orders.
export function sessionCache<T>(key: string, maxAge: number, valid: (value: unknown) => value is T, limit = 6) {
  type Entry = {savedAt: number; value: T};
  const entries = new Map<string, Entry>();
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    if (Array.isArray(saved)) {
      for (const row of saved.slice(-limit)) {
        if (Array.isArray(row) && typeof row[0] === 'string' && row[1] &&
            Number.isFinite(row[1].savedAt) && valid(row[1].value)) entries.set(row[0], row[1]);
      }
    }
  } catch { /* Memory caching still works if browser storage is unavailable. */ }
  return {
    get(id: string): T | undefined {
      const entry = entries.get(id);
      if (!entry || Date.now() - entry.savedAt >= maxAge || entry.savedAt > Date.now()) return;
      return entry.value;
    },
    set(id: string, value: T) {
      entries.delete(id);
      entries.set(id, {savedAt: Date.now(), value});
      while (entries.size > limit) entries.delete(entries.keys().next().value!);
      try {
        const json = JSON.stringify([...entries]);
        if (json.length <= 1_000_000) sessionStorage.setItem(key, json);
      } catch { /* A quota limit must not prevent reading a post. */ }
    },
  };
}
