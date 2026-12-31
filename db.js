import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

// Usage log (SQLite), the image files it points to, and uploaded files.
export function openStore(dir) {
  const imagesDir = join(dir, 'images');
  mkdirSync(imagesDir, { recursive: true });
  const uploadsDir = join(dir, 'uploads');
  mkdirSync(uploadsDir, { recursive: true });
  const db = new DatabaseSync(join(dir, 'usage.db'));
  db.exec(`CREATE TABLE IF NOT EXISTS images (
    id TEXT PRIMARY KEY,
    created_at INTEGER NOT NULL,
    user TEXT NOT NULL,
    model TEXT NOT NULL,
    quality TEXT NOT NULL,
    size TEXT NOT NULL,
    prompt TEXT,
    text_tokens INTEGER NOT NULL DEFAULT 0,
    image_tokens INTEGER NOT NULL DEFAULT 0,
    output_tokens INTEGER NOT NULL DEFAULT 0,
    cost_usd REAL NOT NULL DEFAULT 0,
    deleted_at INTEGER
  )`);
  // The balance typed in from OpenAI's Billing page, and what that day had billed by then.
  db.exec(`CREATE TABLE IF NOT EXISTS balance (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    amount REAL NOT NULL,
    day INTEGER NOT NULL,
    baseline REAL NOT NULL,
    at INTEGER NOT NULL
  )`);

  const file = (id) => join(imagesDir, `${id}.png`);
  const countToday = () =>
    db.prepare('SELECT COUNT(*) AS n FROM images WHERE created_at >= ?').get(new Date().setUTCHours(0, 0, 0, 0)).n;

  return {
    db,
    imagesDir,
    uploadsDir,
    countToday,

    // Count and insert run with no await between them, so parallel calls cannot pass the cap.
    reserve({ user, model, quality, size, prompt }, cap) {
      if (countToday() >= cap) return null;
      const id = randomUUID();
      db.prepare('INSERT INTO images (id, created_at, user, model, quality, size, prompt) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run(id, Date.now(), user, model, quality, size, prompt);
      return id;
    },
    release(id) {
      db.prepare('DELETE FROM images WHERE id = ?').run(id);
    },
    recordUsage(id, { text, image, output, cost }) {
      db.prepare('UPDATE images SET text_tokens = ?, image_tokens = ?, output_tokens = ?, cost_usd = ? WHERE id = ?')
        .run(text, image, output, cost, id);
    },
    save(id, png) {
      writeFileSync(file(id), png);
    },
    // Today is the UTC day, like the cap. The longer figures cover a rolling 30 days.
    usageFor(user) {
      const since = db.prepare(
        'SELECT COUNT(*) AS calls, COALESCE(SUM(cost_usd), 0) AS cost FROM images WHERE user = ? AND created_at >= ?',
      );
      const month = since.get(user, Date.now() - 30 * 86_400_000);
      return { today: since.get(user, new Date().setUTCHours(0, 0, 0, 0)).calls, calls30: month.calls, cost30: month.cost };
    },
    // A user's own images that still exist. Unfinished calls have no file yet.
    recentImages(user, limit) {
      return db
        .prepare(
          "SELECT id, created_at, model, prompt FROM images WHERE user = ? AND deleted_at IS NULL AND size != 'document' ORDER BY created_at DESC",
        )
        .all(user)
        .filter((row) => existsSync(file(row.id)))
        .slice(0, limit);
    },
    storedFiles() {
      return { images: readdirSync(imagesDir).length, uploads: readdirSync(uploadsDir).length };
    },
    balance() {
      return db.prepare('SELECT amount, day, baseline, at FROM balance WHERE id = 1').get() ?? null;
    },
    setBalance(amount, day, baseline) {
      db.prepare('INSERT OR REPLACE INTO balance (id, amount, day, baseline, at) VALUES (1, ?, ?, ?, ?)')
        .run(amount, day, baseline, Date.now());
    },
    saveUpload(ext, bytes) {
      const name = `${randomUUID()}.${ext}`;
      writeFileSync(join(uploadsDir, name), bytes);
      return name;
    },
    markGone(id) {
      db.prepare('UPDATE images SET deleted_at = ? WHERE id = ?').run(Date.now(), id);
    },

    // Deletes old files, uploads and prompts. Token and cost rows stay for the dashboard.
    cleanup(retentionDays) {
      const old = db
        .prepare('SELECT id FROM images WHERE created_at <= ? AND (deleted_at IS NULL OR prompt IS NOT NULL)')
        .all(Date.now() - retentionDays * 86_400_000);
      const clear = db.prepare('UPDATE images SET prompt = NULL, deleted_at = COALESCE(deleted_at, ?) WHERE id = ?');
      for (const { id } of old) {
        rmSync(file(id), { force: true });
        clear.run(Date.now(), id);
      }
      for (const name of readdirSync(uploadsDir)) {
        const path = join(uploadsDir, name);
        if (statSync(path).mtimeMs <= Date.now() - retentionDays * 86_400_000) rmSync(path, { force: true });
      }
    },
  };
}
