-- One short-lived row per room with a manual show or a queued track.
CREATE TABLE IF NOT EXISTS harbour_show (
  room TEXT PRIMARY KEY,
  start_ms INTEGER NOT NULL,
  duration_ms INTEGER NOT NULL,
  video_id TEXT,
  new_year_id TEXT
) WITHOUT ROWID;
