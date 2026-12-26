import {strict as assert} from 'node:assert';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import vm from 'node:vm';
import {join} from 'node:path';
const html=readFileSync('docs/index.html','utf8'), entry=readFileSync('docs/entry.js','utf8');
const files=readdirSync('docs',{recursive:true});
const bundle=files.filter(f=>f.endsWith('.js')).map(f=>readFileSync(join('docs',f),'utf8')).join('\n');
assert.ok(existsSync('docs/.nojekyll'));
for (const [,file] of html.matchAll(/(?:src="|href="|url\()([^"\s)]+)/g)) {
  if(file.startsWith('https://'))continue;
  assert.ok(file.startsWith('./')&&existsSync(join('docs',file.split('?')[0])),file);
}
for(const [,file] of bundle.matchAll(/["'`](\.\/assets\/[\w/.-]+\.(?:png|svg))["'`]/g))assert.ok(existsSync(join('docs',file)),file);
assert.doesNotMatch(bundle,/["'`]\/assets\/|docs\.google\.com|drive\.google\.com|AKfycbx|script\.google\.com|re-vibe-demo\.git/);
assert.ok(bundle.includes('/api/pages-demo'));
assert.ok(html.includes('viewport-fit=cover')&&html.includes('.handset-screen'));
for (const ticket of ['', 'demo-invite-01','demo-invite-076-03','not-an-invitation']) {
 const location=new URL('https://recruite-referral.github.io/re-vibe-demo/?ticket='+ticket);
 const context={location,URL,URLSearchParams,window:{},document:{addEventListener(){}},setTimeout(){}};
 vm.runInNewContext(entry,context);
 const c=context.window.__REVIBE_CLOUD__;
 assert.equal(c.appUrl,'https://recruite-referral.github.io/re-vibe-demo/');
 assert.equal(c.query,'view=demo'+(ticket.startsWith('demo-invite')?'&ticket='+ticket:''));
 assert.equal(c.environment,'test');
 for(const slot of ['logo','live-stage','finale']){
  assert.equal(context.window.__REVIBE_ASSETS__['/media/'+slot+'.webp'],'./media/logo.webp',slot);
 }
 for (const file of Object.values(context.window.__REVIBE_ASSETS__))assert.ok(existsSync(join('docs',file)),file);
}
assert.equal(entry,readFileSync('public/entry.js','utf8'));
assert.match(html,/<link rel="preload" as="image" href="\.\/media\/logo\.webp">/);
assert.doesNotMatch(html,/(live-stage|finale)\.webp/);
assert.deepEqual(files.filter(f=>f.endsWith('.webp')),['media/logo.webp']);
assert.deepEqual(readFileSync('docs/media/logo.webp'),readFileSync('public/media/logo.webp'));
assert.ok(readFileSync('src/Prototype.tsx','utf8').includes("new URL('./',location.href).href+'?ticket='"));
console.log('Verified Pages project URLs, bundled images, font paths, mobile layout and invitation parsing.');
