// A simple in-memory cache with an expiry time (TTL).
// Used for the department list (24 h), search results (1 h) and the last 200 small images.

export class TTLCache {
  /**
   * @param {{ ttlMs: number, maxEntries?: number }} options
   */
  constructor({ ttlMs, maxEntries = 1000 }) {
    this.ttlMs = ttlMs;
    this.maxEntries = maxEntries;
    this.store = new Map(); // key -> { value, expiresAt }
    this.pending = new Map(); // key -> Promise (so requests at the same time share one load)
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return undefined;
    }
    // LRU: move the last used one to the end
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value;
  }

  set(key, value) {
    this.store.delete(key);
    this.store.set(key, { value, expiresAt: Date.now() + this.ttlMs });
    // If the cache is full, remove the oldest entry
    while (this.store.size > this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      this.store.delete(oldestKey);
    }
  }

  clear() {
    this.store.clear();
    this.pending.clear();
  }

  // Returns the cached value, or runs loader once and saves the result.
  async wrap(key, loader) {
    const hit = this.get(key);
    if (hit !== undefined) return hit;
    if (this.pending.has(key)) return this.pending.get(key);

    const promise = (async () => {
      try {
        const value = await loader();
        this.set(key, value);
        return value;
      } finally {
        this.pending.delete(key);
      }
    })();
    this.pending.set(key, promise);
    return promise;
  }
}

const HOUR = 60 * 60 * 1000;

export const departmentsCache = new TTLCache({ ttlMs: 24 * HOUR, maxEntries: 1 });
export const searchCache = new TTLCache({ ttlMs: HOUR, maxEntries: 500 });
export const imageCache = new TTLCache({ ttlMs: 24 * HOUR, maxEntries: 200 });
