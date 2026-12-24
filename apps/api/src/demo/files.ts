import type { Env } from "../index.js";

/** Pictures sent in the demonstration, kept in its database, so that it needs no bucket. It has what the routes use of R2. */
export function filesOf(db: D1Database, folder: string): R2Bucket {
  const at = (key: string) => `${folder}/${key}`;
  const files = {
    async put(key: string, value: ArrayBuffer, options?: R2PutOptions) {
      const type = (options?.httpMetadata as R2HTTPMetadata | undefined)?.contentType ?? "application/octet-stream";
      await db.prepare("INSERT OR REPLACE INTO demo_files (key, type, body) VALUES (?, ?, ?)").bind(at(key), type, value).run();
    },
    async get(key: string) {
      const file = await db.prepare("SELECT type, body FROM demo_files WHERE key = ?").bind(at(key)).first<{ type: string; body: number[] }>();
      return file && { body: new Uint8Array(file.body), httpEtag: `"${key}"`, writeHttpMetadata: (headers: Headers) => headers.set("Content-Type", file.type) };
    },
    async delete(keys: string | string[]) {
      await db.prepare("DELETE FROM demo_files WHERE key IN (SELECT value FROM json_each(?))").bind(JSON.stringify([keys].flat().map(at))).run();
    },
    async list({ prefix = "" }: R2ListOptions = {}) {
      const { results } = await db.prepare("SELECT key, length(body) AS size FROM demo_files WHERE substr(key, 1, ?) = ?").bind(at(prefix).length, at(prefix)).all<{ key: string; size: number }>();
      return { objects: results.map(({ key, size }) => ({ size, key: key.slice(folder.length + 1) })), truncated: false };
    },
  };
  return files as unknown as R2Bucket;
}

/** The cache only spares a query, and here there is nobody to notice. */
export const noCache = { get: async () => null, put: async () => {}, delete: async () => {} } as unknown as Env["Bindings"]["FUNSONA_CACHE"];
