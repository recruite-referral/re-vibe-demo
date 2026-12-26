import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {createRequire} from 'node:module';
import {renderToStaticMarkup} from 'react-dom/server';
import {createElement} from 'react';
const buildResult=await build({
  stdin:{contents:`export {MobileRuntime} from './src/mobile/MobileRuntime.tsx';
  export {MobileScroll} from './src/mobile/MobileScroll.tsx';
  export {handsetLayout} from './src/handset.ts';`,resolveDir:process.cwd()},
  platform:'node',format:'cjs',jsx:'automatic',packages:'external',bundle:true,write:false
});
const m={exports:{}};
new Function('require','module','exports',buildResult.outputFiles[0].text)(createRequire(import.meta.url),m,m.exports);
const {MobileRuntime,MobileScroll,handsetLayout}=m.exports;
for(const [w,h,coarse,agent,mobile,expected] of [
 [1440,900,false,'Macintosh',false,false],[1024,768,false,'Windows',false,false],
 [390,844,false,'',false,true],[320,568,true,'iPhone',false,true],[430,932,true,'iPhone',false,true],
 [932,430,true,'iPhone',false,true],[891,412,true,'Android Mobile',true,true],
 [768,1024,true,'iPad',false,false],[1366,768,true,'Windows',false,false],
 [915,412,false,'Android 14; Pixel Mobile',false,true],[915,412,false,'',true,true],
 [700,375,true,'',false,true]
])assert.equal(handsetLayout(w,h,coarse,agent,mobile),expected);
for(const w of [320,360,375,390,412,430,1440]){
 globalThis.window=Object.assign(new EventTarget(),{innerWidth:w,innerHeight:844,location:{search:''}});
 globalThis.matchMedia=()=>({matches:false});
 const result=renderToStaticMarkup(createElement(MobileRuntime,null,createElement(MobileScroll,null,'RE:VIBE')));
 assert.ok(result.includes('RE:VIBE'));
 assert.equal(result.includes('handset-screen'),w<=600);
 for(const term of ['phone-frame','phone-bezel','device-picker','keyboard-dock','mobile-cursor','mobile-scrollbar','Device status bar']){
   assert.equal(result.includes(term),w>600,term+' at '+w)
 }
}
console.log('12 device checks, 7 full runtime renders verified.');
