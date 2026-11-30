import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
// Build hosts can set NODE_ENV=production. Tests need React's test helpers;
// the surrounding production build and the deployed service keep their own environment.
const result=spawnSync(process.execPath,[fileURLToPath(new URL('../node_modules/vitest/vitest.mjs',import.meta.url)),'run',...process.argv.slice(2)],{stdio:'inherit',env:{...process.env,NODE_ENV:'test'}});
if(result.error)console.error('Test runner could not start:',result.error.message);
process.exit(result.status ?? 1);
