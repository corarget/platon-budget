const lifetime = 15 * 60_000;

export async function readCatalogueCache(db, key) {
  if (!db) return null;
  try {
    const row = await db.prepare("SELECT payload FROM shopping_offers_cache WHERE term = ? AND expires > ?")
      .bind(key, Date.now()).first();
    return row ? JSON.parse(row.payload) : null;
  } catch {
    return null;
  }
}

export async function storeCatalogueCache(db, key, result) {
  if (!db || !result.products.some(product => !product.snapshot)) return;
  try {
    const now = Date.now();
    await db.prepare("CREATE TABLE IF NOT EXISTS shopping_offers_cache (term TEXT PRIMARY KEY, payload TEXT NOT NULL, expires INTEGER NOT NULL)").run();
    await db.batch([
      db.prepare("DELETE FROM shopping_offers_cache WHERE expires <= ?").bind(now),
      db.prepare("INSERT OR REPLACE INTO shopping_offers_cache (term, payload, expires) VALUES (?, ?, ?)")
        .bind(key, JSON.stringify(result), now + lifetime),
    ]);
  } catch {
    // Shopping can still use the stores when the cache is unavailable.
  }
}
