import {spawnSync} from 'node:child_process';
for(const app of ['admin','billing','website']) {
  const env={...process.env,NEXT_TELEMETRY_DISABLED:'1',HITECH_WORKSPACE_STAGE:'production'};
  if(app==='website') {env.HITECH_CONTENT_API_URL='http://localhost:3317/api/public';env.NEXT_PUBLIC_CONTENT_API_URL=env.HITECH_CONTENT_API_URL;}
  else env[`NEXT_PUBLIC_${app.toUpperCase()}_MODE`]='cloudflare';
  const r=spawnSync('npm',['run','build','--workspace',`@hitech/${app}`],{env,stdio:'inherit'});
  if(r.status!==0)process.exit(r.status??1);
}
