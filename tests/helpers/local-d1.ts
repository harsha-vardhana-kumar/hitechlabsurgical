import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import type { Database, Statement, QueryResult } from "../../cloudflare/store";
class LocalStatement implements Statement {
  args: (string|number)[]=[];
  constructor(readonly sql:string) {}
  bind(...args:(string|number)[]) {this.args=args;return this;}
}
export class LocalD1 implements Database {
  readonly sqlite=new DatabaseSync(":memory:");
  constructor(){for(const file of ["0001_workspace.sql","0002_auth.sql"])this.sqlite.exec(readFileSync("cloudflare/migrations/"+file,"utf8"));}
  prepare(sql:string){return new LocalStatement(sql);}
  async batch(stmts:Statement[]):Promise<QueryResult[]>{
    this.sqlite.exec("BEGIN");
    try {
      const results=stmts.map(stmt=>{
        const {sql,args}=stmt as LocalStatement;
        const s=this.sqlite.prepare(sql);
        return sql.trim().startsWith("SELECT")
          ? {success:true,results:s.all(...args),meta:{changes:0}}
          : {success:true,results:[],meta:{changes:Number(s.run(...args).changes)}};
      });
      this.sqlite.exec("COMMIT");return results;
    }catch(e){this.sqlite.exec("ROLLBACK");throw e;}
  }
}
