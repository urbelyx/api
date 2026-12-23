// Собирает dist/rights.json из договора и справочника прав. Падает при ошибках.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { parse } from 'yaml';
import { checkRights, buildCatalog } from './rights.mjs';

const read = (file) => parse(readFileSync(file, 'utf8'));
const spec = JSON.parse(readFileSync('dist/openapi.json', 'utf8'));
const permissions = read('rights/permissions.yaml');
const roles = read('rights/roles.yaml');
const standIns = read('rights/stand-ins.yaml');

const errors = checkRights(spec, permissions, roles, standIns);
if (errors.length > 0) {
  console.error(`Ошибки прав (${errors.length}):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
mkdirSync('dist', { recursive: true });
writeFileSync('dist/rights.json', JSON.stringify(buildCatalog(spec, permissions, roles, standIns), null, 2));
console.log(`Права в порядке: ${permissions.length} прав, ${roles.length} ролей.`);
