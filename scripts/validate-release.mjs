// Read-only checks against a freshly built renderer. Never publish or install.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import path from 'node:path';
const pkg=JSON.parse(fs.readFileSync('package.json','utf8'));
const files=pkg.build.files;
assert.ok(files.includes('dist/**/*'));
for(const file of [pkg.main,'preload.cjs','backup.cjs','updateService.cjs','package.json']){
  assert.ok(files.includes(file) && fs.existsSync(file),'Missing desktop file '+file);
}
assert.ok(pkg.dependencies['electron-updater']);
assert.ok(fs.existsSync(pkg.build.win.icon));
const root=path.resolve('dist');
const html=fs.readFileSync('dist/index.html','utf8');
const assets=[...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map(match=>match[1]);
assert.ok(assets.some(asset=>asset.endsWith('.js')) && assets.some(asset=>asset.endsWith('.css')));
for(const asset of assets){
  assert.ok(asset.startsWith('./') && fs.existsSync(path.resolve(root,asset)),'Missing relative asset '+asset);
}
for(const file of fs.readdirSync(root,{recursive:true})){
  assert.ok(!/(^|[\\/])(\.env(\..*)?|credentials\.json|db_creds_dump\.json|office-boy-data\.json|backups|.*\.map)$/i.test(file),
    'Unexpected file in renderer output '+file);
}
console.log('Desktop manifest and renderer asset checks passed for '+pkg.version);
if(pkg.version==='1.0.9') console.warn('Release hold: choose a newer version before testing an installer upgrade from 1.0.9.');
