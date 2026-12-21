// Fails when an import points at a file that does not exist (ESLint core does not check this).
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const files = [];
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
  const p = path.join(d, e.name);
  if (e.isDirectory()) walk(p); else if (/\.(jsx?|mjs)$/.test(e.name)) files.push(p);
});
['src', 'tests'].forEach((d) => fs.existsSync(path.join(root, d)) && walk(path.join(root, d)));

const exists = (base) => ['', '.js', '.jsx', '.mjs', '/index.js', '/index.jsx'].some((x) => fs.existsSync(base + x) && fs.statSync(base + x).isFile());
let bad = 0;
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  for (const m of src.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g)) {
    const spec = m[1];
    let base = null;
    if (spec.startsWith('@/')) base = path.join(root, 'src', spec.slice(2));
    else if (spec.startsWith('.')) base = path.resolve(path.dirname(f), spec);
    if (base && !exists(base)) { console.error(`${path.relative(root, f)}: cannot resolve "${spec}"`); bad++; }
  }
}
console.log(bad ? `${bad} unresolved import(s)` : `all imports resolve (${files.length} files)`);
process.exit(bad ? 1 : 0);
