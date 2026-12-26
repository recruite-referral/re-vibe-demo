import {build} from 'vite';
import fs from 'node:fs/promises';
import path from 'node:path';
await build({
  base:'./',
  build:{outDir:'docs',emptyOutDir:true,cssCodeSplit:false},
  plugins:[{name:'relative-device-assets',enforce:'pre',
    transform(code,id){
      if(!/\/src\/mobile\/(assets\.ts|components\.tsx)$/.test(id))return;
      return {code:code.replaceAll('"/assets/','"./assets/'),map:null};
    }
  }]
});
// Include the complete stylesheet with the HTML, keeping assets relative to the project.
const index='docs/index.html',html=await fs.readFile(index,'utf8');
const sheet=html.match(/<link\b[^>]*\brel="stylesheet"[^>]*\bhref="(\.\/assets\/[\w.-]+\.css)"[^>]*>/);
if(!sheet)throw Error('Missing entry CSS');
const css=(await fs.readFile(path.join('docs',sheet[1]),'utf8')).replaceAll('url(../','url(./').replaceAll('url(./roboto-','url(./assets/roboto-');
if(/<\/style/i.test(css))throw Error('Unexpected stylesheet terminator');
await fs.writeFile(index,html.replace(sheet[0],()=>'<style id="event-styles">'+css+'</style>'));
await fs.writeFile('docs/.nojekyll','');
