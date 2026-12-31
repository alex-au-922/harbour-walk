// The room clock is authoritative. Only video identifiers accompany the
// schedule. The presenter is the owner seat used by the stop controls.
export type Show = {
  preview: number
  previewLength: number
  presenter: number
  video?: string
  newYearVideo?: string
}

// Git imports provision an empty D1 at deploy time. Check once per binding,
// only on show I/O. Concurrent initializers are safe, and failures can retry.
// tests/install.test.mjs checks this against migrations/0001_show.sql.
const ready = new WeakSet<D1Database>()
async function ensureTable(db:D1Database) {
  if (ready.has(db)) return
  await db.prepare(`CREATE TABLE IF NOT EXISTS harbour_show (
    room TEXT PRIMARY KEY,
    start_ms INTEGER NOT NULL,
    duration_ms INTEGER NOT NULL,
    video_id TEXT,
    new_year_id TEXT
  ) WITHOUT ROWID;`).run()
  ready.add(db)
}

export async function readShow(db:D1Database, room:string, presenter:number):Promise<Show|null> {
  await ensureTable(db)
  const row = await db.prepare(
    'SELECT start_ms, duration_ms, video_id, new_year_id FROM harbour_show WHERE room = ?'
  ).bind(room).first<{start_ms:number; duration_ms:number; video_id:string|null; new_year_id:string|null}>()
  if (!row) return null
  return {
    preview: row.start_ms, previewLength: row.duration_ms,
    presenter: row.start_ms ? presenter : -1,
    video: row.video_id ?? undefined, newYearVideo: row.new_year_id ?? undefined,
  }
}

export async function removeShow(db:D1Database,room:string){
  await ensureTable(db)
  await db.prepare('DELETE FROM harbour_show WHERE room = ?').bind(room).run()
}

// Allowlist fields explicitly. No identity, visit token, position or chat belongs here.
export async function writeShow(db:D1Database, room:string, show:Show) {
  if (!show.preview && !show.newYearVideo) return removeShow(db,room)
  await ensureTable(db)
  await db.prepare(`
    INSERT INTO harbour_show(room, start_ms, duration_ms, video_id, new_year_id)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(room) DO UPDATE SET start_ms=excluded.start_ms,
      duration_ms=excluded.duration_ms, video_id=excluded.video_id, new_year_id=excluded.new_year_id
  `).bind(room, show.preview, show.previewLength, show.video ?? null, show.newYearVideo ?? null).run()
}
