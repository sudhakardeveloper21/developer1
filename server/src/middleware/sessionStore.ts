import session from "express-session";
import mysql from "mysql2/promise";

export class MysqlSessionStore extends session.Store {
  private pool: mysql.Pool;

  constructor(databaseUrl: string) {
    super();
    this.pool = mysql.createPool(databaseUrl);
  }

  get(sid: string, callback: (err: unknown, session?: session.SessionData | null) => void): void {
    this.pool
      .query("SELECT data, expires_at FROM sessions WHERE sid = ? LIMIT 1", [sid])
      .then(([rows]) => {
        const row = (rows as Array<{ data: string; expires_at: Date }>)[0];
        if (!row || new Date(row.expires_at).getTime() < Date.now()) {
          callback(null, null);
          return;
        }
        callback(null, JSON.parse(row.data) as session.SessionData);
      })
      .catch((error) => callback(error));
  }

  set(sid: string, sess: session.SessionData, callback?: (err?: unknown) => void): void {
    const maxAge = sess.cookie?.maxAge ?? 1000 * 60 * 60 * 24 * 14;
    const expires = new Date(Date.now() + maxAge);
    this.pool
      .query(
        "INSERT INTO sessions (sid, data, expires_at) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE data = VALUES(data), expires_at = VALUES(expires_at)",
        [sid, JSON.stringify(sess), expires],
      )
      .then(() => callback?.())
      .catch((error) => callback?.(error));
  }

  destroy(sid: string, callback?: (err?: unknown) => void): void {
    this.pool
      .query("DELETE FROM sessions WHERE sid = ?", [sid])
      .then(() => callback?.())
      .catch((error) => callback?.(error));
  }
}
