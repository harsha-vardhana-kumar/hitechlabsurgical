import { randomBytes, createHmac } from 'node:crypto';
import { writeFileSync, realpathSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
// Output file must be outside Git. The generated password is a 256-bit access
// credential; never replace it with a memorable password or the username.
const destination = process.argv[2];
if (!destination || !destination.startsWith('/')) throw new Error('Provide an absolute private output path outside the repository.');
const repository=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const parent=realpathSync(dirname(destination));
if(parent===repository || parent.startsWith(repository+'/')) throw new Error('Credentials must be outside the repository.');
const username = 'MSaikumar123';
const password = randomBytes(32).toString('base64url');
const secret = randomBytes(32).toString('hex');
const mac = createHmac('sha256', secret).update(username+'\0'+password).digest('hex');
writeFileSync(destination, JSON.stringify({username,password,secrets:{OWNER_USERNAME:username,OWNER_PASSWORD_MAC:mac,AUTH_SECRET:secret}},null,2)+'\n',{mode:0o600,flag:'wx'});
console.log('Owner credentials generated in the private file. No values printed.');
