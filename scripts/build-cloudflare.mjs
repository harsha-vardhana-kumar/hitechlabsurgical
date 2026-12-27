import { spawnSync } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const app=process.argv[2];
if(!['website','admin','billing'].includes(app)) throw new Error('Choose website, admin or billing.');
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const env={...process.env,NEXT_TELEMETRY_DISABLED:'1',HITECH_WORKSPACE_STAGE:'production',HITECH_CLOUDFLARE_BUILD:'true'};
if(app==='website') {
  env.HITECH_CONTENT_API_URL ||= 'https://hitech-admin.hitech-lifesciences.workers.dev/api/public';
  env.NEXT_PUBLIC_CONTENT_API_URL=env.HITECH_CONTENT_API_URL;
} else env[`NEXT_PUBLIC_${app.toUpperCase()}_MODE`]='cloudflare';
const r=spawnSync(process.execPath,[resolve(root,'node_modules/@opennextjs/cloudflare/dist/cli/index.js'),'build'],{cwd:resolve(root,'apps',app),env,stdio:'inherit'});
process.exit(r.status??1);
