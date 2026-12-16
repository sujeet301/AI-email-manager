// Generates docs/SCHEMA.md from the live Mongoose models: npm run docs:schema
process.env.MONGO_URI ||= 'mongodb://x/x';
process.env.JWT_ACCESS_SECRET ||= 'a'.repeat(40);
process.env.JWT_REFRESH_SECRET ||= 'b'.repeat(40);
process.env.TOKEN_ENCRYPTION_KEY ||= 'c'.repeat(64);
const fs = await import('node:fs');
const { default: mongoose } = await import('mongoose');
const names = ['User', 'UserSettings', 'ConnectedAccount', 'Email', 'EmailThread', 'EmailClassification', 'EmailDraft', 'AutomationRule', 'AutomationLog', 'Notification'];
for (const n of names) await import(`../src/models/${n}.js`);

const typeOf = (p) => p.instance + (p.enumValues?.length ? ` enum(${p.enumValues.join(' / ')})` : '');
let out = '# MongoDB schema\n\nGenerated from the Mongoose models (`npm run docs:schema`). Every collection has `_id`; `timestamps` add `createdAt`/`updatedAt` unless noted.\n';
for (const n of names) {
  const m = mongoose.model(n);
  out += `\n## ${n}  \`${m.collection.name}\`\n\n| Field | Type | Notes |\n|---|---|---|\n`;
  for (const [path, p] of Object.entries(m.schema.paths)) {
    if (['_id', '__v'].includes(path)) continue;
    const notes = [p.isRequired && 'required', p.options?.unique && 'unique', p.options?.select === false && 'hidden (select:false)', p.options?.ref && `ref ${p.options.ref}`, p.options?.default !== undefined && typeof p.options.default !== 'function' && `default ${JSON.stringify(p.options.default)}`].filter(Boolean);
    out += `| ${path} | ${typeOf(p)} | ${notes.join(', ')} |\n`;
  }
  const idx = m.schema.indexes().map(([f, o]) => `\`${JSON.stringify(f)}\`${Object.keys(o).filter((k) => k !== 'background').length ? ` ${JSON.stringify(o)}` : ''}`);
  if (idx.length) out += `\n**Indexes:** ${idx.join('; ')}\n`;
}
fs.writeFileSync(new URL('../docs/SCHEMA.md', import.meta.url), out);
console.log('docs/SCHEMA.md written');
process.exit(0);
