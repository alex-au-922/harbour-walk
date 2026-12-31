// Each Durable Object is one room. The table is empty between visits.
// A seat can be reused, so keep a room-local speaker key, never a login or token.
export class RoomHistory {
  private sql: SqlStorage

  constructor(sql: SqlStorage, resume = false) {
    this.sql = sql
    if (resume) return
    sql.exec(`CREATE TABLE IF NOT EXISTS visit_chat (
      n INTEGER PRIMARY KEY, id INTEGER NOT NULL, speaker INTEGER NOT NULL,
      at INTEGER NOT NULL, text TEXT NOT NULL
    )`)
    // A cold restart without surviving sockets must not expose an abandoned visit.
    this.clear()
  }

  private named=false

  append(id:number, speaker:number, at:number, text:string, nickname?:string) {
    // Older visits have no nickname column. Migrate in place on the first
    // named write, never during hibernation wake-up or ordinary movement.
    if(nickname){
      if(!this.named){
        const columns=this.sql.exec<{name:string}>('PRAGMA table_info(visit_chat)').toArray()
        if(!columns.some(c=>c.name==='nickname'))this.sql.exec('ALTER TABLE visit_chat ADD COLUMN nickname TEXT')
        this.named=true
      }
      return this.sql.exec<{n:number}>(
        'INSERT INTO visit_chat(id,speaker,at,text,nickname) VALUES (?,?,?,?,?) RETURNING n',
        id,speaker,at,text,nickname
      ).one().n
    }
    const row = this.sql.exec<{ n:number }>(
      'INSERT INTO visit_chat(id, speaker, at, text) VALUES (?, ?, ?, ?) RETURNING n',
      id, speaker, at, text
    ).one()
    return row.n
  }

  page(before:number | undefined, active:Map<number,number>) {
    const rows = this.sql.exec<{ n:number; id:number; speaker:number; at:number; text:string; nickname?:string|null }>(
      'SELECT * FROM visit_chat WHERE n < ? ORDER BY n DESC LIMIT 31',
      before ?? Number.MAX_SAFE_INTEGER
    ).toArray()
    const more = rows.length > 30
    if (more) rows.pop()
    const messages = rows.reverse().map(({speaker,nickname,...row}) => ({
      ...row,...(nickname?{nickname}:{}),...(active.get(row.id)===speaker?{}:{left:true}),
    }))
    return { messages, more }
  }

  clear() {
    this.sql.exec('DELETE FROM visit_chat')
  }
}
