// Small in-process TTL cache (single instance). Used for cheap AI results such as thread summaries.
export class TTLCache {
  constructor({ ttlMs = 10 * 60 * 1000, max = 200 } = {}) { this.ttl = ttlMs; this.max = max; this.m = new Map(); }
  get(k) {
    const e = this.m.get(k);
    if (!e) return undefined;
    if (e.exp < Date.now()) { this.m.delete(k); return undefined; }
    return e.v;
  }
  set(k, v) {
    if (this.m.size >= this.max) this.m.delete(this.m.keys().next().value);
    this.m.set(k, { v, exp: Date.now() + this.ttl });
  }
}
