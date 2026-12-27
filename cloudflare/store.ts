/** Minimal structural D1 interface: also exercised against SQLite in the local tests. */
export interface Statement {
  bind(...args: (string | number)[]): Statement;
}
export interface QueryResult {
  results?: Record<string, unknown>[];
  meta: { changes: number };
  success: boolean;
}
export interface Database {
  prepare(sql: string): Statement;
  batch(statements: Statement[]): Promise<QueryResult[]>;
}
export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
type Revisioned = { revision: number };
type Row = { collection: string; record_id: string; position: number; payload: string };
type Receipt = { actor_id: string; digest: string; result_json: string };
const MAX_CHANGE_BYTES = 1_000_000;
const bytes = (s: string) => new TextEncoder().encode(s).byteLength;
const key = (r: Row) => JSON.stringify([r.collection, r.record_id]);
function rows<W extends Revisioned>(w: W): Row[] {
  const result: Row[] = [];
  for (const [collection, value] of Object.entries(w)) {
    if (collection === "revision") continue;
    if (Array.isArray(value)) {
      value.forEach((v, position) => {
        if (!v || typeof v.id !== "string" || !v.id) throw new ApiError(422, "Invalid record identifier.");
        // History uses an immutable time rank. Inserting a new event must not
        // rewrite every older row (and consume the D1 Free write allowance).
        if(["audit","activity","publishing","enquiries"].includes(collection)) {
          const time=Date.parse(v.at || v.timestamp || v.submittedAt);
          if(Number.isFinite(time)) position=Number.MAX_SAFE_INTEGER-time;
        }
        result.push({ collection, record_id: v.id, position, payload: JSON.stringify(v) });
      });
    } else {
      result.push({ collection, record_id: "value", position: 0, payload: JSON.stringify(value) });
    }
  }
  if (new Set(result.map(key)).size !== result.length) throw new ApiError(422, "Duplicate record identifier.");
  return result;
}
const guard = "EXISTS (SELECT 1 FROM workspace_state WHERE id=1 AND revision=? AND last_request=?)";
const writeRows = `INSERT INTO workspace_records(collection,record_id,position,payload)
 SELECT json_extract(value,'$.collection'),json_extract(value,'$.record_id'),json_extract(value,'$.position'),json_extract(value,'$.payload')
 FROM json_each(?) WHERE ${guard}
 ON CONFLICT(collection,record_id) DO UPDATE SET position=excluded.position,payload=excluded.payload`;
const deleteRows = `DELETE FROM workspace_records WHERE (collection,record_id) IN
 (SELECT json_extract(value,'$.collection'),json_extract(value,'$.record_id') FROM json_each(?)) AND ${guard}`;
/** Commands run on the server. A CAS and guarded row changes/receipt are one D1 batch.
 * Database is initially empty; no demo seed and no client snapshot overwrite endpoint. */
export class WorkspaceStore<W extends Revisioned> {
  constructor(private db: Database, private seed: () => W) {}
  private stmt(sql: string, ...args: (string | number)[]) { return this.db.prepare(sql).bind(...args); }
  async load(): Promise<W> {
    const [meta, records] = await this.db.batch([
      this.stmt("SELECT revision FROM workspace_state WHERE id=1"),
      this.stmt("SELECT collection,record_id,position,payload FROM workspace_records ORDER BY collection,position,record_id"),
    ]);
    if (!meta.results?.length) {
      if (records.results?.length) throw new ApiError(503, "Workspace integrity check failed.");
      return this.seed();
    }
    const w = this.seed() as W & Record<string, unknown>;
    const data = w as Record<string, unknown>;
    for (const name of Object.keys(data)) if (Array.isArray(data[name])) data[name] = [];
    const seen = new Set<string>();
    for (const r of (records.results ?? []) as Row[]) {
      if (!Object.hasOwn(data, r.collection) || r.collection === "revision") throw new ApiError(503, "Workspace schema mismatch.");
      const value = JSON.parse(r.payload);
      const field = data[r.collection];
      if (Array.isArray(field)) field.push(value);
      else {
        if (seen.has(r.collection) || r.record_id !== "value") throw new ApiError(503, "Workspace integrity check failed.");
        data[r.collection] = value;
        seen.add(r.collection);
      }
    }
    for (const name of Object.keys(data)) if (name !== "revision" && !Array.isArray(data[name]) && !seen.has(name)) throw new ApiError(503, "Workspace metadata missing.");
    w.revision = Number(meta.results[0].revision);
    return w;
  }
  private async receipt(requestId: string, actor: string, digest: string) {
    const [result] = await this.db.batch([this.stmt("SELECT actor_id,digest,result_json FROM command_receipts WHERE request_id=?", requestId)]);
    const row = result.results?.[0] as Receipt | undefined;
    if (!row) return undefined;
    if (row.actor_id !== actor || row.digest !== digest) throw new ApiError(409, "Request ID already used.");
    return { result: JSON.parse(row.result_json) as unknown, workspace: await this.load() };
  }
  async transact(input: { requestId: string; actor: string; digest: string; commandType: string; expectedRevision: number }, command: (w: W) => unknown) {
    const {requestId, actor, digest, commandType, expectedRevision} = input;
    const existing = await this.receipt(requestId, actor, digest);
    if (existing) return existing;
    const before = await this.load();
    if (before.revision !== expectedRevision) throw new ApiError(409, "Workspace changed. Reload before retrying.");
    const was = rows(before);
    const workspace = structuredClone(before);
    const result = command(workspace) ?? null;
    workspace.revision = expectedRevision + 1;
    const now = rows(workspace);
    const oldMap = new Map(was.map(r => [key(r), r]));
    const nextMap = new Map(now.map(r => [key(r), r]));
    // Revision 0 has no persisted rows; store the full clean seed on first mutation.
    const changes = expectedRevision === 0 ? now : now.filter(r => {
      const old = oldMap.get(key(r));
      return !old || old.payload !== r.payload || old.position !== r.position;
    });
    const removed = was.filter(r => !nextMap.has(key(r))).map(({collection, record_id}) => ({collection,record_id}));
    const changeJson = JSON.stringify(changes);
    const removeJson = JSON.stringify(removed);
    if (bytes(changeJson) > MAX_CHANGE_BYTES || bytes(removeJson) > MAX_CHANGE_BYTES) throw new ApiError(413, "Mutation too large.");
    const next = expectedRevision + 1;
    const attempt = crypto.randomUUID();
    const batch = await this.db.batch([
      this.stmt("INSERT OR IGNORE INTO workspace_state(id,revision,last_request) VALUES (1,0,'')"),
      this.stmt("UPDATE workspace_state SET revision=?,last_request=? WHERE id=1 AND revision=? AND NOT EXISTS (SELECT 1 FROM command_receipts WHERE request_id=?)",next,attempt,expectedRevision,requestId),
      this.stmt(writeRows,changeJson,next,attempt),
      this.stmt(deleteRows,removeJson,next,attempt),
      this.stmt(`INSERT INTO command_receipts(request_id,actor_id,digest,command_type,revision,result_json) SELECT ?,?,?,?,?,? WHERE ${guard} AND NOT EXISTS (SELECT 1 FROM command_receipts WHERE request_id=?)`,requestId,actor,digest,commandType,next,JSON.stringify(result),next,attempt,requestId)
    ]);
    if (batch[1].meta.changes !== 1) {
      const retry = await this.receipt(requestId, actor, digest);
      if (retry) return retry;
      throw new ApiError(409, "Workspace changed. Reload before retrying.");
    }
    return { result, workspace };
  }
}
